# @wafi/sdk

Client SDK for Wafi-React edge agents and integrations.

## Responsibilities

- **Manifest fetch** - Retrieve signed JWS manifests from control plane
- **JWS verification** - Verify manifest signatures via JWKS (`/well-known/jwks.json`)
- **Metrics push** - Stream 1Hz metrics to API (SSE/HTTP)
- **Allowlist cache** - Fast-path survival allowlist lookup (domain/CIDR/exact)
- **Challenge verification** - Verify edge challenge tokens (PoW, CAPTCHA)

## Exports

```ts
import {
  fetchManifest,
  verifyManifest,
  pushMetrics,
  checkAllowlist,
  verifyChallengeToken,
  createJWKSClient,
} from '@wafi/sdk';
```

## Development

```bash
# From repo root
pnpm install

# Build (ESM + CJS)
cd packages/sdk && pnpm build

# Typecheck
pnpm typecheck

# Run tests
pnpm test
```

## Build Output

```
dist/
├── index.js          # ESM
├── index.d.ts        # Types
├── index.cjs         # CommonJS (for Node consumers)
└── index.cts.d.ts    # CJS types
```

## Versioning

Follows the monorepo version (`0.0.0` in development). Published as `@wafi/sdk` when released.