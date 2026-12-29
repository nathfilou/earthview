# Architecture

## Application actuelle

- Vite + TypeScript.
- MapLibre GL JS pour globe, carte vectorielle, terrain, navigation et rendu des bâtiments.
- OpenFreeMap Liberty pour les tuiles vectorielles OSM.
- Photon pour le géocodage.
- Les services distants ne sont pas répliqués localement et leur disponibilité n'est pas garantie.

## Architecture cible

```text
Sources ouvertes / sous licence
  ├─ OSM PBF / Overpass (extractions limitées)
  ├─ IGN BD TOPO / BD ORTHO / RGE ALTI / LiDAR HD
  ├─ BDNB
  └─ Images de rue autorisées
          ↓
Ingestion reproductible + manifeste de licence
          ↓
Validation CRS / géométrie / attributs / déduplication
          ↓
PostGIS + stockage objet des rasters et nuages
          ↓
Tuiles vectorielles + terrain multi-LOD + cache
          ↓
Client MapLibre / Three.js et streaming par zone
```

## Principes

- EPSG:4326 pour l'échange, projection métrique adaptée (ex. Lambert-93) pour les traitements français ; stocker explicitement le CRS.
- Tuiles et identifiants stables, chargement par viewport, LOD et cache.
- Les données réelles priment ; ne jamais présenter une génération procédurale comme une donnée observée.
- Séparer données brutes, données transformées et rendus.
- Ne pas inventer d'intérieur réel. Les intérieurs procéduraux doivent être signalés comme tels.
- Garder le client indépendant du fournisseur de tuiles grâce à une configuration de sources.

## Optimisations prévues

Vector tiles, simplification topologique par zoom, instancing pour objets répétitifs, chargement différé, workers pour traitements lourds, compression, cache HTTP/CDN, budgets mémoire et limitation du nombre de sources actives.