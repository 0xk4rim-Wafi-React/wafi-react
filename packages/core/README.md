# @wafi/core

Core domain types, validation logic, and compilation primitives for Wafi-React.

## Responsibilities

- **Domain types** - Branded TypeScript types (`TenantId`, `PolicyId`, `RevisionId`, `UserId`, `ScopeName`, etc.)
- **Zod schemas** - Runtime validation for all entities (Policy, Revision, AllowlistEntry, User, RollbackRequest, Manifest, etc.)
- **Survival allowlist validation** - Enforce 4 critical types (dns, ntp, monitoring, payment) with expiry handling
- **TTL validation** - Bounds enforcement (300s–86400s, integer)
- **Policy validation** - Cross-rule/scope/allowlist consistency (RPZ needs DNS scope, CIDR needs IP scope, challenge/lockdown needs Edge scope)
- **Rollback validation** - RBAC (approver/admin), WebAuthn credential check, keyword "ROLLBACK", target ≠ current
- **Diff & Hashing** - Deterministic policy diff, SHA-256 hashing for rules/scopes/allowlist
- **State machine** - Deployment lifecycle (DRAFT → PLAN_FIGE → CANARY → ACTIVE → ROLLED_BACK) with guards
- **Manifest (JWS)** - Payload structure, signing, verification helpers
- **Compilation IR** - Intermediate representation for multi-target compilation (RPZ, nftables, Cloudflare Worker, NGINX)

## Key Modules

| Module | Purpose |
|--------|---------|
| `types.ts` | All branded types, enums, Zod schemas |
| `validation.ts` | Business validation (survival allowlist, TTL, policy, rollback) |
| `state-machine.ts` | Deployment state transitions + guards |
| `diff.ts` | Policy diffing, deterministic hashing |
| `compiler/` | IR + target compilers (RPZ, nftables, Worker, NGINX) |

## Development

```bash
# From repo root
pnpm install

# Build (ESM + CJS)
cd packages/core && pnpm build

# Typecheck
pnpm typecheck

# Run tests (107 tests)
pnpm test
```

## Build Output

```
dist/
├── index.js           # ESM
├── index.d.ts         # Types
├── index.cjs          # CommonJS
├── validation.js      # Validation module
├── state-machine.js   # State machine module
├── diff.js            # Diff module
├── compiler/          # Compiler modules
└── schemas.d.ts       # Zod schema types
```

## Testing

```bash
# All tests
pnpm test

# Watch mode
pnpm test:watch

# Specific suite
pnpm vitest run tests/validation.test.ts
```

## Versioning

Follows the monorepo version. Published as `@wafi/core` when released.

## Dependencies

- `zod` - Schema validation (runtime + types)
- Zero runtime dependencies beyond zod