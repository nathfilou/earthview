# EarthView

Explorateur 3D de la Terre, construit à partir de données cartographiques réelles. Le prototype démarre en France et utilise un système de coordonnées mondial dès le départ.

## Technologies
- JavaScript natif avec modules ES (.js), sans TypeScript.
- HTML et CSS séparés.
- MapLibre GL JS pour la carte interactive.
- Aucun bundler ni étape de compilation obligatoire.

## Structure
- index.html : structure de la page.
- assets/css/style.css : interface et styles.
- assets/js/main.js : démarrage et orchestration.
- assets/js/map.js : création de la carte.
- assets/js/layers.js : relief, bâtiments et routes.
- assets/js/search.js : recherche de lieux.
- assets/js/controls.js : commandes et géolocalisation.
- assets/js/config.js : configuration des services et position initiale.

## Hébergement
Aucun npm install, npm run build ou compilation TypeScript n'est nécessaire. Il suffit de servir le dossier du dépôt avec Apache ou Nginx. Les modules JavaScript doivent être servis depuis un serveur HTTP (pas ouverts directement en file://).

Test local : python3 -m http.server 8080

MapLibre est chargé depuis un CDN et les données viennent de services distants : une connexion Internet est nécessaire. Pour un hébergement de production, prévoir à terme des services de données dédiés et auto-hébergés.

## Fonctionnalités actuelles
- Globe interactif, navigation, inclinaison et zoom.
- Fond cartographique vectoriel OpenStreetMap via OpenFreeMap.\n- Fonds IGN Plan IGN v2 et BD ORTHO disponibles en flux WMTS et sélectionnables dans l'interface.\n- Parcellaire cadastral IGN disponible en surcouche WMTS activable.\n- Contour officiel du Pas-de-Calais chargé à la demande depuis l'API administrative.
- Relief 3D via le jeu de tuiles de démonstration MapLibre.
- Extrusion des bâtiments cartographiés lorsque les tuiles les fournissent.
- Contrôles d'affichage du relief, des bâtiments et des routes.
- Recherche via Photon (Komoot) et géolocalisation du navigateur.
- URL partageable avec position, zoom, inclinaison et orientation.
- Météo actuelle au centre de la carte : température, ressenti, vent, couverture nuageuse et précipitations. Actualisation après déplacement de la caméra.

## Données et limites
Aucune base de données nationale n'est encore intégrée au dépôt. La couverture, les attributs et les détails dépendent d'OpenStreetMap et des fournisseurs. Les bâtiments 3D sont actuellement des extrusions de géométries OSM, pas des objets BD TOPO, des scans photogrammétriques ni des modèles d'intérieur. BD TOPO, RGE ALTI et LiDAR HD restent à importer et traiter avant d'être utilisés par le moteur. Le relief de démonstration est adapté au prototypage, pas à une production à grande échelle.

Sources et attributions : OpenStreetMap contributors (ODbL), OpenFreeMap, MapLibre demo terrain, Photon/Komoot et Open-Meteo (CC BY 4.0). Les attributions visibles dans la carte doivent rester activées. Respecter les politiques d'utilisation et limites de chaque service.

## Feuille de route
1. Ajouter des couches météo spatiales (nuages, précipitations, radar) avec des fournisseurs et licences adaptés.
2. Pipeline d'import contrôlé des jeux IGN (BD TOPO, BD ORTHO, RGE ALTI, LiDAR HD) et OSM régional.
3. Stockage PostGIS, tuiles vectorielles auto-hébergées et cache CDN.
4. Maillage terrain haute résolution, textures aériennes licenciées et LOD.
5. Façades réalistes via imagerie explicitement licenciée.
6. Intérieurs procéduraux cohérents avec les empreintes et usages des bâtiments ; intérieurs réels uniquement avec des sources autorisées.

Voir docs/data-policy.md et docs/architecture.md.


## Données pour le futur jeu 3D

Le catalogue détaillé des sources France / Europe / monde, météo, environnement et imagerie est dans [docs/data-catalog.md](docs/data-catalog.md). Le pipeline d'acquisition, les lots pilotes et les contrôles qualité sont décrits dans [docs/data-ingestion-plan.md](docs/data-ingestion-plan.md). L'architecture cible (PostGIS, stockage objet, tuiles, LOD et streaming) est dans [docs/architecture.md](docs/architecture.md).

Attention : ces documents recensent des sources candidates. La majorité n'est pas encore téléchargée ni intégrée au prototype. Chaque jeu devra être vérifié pour sa licence, sa couverture, sa date, sa résolution et ses conditions de redistribution avant utilisation.


## Secteur pilote

Le premier secteur détaillé est le **Pas-de-Calais (62)**. Sa configuration et le plan d'acquisition progressif sont dans [config/pilot-area.json](config/pilot-area.json) et [docs/pilot-62.md](docs/pilot-62.md). Aucun téléchargement départemental massif n'est lancé : les tailles et licences doivent être contrôlées avant chaque lot.

## Limite de stockage

Le serveur de développement dispose de 20 Go, mais EarthView est plafonné à **15 Go maximum**, afin de préserver au moins 5 Go pour le système et les autres projets. Les gros jeux de données ne sont pas versionnés dans Git. Le projet privilégie les services distants autorisés, les requêtes partielles HTTP Range (COG / PMTiles), les extractions régionales et un cache plafonné.

- Stratégie complète : [docs/storage-strategy.md](docs/storage-strategy.md)
- Configuration du budget : [config/storage-budget.json](config/storage-budget.json)
- Vérification d'espace : `bash scripts/check-storage.sh /opt/earthview-data`

Aucun import de données massif n'est lancé automatiquement.
