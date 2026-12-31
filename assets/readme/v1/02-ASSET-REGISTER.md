# WAFI — Référentiel des assets

| Fichier | Format | Rôle |
|---|---|---|
| `01-architecture.png` | PNG | Asset WAFI |
| `01-architecture.svg` | SVG | Asset WAFI |
| `02-deployment-lifecycle.png` | PNG | Asset WAFI |
| `02-deployment-lifecycle.svg` | SVG | Asset WAFI |
| `03-blue-teaming-logo.png` | PNG | Asset WAFI |
| `03-blue-teaming-logo.svg` | SVG | Asset WAFI |
| `architecture-overview.svg` | SVG | Architecture C4 niveau 2 |
| `blue-team-detection.svg` | SVG | Cycle de détection Blue Team |
| `ci-cd-pipeline.svg` | SVG | Pipeline CI/CD sécurisé |
| `compliance-framework.svg` | SVG | Cartographie conformité |
| `contributors-graph.svg` | SVG | Graphe contributeurs |
| `developer-workflow.svg` | SVG | Workflow développeur sécurisé |
| `faq-illustration.svg` | SVG | Illustration FAQ |
| `hero-banner.svg` | SVG | Bannière SOC / hero |
| `incident-response.svg` | SVG | Timeline de réponse à incident |
| `license-badge.svg` | SVG | Badge de licence |
| `metrics-dashboard.svg` | SVG | Dashboard KPI |
| `mitre-mapping.svg` | SVG | Couverture MITRE ATT&CK |
| `observability-stack.svg` | SVG | Stack d’observabilité |
| `purple-team-loop.svg` | SVG | Boucle Purple Team |
| `red-team-flow.svg` | SVG | Cyber kill chain Red Team |
| `roadmap-timeline.svg` | SVG | Roadmap trimestrielle |
| `secrets-management.svg` | SVG | Gestion des secrets |
| `social-preview-source.svg` | SVG | Asset WAFI |
| `social-preview.png` | PNG | Aperçu social 1200 × 630 (raster) |
| `threat-model.svg` | SVG | Matrice STRIDE × MITRE |

## Contraintes de production
- 18 SVG et 1 PNG raster.
- Canvas SVG transparent (aucun rectangle de fond global).
- Palette exposée via variables CSS dans les SVG.
- Dégradé bleu↔vert réservé aux assets Purple Team #6 et #7 selon le README source.
- Le logo Blue Teaming n’est pas inclus : le README demande explicitement de ne pas le générer.

## Optimisation
Les optimiseurs `svgo` et `oxipng` doivent être exécutés dans l’environnement de build :
```bash
svgo --multipass -f .
oxipng -o 4 --strip safe social-preview.png
```
Les binaires `svgo` et `oxipng` ne sont pas présents dans l’environnement de génération utilisé ici ; aucune optimisation par ces binaires n’est revendiquée.
