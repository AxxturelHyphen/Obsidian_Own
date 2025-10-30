# Monolith Notes Architecture

The Monolith suite is a pnpm workspace that delivers a local-first Markdown vault on desktop (Electron) and web (Next.js). The shared packages encapsulate editor behavior, Markdown parsing/rendering, filesystem access, and indexing so features stay in parity across shells.

## Monorepo layout

| Path | Purpose |
| ---- | ------- |
| `apps/desktop` | Electron main process + React renderer. Handles vault IPC, file watching, and window chrome. |
| `apps/web` | Next.js 14 PWA. Server routes reuse the same filesystem + indexing layers to load/save vaults. |
| `packages/editor` | CodeMirror 6 configuration, mode toolbar, preview rendering, frontmatter panel components, and Vitest suites. |
| `packages/markdown` | Unified pipeline (remark/rehype) with CommonMark + GFM + math + callouts + wikilinks + embeds. |
| `packages/parser` | Markdown -> metadata extractor (frontmatter, tags, aliases, headings, wikilinks). |
| `packages/indexer` | In-memory inverted index powering full-text search, tag/path/property filters, backlinks, and unlinked mentions. |
| `packages/fs` | Local filesystem adapter (fast-glob + chokidar) with atomic writes and optional watchers. |
| `docs/seed_vault` | Demo vault (30+ Markdown notes + canvases) used in both shells.

## Desktop architecture

- **Main process (`src/main.ts`)**
  - Computes the default vault path (`docs/seed_vault`) or honours `MONOLITH_VAULT_PATH`.
  - Loads notes through `@monolith/fs`, parses them with `@monolith/parser`, and indexes them with `@monolith/indexer`.
  - Exposes IPC handlers for vault load/save/search/backlinks and broadcasts `vault:refresh` events when chokidar detects changes.

- **Preload (`src/preload.ts`)**
  - Bridges type-safe APIs (`window.monolith.vault.*`) into the renderer while keeping context isolation enabled.
  - Emits refresh events to any listeners when the main process reindexes the vault.

- **Renderer (`src/renderer/main.tsx`)**
  - React SPA using `@monolith/editor`.
  - Left sidebar lists vault notes (with client-side filtering). Center hosts the CM6 editor with live/source/reading toggle. Right sidebar tabs expose Properties, Backlinks (linked/unlinked), and Search results.
  - Save button persists changes via IPC; watchers reload metadata automatically.

## Web architecture

- **API Route (`app/api/vault/route.ts`)**
  - Runs on the Node server, reusing `@monolith/fs` + `@monolith/indexer` to serve/update the same vault as the desktop build.
  - `GET /api/vault` streams the current vault snapshot; `POST /api/vault` writes updates and returns the refreshed metadata.

- **Client (`app/page.tsx`)**
  - Client component mirrors the desktop layout.
  - Instantiates a `VaultIndexer` in the browser to power backlinks/unlinked mentions/search without round-trips.
  - Stores edits locally, syncs via the API route when saving, and refreshes the in-memory index.

- **Styling**
  - Shares Monolith theme tokens with the desktop CSS for visual parity.

## Shared packages interplay

1. `packages/fs` reads `.md` files, returning raw content and normalized vault-relative paths. `watchVault` is lazily loaded so web builds avoid bundling `fsevents`.
2. `packages/parser` converts each file into a `ParsedNote` detailing frontmatter, headings, tags, aliases, and wikilinks.
3. `packages/indexer` consumes the `ParsedNote` array to build:
   - Backlink adjacency lists (inbound references).
   - Unlinked mention candidates (title/alias string matches without wikilinks).
   - Metadata indices for tags, paths, and frontmatter properties.
   - A lightweight full-text search with DSL (`tag:`, `path:`, `has:`, quoted phrases).
4. `packages/editor` renders the Markdown doc with CM6, delegates preview rendering to `packages/markdown`, and exposes the frontmatter editor.

## Seed vault

The demo vault (`docs/seed_vault`):

- 30+ Markdown notes spanning daily notes, guides, projects, snippets, and references.
- JSON canvas files to exercise embed handling.
- YAML frontmatter fields (tags, status, aliases) so the properties panel/test suite can exercise editing flows.
- Organic network of wikilinks ensuring backlinks/unlinked mentions have data to display.

Use this vault to validate new features before wiring custom data sources.
