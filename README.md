<p align="center">
  <img src="docs/assets/readme/v2/hero.webp" alt="Wafi-React Iron Dome Control Plane" width="100%">
</p>

<p align="center">
  <a href="https://github.com/0xk4rim-Wafi-React/wafi-react/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/0xk4rim-Wafi-React/wafi-react/ci.yml?branch=main&label=CI&logo=githubactions&style=flat-square" alt="CI"></a>
  <img src="https://img.shields.io/badge/license-proprietary-ff4d6d?style=flat-square" alt="License">
  <img src="https://img.shields.io/badge/node-26.15.0-339933?style=flat-square&logo=node.js" alt="Node">
  <img src="https://img.shields.io/badge/pnpm-9.0.0-f69220?style=flat-square&logo=pnpm" alt="pnpm">
  <img src="https://img.shields.io/badge/react-18-61dafb?style=flat-square&logo=react" alt="React">
  <img src="https://img.shields.io/badge/fastify-4-000000?style=flat-square&logo=fastify" alt="Fastify">
  <img src="https://img.shields.io/badge/motion-15-8b5cf6?style=flat-square" alt="Motion">
  <img src="https://img.shields.io/badge/WebGL2-shader-00e5c3?style=flat-square" alt="WebGL2">
  <img src="https://img.shields.io/badge/PostgreSQL-15+-4169e1?style=flat-square&logo=postgresql" alt="PostgreSQL">
</p>

<h1 align="center">Wafi-React</h1>

<p align="center">
  <strong>Declarative DNS firewall with survival allowlist, signed manifests and zero-downtime deployment.</strong><br>
  <em>Iron Dome control plane for blue teams.</em>
</p>

Wafi-React transforme une politique unique en artefacts d'application signés : zones RPZ, règles nftables, worker Cloudflare et configuration NGINX. Chaque artefact porte un hash déterministe et un manifeste JWS Ed25519 vérifiable via JWKS. Le déploiement passe par un canary, un promote global et un rollback borné par TTL.

## Console 2027

<p align="center">
  <img src="docs/assets/readme/v2/console-dashboard.webp" alt="Command Center" width="100%">
</p>

<p align="center"><sub>Command Center · surface de menace WebGL2, KPI animés, pipeline de révision signé</sub></p>

| Connexion | Cockpit |
|---|---|
| <img src="docs/assets/readme/v2/console-login.webp" alt="Login" width="100%"> | <img src="docs/assets/readme/v2/console-cockpit.webp" alt="Deploy Cockpit" width="100%"> |
| <sub>Authentification email et mot de passe, JWT HS256, rate limit</sub> | <sub>Jauge TTL, télémétrie SSE authentifiée, readiness, actions gardées</sub> |

L'interface est construite comme un produit, pas comme une démo :

- Fond WebGL2 animé avec domain warping, parallaxe au pointeur et fallback CSS.
- Surface de menace interactive : dôme de points, arcs de trafic, scan et ondes de bouclier.
- Motion 15 : transitions de pages, indicateur de navigation partagé, compteurs en ressort.
- View Transitions API : le nom d'une policy se morph entre la liste et la page détail.
- Palette de commandes `Ctrl+K` ou `Cmd+K` : recherche, navigation clavier, actions.
- Rail de navigation repliable, statut API réel, horloge UTC, feed d'événements.
- Respect de `prefers-reduced-motion` sur les scènes, les transitions et les compteurs.
- Captures réalisées avec le jeu de démonstration local.

## Ce que fait Wafi-React

| Couche | Rôle | Implémentation |
|---|---|---|
| DNS RPZ | Blocage NXDOMAIN et drop, allowlist de survie | Compilateur RPZ, agent edge |
| Egress IP | Règles CIDR et GeoIP | Compilateur nftables |
| Edge | Challenge et lockdown | Compilateur Worker, SDK edge |
| Policy engine | Source de vérité, manifestes signés, audit | API Fastify, PostgreSQL, Drizzle |

Une politique source se compile en quatre artefacts :

| Artefact | Format | Usage |
|---|---|---|
| RPZ | Zone BIND, Knot ou Unbound | Réécriture DNS |
| nftables | Ruleset noyau | Blocage egress IP |
| Cloudflare Worker | JS, wrangler.toml, manifest.json | Blocage DoH et DoT, challenge |
| NGINX | map et stream | Terminaison TLS, miroir RPZ |

Chaque artefact est hashé en SHA-256 et accompagné d'un manifeste JWS.

### Allowlist de survie

Le validateur impose quatre types critiques avant toute signature :

- authentification et identité : `auth`, `login`, `sso`, `identity`
- temps : `ntp`, `time`
- observabilité : `monitor`, `metric`, `prometheus`, `grafana`, `datadog`, `alert`
- paiement : `payment`, `billing`, `stripe`, `paypal`, `adyen`

Une policy incomplète est refusée. Une policy valide ne peut pas bloquer ces services.

### Pipeline

```mermaid
stateDiagram-v2
    [*] --> DRAFT: création
    DRAFT --> PLAN_FIGE: validation et signature
    PLAN_FIGE --> CANARY: déploiement canary
    CANARY --> ACTIVE: promote global
    ACTIVE --> ROLLED_BACK: TTL expiré ou rollback
    CANARY --> ROLLED_BACK: métriques en échec
    PLAN_FIGE --> DRAFT: révision
```

<p align="center">
  <img src="docs/diagrams/01-high-level-architecture.svg" alt="Architecture Iron Dome" width="49%">
  <img src="docs/diagrams/02-deployment-pipeline.svg" alt="Pipeline de déploiement" width="49%">
</p>

## Stack

| Brique | Technologies |
|---|---|
| API | Fastify 4, Drizzle ORM, PostgreSQL, jose, scrypt natif Node |
| Console | React 18, Vite 5, Motion 15, WebGL2, CSS moderne |
| Core | TypeScript strict, Zod, hashing, diff, compilateurs |
| Auth | scrypt N=65536, JWT HS256 12h, rate limit par route |
| Manifestes | JWS Ed25519, JWKS public, clés stockées en base |
| Edge | Agent TypeScript, sync RPZ, métriques, health |
| Outillage | pnpm workspace, Vitest, GitHub Actions |

## Démarrage local

**Prérequis** : Node (voir `.nvmrc`), pnpm 9+, PostgreSQL 15+ ou Docker.

```bash
git clone https://github.com/0xk4rim-Wafi-React/wafi-react.git
cd wafi-react
pnpm install --frozen-lockfile

# 1. Variables locales, jamais commitées
./scripts/setup-env.sh

# 2. Base de données
docker compose up -d --wait db
pnpm db:push
pnpm db:seed

# 3. Vérification
pnpm build
pnpm typecheck
pnpm test

# 4. Services
pnpm dev:api       # http://localhost:3000
pnpm dev:console   # http://localhost:5173
```

Sans Docker, créer un rôle et une base PostgreSQL 15+ équivalents et conserver la même `DATABASE_URL` dans `packages/api/.env`.

### Comptes de démonstration

| Email | Rôle |
|---|---|
| `admin@demo.local` | admin |
| `operator@demo.local` | operator |
| `approver@demo.local` | approver |
| `viewer@demo.local` | viewer |

Mot de passe commun : `admin123`. À changer pour tout déploiement réel.

### Services

| Service | URL | Notes |
|---|---|---|
| Console | http://localhost:5173 | UI principale |
| API | http://localhost:3000 | Health `/healthz`, JWKS `/.well-known/jwks.json` |
| Edge | http://localhost:9090 | Health `/healthz`, readiness `/ready` |
| PostgreSQL | `localhost:5432` | Base `wafi` |

### Test API rapide

```bash
curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@demo.local","password":"admin123"}'
```

## API

| Méthode et route | Description |
|---|---|
| `GET /healthz` | Santé API |
| `GET /api/v1/healthz` | Même charge, préfixe consommé par la console |
| `GET /.well-known/jwks.json` | Clés publiques Ed25519 |
| `POST /api/v1/auth/login` | Login email et mot de passe, renvoie un JWT |
| `GET /api/v1/auth/me` | Profil de la session |
| `GET /api/v1/manifest?domain=&key=` | Manifeste courant pour un agent |
| `GET /api/v1/policies` | Liste des policies du tenant |
| `POST /api/v1/policies` | Création avec scopes, rules et allowlist |
| `GET /api/v1/policies/:id` | Détail |
| `PATCH /api/v1/policies/:id` | Mise à jour d'un draft |
| `DELETE /api/v1/policies/:id` | Suppression admin |
| `GET /api/v1/policies/:id/diff` | Diff des règles |
| `POST /api/v1/policies/:id/finalize` | Validation, signature, plan figé |
| `POST /api/v1/policies/:id/deploy-canary` | Canary |
| `POST /api/v1/policies/:id/promote-global` | Activation globale |
| `POST /api/v1/policies/:id/rollback` | Rollback, WebAuthn attendu |
| `GET /api/v1/allowlist` | Allowlist du tenant |
| `POST /api/v1/allowlist` | Ajout |
| `DELETE /api/v1/allowlist/:id` | Suppression |
| `GET /api/v1/audit` | Journal d'audit |
| `GET /api/v1/metrics/stream` | Sparklines SSE |
| `GET /api/v1/alerts/stream` | Alertes SSE |
| `GET /api/v1/admin/sse/connections` | Connexions SSE, admin |
| `POST /api/v1/agents/metrics` | Push agent |
| `POST /api/v1/agents/alerts` | Alertes agent |

Swagger n'est pas exposé dans cette version.

## Sécurité

- Mots de passe hachés avec scrypt, sel aléatoire, comparaison à temps constant, coût identique pour un compte inconnu.
- JWT HS256, issuer et audience validés, expiration 12h.
- Rate limit de 10 tentatives par minute sur le login, en mémoire.
- RBAC quatre rôles, admin au-dessus des guards, opérateur et approbateur en correspondance exacte.
- Manifestes JWS Ed25519, JWKS public, clés stockées en base.
- Allowlist de survie fail-closed avant signature.
- Audit des créations de policy, finalisations, déploiements, rollbacks et modifications d'allowlist.
- `.env` généré localement, ignoré par git, permissions 0600.
- Aucun secret, aucun log et aucune donnée locale n'est versionné.

Le mot de passe de démonstration et les comptes seedés sont réservés au développement local.

## Structure

```text
wafi-react/
├── apps/
│   └── console/          # React, Vite, Motion, scènes WebGL2
├── packages/
│   ├── api/              # Fastify, Drizzle, auth, SSE, JWKS
│   ├── core/             # Types, schémas, validation, compilateurs
│   ├── sdk/              # SDK client et edge
│   ├── cli/              # wafi-ctl
│   └── edge/             # Agent RPZ, métriques, allowlist, health
├── docs/
│   ├── assets/           # Logo, visuels de marque
│   └── diagrams/         # Schémas d'architecture
├── scripts/setup-env.sh  # Génération du .env local
├── docker-compose.yml    # PostgreSQL 15
└── .github/workflows/    # CI
```

## Tests et CI

```bash
pnpm test
pnpm typecheck
pnpm build
```

La suite couvre 122 tests : 107 core, 8 API, 7 edge. La CI construit le workspace avant le typecheck et les tests, car les imports de workspace passent par les fichiers `dist`.

## Limites connues

- Swagger et `/docs` ne sont pas exposés.
- L'agent edge ne sait pas encore s'authentifier avec une clé API. Sans JWT, le sync allowlist renvoie 500 et `/ready` reste à 503. L'agent reste debout.
- Le rollback WebAuthn est présent dans l'interface API mais pas implémenté. Le bouton du cockpit est désactivé.
- Le formulaire de création de policy ne collecte que le nom, alors que l'API exige scopes, rules et allowlist complets. Utiliser l'API en attendant.
- Plusieurs commandes CLI visent des routes non exposées.
- OIDC n'est pas branché. Le login de développement utilise HS256.
- `CORS_ORIGIN` n'est pas utilisé par l'API. La console passe par le proxy Vite.
- Les listeners DoH et DoT et le challenge ne sont pas démarrés par l'agent actuel. Les compilateurs et le SDK les produisent.
- L'agent edge écrit dans `/etc/wafi/zones` et nécessite les droits adaptés.
- La télémétrie du cockpit attend un flux edge. Sans agent, les courbes restent en attente.
- Les variables `SIGNING_PRIVATE_KEY` et `SIGNING_PUBLIC_KEY` ne sont pas lues par le code. Les clés réelles sont générées en base. Le validateur exige 64 caractères, une vraie clé publique Ed25519 en base64 en fait 60, le script génère donc des valeurs conformes mais décoratives.

## Roadmap

- Authentification des agents par clé API avec stockage haché.
- Éditeur de policy complet dans la console.
- WebAuthn de bout en bout pour le rollback.
- Swagger et schémas OpenAPI.
- Alignement du CLI sur les routes réelles.
- OIDC et politique de rotation des secrets.
- Tests d'intégration API et parcours complet canary vers rollback.

## Contribuer et sécurité

Voir [CONTRIBUTING.md](CONTRIBUTING.md) pour les branches, les commits et les gates de qualité.
Voir [SECURITY.md](SECURITY.md) pour la divulgation responsable.

Licence propriétaire. Voir [LICENSE](LICENSE).

<p align="center"><sub>Iron Dome · signed manifests · survival allowlist · zero downtime</sub></p>
