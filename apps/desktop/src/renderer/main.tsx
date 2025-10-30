import { createRoot } from 'react-dom/client';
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
import type { Backlink, NoteSummary, SearchResult } from '@monolith/indexer';
import type { ParsedNote } from '@monolith/parser';
import './styles.css';

type SidebarTab = 'properties' | 'backlinks' | 'search';

const MARKDOWN_OPTIONS: MarkdownRenderOptions = {
  resolveWikiLinkHref: (target: string) => `monolith://preview/${encodeURIComponent(target)}`
};

const App = () => {
  const [version, setVersion] = useState<string>('');
  const [vaultPath, setVaultPath] = useState<string>('');
  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [filteredTerm, setFilteredTerm] = useState('');
  const [activeNoteId, setActiveNoteId] = useState<string>('');
  const [activeNote, setActiveNote] = useState<ParsedNote | null>(null);
  const [doc, setDoc] = useState<string>('');
  const [mode, setMode] = useState<EditorMode>('live');
  const [isDirty, setDirty] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('properties');
  const [backlinks, setBacklinks] = useState<Backlink[]>([]);
  const [unlinked, setUnlinked] = useState<Backlink[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isLoadingVault, setLoadingVault] = useState(true);

  const parsedFrontmatter = useMemo(() => parseFrontmatter(doc), [doc]);
  const noteTitle =
    typeof parsedFrontmatter.frontmatter.title === 'string' && parsedFrontmatter.frontmatter.title
      ? parsedFrontmatter.frontmatter.title
      : activeNote?.title ?? 'Untitled note';

  const loadBacklinks = useCallback(async (noteId: string) => {
    const payload = await window.monolith.vault.getBacklinks(noteId);
    setBacklinks(payload.backlinks);
    setUnlinked(payload.unlinked);
  }, []);

  const loadNote = useCallback(
    async (noteId: string) => {
      const note = await window.monolith.vault.getNote(noteId);
      if (!note) {
        return;
      }
      setActiveNoteId(noteId);
      setActiveNote(note);
      setDoc(note.raw);
      setDirty(false);
      await loadBacklinks(noteId);
    },
    [loadBacklinks]
  );

  const initialiseVault = useCallback(async () => {
    setLoadingVault(true);
    try {
      const snapshot = await window.monolith.vault.load();
      setVaultPath(snapshot.path);
      setNotes(snapshot.notes);
      if (snapshot.initialNote) {
        setActiveNote(snapshot.initialNote);
        setActiveNoteId(snapshot.initialNote.id);
        setDoc(snapshot.initialNote.raw);
        await loadBacklinks(snapshot.initialNote.id);
      }
    } finally {
      setLoadingVault(false);
    }
  }, [loadBacklinks]);

  useEffect(() => {
    window.monolith
      .getVersion()
      .then(setVersion)
      .catch(() => setVersion('0.0.0-dev'));
    initialiseVault().catch((error) => console.error('Failed to load vault', error));
  }, [initialiseVault]);

  useEffect(() => {
    const unsubscribe = window.monolith.vault.onDidRefresh(async ({ notes: metadata }) => {
      setNotes(metadata);
      if (activeNoteId) {
        const note = await window.monolith.vault.getNote(activeNoteId);
        if (note) {
          setActiveNote(note);
          setDoc(note.raw);
          setDirty(false);
          await loadBacklinks(activeNoteId);
        }
      }
    });
    return unsubscribe;
  }, [activeNoteId, loadBacklinks]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      window.monolith.vault
        .search(searchQuery)
        .then((results) => setSearchResults(results))
        .catch((error) => console.error('Search failed', error));
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleFrontmatterChange = useCallback(
    (frontmatter: FrontmatterRecord) => {
      setDoc((current) => updateFrontmatter(current, frontmatter));
      setDirty(true);
    },
    []
  );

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
      const result = await window.monolith.vault.saveNote({ id: activeNoteId, content: doc });
      setNotes(result.metadata);
      if (result.note) {
        setActiveNote(result.note);
        setDoc(result.note.raw);
      }
      setDirty(false);
      await loadBacklinks(activeNoteId);
    } catch (error) {
      console.error('Failed to save note', error);
    } finally {
      setSaving(false);
    }
  }, [activeNoteId, doc, loadBacklinks]);

  const filteredNotes = useMemo(() => {
    if (!filteredTerm.trim()) {
      return notes;
    }
    const term = filteredTerm.toLowerCase();
    return notes.filter(
      (note) =>
        note.title.toLowerCase().includes(term) ||
        note.path.toLowerCase().includes(term) ||
        note.tags.some((tag) => tag.toLowerCase().includes(term))
    );
  }, [filteredTerm, notes]);

  return (
    <div className="desktop-shell theme-dark-monolith">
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
            {isLoadingVault && <li className="sidebar-section__hint">Loading vault…</li>}
            {!isLoadingVault && filteredNotes.length === 0 && (
              <li className="sidebar-section__hint">No matches</li>
            )}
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
              placeholder={'Search (tag:, path:, "phrase")'}
              aria-label="Search notes"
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
          <span>Notes: {notes.length}</span>
          <span>Version {version}</span>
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
                    <li key={`${entry.sourceId}-linked`}>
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
                    <li key={`${entry.sourceId}-unlinked`}>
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
                    <li key={`${result.noteId}-search`}>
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

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(<App />);
}
