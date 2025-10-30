# Theme Guide

Monolith ships with two first-party themes and a snippet system that mirrors Obsidian's customization model while keeping an original aesthetic.

## Core themes

| Theme | Entry point | Notes |
| ----- | ----------- | ----- |
| **Dark Monolith** | Default in both shells. | Cosmic gradient, indigo accent (`#7AA2F7`), rounded panels, subtle glow. |
| **Light Monolith** | `snippets/light-monolith.css` (toggle via settings in upcoming release). | Paper-white panels, navy typography, soft accent lines. |

Both themes expose CSS custom properties (see `apps/desktop/src/renderer/styles.css` and `apps/web/app/globals.css`) so plugins and snippets can hook into a stable design token set:

```css
:root {
  --bg: #0F1115;
  --panel: #151821;
  --panel-border: #1F2331;
  --text: #E6E7EA;
  --muted: #8B90A0;
  --accent: #7AA2F7;
  --radius-sm: 8px;
  --radius-md: 12px;
}
```

## Snippets

Store reusable CSS fragments under `snippets/`. The seed vault surfaces them in `Snippets/Library.md` to showcase how they render.

Example (`snippets/Panel Glow.md`):

```css
.monolith-panel {
  box-shadow: 0 8px 24px rgba(15, 17, 21, 0.4);
}
```

To activate a snippet in the desktop build today, drop the CSS into `docs/seed_vault/.monolith/snippets/*.css` (create the folder if needed) and reload. A dedicated theme/snippet settings UI is planned for the next milestone.

## Extending themes programmatically

- Use the `theme-dark-monolith` / `theme-light-monolith` classes on high-level containers to scope overrides.
- Editor-specific overrides can target CodeMirror classes (e.g. `.cm-scroller`, `.cm-content`, `.cm-wikilink`).
- Web and desktop share the same token names, so cross-platform snippets just work.

## Roadmap

- Theme settings UI with live preview + snippet toggles.
- User theme packs (drop a folder into `.monolith/themes` and select from the UI).
- Accessibility presets (high contrast, dyslexia-friendly font stacks).
