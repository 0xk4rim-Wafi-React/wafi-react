<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/wafi-react-lockup.svg">
    <img src="docs/assets/wafi-react-lockup.svg" alt="Wafi-React" width="320" style="pointer-events:none;user-select:none;">
  </picture>
</p>

<p align="center">
  <img src="https://img.shields.io/github/actions/workflow/status/0xk4rim-Wafi-React/wafi-react/ci.yml?branch=main&label=CI&logo=githubactions&style=flat-square" alt="CI Status">
  <img src="https://img.shields.io/github/license/0xk4rim-Wafi-React/wafi-react?style=flat-square&color=2ea44f" alt="License">
  <img src="https://img.shields.io/github/v/release/0xk4rim-Wafi-React/wafi-react?include_prereleases&style=flat-square&label=release&logo=github" alt="Release">
  <img src="https://img.shields.io/github/last-commit/0xk4rim-Wafi-React/wafi-react?style=flat-square&logo=git" alt="Last Commit">
  <img src="https://img.shields.io/github/issues/0xk4rim-Wafi-React/wafi-react?style=flat-square&logo=github" alt="Issues">
  <img src="https://img.shields.io/github/issues-pr/0xk4rim-Wafi-React/wafi-react?style=flat-square&logo=github" alt="Pull Requests">
  <img src="https://img.shields.io/github/stars/0xk4rim-Wafi-React/wafi-react?style=flat-square&logo=github" alt="Stars">
  <img src="https://img.shields.io/github/forks/0xk4rim-Wafi-React/wafi-react?style=flat-square&logo=github" alt="Forks">
  <br>
  <img src="https://img.shields.io/badge/node-%3E%3D20-339933?style=flat-square&logo=node.js" alt="Node.js">
  <img src="https://img.shields.io/badge/pnpm-%3E%3D9-f69220?style=flat-square&logo=pnpm" alt="pnpm">
  <img src="https://img.shields.io/badge/typescript-5.5-3178c6?style=flat-square&logo=typescript" alt="TypeScript">
  <img src="https://img.shields.io/badge/fastify-4.x-000000?style=flat-square&logo=fastify" alt="Fastify">
  <img src="https://img.shields.io/badge/react-18-61dafb?style=flat-square&logo=react" alt="React">
  <img src="https://img.shields.io/badge/tested%20with-vitest-6e9c13?style=flat-square&logo=vitest" alt="Vitest">
  <img src="https://img.shields.io/badge/validated%20with-zod-3e67b1?style=flat-square&logo=zod" alt="Zod">
  <br>
  <img src="https://img.shields.io/badge/security-policy-ff4444?style=flat-square&logo=github" alt="Security Policy">
  <img src="https://img.shields.io/badge/PRs-welcome-brightgreen?style=flat-square&logo=github" alt="PRs Welcome">
  <img src="https://img.shields.io/badge/discussions-open-blue?style=flat-square&logo=github" alt="Discussions">
  <br>
  <img src="https://img.shields.io/badge/fastify-4.x-000000?style=flat-square&logo=fastify" alt="Fastify">
  <img src="https://img.shields.io/badge/react-18-61dafb?style=flat-square&logo=react" alt="React">
  <img src="https://img.shields.io/badge/tested%20with-vitest-6e9c13?style=flat-square&logo=vitest" alt="Vitest">
  <img src="https://img.shields.io/badge/validated%20with-zod-3e67b1?style=flat-square&logo=zod" alt="Zod">
  <br>
  <img src="https://img.shields.io/badge/security-policy-ff4444?style=flat-square&logo=github" alt="Security Policy">
  <img src="https://img.shields.io/badge/PRs-welcome-brightgreen?style=flat-square&logo=github" alt="PRs Welcome">
  <img src="https://img.shields.io/badge/discussions-open-blue?style=flat-square&logo=github" alt="Discussions">
</p>

<h1 align="center">Wafi-React <img src="docs/assets/wafi-react-blue-teaming-logo-transparent.png" alt="Blue Teaming" width="100" align="right" style="pointer-events:none;user-select:none;"></h1>

<p align="center">
  <strong>Declarative DNS firewall with survival allowlist, signed JWS manifests &amp; zero-downtime deployment.</strong>
  <br>
  <em>Iron Dome</em> Blue Teaming - Perimetric DNS blocking (RPZ), egress IP &amp; edge enforcement, DoH/DoT anti-bypass, dry-run + human validation + TTL-bound rollback.
</p>

## Visual Overview

|  |  |
|---|---|
| <img src="assets/readme/v1/hero-banner.svg" alt="WAFI Platform - Red/Blue/Purple Team unified security operations" style="pointer-events:none;user-select:none;"> | **WAFI Platform** - Red/Blue/Purple Team unified security operations |
| <img src="assets/readme/v1/architecture-overview.svg" alt="System Architecture - C4 Level 2 view" style="pointer-events:none;user-select:none;"> | **System Architecture** - C4 Level 2 view (API, Workers, DB, Queue, Cache, Proxy, externals) |
| <img src="assets/readme/v1/threat-model.svg" alt="Threat Model - STRIDE x MITRE matrix with controls & residual risk" style="pointer-events:none;user-select:none;"> | **Threat Model** - STRIDE x MITRE matrix with controls & residual risk |

## Vue d'ensemble

|  |  |
|---|---|
| **Type** | DNS Firewall / Policy Engine / Edge Enforcement |
| **Architecture** | 4-layer defense-in-depth (RPZ / Egress IP / Edge / Policy Engine) |
| **Deployment** | TTL-bound, signed manifests (JWS), canary / active / auto-rollback |
| **Rollback** | WebAuthn + typed keyword ROLLBACK (instant, N-1) |
| **Survival Allowlist** | DNS, NTP, Monitoring, Payment, Control, Infra - never blocked |
| **Multi-target** | RPZ zone, nftables, Cloudflare Worker, NGINX config |
| **Stack** | Node 20+, TypeScript, Fastify, React, PostgreSQL, pnpm workspace |

## Architecture - Iron Dome (4 Layers)

|  |  |
|---|---|
| <img src="docs/diagrams/01-high-level-architecture.svg" alt="Iron Dome Architecture - 4-layer defense" style="pointer-events:none;user-select:none;"> | <img src="assets/readme/v1/architecture-overview.svg" alt="WAFI Architecture Overview - C4 platform architecture" style="pointer-events:none;user-select:none;"> |

*Left: Iron Dome 4-layer defense. Right: WAFI platform C4 architecture.*

| Layer | Responsibility | Technology | Key Feature |
|-------|----------------|------------|-------------|
| **1. DNS RPZ** | Response Policy Zones - malicious domain blocking (NXDOMAIN), survival allowlist enforcement | BIND / Knot / Unbound | `CNAME .` for NXDOMAIN, `CNAME drop.invalid.` for drop |
| **2. Egress IP** | CIDR / GeoIP / nftables - malicious IP ranges, countries, cloud provider blocks | Linux nftables | Kernel-level egress filtering |
| **3. Edge** | Challenge / Lockdown modes, DoH (443) / DoT (853) blocking, JS challenge page | Cloudflare Worker / NGINX / custom | Anti-bypass encrypted DNS |
| **4. Policy Engine** | Source of truth - predefined perimeters, multi-target compilation, signed manifests | Fastify API + PostgreSQL | Deterministic IR - 4 artifacts |

**Key guarantees:**
- Survival allowlist enforced at Layer 1 - critical infra never blocked
- TTL-bound deployments - auto-rollback on expiry
- Signed manifests (JWS Ed25519) - agents verify /well-known/jwks.json before applying
- Instant rollback - WebAuthn + typed keyword ROLLBACK - revert to N-1 in seconds

## Workflow Operationnel - Zero-Downtime Pipeline

|  |  |
|---|---|
| <img src="docs/diagrams/02-deployment-pipeline.svg" alt="Deployment Pipeline - operational pipeline" style="pointer-events:none;user-select:none;"> | <img src="assets/readme/v1/ci-cd-pipeline.svg" alt="CI/CD Pipeline - secure pipeline with security gates" style="pointer-events:none;user-select:none;"> |

*Left: Operational deployment pipeline. Right: Secure CI/CD pipeline with security gates.*

```mermaid
stateDiagram-v2
    [*] --> DRAFT: create policy
    DRAFT --> PLAN_FIGE: dry-run + diff
    PLAN_FIGE --> CANARY: approver validate
    CANARY --> ACTIVE: metrics OK + approver promote
    ACTIVE --> ROLLED_BACK: TTL expiry OR WebAuthn + ROLLBACK
    ROLLED_BACK --> ACTIVE: new deployment
    CANARY --> ROLLED_BACK: metrics fail
    PLAN_FIGE --> DRAFT: revision needed
```

| Etape | Description | Garde | Artefact |
|-------|-------------|-------|----------|
| **DRAFT** | Edition politique (YAML/JSON/Console UI) | - | Policy draft |
| **PLAN_FIGE** | Compilation + diff + validation auto (survival allowlist, TTL, scopes/rules coherence) | Auto-validation | Signed manifest (JWS) |
| **CANARY** | Deploiement canary (% trafic), metriques temps reel 1Hz, TTL countdown | Metrics OK | Manifest + metrics |
| **ACTIVE** | Approbateur promouvt - enforcement global | Approver required | Active revision |
| **ROLLED_BACK** | WebAuthn + mot-cle ROLLBACK - retour revision N-1 instantane | WebAuthn + keyword | Previous revision |

<img src="docs/diagrams/06-rollback-flow.svg" alt="Rollback Flow - instant rollback mechanism" style="pointer-events:none;user-select:none;">

## Concept : Par Perimetre (Predefined Perimeters)

|  |  |
|---|---|
| <img src="docs/diagrams/03-perimetric-policies.svg" alt="Perimetric Policies - policy compilation" style="pointer-events:none;user-select:none;"> | <img src="assets/readme/v1/compliance-framework.svg" alt="Compliance Framework - frameworks mapping" style="pointer-events:none;user-select:none;"> |

*Left: Perimetric policy compilation. Right: Compliance frameworks mapping (ISO 27001, SOC 2, NIS2, GDPR, PCI-DSS, FedRAMP).*

Une **policy unique** se compile en **artefacts par perimetre** - chaque perimetre a ses regles, son scope, son deploiement :

| Perimetre | Type | Regles typiques | Cible de deploiement |
|-----------|------|-----------------|---------------------|
| `site-web-prod` | DNS | RPZ + DoH/DoT block | Bind/Knot, Cloudflare Worker |
| `api-gateway` | IP | CIDR drop + GeoIP | nftables |
| `lab-dmz` | Edge | Challenge + observabilite | Edge JS challenge |
| `workstations-vrf` | VRF | Lockdown + egress strict | nftables + Edge |

<img src="docs/diagrams/05-survival-allowlist.svg" alt="Survival Allowlist - 6 critical types never blocked" style="pointer-events:none;user-select:none;">

**6 types critiques** (jamais bloques) :
- DNS - resolveurs, racines
- NTP - synchronisation temps
- MONITORING - metriques, logs, health
- PAYMENT - facturation, transactions
- CONTROL - API, management
- INFRA - cloud, DNS, VPN

## Compilation Multi-Cibles - Fanout & Sync

|  |  |
|---|---|
| <img src="docs/diagrams/04-fanout-sync.svg" alt="Fanout Sync - multi-target compilation fanout" style="pointer-events:none;user-select:none;"> | <img src="assets/readme/v1/secrets-management.svg" alt="Secrets Management - Vault, rotation, audit, break-glass" style="pointer-events:none;user-select:none;"> |

*Left: Multi-target compilation fanout. Right: Secrets management (Vault, rotation, audit, break-glass).*

Une **source unique** (Policy + Allowlist + Scopes + Rules) - **4 artefacts signes** :

| Artefact | Format | Usage | Edge Agent |
|----------|--------|-------|------------|
| **RPZ zone file** | BIND/Knot/Unbound | DNS response rewriting (NXDOMAIN/drop) | RPZ agent |
| **nftables ruleset** | Linux kernel | IP/CIDR/GeoIP egress blocking | IP agent |
| **Cloudflare Worker** | JS + `wrangler.toml` + `manifest.json` | Edge DoH/DoT block + JS challenge | DoH/DoT agent |
| **NGINX config** | `map` blocks + `stream` | TLS termination + RPZ mirror | TLS agent |

Chaque artefact porte un **hash deterministe (SHA-256)** et un **manifest JWS signe** - verification d'integrite avant application.

## Quickstart (developpement local)

**Prerequis** : Node (voir `.nvmrc`), pnpm 9+, PostgreSQL 15+ ou Docker.

```bash
git clone https://github.com/0xk4rim-Wafi-React/wafi-react.git
cd wafi-react
pnpm install --frozen-lockfile

# 1. Variables locales, jamais commitees
./scripts/setup-env.sh

# 2. Base de donnees
docker compose up -d --wait db
pnpm db:push
pnpm db:seed

# 3. Verification
pnpm build
pnpm typecheck
pnpm test

# 4. Services
pnpm dev:api       # http://localhost:3000, health /healthz, JWKS /.well-known/jwks.json
pnpm dev:console   # http://localhost:5173
```

Connexion : `admin@demo.local` / `admin123`.
Les comptes operator, approver et viewer sont aussi seedes avec le meme mot de passe.

Sans Docker, creer un role et une base PostgreSQL 15+ equivalents et conserver la meme `DATABASE_URL` dans `packages/api/.env`.

Agent edge, optionnel :

```bash
cd packages/edge
TENANT_ID=00000000-0000-0000-0000-000000000001 \
API_KEY=wafi_live_<tenant-uuid> \
API_URL=http://localhost:3000 pnpm dev
# API_KEY format: wafi_live_ followed by the tenant UUID
# health: http://localhost:9090/healthz
```

Notes :
- `.env` vit dans `packages/api/.env`, genere par le script et ignore par git.
- `/docs` n'est pas expose dans cette version.
- La telemetrie du cockpit attend un flux edge. Sans agent, les courbes restent en attente.

## Red / Blue / Purple Team Visuals

| Asset | Description |
|-------|-------------|
| <img src="assets/readme/v1/red-team-flow.svg" alt="Red Team Flow - Kill Chain" style="pointer-events:none;user-select:none;"> | **Kill Chain** - Recon / Weaponization / Delivery / Exploitation / Installation / C2 / Actions |
| <img src="assets/readme/v1/blue-team-detection.svg" alt="Blue Team Detection - Detection & Response" style="pointer-events:none;user-select:none;"> | **Detection & Response** - Collect / Enrich / Detect / Triage / Investigate / Respond / Recover |
| <img src="assets/readme/v1/purple-team-loop.svg" alt="Purple Team Loop - Purple Loop" style="pointer-events:none;user-select:none;"> | **Purple Loop** - Shared Intel / Red TTPs / Blue Detections / Emulation-Validation-Hardening |
| <img src="assets/readme/v1/mitre-mapping.svg" alt="MITRE Mapping - ATT&CK matrix coverage" style="pointer-events:none;user-select:none;"> | **MITRE ATT&CK** - Enterprise matrix coverage (covered / partial / gap) |
| <img src="assets/readme/v1/observability-stack.svg" alt="Observability Stack - 4 pillars" style="pointer-events:none;user-select:none;"> | **Observability** - Metrics/Logs/Traces/Profiles / Grafana / Alerting / On-call |
| <img src="assets/readme/v1/incident-response.svg" alt="Incident Response - IR Runbook" style="pointer-events:none;user-select:none;"> | **IR Runbook** - Prep / Detect / Contain / Eradicate / Recover / Lessons |
| <img src="assets/readme/v1/developer-workflow.svg" alt="Developer Workflow - Secure SDLC" style="pointer-events:none;user-select:none;"> | **Secure SDLC** - Plan / Code / Review / Test / Secure / Deploy / Monitor / Learn |
| <img src="assets/readme/v1/metrics-dashboard.svg" alt="Metrics Dashboard - KPIs" style="pointer-events:none;user-select:none;"> | **KPIs** - MTTR, MTTD, Coverage, Risk Score |
| <img src="assets/readme/v1/contributors-graph.svg" alt="Contributors Graph - Community" style="pointer-events:none;user-select:none;"> | **Community** - Force-directed contributor graph by role |
| <img src="assets/readme/v1/roadmap-timeline.svg" alt="Roadmap Timeline - Now/Next/Later" style="pointer-events:none;user-select:none;"> | **Roadmap** - Now / Next / Later with versioned milestones |
| <img src="assets/readme/v1/faq-illustration.svg" alt="FAQ - Developer-friendly illustration" style="pointer-events:none;user-select:none;"> | **Support** - Developer-friendly FAQ illustration |

## Monorepo Structure

```
wafi-react/
├── apps/
│   └── console/          # React admin console (Dashboard, Policies, Deploy Cockpit, Allowlist, Audit)
├── packages/
│   ├── core/             # @wafi/core - Types, validation, hashing, diff, manifest signing
│   ├── sdk/              # @wafi/sdk - Client SDK (manifest fetch, metrics push, JWS verify)
│   ├── api/              # @wafi/api - Fastify REST API (policies, revisions, allowlist, audit, JWKS)
│   ├── cli/              # @wafi/cli - wafi-ctl CLI (plan, deploy, rollback, status, keys)
│   └── edge/             # @wafi/edge - Edge agent (RPZ sync, DoH/DoT, Edge challenge, metrics, health)
├── docs/
│   ├── assets/           # Logo, badges
│   └── diagrams/         # Theme-agnostic architecture diagrams (01-06-*.svg)
├── .github/workflows/    # CI (typecheck, build, test)
└── package.json          # pnpm workspace root
```

## Project Stats

| Metric | Value |
|--------|-------|
| **Packages** | 5 (core, sdk, api, cli, edge) |
| **Tests** | 122 passing (core: 107, api: 8, edge: 7) |
| **TypeScript** | Strict mode, zero `any` |
| **CI** | GitHub Actions (typecheck + build + test) |
| **License** | Proprietary |

## Roadmap

- [ ] **Integration tests** : Parite dry-run / apply (RPZ, nftables, Worker, NGINX)
- [ ] **Rollback E2E** : Scenario complet canary / active / TTL expiry / auto-rollback + WebAuthn rollback
- [ ] **DoH/DoT bypass validation** : Anti-bypass (encrypted DNS blocking, edge challenge effectiveness)
- [ ] **Multi-tenant** : Isolation stricte par tenant, JWKS rotation 24h grace
- [ ] **CLI Completion** : Shell completions (bash, zsh, fish)
- [ ] **Console** : WebAuthn enrollment UI, real-time diff preview, audit export

## Security

See [SECURITY.md](SECURITY.md) for responsible disclosure policy.

**Security highlights:**
- Signed manifests (JWS Ed25519) - agents verify via JWKS
- WebAuthn rollback - double confirmation (hardware credential + typed keyword)
- Survival allowlist - critical infra domains never blocked
- RBAC - `viewer` / `operator` / `approver` / `admin`
- Immutable audit log - all state-changing actions recorded
- Key rotation - 24h grace period, automatic JWKS update

## License

<img src="assets/readme/v1/license-badge.svg" alt="License - Proprietary" style="pointer-events:none;user-select:none;">

Proprietary - see [LICENSE](LICENSE).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for branch conventions, PR requirements, commit format, and code quality gates.

<p align="center">
  <sub>Built with care for Blue Teams running <strong>Iron Dome</strong> DNS architectures.</sub>
  <br>
  <sub>Star this repo if you find it useful!</sub>
</p>