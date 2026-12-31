![Wafi-React](docs/assets/wafi-react-lockup.svg)

[![typecheck](docs/assets/badge-typecheck.svg)](https://github.com/0xk4rim-Wafi-React/wafi-react/actions/workflows/ci.yml)
[![build](docs/assets/badge-build.svg)](https://github.com/0xk4rim-Wafi-React/wafi-react/actions/workflows/ci.yml)
[![tests](docs/assets/badge-tests.svg)](https://github.com/0xk4rim-Wafi-React/wafi-react/actions/workflows/ci.yml)
[![license](docs/assets/badge-license.svg)](LICENSE)

# Wafi-React

**Declarative DNS firewall with survival allowlist, signed manifests, and zero-downtime deployment.**

> **Iron Dome** Blue Teaming — Perimetric DNS blocking (RPZ), egress IP & edge enforcement, DoH/DoT anti-bypass, dry-run + human validation + TTL-bound rollback.

---

## Architecture

![Iron Dome Architecture](docs/diagrams/01-high-level-architecture.svg)

Wafi-React implements a **defense-in-depth** DNS firewall across four layers:

| Layer | Responsibility | Technology |
|-------|----------------|------------|
| **1. DNS RPZ** | Response Policy Zones — malicious domain blocking (NXDOMAIN), survival allowlist enforcement | BIND / Knot / Unbound |
| **2. Egress IP** | CIDR / GeoIP / nftables — malicious IP ranges, countries, cloud provider blocks | Linux nftables |
| **3. Edge** | Challenge / Lockdown modes, DoH (443) / DoT (853) blocking, JS challenge page | Cloudflare Worker / NGINX / custom |
| **4. Policy Engine** | Source of truth — predefined perimeters, multi-target compilation, signed manifests | Fastify API + PostgreSQL |

**Key guarantees:**
- **Survival allowlist** enforced at Layer 1 (DNS RPZ) — auth, NTP, monitoring, payment domains never blocked
- **TTL-bound deployments** — auto-rollback on expiry
- **Signed manifests (JWS)** — agents verify `/well-known/jwks.json` before applying
- **Instant rollback** — WebAuthn + typed keyword "ROLLBACK" → revert to N-1 in seconds

---

## Workflow Opérationnel

![Workflow Opérationnel](docs/diagrams/02-deployment-pipeline.svg)

```
DRAFT → PLAN_FIGE → CANARY → ACTIVE
                ↓
            ROLLED_BACK (WebAuthn + "ROLLBACK")
```

| Étape | Description | Garde |
|-------|-------------|-------|
| **Draft** | Édition politique (YAML/JSON/Console) | — |
| **Dry-run / Plan** | Compilation + diff + validation auto (survival allowlist, TTL, scopes/rules cohérence) | Auto-validation |
| **Human Review** | Approbateur valide le plan via Console UI (diff visuel, métriques estimées) | Approver required |
| **Finalize** | Signature JWS du manifest, création révision immuable | Signed |
| **Canary Deploy** | Déploiement canary (% trafic), métriques temps réel 1Hz, TTL countdown | Metrics OK |
| **Promote Global** | Approbateur promeut → actif global | Approver required |
| **Rollback** | À tout moment : WebAuthn + mot-clé "ROLLBACK" → retour révision N-1 instantané | WebAuthn + keyword |

![Rollback Flow](docs/diagrams/06-rollback-flow.svg)

---

## Concept : Par Périmètre (Predefined Perimeters)

![Par Périmètre](docs/diagrams/03-perimetric-policies.svg)

Une **policy unique** se compile en **artefacts par périmètre** — chaque périmètre a ses règles, son scope, son déploiement :

| Périmètre | Type | Règles typiques | Cible |
|-----------|------|-----------------|-------|
| `site-web-prod` | DNS | RPZ + DoH/DoT block | Bind/Knot, Cloudflare Worker |
| `api-gateway` | IP | CIDR drop + GeoIP | nftables |
| `lab-dmz` | Edge | Challenge + observabilité | Edge JS challenge |
| `workstations-vrf` | VRF | Lockdown + egress strict | nftables + Edge |

![Survival Allowlist](docs/diagrams/05-survival-allowlist.svg)

---

## Compilation Multi-Cibles

![Compilation Multi-Cibles](docs/diagrams/04-fanout-sync.svg)

Une **source unique** (Policy + Allowlist + Scopes + Rules) → **4 artefacts signés** :

| Artefact | Format | Usage |
|----------|--------|-------|
| **RPZ zone file** | BIND/Knot/Unbound | DNS response rewriting |
| **nftables ruleset** | Linux kernel | IP/CIDR/GeoIP egress blocking |
| **Cloudflare Worker** | JS + `wrangler.toml` + `manifest.json` | Edge DoH/DoT block + JS challenge |
| **NGINX config** | `map` blocks + `stream` | TLS termination + RPZ mirror |

Chaque artefact porte un **hash déterministe** et un **manifest JWS signé** — vérification d'intégrité avant application.

---

## Quickstart

```bash
# 1. Install dependencies
pnpm install

# 2. Build all packages
pnpm build

# 3. Typecheck
pnpm typecheck

# 4. Run tests
pnpm test

# 5. Start API (requires PostgreSQL)
cd packages/api && pnpm dev

# 6. Start console (React + Vite)
cd apps/console && pnpm dev

# 7. Run edge agent (requires TENANT_ID, API_KEY)
cd packages/edge && TENANT_ID=xxx API_KEY=xxx pnpm dev
```

**Prérequis** : Node ≥ 20, pnpm ≥ 9, PostgreSQL 15+

---

## Structure du Monorepo

```
wafi-react/
├── apps/
│   └── console/          # React admin console (Dashboard, Policies, Deploy Cockpit, Allowlist, Audit)
├── packages/
│   ├── core/             # @wafi/core — Types, validation, hashing, diff, manifest signing
│   ├── sdk/              # @wafi/sdk — Client SDK (manifest fetch, metrics push, JWS verify)
│   ├── api/              # @wafi/api — Fastify REST API (policies, revisions, allowlist, audit, JWKS)
│   ├── cli/              # @wafi/cli — wafi-ctl CLI (plan, deploy, rollback, status, keys)
│   └── edge/             # @wafi/edge — Edge agent (RPZ sync, DoH/DoT, Edge challenge, metrics, health)
├── docs/
│   ├── assets/           # Badges, logo (badge-typecheck.svg, badge-build.svg, badge-tests.svg, badge-license.svg, wafi-react-lockup.svg)
│   └── diagrams/         # Theme-agnostic architecture diagrams (01-06-*.svg)
├── .github/workflows/    # CI (typecheck, build, test)
└── package.json          # pnpm workspace root
```

---

## Roadmap

- [ ] **Tests d'intégration** : Parité dry-run ↔ apply (RPZ, nftables, Worker, NGINX)
- [ ] **Rollback E2E** : Scénario complet canary → active → TTL expiry → auto-rollback + WebAuthn rollback
- [ ] **Bypass DoH/DoT** : Validation anti-bypass (encrypted DNS blocking, edge challenge effectiveness)
- [ ] **Multi-tenant** : Isolation stricte par tenant, JWKS rotation 24h grace
- [ ] **CLI Completion** : Shell completions (bash, zsh, fish)
- [ ] **Console** : WebAuthn enrollment UI, real-time diff preview, audit export

---

## License

Proprietary — see [LICENSE](LICENSE).

---

## Security

See [SECURITY.md](SECURITY.md) for responsible disclosure.