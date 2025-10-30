# Quickstart

Follow these steps to get Monolith Notes running locally.

## 1. Install prerequisites

1. Install Node.js 20 or newer (use [nvm](https://github.com/nvm-sh/nvm) for convenience).
2. Enable pnpm via Corepack:
   ```bash
   corepack enable
   corepack prepare pnpm@latest --activate
   ```

## 2. Install workspace dependencies

```bash
pnpm install
```

## 3. Launch the desktop app

```bash
pnpm --filter desktop-app dev
```

Optional: point the app at your own vault before launching.

```bash
export MONOLITH_VAULT_PATH=/absolute/path/to/your/vault
```

## 4. Launch the web client

```bash
pnpm --filter web-app dev
# open http://localhost:3000
```

## 5. Run unit tests (editor package)

```bash
pnpm --filter @monolith/editor test
```

For a deeper explanation of the architecture and workflows, read the updated [README](../README.md) and [ARCHITECTURE](ARCHITECTURE.md) guides.
