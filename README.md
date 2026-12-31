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
</p>

<h1 align="center">Wafi-React</h1>

<p align="center">
  <strong>Declarative DNS firewall with survival allowlist, signed manifests and zero-downtime deployment.</strong><br>
  <em>Iron Dome control plane for blue teams.</em>
</p>

Wafi-React transforme une politique unique en artefacts d'application signés : zones RPZ, règles nftables, worker Cloudflare et configuration NGINX. Chaque artefact porte un hash déterministe et un manifeste JWS Ed25519 vérifiable via JWKS. Le déploiement passe par un canary, un promote global et un rollback borné par TTL.

<p align="center">
  <img src="https://img.shields.io/github/stars/0xk4rim-Wafi-React/wafi-react?style=flat-square&color=00e5c3&label=stars" alt="Stars">
  <img src="https://img.shields.io/github/forks/0xk4rim-Wafi-React/wafi-react?style=flat-square&color=8b5cf6&label=forks" alt="Forks">
  <img src="https://img.shields.io/github/issues/0xk4rim-Wafi-React/wafi-react?style=flat-square&color=ffb84d&label=issues" alt="Issues">
  <img src="https://img.shields.io/github/issues-pr/0xk4rim-Wafi-React/wafi-react?style=flat-square&color=5b8cff&label=PRs" alt="PRs">
  <img src="https://img.shields.io/github/contributors/0xk4rim-Wafi-React/wafi-react?style=flat-square&color=00e5c3&label=contributors" alt="Contributors">
  <img src="https://img.shields.io/github/last-commit/0xk4rim-Wafi-React/wafi-react?style=flat-square&color=8b5cf6&label=last%20commit" alt="Last commit">
  <img src="https://img.shields.io/github/repo-size/0xk4rim-Wafi-React/wafi-react?style=flat-square&color=00e5c3&label=repo%20size" alt="Repo size">
  <img src="https://img.shields.io/github/commit-activity/m/0xk4rim-Wafi-React/wafi-react?style=flat-square&color=5b8cff&label=commits%2Fmonth" alt="Commit activity">
</p>

## Démarrage express

| Docker | Local | Codespaces |
|---|---|---|
| <a href="#docker"><img src="https://img.shields.io/badge/docker%20compose-up%20--build-00e5c3?style=for-the-badge&logo=docker&logoColor=white" alt="Docker"></a> | <a href="#local"><img src="https://img.shields.io/badge/local-pnpm%20bootstrap%20then%20start-8b5cf6?style=for-the-badge&logo=pnpm&logoColor=white" alt="Local"></a> | <a href="https://codespaces.new/0xk4rim-Wafi-React/wafi-react"><img src="https://img.shields.io/badge/Open%20in-Codespaces-181717?style=for-the-badge&logo=github&logoColor=white" alt="Codespaces"></a> |
| `docker compose up --build` | `pnpm bootstrap`<br>`pnpm start` | un clic, zéro installation |
| http://localhost:5173 | http://localhost:5173 | port transféré |

**Login** : `admin@demo.local` / `admin123`.

## Sommaire

| Section | Contenu |
|---|---|
| [Démarrage express](#démarrage-express) | Docker, local, Codespaces |
| [Console 2027](#console-2027) | Design, interactions, cockpit |
| [Design system](#design-system) | Tokens, typographie, rendu |
| [Architecture](#architecture) | Couches, artefacts, allowlist |
| [Stack](#stack) | Technologies |
| [Installation](#installation) | Docker, local, Codespaces, diagnostic |
| [API](#api) | Routes |
| [Sécurité](#sécurité) | Auth, RBAC, JWS |
| [Tests et CI](#tests-et-ci) | Suite et workflows |
| [Limites connues](#limites-connues) | État réel |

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

<p align="center">
  <img src="docs/assets/readme/v2/repository-card.webp" alt="Wafi-React repository card" width="100%">
</p>

> [!TIP]
> `Ctrl+K` ou `Cmd+K` ouvre la palette de commandes : navigation, nouvelle policy, copie du JWKS et déconnexion.

## Design system

| Élément | Valeur |
|---|---|
| Accent | <img src="https://img.shields.io/badge/-00E5C3-00E5C3?style=flat-square" alt="00E5C3"> `#00E5C3` |
| Secondaire | <img src="https://img.shields.io/badge/-8B5CF6-8B5CF6?style=flat-square" alt="8B5CF6"> `#8B5CF6` |
| Fond | <img src="https://img.shields.io/badge/-05070F-05070F?style=flat-square" alt="05070F"> `#05070F` |
| Surface | <img src="https://img.shields.io/badge/-10162A-10162A?style=flat-square" alt="10162A"> `#10162A` |
| Texte | <img src="https://img.shields.io/badge/-EEF2FF-EEF2FF?style=flat-square" alt="EEF2FF"> `#EEF2FF` |
| Alerte | <img src="https://img.shields.io/badge/-FF4D6D-FF4D6D?style=flat-square" alt="FF4D6D"> `#FF4D6D` |
| Display | Space Grotesk, 300 à 700 |
| Données | JetBrains Mono, 400 à 600 |
| Rendu | WebGL2, DPR-aware, pause quand l'onglet est caché |
| Mouvement | Motion 15, ressorts, respect de `prefers-reduced-motion` |
| Navigation | View Transitions API, palette de commandes, rail repliable |
| Effets | `color-mix`, `backdrop-filter`, gradients coniques, grain |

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

### Architecture

<p align="center">
  <img src="docs/assets/readme/v2/architecture.webp" alt="Architecture Iron Dome" width="100%">
</p>

<p align="center"><sub>Une source de vérité, quatre artefacts signés, cinq points d'application</sub></p>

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
  <img src="docs/assets/readme/v2/deployment-pipeline.webp" alt="Pipeline de déploiement" width="100%">
</p>

<p align="center"><sub>Canary d'abord, gates d'approbation, TTL borné, rollback réversible</sub></p>

### Cycle de vie

```mermaid
sequenceDiagram
    autonumber
    participant C as Console
    participant A as API
    participant D as PostgreSQL
    participant S as Signer
    participant E as Edge
    C->>A: login scrypt
    A-->>C: JWT 12h
    C->>A: POST /policies
    A->>D: brouillon
    C->>A: POST /finalize
    A->>S: signature du manifeste
    S-->>A: JWS Ed25519
    A->>D: révision et manifeste
    E->>A: GET /manifest
    A-->>E: JWS et règles
    E->>E: vérification JWKS puis application
```

## Stack

| Brique | Technologies |
|---|---|
| API | Fastify 4, Drizzle ORM, PostgreSQL, jose, scrypt natif Node |
| Console | React 18, Vite 5, Motion 15, WebGL2, CSS moderne |
| Core | TypeScript strict, Zod, hashing, diff, compilateurs |
| Auth | scrypt N=65536, JWT HS256 12h, rate limit par route |
| Manifestes | JWS Ed25519, JWKS public, clés stockées en base |
| Edge | Agent TypeScript, sync RPZ, métriques, health |
| Installation | pnpm bootstrap, pnpm start, pnpm diagnose, Docker Compose, devcontainer |
| Outillage | pnpm workspace, Vitest, GitHub Actions |

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/React-61DAFB?style=for-the-badge&logo=react&logoColor=05070f" alt="React">
  <img src="https://img.shields.io/badge/Fastify-000000?style=for-the-badge&logo=fastify&logoColor=white" alt="Fastify">
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Motion-8B5CF6?style=for-the-badge" alt="Motion">
  <img src="https://img.shields.io/badge/WebGL2-00E5C3?style=for-the-badge" alt="WebGL2">
</p>

## Installation

### Docker

```bash
docker compose up --build
```

Ouvrir http://localhost:5173. Le compose construit l'API, applique le schéma, seed la démo, démarre PostgreSQL et sert la console via NGINX.

```bash
docker compose down
```

Les secrets par défaut sont réservés à la démo locale. Surcharger avec `JWT_SECRET`, `SIGNING_PRIVATE_KEY` et `SIGNING_PUBLIC_KEY`, ou avec un fichier `.env` à la racine.

### Local

Prérequis : Node 20+ (voir `.nvmrc`), pnpm 9+, PostgreSQL 15+ ou Docker.

```bash
git clone https://github.com/0xk4rim-Wafi-React/wafi-react.git
cd wafi-react
pnpm bootstrap
pnpm start
```

`pnpm bootstrap` installe les dépendances, compile le workspace, génère `packages/api/.env`, démarre PostgreSQL via Docker si disponible, applique le schéma et seed la démo. `pnpm start` lance l'API et la console ensemble, attend les health checks et ouvre le navigateur.

Options utiles :

```bash
pnpm bootstrap --db-url postgresql://user:pass@host:5432/db
pnpm bootstrap --no-docker
pnpm bootstrap --no-seed
pnpm bootstrap --no-build
pnpm bootstrap --reset-env
pnpm start --edge
pnpm start --api-only
pnpm start --console-only
```

`pnpm diagnose` vérifie Node, pnpm, Docker, `.env`, PostgreSQL, les ports et les services.

<details>
<summary>Installation manuelle</summary>

```bash
git clone https://github.com/0xk4rim-Wafi-React/wafi-react.git
cd wafi-react
pnpm install --frozen-lockfile
./scripts/setup-env.sh
docker compose up -d --wait db
pnpm db:push
pnpm db:seed
pnpm build
pnpm typecheck
pnpm test
pnpm dev:api
pnpm dev:console
```
</details>

### Codespaces

[Ouvrir dans Codespaces](https://codespaces.new/0xk4rim-Wafi-React/wafi-react). Le devcontainer installe pnpm, les dépendances, PostgreSQL, le schéma et le seed. La stack démarre en arrière-plan, les ports 3000, 5173 et 9090 sont transférés.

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
| `GET /api/v1/auth/oidc/config` | Paramètres SSO pour la console |
| `POST /api/v1/auth/oidc/exchange` | Échange du code OIDC avec PKCE |
| `POST /api/v1/auth/webauthn/register/options` | Défi d'enregistrement d'une clé |
| `POST /api/v1/auth/webauthn/register/verify` | Enregistrement de la clé |
| `POST /api/v1/auth/webauthn/authenticate/options` | Défi d'assertion |
| `POST /api/v1/auth/webauthn/authenticate/verify` | Jeton court pour le rollback |
| `GET /api/v1/manifest` | Manifeste courant pour un agent, clé API requise |
| `GET /api/v1/agents/policy` | Policy active pour un agent, clé API requise |
| `GET /api/v1/agents/allowlist` | Allowlist pour un agent, clé API requise |
| `GET /api/v1/policies` | Liste des policies du tenant |
| `POST /api/v1/policies` | Création avec scopes, rules et allowlist |
| `GET /api/v1/policies/current` | Policy la plus récente |
| `GET /api/v1/policies/:id` | Détail |
| `PATCH /api/v1/policies/:id` | Mise à jour d'un draft |
| `DELETE /api/v1/policies/:id` | Suppression admin |
| `GET /api/v1/policies/:id/diff` | Diff des règles |
| `GET /api/v1/policies/:id/revisions` | Historique des révisions |
| `GET /api/v1/revisions/:id` | Détail d'une révision |
| `POST /api/v1/policies/:id/validate` | Validation sans écriture |
| `POST /api/v1/policies/:id/finalize` | Validation, signature, plan figé |
| `POST /api/v1/policies/:id/deploy-canary` | Canary |
| `POST /api/v1/policies/:id/promote-global` | Activation globale |
| `POST /api/v1/policies/:id/rollback` | Rollback avec jeton WebAuthn |
| `GET /api/v1/allowlist` | Allowlist du tenant |
| `POST /api/v1/allowlist` | Ajout |
| `PATCH /api/v1/allowlist/:id` | Mise à jour |
| `POST /api/v1/allowlist/sync` | Synchronisation |
| `DELETE /api/v1/allowlist/:id` | Suppression |
| `GET /api/v1/admin/api-keys` | Liste des clés agent, admin |
| `POST /api/v1/admin/api-keys` | Création, secret affiché une fois |
| `DELETE /api/v1/admin/api-keys/:id` | Révocation immédiate |
| `GET /api/v1/admin/keys` | Clés de signature, admin |
| `POST /api/v1/admin/keys/rotate` | Rotation avec période de grâce |
| `GET /api/v1/audit` | Journal d'audit |
| `GET /api/v1/metrics/stream` | Sparklines SSE |
| `GET /api/v1/alerts/stream` | Alertes SSE |
| `GET /api/v1/admin/sse/connections` | Connexions SSE, admin |
| `POST /api/v1/agents/metrics` | Push agent |
| `POST /api/v1/agents/alerts` | Alertes agent |

La documentation OpenAPI est servie sur `/docs`, le document brut sur `/docs/json`. Les agents s'authentifient avec `X-API-Key` ou `Authorization: Bearer wafi_live_...`, jamais avec un JWT utilisateur.

## Sécurité

- Mots de passe hachés avec scrypt, sel aléatoire, comparaison à temps constant, coût identique pour un compte inconnu.
- JWT HS256, issuer et audience validés, expiration 12h, rotation possible via `JWT_SECRET_PREVIOUS`.
- Rate limit de 10 tentatives par minute sur le login, en mémoire.
- RBAC quatre rôles, admin au-dessus des guards, opérateur et approbateur en correspondance exacte.
- Clés agent `wafi_live_...` stockées uniquement en SHA-256, préfixe public, révocation immédiate et `last_used_at`.
- WebAuthn pour le rollback, défi à usage unique de cinq minutes, jeton court lié au compte, au tenant et à la crédential.
- OIDC authorization code avec PKCE, state et nonce vérifiés, mapping sur un compte local existant.
- Manifestes JWS Ed25519, JWKS public, clés stockées en base, rotation avec période de grâce.
- Allowlist de survie fail-closed avant signature.
- Audit des créations de policy, finalisations, déploiements, rollbacks, clés agent et rotations.
- Swagger et Swagger UI sur `/docs`, sans exposer de secret.
- `.env` généré localement, ignoré par git, permissions 0600.
- Aucun secret, aucun log et aucune donnée locale n'est versionné.

> [!WARNING]
> Les comptes seedés et le mot de passe `admin123` sont réservés au développement local. Changez-les avant tout déploiement.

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
├── scripts/
│   ├── setup.mjs         # Bootstrap one-command
│   ├── start.mjs         # Superviseur API et console
│   ├── doctor.mjs        # Diagnostic local
│   ├── check-hygiene.sh  # Garde typographique et secrets
│   └── setup-env.sh      # Génération manuelle du .env
├── deploy/nginx.conf     # SPA et proxy API
├── Dockerfile.api        # Image API et migration
├── Dockerfile.web        # Image console NGINX
├── docker-compose.yml    # Stack complète
├── .devcontainer/        # Codespaces et VS Code
├── docs/                 # Visuels et schémas
└── .github/workflows/    # CI
```

## CLI

```bash
pnpm build
T=$(node packages/cli/dist/index.js login)          # JWT admin de démonstration
node packages/cli/dist/index.js plan --dry-run --policy-id <id> --token "$T"
node packages/cli/dist/index.js deploy --policy <id> --revision <id> --canary --token "$T"
node packages/cli/dist/index.js agent-key --name edge-lab --token "$T"
node packages/cli/dist/index.js rollback --policy <id> --rev <id> --target <id> \
  --confirm ROLLBACK --credential <id> --webauthn-token "$WAFI_WEBAUTHN_TOKEN" --token "$T"
```

Le rollback CLI réutilise le jeton court produit par l'assertion WebAuthn du cockpit. `agent-key` affiche le secret une seule fois.

## Tests et CI

```bash
pnpm test
pnpm typecheck
pnpm build
```

La suite couvre 132 tests : 107 core, 18 API, 7 edge. Un job Journey démarre PostgreSQL, bootstrap la base, lance l'API et exécute le parcours complet création, validation, finalisation, canary, promotion, rollback WebAuthn, clé agent et rotation de clé. La CI construit le workspace avant le typecheck et les tests, car les imports de workspace passent par les fichiers `dist`. Un job Install smoke démarre PostgreSQL, exécute `pnpm bootstrap`, vérifie la santé de l'API et un login réel. Un job Docker construit les images et teste le login via le proxy de la console. La CI vérifie aussi l'absence de tiret cadratin dans les fichiers et les messages de commit, de chemin local absolu et de fichier `.env` suivi par git.

## Limites connues

> [!NOTE]
> Cette version est une base de travail assumée. Les limites ci-dessous sont documentées, pas masquées.

- OIDC nécessite un fournisseur externe. Le dépôt ne livre pas d'IdP de démonstration.
- WebAuthn exige `localhost` ou HTTPS. Le rollback refuse une assertion absente ou expirée.
- Le jeton WebAuthn est valable cinq minutes. Il est lié au compte, au tenant et à la crédential, mais reste un porteur à durée courte.
- `CORS_ORIGIN` sert à construire l'URL de callback OIDC. La console passe par le proxy Vite ou NGINX.
- Les listeners DoH et DoT et le challenge ne sont pas démarrés par l'agent actuel. Les compilateurs et le SDK les produisent.
- L'agent edge écrit dans `/etc/wafi/zones` ou `RPZ_ZONE_DIR` et nécessite les droits adaptés.
- La télémétrie du cockpit attend un flux edge. Sans agent, les courbes restent en attente.
- Les variables `SIGNING_PRIVATE_KEY` et `SIGNING_PUBLIC_KEY` ne sont pas lues par le code. Les clés réelles sont générées en base. Le validateur exige 64 caractères, une vraie clé publique Ed25519 en base64 en fait 60, le script génère donc des valeurs conformes mais décoratives.

## Roadmap

<p align="left">
  <img src="https://img.shields.io/badge/roadmap-13%2F13-00e5c3?style=flat-square" alt="Roadmap">
</p>

- [x] Console 2027 et design system
- [x] Login scrypt, seed et RBAC
- [x] Deploy Cockpit et télémétrie authentifiée
- [x] Bootstrap one-command, superviseur et diagnostic
- [x] Docker Compose complet et devcontainer Codespaces
- [x] CI, garde typographique et smoke install
- [x] Authentification des agents par clé API avec stockage haché
- [x] Éditeur de policy complet dans la console
- [x] WebAuthn de bout en bout pour le rollback
- [x] Swagger et schémas OpenAPI
- [x] Alignement du CLI sur les routes réelles
- [x] OIDC et politique de rotation des secrets
- [x] Tests d'intégration API et parcours complet canary vers rollback

## Contribuer et sécurité

Voir [CONTRIBUTING.md](CONTRIBUTING.md) pour les branches, les commits et les gates de qualité.
Voir [SECURITY.md](SECURITY.md) pour la divulgation responsable.

Licence propriétaire. Voir [LICENSE](LICENSE).

<p align="center"><a href="#wafi-react">Retour en haut</a></p>

<p align="center"><sub>Iron Dome · signed manifests · survival allowlist · zero downtime</sub></p>
