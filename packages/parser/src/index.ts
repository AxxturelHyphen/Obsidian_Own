import matter from 'gray-matter';

export interface NoteHeading {
  depth: number;
  text: string;
}

export interface NoteLink {
  target: string;
  original: string;
  displayText: string;
  heading?: string;
  isEmbed: boolean;
}

export interface ParsedNote {
  /**
   * Identifier stable across the vault – the relative path from the vault root.
   */
  id: string;
  /**
   * Alias for id retained for compatibility.
   */
  path: string;
  title: string;
  content: string;
  raw: string;
  frontmatter: Record<string, unknown>;
  tags: string[];
  aliases: string[];
  headings: NoteHeading[];
  links: NoteLink[];
  plainText: string;
}

const wikilinkPattern =
  /(!)?\[\[([^[\]#|]+)(#[^[\]|]+)?(\|([^[\]]+))?\]\]/g;

const tagPattern = /(^|\s)#([A-Za-z0-9/_-]+)/g;

const headingPattern = /^(#{1,6})\s+(.+)$/;

const coerceStringArray = (value: unknown): string[] => {
  if (!value) {
    return [];
  }
  if (Array.isArray(value)) {
    return value
      .map((entry) => String(entry).trim())
      .filter((entry) => entry.length > 0);
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0);
  }
  return [String(value)];
};

const extractHeadings = (body: string): NoteHeading[] => {
  const headings: NoteHeading[] = [];
  for (const line of body.split(/\r?\n/)) {
    const match = headingPattern.exec(line);
    if (match) {
      headings.push({
        depth: match[1].length,
        text: match[2].trim()
      });
    }
  }
  return headings;
};

const extractTags = (frontmatterTags: unknown, body: string): string[] => {
  const tags = new Set<string>();
  for (const tag of coerceStringArray(frontmatterTags)) {
    tags.add(tag.startsWith('#') ? tag.slice(1) : tag);
  }
  let match: RegExpExecArray | null;
  while ((match = tagPattern.exec(body)) !== null) {
    const candidate = match[2];
    if (candidate && !candidate.includes(' ')) {
      tags.add(candidate);
    }
  }
  return Array.from(tags);
};

const extractWikilinks = (body: string): NoteLink[] => {
  const links: NoteLink[] = [];
  let match: RegExpExecArray | null;

  while ((match = wikilinkPattern.exec(body)) !== null) {
    const [, embedFlag, target, headingPart, , display] = match;
    const heading = headingPart ? headingPart.slice(1) : undefined;
    const displayText = display ?? (heading ? `${target}${headingPart}` : target);

    links.push({
      original: match[0],
      target,
      heading,
      isEmbed: Boolean(embedFlag),
      displayText
    });
  }

  return links;
};

const stripFrontmatter = (raw: string, body: string) => {
  const offset = raw.indexOf(body);
  if (offset === -1) {
    return raw;
  }
  return raw.slice(offset);
};

export const parseMarkdownNote = (id: string, raw: string): ParsedNote => {
  const parsed = matter(raw);
  const body = parsed.content;
  const plainText = stripFrontmatter(raw, body);

  const titleFromFrontmatter = parsed.data?.title;
  const derivedTitle =
    typeof titleFromFrontmatter === 'string' && titleFromFrontmatter.trim().length > 0
      ? titleFromFrontmatter.trim()
      : deriveTitleFromBody(id, body);

  return {
    id,
    path: id,
    title: derivedTitle,
    content: body,
    raw,
    frontmatter: parsed.data ?? {},
    tags: extractTags(parsed.data?.tags, body),
    aliases: coerceStringArray(parsed.data?.aliases),
    headings: extractHeadings(body),
    links: extractWikilinks(body),
    plainText
  };
};

const deriveTitleFromBody = (path: string, body: string) => {
  for (const line of body.split(/\r?\n/)) {
    const match = headingPattern.exec(line);
    if (match) {
      return match[2].trim();
    }
  }
  const basename = path.split('/').pop() ?? path;
  return basename.replace(/\.md$/i, '');
};
