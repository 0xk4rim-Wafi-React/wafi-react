# WAFI — Guide d’intégration des assets

## Périmètre
Ce pack contient les assets visuels WAFI issus des 19 entrées du README de prompts : 18 SVG et 1 PNG social-preview.

## Intégration
- Conserver les SVG comme sources vectorielles.
- Utiliser `social-preview.png` pour les aperçus Open Graph / réseaux sociaux (1200 × 630).
- Ne pas rasteriser les SVG dans le dépôt source ; exporter des PNG uniquement pour les usages qui l’exigent.
- Garder les fichiers sous `public/assets/wafi/` (ou le répertoire statique équivalent).
- Référencer les fichiers par chemin relatif, sans modifier leurs noms canoniques.

## Exemple HTML
```html
<img src="/assets/wafi/hero-banner.svg" alt="WAFI — Security operations platform">
```

## Exemple Open Graph
```html
<meta property="og:image" content="https://example.invalid/assets/wafi/social-preview.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
```

## Accessibilité
- Ajouter un texte alternatif descriptif à chaque image informative.
- Pour les diagrammes complexes, fournir également une description textuelle adjacente.
- Vérifier le contraste des libellés sur les fonds réellement utilisés.
- Ne pas dépendre uniquement de la couleur pour distinguer un état (covered / partial / gap).

## Contrôle avant merge
1. Vérifier les références de fichiers et les chemins statiques.
2. Contrôler le rendu sur fond clair et sombre.
3. Vérifier les dimensions du social preview et ses métadonnées.
4. Exécuter les optimiseurs indiqués dans le manifeste.
5. Contrôler les SVG dans au moins deux moteurs de rendu.
