'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FrontmatterPanel,
  MonolithEditor,
  parseFrontmatter,
  updateFrontmatter,
  type EditorMode,
  type FrontmatterRecord
} from '@monolith/editor';
import type { MarkdownRenderOptions } from '@monolith/markdown';
import { VaultIndexer, type NoteSummary, type Backlink, type SearchResult } from '@monolith/indexer';
import type { ParsedNote } from '@monolith/parser';

type SidebarTab = 'properties' | 'backlinks' | 'search';

type VaultResponse = {
  path: string;
  notes: ParsedNote[];
  metadata: NoteSummary[];
};

const MARKDOWN_OPTIONS: MarkdownRenderOptions = {
  resolveWikiLinkHref: (target: string) => `monolith-web://preview/${encodeURIComponent(target)}`
};

const WebPage = () => {
  const [vaultPath, setVaultPath] = useState('');
  const [notes, setNotes] = useState<ParsedNote[]>([]);
  const [metadata, setMetadata] = useState<NoteSummary[]>([]);
  const [activeNoteId, setActiveNoteId] = useState('');
  const [doc, setDoc] = useState('');
  const [mode, setMode] = useState<EditorMode>('live');
  const [isDirty, setDirty] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('properties');
  const [backlinks, setBacklinks] = useState<Backlink[]>([]);
  const [unlinked, setUnlinked] = useState<Backlink[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [filteredTerm, setFilteredTerm] = useState('');

  const indexer = useMemo(() => {
    const instance = new VaultIndexer();
    instance.indexNotes(notes);
    return instance;
  }, [notes]);

  const parsedFrontmatter = useMemo(() => parseFrontmatter(doc), [doc]);
  const noteTitle =
    typeof parsedFrontmatter.frontmatter.title === 'string' && parsedFrontmatter.frontmatter.title
      ? parsedFrontmatter.frontmatter.title
      : metadata.find((note) => note.id === activeNoteId)?.title ?? 'Untitled note';

  const loadVault = useCallback(async () => {
    const response = await fetch('/api/vault', { cache: 'no-store' });
    if (!response.ok) {
      throw new Error('Failed to load vault');
    }
    const data: VaultResponse = await response.json();
    setVaultPath(data.path);
    setNotes(data.notes);
    setMetadata(data.metadata);
    if (data.notes.length > 0) {
      setActiveNoteId(data.notes[0].id);
      setDoc(data.notes[0].raw);
      setDirty(false);
    }
  }, []);

  const loadNote = useCallback(
    (noteId: string) => {
      const note = notes.find((entry) => entry.id === noteId);
      if (!note) {
        return;
      }
      setActiveNoteId(noteId);
      setDoc(note.raw);
      setDirty(false);
      setBacklinks(indexer.getBacklinks(noteId));
      setUnlinked(indexer.getUnlinkedMentions(noteId));
    },
    [indexer, notes]
  );

  useEffect(() => {
    loadVault().catch((error) => console.error(error));
  }, [loadVault]);

  useEffect(() => {
    if (!activeNoteId) {
      return;
    }
    setBacklinks(indexer.getBacklinks(activeNoteId));
    setUnlinked(indexer.getUnlinkedMentions(activeNoteId));
  }, [activeNoteId, indexer]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      setSearchResults(indexer.search(searchQuery));
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery, indexer]);

  const handleFrontmatterChange = useCallback((frontmatter: FrontmatterRecord) => {
    setDoc((current) => updateFrontmatter(current, frontmatter));
    setDirty(true);
  }, []);

  const handleDocChange = useCallback((nextDoc: string) => {
    setDoc(nextDoc);
    setDirty(true);
  }, []);

  const handleSave = useCallback(async () => {
    if (!activeNoteId) {
      return;
    }
    setSaving(true);
    try {
      const response = await fetch('/api/vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: activeNoteId, content: doc })
      });
      if (!response.ok) {
        throw new Error('Failed to save note');
      }
      const payload: { notes: ParsedNote[]; metadata: NoteSummary[]; note: ParsedNote | null } =
        await response.json();
      setNotes(payload.notes);
      setMetadata(payload.metadata);
      if (payload.note) {
        setDoc(payload.note.raw);
      }
      setDirty(false);
    } catch (error) {
      console.error(error);
    } finally {
      setSaving(false);
    }
  }, [activeNoteId, doc]);

  const filteredNotes = useMemo(() => {
    if (!filteredTerm.trim()) {
      return metadata;
    }
    const term = filteredTerm.toLowerCase();
    return metadata.filter(
      (note) =>
        note.title.toLowerCase().includes(term) ||
        note.path.toLowerCase().includes(term) ||
        note.tags.some((tag) => tag.toLowerCase().includes(term))
    );
  }, [filteredTerm, metadata]);

  return (
    <div className="desktop-shell theme-dark-monolith web-shell">
      <aside className="desktop-shell__sidebar-left">
        <div className="sidebar-section">
          <header className="sidebar-section__header">
            <h2>Vault</h2>
            <p className="sidebar-section__muted" title={vaultPath}>
              {vaultPath || 'Loading…'}
            </p>
          </header>
          <input
            className="sidebar-section__filter"
            value={filteredTerm}
            onChange={(event) => setFilteredTerm(event.target.value)}
            placeholder="Filter notes"
            aria-label="Filter notes"
          />
          <ul className="sidebar-section__list">
            {filteredNotes.length === 0 && <li className="sidebar-section__hint">No matches</li>}
            {filteredNotes.map((note) => (
              <li key={note.id}>
                <button
                  type="button"
                  className={`sidebar-section__item ${note.id === activeNoteId ? 'is-active' : ''}`}
                  onClick={() => loadNote(note.id)}
                >
                  <span className="sidebar-section__item-title">{note.title}</span>
                  <span className="sidebar-section__item-path">{note.path}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <div className="desktop-shell__content">
        <header className="desktop-shell__header">
          <div>
            <h1>{noteTitle}</h1>
            <p className="desktop-shell__subheadline">
              Mode: {mode === 'live' ? 'Live Preview' : mode} · {isDirty ? 'Unsaved changes' : 'Saved'}
            </p>
          </div>
          <div className="desktop-shell__actions">
            <input
              className="desktop-shell__search"
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setSidebarTab('search');
              }}
              placeholder="Search vault"
              aria-label="Search"
            />
            <button
              type="button"
              className="desktop-shell__action"
              onClick={handleSave}
              disabled={!isDirty || isSaving}
            >
              {isSaving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </header>

        <section className="desktop-shell__editor">
          {activeNoteId ? (
            <MonolithEditor
              doc={doc}
              onDocChange={handleDocChange}
              mode={mode}
              onModeChange={setMode}
              showFrontmatter={false}
              markdownOptions={MARKDOWN_OPTIONS}
            />
          ) : (
            <div className="desktop-shell__empty">Select a note to begin.</div>
          )}
        </section>

        <footer className="desktop-shell__statusbar">
          <span>Notes: {metadata.length}</span>
          <span>Web demo</span>
        </footer>
      </div>

      <aside className="desktop-shell__sidebar-right">
        <div className="sidebar-right__tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={sidebarTab === 'properties'}
            className={`sidebar-right__tab ${sidebarTab === 'properties' ? 'is-active' : ''}`}
            onClick={() => setSidebarTab('properties')}
          >
            Properties
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sidebarTab === 'backlinks'}
            className={`sidebar-right__tab ${sidebarTab === 'backlinks' ? 'is-active' : ''}`}
            onClick={() => setSidebarTab('backlinks')}
          >
            Backlinks
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sidebarTab === 'search'}
            className={`sidebar-right__tab ${sidebarTab === 'search' ? 'is-active' : ''}`}
            onClick={() => setSidebarTab('search')}
          >
            Search
          </button>
        </div>

        <div className="sidebar-right__content">
          {sidebarTab === 'properties' && (
            <FrontmatterPanel frontmatter={parsedFrontmatter.frontmatter} onChange={handleFrontmatterChange} />
          )}

          {sidebarTab === 'backlinks' && (
            <div className="sidebar-right__section">
              <h3>Linked references</h3>
              {backlinks.length === 0 ? (
                <p className="sidebar-right__empty">No backlinks yet.</p>
              ) : (
                <ul className="sidebar-right__list">
                  {backlinks.map((entry) => (
                    <li key={`${entry.sourceId}-linked-web`}>
                      <button
                        type="button"
                        className="sidebar-right__list-item"
                        onClick={() => loadNote(entry.sourceId)}
                      >
                        <strong>{entry.sourceTitle}</strong>
                        <span>{entry.context}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <h3>Unlinked mentions</h3>
              {unlinked.length === 0 ? (
                <p className="sidebar-right__empty">No unlinked mentions detected.</p>
              ) : (
                <ul className="sidebar-right__list">
                  {unlinked.map((entry) => (
                    <li key={`${entry.sourceId}-unlinked-web`}>
                      <button
                        type="button"
                        className="sidebar-right__list-item"
                        onClick={() => loadNote(entry.sourceId)}
                      >
                        <strong>{entry.sourceTitle}</strong>
                        <span>{entry.context}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {sidebarTab === 'search' && (
            <div className="sidebar-right__section">
              {searchQuery.trim().length === 0 ? (
                <p className="sidebar-right__empty">Type to search the vault.</p>
              ) : searchResults.length === 0 ? (
                <p className="sidebar-right__empty">No matches.</p>
              ) : (
                <ul className="sidebar-right__list">
                  {searchResults.map((result) => (
                    <li key={`${result.noteId}-search-web`}>
                      <button
                        type="button"
                        className="sidebar-right__list-item"
                        onClick={() => loadNote(result.noteId)}
                      >
                        <strong>{result.title}</strong>
                        <span>{result.snippet}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};

export default WebPage;
