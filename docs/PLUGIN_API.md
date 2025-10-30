# Plugin API Preview

The plugin runtime is not implemented yet. This document outlines the intended API surface so plugin authors can prepare.

- `registerCommand`
- `registerView`
- `registerEditorExtension`
- `registerPostProcessor`
- `addStatusBarItem`
- `addRibbonAction`
- `addSettingTab`

All functions will be exposed through the `@monolith/plugins` package once the runtime lands.
