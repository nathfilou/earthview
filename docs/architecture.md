# Architecture du jeu EarthView

## Direction

EarthView est un **jeu vidéo 3D d'exploration libre**. Le joueur se déplace dans un environnement à l'échelle du monde ; l'interface cartographique n'est pas le rendu principal. Three.js fournit le rendu WebGL, le contrôleur, les objets, la physique à venir et le streaming de scènes.

## État du prototype

Le premier prototype jouable utilise :
- Three.js en module ES chargé depuis un CDN ;
- un contrôleur WASD avec Pointer Lock, course et vues première/troisième personne ;
- un terrain de test procédural, une végétation instanciée et quelques maisons simples ;
- un éclairage solaire basique dérivé de l'heure locale.

Le relief est maintenant demandé au service altimétrique de la Géoplateforme IGN avec la ressource `ign_rge_alti_wld`. Le client échantillonne une grille de 33 × 33 points par chunk de 256 m, construit un maillage Three.js et conserve uniquement les chunks proches du joueur. Les coordonnées restent ancrées autour de 50.48 N, 2.28 E.

## Architecture cible

    Données géographiques mondiales + données nationales plus précises
           ↓
    Index spatial / manifeste de provenance et licences
           ↓
    Sélection des chunks autour du joueur
           ↓
    Téléchargement direct et partiel des données
           ↓
    Workers : décodage, triangulation, simplification
           ↓
    Cache local borné et versionné
           ↓
    Scène Three.js : terrain + routes + bâtiments + eau + végétation
           ↓
    LOD / frustum culling / occlusion / instancing
           ↓
    Contrôleur + collisions + interactions + environnement

## Système géospatial

- Référentiel global : longitude/latitude et identifiants de tuiles stables.
- Coordonnées locales de rendu : repère métrique centré sur le joueur (origine flottante) pour éviter les imprécisions numériques à l'échelle de la Terre.
- Terrain : MNT découpé en chunks avec niveaux de résolution adaptatifs.
- France : RGE ALTI, BD TOPO, BD FORÊT, LiDAR HD selon disponibilité, précision et licence.
- Monde : Copernicus DEM, OSM, ESA WorldCover et autres sources dont les conditions autorisent l'usage visé.
- Chaque donnée conserve sa source, sa date, son système de coordonnées, son unité, sa précision et sa licence.

## Streaming et mémoire

- Charger seulement les chunks dans le rayon utile, avec préchargement dans la direction du déplacement.
- Annuler les requêtes devenues inutiles.
- Décharger géométries, textures, buffers et matériaux quand les chunks sortent du rayon.
- Instancing pour les arbres, lampadaires et objets répétés.
- LOD géométrique et textural selon distance et budget GPU.
- Workers pour le décodage et la préparation.
- Cache joueur borné en taille et expiration ; ne pas supposer que le navigateur supprimera automatiquement son cache HTTP à la fermeture.
- Dégradation progressive : données locales haute résolution, données régionales, puis données globales plus grossières.

## Budget

- Maximum absolu sur le stockage du projet : **15 Go**.
- Pas de données géographiques brutes lourdes dans Git.
- Le VPS est limité à environ 10 Mbit/s : les gros flux de données doivent aller directement du navigateur aux fournisseurs lorsque c'est autorisé.
- Mesurer séparément stockage serveur, cache navigateur, RAM et mémoire GPU.

## Réalisme

Les bâtiments doivent provenir de géométries et attributs géographiques réels lorsque disponibles. Les façades et intérieurs ne doivent pas être présentés comme exacts sans source adaptée. Les intérieurs procéduraux seront signalés comme simulés.

Le soleil doit être calculé à partir de la date, de l'heure et de la position réelle. La météo devra être spatialisée et horodatée ; les effets visuels ne doivent pas être confondus avec des observations réelles.

## Qualité et validation

Chaque étape doit être testée dans un navigateur réel. Suivre FPS, temps de chargement, débit, mémoire CPU/GPU, nombre de chunks et taux de cache. Ne pas annoncer une intégration comme testée avant de l'avoir vérifiée.
