# EarthView

Explorateur 3D de la Terre construit à partir de données géographiques réelles. Le prototype commence dans le Pas-de-Calais (62), avec un système de coordonnées mondial.

## Technologies
- JavaScript natif avec modules ES, sans TypeScript.
- HTML et CSS séparés.
- MapLibre GL JS ; aucun bundler ni compilation obligatoire.

## Fonctionnalités du prototype
- Globe interactif, navigation, inclinaison, zoom et URL partageable.
- Fonds OpenFreeMap/OSM, Plan IGN v2 et BD ORTHO.
- Parcellaire cadastral IGN et couche des pentes IGN en WMTS.
- Limite officielle du Pas-de-Calais via l'API administrative.
- BD TOPO en direct via WFS 2.0 : bâtiments extrudés selon leur hauteur, routes, cours d'eau, plans d'eau et zones de végétation.
- Requêtes BD TOPO limitées à l'emprise visible, après temporisation, à partir du zoom 12 ; maximum 1 800 objets par classe et requête.
- RGE ALTI via l'API d'altimétrie pour afficher l'altitude au centre de la caméra.
- Relief 3D actuel basé sur les tuiles de démonstration MapLibre ; le MNT RGE ALTI complet n'est pas encore le terrain du moteur.
- Météo ponctuelle Open-Meteo, recherche Photon et géolocalisation navigateur.
- Globe 3D activé, éclairage solaire dynamique (jour, crépuscule, nuit) selon la position, la date et l’heure.
- Effets visuels légers de pluie/neige pilotés par la météo, dessinés côté navigateur sans packs d’assets.

## Arborescence
- `index.html` : interface.
- `assets/css/style.css` : styles.
- `assets/js/main.js` : démarrage et orchestration.
- `assets/js/map.js` : création MapLibre.
- `assets/js/layers.js` : fonds, terrain et couches IGN.
- `assets/js/ign-data.js` : WFS BD TOPO et altimétrie RGE ALTI.
- `assets/js/weather.js` : météo et liaison des conditions aux effets.
- `assets/js/environment.js` : position du soleil, éclairage dynamique, horloge locale et particules météo temporaires.
- `assets/js/search.js` : recherche.
- `assets/js/controls.js` : commandes et géolocalisation.
- `config/data-sources.json` : registre des sources et états d'intégration.

## Hébergement
Aucun `npm install`, `npm run build` ou compilation TypeScript n'est nécessaire. Servir le dossier avec Apache ou Nginx. Les modules JavaScript doivent être servis via HTTP(S), pas ouverts en `file://`.

Test local : `python3 -m http.server 8080`.

Une connexion Internet est nécessaire. Les sources IGN actives sont interrogées à distance ; aucune base nationale n'est téléchargée dans le dépôt. Respecter les quotas et conditions d'utilisation des fournisseurs.

## Ce qui reste à intégrer
- Le MNT RGE ALTI complet sous forme de tuiles d'altitude pour remplacer le terrain de démonstration.
- LiDAR HD ciblé (dalles LAZ/COPC), conversion en données de terrain/toitures et LOD.
- BD FORÊT, CoSIA, OCS GE et BDNB.
- BAN pour les adresses, Géorisques, Hub'Eau/Sandre et données de transport.
- Socle mondial : Copernicus DEM, ESA WorldCover, Sentinel-1/2, Natural Earth et GEBCO.
- Météo spatiale/radar, CAMS, FIRMS, Copernicus Marine, nuages volumétriques et effets météo avancés.
- Images de rue et modèles de façades uniquement lorsque les licences autorisent explicitement les usages et dérivés envisagés.

Les bâtiments affichés par BD TOPO sont des extrusions de géométries et d'attributs, pas des scans photogrammétriques ni des intérieurs réels. L'orthophoto ne fournit pas les façades. Aucune récupération automatique de Google Street View n'est effectuée.

## Stockage
Le plafond strict d'EarthView est de **15 Go** sur un volume de 20 Go. Les données géographiques lourdes ne sont pas versionnées dans Git. Priorité au streaming, aux requêtes BBOX et aux dalles ciblées. Le LiDAR HD peut peser environ 500 Mo à 2 Go par dalle de 1 km² : ne pas lancer de téléchargement massif.

- Catalogue des sources : [docs/data-catalog.md](docs/data-catalog.md)
- Plan d'ingestion : [docs/data-ingestion-plan.md](docs/data-ingestion-plan.md)
- Politique de données : [docs/data-policy.md](docs/data-policy.md)
- Stratégie de stockage : [docs/storage-strategy.md](docs/storage-strategy.md)
- Budget : [config/storage-budget.json](config/storage-budget.json)
- Contrôle manuel : `bash scripts/check-storage.sh /opt/earthview-data`

## Licences et attribution
Les données IGN citées comme ouvertes restent soumises à leurs fiches et conditions propres. OSM est sous ODbL ; Open-Meteo, OpenFreeMap, Photon et MapLibre ont leurs propres conditions. Conserver les crédits visibles et vérifier les droits de redistribution, d'usage commercial et de création de dérivés avant toute mise en production.

**Important :** les sources marquées `active` dans le registre sont branchées au prototype, pas nécessairement testées dans un navigateur ni garanties sans interruption. Les autres sont cataloguées, mais ne sont pas présentées comme intégrées.


## Réalisme et optimisation réseau

L’éclairage solaire et les particules météo simples sont calculés localement dans le navigateur. Aucun pack météo/soleil lourd n’est téléchargé. Les tuiles et données distantes doivent aller directement du navigateur au fournisseur, sans proxy par le VPS, afin de préserver sa bande passante (environ 10 Mbit/s). Les données détaillées seront chargées par emprise et niveau de détail ; le LiDAR ne devra jamais être téléchargé en entier pour une petite vue. Voir [la stratégie de stockage et de streaming](docs/storage-strategy.md).

Le globe et l’éclairage sont intégrés au prototype, mais il ne s’agit pas encore du moteur de jeu 3D final : le relief reste une source de démonstration et les bâtiments sont des extrusions cartographiques. Les effets pluie/neige sont visuels et ne simulent pas encore l’accumulation, le vent physique ou les nuages volumétriques.
