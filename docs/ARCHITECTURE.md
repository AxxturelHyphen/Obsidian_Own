# Monolith Notes Architecture (Scaffold)

This repository is an initial scaffold for a local-first knowledge base inspired by Obsidian workflows.

## Monorepo Layout

- `apps/desktop`: Electron shell that will host the core experience.
- `apps/web`: Next.js PWA stub.
- `packages/*`: Shared packages that will gradually implement vault, editor, search, graph, and plugin functionality.

## Build System

- pnpm workspaces coordinate dependency installation.
- TypeScript strict mode is configured via `tsconfig.base.json`.

## Next Steps

- Flesh out shared packages with concrete implementations.
- Add Vitest unit suites and Playwright-based e2e coverage.
- Integrate packaging and CI workflows.
