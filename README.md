# Monolith Notes

Monolith Notes is a local-first knowledge base that mirrors Obsidian's workflows while shipping an original Monolith theme. The desktop Electron build and the web PWA both now load a real Markdown vault, render notes through our shared CodeMirror 6 editor, and expose backlinks, unlinked mentions, and search powered by the new indexing pipeline.

## Feature snapshot

- Automatic vault loading (default seed vault or `MONOLITH_VAULT_PATH`) with live file watching on desktop.
- Shared editor package with source/live/reading modes, frontmatter editing, callouts, math, Mermaid, and wikilinks.
- Backlink + unlinked mention panels, instant search DSL (`tag:`, `path:`, quoted phrases).
- Next.js web client that mirrors the desktop layout and persists edits via API routes.
- Rich Monolith themes plus snippet support and a 30+ note demo vault that exercises templates, callouts, canvases, and metadata.

## Repository layout

```
apps/desktop       # Electron shell (main process + React renderer)
apps/web           # Next.js 14 App Router PWA
packages/editor    # Shared CM6 editor + frontmatter UI helpers
packages/markdown  # Markdown -> HTML pipeline with callouts & wikilinks
packages/parser    # Markdown metadata and link extractor
packages/indexer   # Full-text + metadata index, backlinks, unlinked mentions
packages/fs        # Local filesystem loader/saver with chokidar watch hooks
docs/              # Guides, architecture notes, legal docs
docs/seed_vault    # Sample Monolith vault (30+ Markdown notes + canvases)
snippets/          # CSS snippet examples consumed by the theme system
```

## Prerequisites (step-by-step)

1. **Install Node.js 20+**
   - Recommended: install [nvm](https://github.com/nvm-sh/nvm) then run:
     ```bash
     nvm install 20
     nvm use 20
     ```
   - Alternatively download the LTS installer from [nodejs.org](https://nodejs.org).
2. **Enable pnpm via Corepack** (ships with modern Node versions):
   ```bash
   corepack enable
   corepack prepare pnpm@latest --activate
   ```
   If `corepack` is unavailable, install pnpm manually: `npm install -g pnpm`.
3. **Clone the repo & install workspaces**
   ```bash
   git clone <your-fork-or-clone-url> monolith-notes
   cd monolith-notes
   pnpm install
   ```

## Daily workflows

### Desktop app (Electron)

1. Optionally point the app at a different vault:
   ```bash
   export MONOLITH_VAULT_PATH=/absolute/path/to/your/vault
   ```
2. Start the desktop shell in development mode:
   ```bash
   pnpm --filter desktop-app dev
   ```
3. The window loads the seed vault by default. The left sidebar lists files, the editor supports live preview/source/reading, and the right sidebar hosts properties/backlinks/search.
4. File changes on disk are detected via chokidar; the renderer reloads metadata automatically.

To produce a production build run:
```bash
pnpm --filter desktop-app build
pnpm --filter desktop-app package   # placeholder packaging command
```

### Web app (Next.js PWA)

1. Launch the dev server:
   ```bash
   pnpm --filter web-app dev
   ```
2. Navigate to `http://localhost:3000`. The UI mirrors the desktop layout, loading the same seed vault via the `/api/vault` route. Edits are persisted back to disk when running locally.

For a production build:
```bash
pnpm --filter web-app build
pnpm --filter web-app start
```

### Testing & linting

- Run editor unit tests (Vitest + Testing Library):
  ```bash
  pnpm --filter @monolith/editor test
  ```
- Build all workspaces:
  ```bash
  pnpm build
  ```
- Additional suites (Playwright, ESLint) will live under the existing workspace scripts once expanded.

## Working with the vault

- The bundled demo vault (`docs/seed_vault`) includes 30+ Markdown notes referencing canvases, callouts, daily notes, and snippets. It is safe to edit; git will track changes.
- Desktop hot-watches `.md` files. Rename or create notes on disk and they appear instantly.
- To point the app at your own vault either set `MONOLITH_VAULT_PATH` (desktop) or edit `apps/web/app/api/vault/route.ts` to change the server-side path.

## Searching & backlinks

- Use the header search box to query with:
  - Plain terms (`canvas`)
  - Quoted phrases (`"local first"`)
  - `tag:` filters (`tag:project/search`)
  - `path:` filters (`path:Daily/2024`)
  - `has:` property filters (`has:status`)
- The Backlinks tab lists inbound wikilinks; Unlinked mentions show raw text matches that are not yet linked.

## Known limitations

- Graph view, canvas UI, plugin sandbox, and sync adapters are still on the roadmap.
- The desktop save flow is explicit (press **Save**). Auto-save and conflict resolution will land with the sync effort.
- The web API writes back to the local filesystem during development. In a hosted environment, point the API at a server-side vault location or swap in the File System Access API.

Track upcoming milestones inside the vault itself under `Projects/Roadmap.md` and `Projects/Search Refactor.md`.
