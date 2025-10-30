# Plugin API Preview

The plugin sandbox is scheduled for the next milestone. This document captures the target API so plugin authors can line up implementations while the runtime hardening is underway.

## Runtime goals

- **Isolation**: plugins run inside a dedicated sandbox (Electron `contextIsolation` + web `MessagePort`) with a declarative capability manifest.
- **Reactivity hooks**: plugins react to vault changes, metadata updates, and workspace layout events without polling.
- **Shared editor surface**: plugins can add CodeMirror extensions via `registerEditorExtension`, leveraging the same CM6 instance used in the core UI (`@monolith/editor`).

## Planned surface (v0)

| Namespace | Highlights |
| --------- | ---------- |
| `app` | `getVersion`, `openUrl`, lifecycle events. |
| `vault` | `read`, `write`, `rename`, `delete`, `on('create'|'modify'|'delete')`, metadata access. |
| `workspace` | `openFile`, `splitPane`, observe layout changes, register custom views/panels. |
| `commands` | `registerCommand({ id, name, hotkeys, run })`, command palette integration. |
| `keymap` | Custom hotkeys + conflict resolution. |
| `statusBar` | `addStatusBarItem(component)` with dispose handles. |
| `ribbon` | `addRibbonAction(iconId, tooltip, onClick)`. |
| `settings` | `addSettingTab({ id, name, render })` with React render targets. |
| `metadata` | Post processors that can augment rendered Markdown (callouts, custom embeds). |

## Typings

- Types will ship from `@monolith/plugins` once the runtime is scaffolded.
- Example plugins are staged under `plugins/` (Word Count, Daily Note Booster, Dataview-lite) and will be upgraded to the real API when the bridge lands.

## Integration points today

While the sandbox is baking, you can still prototype against the internal packages:

- Extend the editor locally by importing `createMonolithEditorExtensions` and composing additional CM6 extensions.
- Run metadata transforms by consuming `parseMarkdownNote` from `@monolith/parser` and reusing the `VaultIndexer` for search/backlinks experiments.

Expect the plugin runtime to leverage the same data structures to keep third-party extensions consistent with the core experience.
