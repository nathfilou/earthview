# Architecture

## Application actuelle

- JavaScript natif avec modules ES (.js), HTML et CSS séparés ; pas de TypeScript et pas de compilation obligatoire.
- MapLibre GL JS pour le globe 3D, la carte vectorielle, le relief de démonstration, la navigation et les extrusions de bâtiments.
- Éclairage solaire dynamique calculé dans le navigateur à partir de la date, de l’heure et des coordonnées ; la lumière, le ciel et l’ambiance changent au fil du jour.
- Météo Open-Meteo reliée à des effets légers de pluie/neige côté navigateur ; particules temporaires, sans fichiers d’assets téléchargés.
- OpenFreeMap Liberty pour les tuiles vectorielles dérivées d'OSM.
- Photon pour le géocodage.
- Open-Meteo pour la météo ponctuelle affichée dans le panneau latéral.
- Les services distants ne sont pas répliqués localement et leurs quotas / disponibilités ne sont pas garantis.

## Architecture cible du jeu 3D

```text
Sources ouvertes / sous licence
  ├─ France : IGN BD TOPO, BD ORTHO, RGE ALTI, LiDAR HD, BD FORÊT, BAN, BDNB
  ├─ Monde : OSM, Copernicus DEM, Sentinel, ESA WorldCover, Natural Earth
  ├─ Environnement : météo, climat, hydrographie, océans, végétation, lumière nocturne
  └─ Détails locaux : images de rue et scans 3D explicitement autorisés
          ↓
Découverte / téléchargement par emprise / acquisition versionnée
          ↓
Manifeste de provenance et de licence
          ↓
Ingestion reproductible + validation CRS / unités
          ↓
Nettoyage / déduplication / fusion avec priorité documentée
          ↓
PostGIS + stockage objet (COG, COPC/LAZ, maillages, textures)
          ↓
Tuiles vectorielles + terrain multi-LOD + textures
          ↓
API / CDN / cache régional / streaming de chunks
          ↓
Client 3D : terrain, bâtiments, routes, eau, végétation, météo, lumière
```

## Hiérarchie de couverture

1. **Monde** : Natural Earth, OSM, Copernicus DEM, WorldCover et données globales.
2. **Pays / région** : référentiels nationaux plus détaillés lorsqu'ils sont disponibles et autorisés.
3. **Zone locale** : LiDAR, orthophotos récentes, données urbaines détaillées et images de rue licenciées.
4. **Site exceptionnel** : maillages photogrammétriques ou scans 3D dont la redistribution est permise.

Chaque objet conserve sa source, sa date, sa précision estimée et son niveau de confiance. Une donnée mondiale grossière ne doit pas écraser une donnée locale plus précise.

## Normalisation et fusion

- EPSG:4326 pour l'échange ; Lambert-93 (EPSG:2154) pour les traitements français lorsque pertinent.
- Ne pas supposer que les altitudes partagent le même datum vertical : conserver et convertir les références verticales.
- Conserver les identifiants sources et créer un identifiant EarthView stable.
- Résoudre les doublons OSM / IGN selon distance, date, attributs et confiance ; ne pas fusionner automatiquement les objets ambigus.
- Séparer géométrie observée, attributs dérivés, données simulées et éléments créés par les joueurs.
- Conserver les données brutes immuables ; reconstruire les produits dérivés depuis des traitements versionnés.

## Formats et stockage envisagés

- PostgreSQL + PostGIS : objets vectoriels, index spatiaux, métadonnées et versions.
- GeoParquet / FlatGeobuf / GeoPackage : échanges et lots vectoriels.
- PMTiles / MVT : distribution vectorielle compacte par tuiles.
- Cloud Optimized GeoTIFF (COG) : orthophotos, occupation du sol et rasters d'élévation.
- LAZ / COPC : nuages de points LiDAR et accès spatial partiel.
- glTF / 3D Tiles : maillages et scènes 3D diffusés par niveaux de détail.
- Stockage objet : sources brutes et artefacts dérivés ; ne pas stocker de gros rasters ou nuages dans Git.
- Cache court pour requêtes dynamiques, jamais source de vérité.

Ces formats sont une cible à benchmarker, pas une implémentation existante.

## Moteur et streaming

Le prototype MapLibre valide le globe et les couches cartographiques. Le vrai jeu nécessitera probablement un moteur 3D dédié (Three.js pour un moteur web personnalisé, ou un moteur de jeu si interactions et performances l'exigent). Le choix final doit être validé par un prototype de streaming.

- Tuiles/chunks indexés spatialement ; chargement autour du joueur et déchargement hors rayon.
- LOD géométrique, textures multi-résolution et simplification par distance.
- Instancing pour arbres, mobilier et objets répétitifs.
- Occlusion culling, frustum culling, batching et budgets GPU/mémoire.
- Workers pour décodage et préparation hors du thread principal.
- Cache local versionné, préchargement intelligent et reprise des téléchargements.
- Dégradation progressive : détails locaux haute définition, données régionales, puis fallback mondial.
- Mesurer chargement, mémoire, débit réseau, FPS et coût GPU sur plusieurs machines.

## Monde dynamique

Dans le prototype, le globe est activé avec la projection 3D MapLibre. Le soleil est recalculé toutes les 30 secondes et après déplacement de la caméra ; la météo déclenche des particules de pluie/neige limitées et dessinées dans un canvas mémoire. Ce n’est pas encore une simulation atmosphérique volumétrique : nuages 3D, radar spatial, éclairs et accumulation au sol restent à développer.

- Soleil calculé selon position, date et heure ; heure solaire distincte du fuseau horaire.
- Météo spatialisée sur une grille, interpolation contrôlée et horodatage de chaque cellule.
- Nuages, pluie, neige, brouillard et vent comme effets pilotés par des données, pas comme météo inventée.
- Marées, vagues et courants si une source marine adaptée existe.
- Saisons et végétation selon climat, espèces et données locales.
- Événements temps réel horodatés avec provenance et fraîcheur visibles.

## Intérieurs et façades

- Les empreintes et hauteurs ne révèlent pas les plans intérieurs.
- Façades réalistes seulement à partir de modèles ou d'images dont les droits autorisent les dérivés nécessaires.
- Intérieurs procéduraux cohérents avec usage, surface et enveloppe extérieure, mais identifiés comme simulés.
- Aucun intérieur présenté comme reproduction exacte sans source réelle vérifiable.

## Sécurité, licence et exploitation

- Aucun secret API dans le client ; les fournisseurs à clé passent par le backend.
- Quotas et conditions respectés ; pas de scraping ni contournement.
- Manifeste de provenance, licence et attribution attaché à chaque lot et produit dérivé.
- Révision des droits avant redistribution ou commercialisation.
- Services de production auto-hébergés ou contractuels ; pas de dépendance à des serveurs de démonstration.

## Optimisations prévues

Vector tiles, simplification topologique par zoom, instancing, streaming spatial, LOD, workers, compression, cache HTTP/CDN, budgets mémoire/GPU, chargement différé et télémétrie.
