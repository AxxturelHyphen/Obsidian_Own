import { parseMarkdownNote, type ParsedNote } from '@monolith/parser';

export interface RawNoteFile {
  path: string;
  content: string;
}

export interface NoteSummary {
  id: string;
  title: string;
  path: string;
  tags: string[];
  aliases: string[];
}

export interface Backlink {
  sourceId: string;
  sourceTitle: string;
  context: string;
}

export interface SearchResult {
  noteId: string;
  title: string;
  path: string;
  snippet: string;
  score: number;
}

interface QueryToken {
  type: 'text' | 'tag' | 'path' | 'property';
  value: string;
  isPhrase?: boolean;
}

const tokenizeQuery = (query: string): QueryToken[] => {
  const tokens: QueryToken[] = [];
  const pattern = /"([^"]+)"|(\S+)/g;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(query)) !== null) {
    if (match[1]) {
      tokens.push({ type: 'text', value: match[1].toLowerCase(), isPhrase: true });
      continue;
    }

    const token = match[2] ?? '';
    if (!token) {
      continue;
    }

    if (token.startsWith('tag:')) {
      tokens.push({ type: 'tag', value: token.slice(4).toLowerCase() });
    } else if (token.startsWith('path:')) {
      tokens.push({ type: 'path', value: token.slice(5).toLowerCase() });
    } else if (token.startsWith('has:')) {
      tokens.push({ type: 'property', value: token.slice(4).toLowerCase() });
    } else {
      tokens.push({ type: 'text', value: token.toLowerCase() });
    }
  }

  return tokens;
};

const normalizeLinkTarget = (target: string): string => {
  if (target.endsWith('.md') || target.endsWith('.canvas')) {
    return target;
  }
  return `${target}.md`;
};

const extractSnippet = (note: ParsedNote, term: string): string => {
  if (!term) {
    return note.content.slice(0, 160);
  }
  const lower = note.plainText.toLowerCase();
  const index = lower.indexOf(term.toLowerCase());
  if (index === -1) {
    return note.content.slice(0, 160);
  }
  const start = Math.max(0, index - 60);
  const end = Math.min(note.plainText.length, index + term.length + 60);
  return note.plainText.slice(start, end).trim().replace(/\s+/g, ' ');
};

const lineContext = (note: ParsedNote, marker: string): string => {
  const lines = note.plainText.split(/\r?\n/);
  for (const line of lines) {
    if (line.includes(marker)) {
      return line.trim();
    }
  }
  return extractSnippet(note, marker);
};

export class VaultIndexer {
  private notesById = new Map<string, ParsedNote>();
  private aliasIndex = new Map<string, string>();
  private backlinks = new Map<string, Backlink[]>();
  private unlinked = new Map<string, Backlink[]>();
  private orderedNotes: ParsedNote[] = [];

  indexRawNotes(rawNotes: RawNoteFile[]) {
    const parsed = rawNotes.map((file) => parseMarkdownNote(file.path, file.content));
    this.indexNotes(parsed);
  }

  indexNotes(notes: ParsedNote[]) {
    this.notesById.clear();
    this.aliasIndex.clear();
    this.backlinks.clear();
    this.unlinked.clear();
    this.orderedNotes = [...notes].sort((a, b) => a.path.localeCompare(b.path));

    for (const note of notes) {
      this.notesById.set(note.id, note);
      for (const alias of note.aliases) {
        this.aliasIndex.set(alias.toLowerCase(), note.id);
      }
      this.aliasIndex.set(note.title.toLowerCase(), note.id);
    }

    for (const note of notes) {
      for (const link of note.links) {
        const resolved = this.resolveLink(link.target);
        if (!resolved) {
          continue;
        }
        const entry: Backlink = {
          sourceId: note.id,
          sourceTitle: note.title,
          context: lineContext(note, link.original)
        };
        const existing = this.backlinks.get(resolved) ?? [];
        existing.push(entry);
        this.backlinks.set(resolved, existing);
      }
    }

    // Compute unlinked mentions by scanning for note titles/aliases in other notes.
    for (const note of notes) {
      const terms = [note.title, ...note.aliases].map((value) => value.toLowerCase()).filter((value) => value.length > 2);
      if (!terms.length) {
        continue;
      }
      for (const candidate of notes) {
        if (candidate.id === note.id) {
          continue;
        }
        const linkedTargets = new Set(
          candidate.links
            .map((link) => this.resolveLink(link.target))
            .filter((value): value is string => Boolean(value))
        );
        let contexts: Backlink[] | undefined;
        for (const term of terms) {
          if (candidate.plainText.toLowerCase().includes(term) && !linkedTargets.has(note.id)) {
            contexts = contexts ?? [];
            contexts.push({
              sourceId: candidate.id,
              sourceTitle: candidate.title,
              context: extractSnippet(candidate, term)
            });
          }
        }
        if (contexts?.length) {
          this.unlinked.set(note.id, (this.unlinked.get(note.id) ?? []).concat(contexts));
        }
      }
    }
  }

  listNotes(): NoteSummary[] {
    return this.orderedNotes.map((note) => ({
      id: note.id,
      title: note.title,
      path: note.path,
      tags: note.tags,
      aliases: note.aliases
    }));
  }

  getNote(id: string): ParsedNote | undefined {
    return this.notesById.get(id);
  }

  getBacklinks(noteId: string): Backlink[] {
    return (this.backlinks.get(noteId) ?? []).sort((a, b) =>
      a.sourceTitle.localeCompare(b.sourceTitle)
    );
  }

  getUnlinkedMentions(noteId: string): Backlink[] {
    return (this.unlinked.get(noteId) ?? []).sort((a, b) =>
      a.sourceTitle.localeCompare(b.sourceTitle)
    );
  }

  search(query: string): SearchResult[] {
    const tokens = tokenizeQuery(query);
    if (!tokens.length) {
      return [];
    }

    const results: SearchResult[] = [];

    for (const note of this.orderedNotes) {
      let score = 0;
      let snippet = '';
      let matchesAllFilters = true;

      for (const token of tokens) {
        switch (token.type) {
          case 'tag': {
            if (!note.tags.some((tag) => tag.toLowerCase() === token.value)) {
              matchesAllFilters = false;
            } else {
              score += 4;
            }
            break;
          }
          case 'path': {
            if (!note.path.toLowerCase().includes(token.value)) {
              matchesAllFilters = false;
            } else {
              score += 2;
            }
            break;
          }
          case 'property': {
            const hasProperty = Object.prototype.hasOwnProperty.call(note.frontmatter, token.value);
            if (!hasProperty) {
              matchesAllFilters = false;
            } else {
              score += 3;
            }
            break;
          }
          case 'text': {
            const haystack = note.plainText.toLowerCase();
            if (token.isPhrase) {
              if (!haystack.includes(token.value)) {
                matchesAllFilters = false;
                break;
              }
              score += 5;
              if (!snippet) {
                snippet = extractSnippet(note, token.value);
              }
            } else {
              const tokenPresent = haystack.includes(token.value);
              if (!tokenPresent) {
                matchesAllFilters = false;
                break;
              }
              score += 1;
              if (!snippet) {
                snippet = extractSnippet(note, token.value);
              }
            }
            break;
          }
          default:
            break;
        }
        if (!matchesAllFilters) {
          break;
        }
      }

      if (matchesAllFilters) {
        results.push({
          noteId: note.id,
          title: note.title,
          path: note.path,
          snippet: snippet || note.content.slice(0, 160),
          score
        });
      }
    }

    return results
      .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
      .slice(0, 50);
  }

  private resolveLink(target: string): string | null {
    const normalized = normalizeLinkTarget(target);
    if (this.notesById.has(normalized)) {
      return normalized;
    }
    if (this.notesById.has(target)) {
      return target;
    }

    const withoutExtension = normalized.replace(/\.md$/i, '');
    const aliasMatch = this.aliasIndex.get(target.toLowerCase()) ?? this.aliasIndex.get(withoutExtension.toLowerCase());
    if (aliasMatch) {
      return aliasMatch;
    }
    return null;
  }
}
