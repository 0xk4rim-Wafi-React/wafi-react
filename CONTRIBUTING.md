# Contributing to Wafi-React

Merci de ton intérêt pour Wafi-React. Ce document décrit les conventions à suivre pour contribuer.

## Convention de Branches

Toutes les branches suivent le pattern :

```
<type>/<short-description>
```

| Type | Usage |
|------|-------|
| `fix/` | Correction de bug (ex. `fix/rollback-webauthn-validation`) |
| `feat/` | Nouvelle fonctionnalité (ex. `feat/edge-doh-block`) |
| `refactor/` | Refactoring sans changement fonctionnel |
| `docs/` | Documentation uniquement |
| `chore/` | Maintenance (CI, deps, config) |
| `test/` | Ajout/modification de tests |

**Exemples :**
- `feat/policy-diff-deterministic`
- `fix/survival-allowlist-expiry`
- `refactor/state-machine-guards`

## Pull Requests

- **Toute modification** passe par une PR vers `main`.
- **Pas de push direct** sur `main` (protection de branche activée).
- La PR doit :
  1. Avoir un titre clair (type + scope : `feat(core): add deterministic hashing`)
  2. Passer la CI complète (`typecheck`, `build`, `test`) - badges verts requis
  3. Être revue par au moins un approver
  4. Avoir une description avec : *quoi*, *pourquoi*, *comment tester*

## Conventions de Commit

Format [Conventional Commits](https://www.conventionalcommits.org/) :

```
<type>(<scope>): <subject>

<body>

<footer>
```

| Type | Description |
|------|-------------|
| `fix` | Bug fix |
| `feat` | New feature |
| `refactor` | Code restructuring |
| `docs` | Documentation |
| `chore` | Maintenance |
| `test` | Tests |
| `perf` | Performance |

**Exemples :**
```
fix(validation): handle expired allowlist entries in survival check

feat(sdk): add manifest fetch with JWS verification

chore(ci): add pnpm cache to workflow
```

## Qualité de Code

Avant de pousser :

```bash
# Typecheck (zéro erreur)
pnpm typecheck

# Build (tous packages)
pnpm build

# Tests (tous passent)
pnpm test
```

La CI exécute ces 3 commandes - elles doivent passer en local avant PR.

La CI vérifie aussi :
- l'absence de tiret cadratin dans les fichiers versionnés et le dernier message de commit ;
- l'absence de chemin local absolu ;
- l'absence de fichier `.env` suivi par git.

## Structure du Monorepo

```
apps/console      # React admin console
packages/core     # @wafi/core - types, validation, compiler
packages/sdk      # @wafi/sdk - client SDK
packages/api      # @wafi/api - Fastify REST API
packages/cli      # @wafi/cli - wafi-ctl CLI
packages/edge     # @wafi/edge - Edge agent
```

Chaque package a ses propres scripts (`build`, `typecheck`, `test`, `dev`).

## Licence

Propriétaire - voir [LICENSE](LICENSE). Les contributions sont acceptées sous réserve d'accord de l'éditeur.