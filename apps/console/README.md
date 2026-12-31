# Wafi-Console

React + Vite admin console for Wafi-React.

## Pages

| Route | Description |
|-------|-------------|
| `/dashboard` | Overview, policy summary, system health |
| `/policies` | List/create/delete policies |
| `/policies/:id` | Policy detail (scopes, rules, allowlist, revisions) |
| `/policies/:id/deploy` | Deploy cockpit (TTL countdown, sparklines, WebAuthn rollback) |
| `/allowlist` | Survival allowlist management (CRUD, Git sync) |
| `/audit` | Immutable audit log with pagination |
| `/settings` | JWKS, integrations, tenant config |

## Tech Stack

- React 18 + TypeScript
- Vite 5
- React Router 6
- Tailwind-like CSS (custom properties, no framework)
- Vitest for unit tests

## Development

```bash
# From repo root
pnpm install

# Dev server (proxies /api to localhost:3000)
cd apps/console && pnpm dev

# Typecheck
pnpm typecheck

# Build for production
pnpm build

# Run tests
pnpm test
```

## Environment

| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_API_BASE` | `/api/v1` | API base path (proxied in dev) |

## Build Output

`dist/` - static assets ready for any static hosting (nginx, Cloudflare Pages, Vercel, etc.)