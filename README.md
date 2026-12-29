# EarthView

**EarthView est un véritable jeu d'exploration 3D du monde réel**, pas une carte 3D. Le prototype Three.js comprend le déplacement libre et commence à afficher le relief, les photos aériennes, les bâtiments et les routes réels autour du joueur.

## Prototype actuel

- Moteur 3D WebGL avec Three.js, JavaScript natif ES modules, HTML et CSS.
- Déplacement WASD / flèches, course avec Shift, regard à la souris via Pointer Lock.
- Bascule première / troisième personne.
- Relief réel RGE ALTI streamé directement depuis l’IGN par chunks de 256 m (grille 65 × 65, pas de 4 m).
- Orthophotos aériennes IGN demandées par WMS pour chaque chunk (1024 × 1024), affichées sans dépendre de l'éclairage nocturne, avec tentative de la couche haute résolution BD ORTHO 20 cm puis repli sur la couche photographique standard.
- Textures de surface pour façades, briques, pierre, enduit, béton, bois, tuiles, ardoises, métal et asphalte ; choix guidé par les attributs de matériaux BD TOPO quand ils sont renseignés.
- Empreintes BD TOPO des bâtiments extrudées en volumes 3D ; hauteurs BD TOPO utilisées quand elles existent.
- Tronçons routiers BD TOPO convertis en rubans 3D posés sur le relief ; requêtes locales renouvelées pendant le déplacement.
- Coordonnées géographiques approximatives calculées depuis la centre-ville de Béthune, dans le Pas-de-Calais.
- Aucun gros jeu de données stocké dans le dépôt : les ressources géographiques sont streamées directement depuis l’IGN et libérées hors zone.

**Limite importante :** les textures de façades et de toitures sont actuellement procédurales et adaptées aux matériaux décrits dans BD TOPO ; ce ne sont pas encore des photos réelles prises sur chaque bâtiment. Les fenêtres, portes, gouttières, cheminées et intérieurs ne sont pas encore reconstruits. Les routes sont simplifiées pour le rendu. La couverture dépend des données disponibles ; l’accès WFS et l’alignement complet doivent encore être validés dans le navigateur.

## Commandes

- WASD ou flèches : se déplacer
- Souris : regarder autour
- Shift : courir
- Échap : libérer la souris
- Bouton en haut : changer de caméra

## Architecture cible

Le jeu sera construit autour de chunks géographiques streamés autour du joueur :
1. terrain réel à partir de modèles numériques d'élévation ;
2. routes, bâtiments et hydrographie issus de données ouvertes et licenciées ;
3. végétation, mobilier et détails avec instancing et LOD ;
4. collisions, interactions et intérieurs ;
5. météo spatialisée, cycle solaire et saisons.

Les sources haute résolution seront demandées à la zone utile seulement. Les données détaillées iront directement du navigateur vers leurs fournisseurs quand leurs conditions le permettent, sans faire transiter les gros flux par le VPS.

## Budget de stockage et réseau

Plafond strict du projet : **15 Go** sur le volume partagé de 20 Go. Ne pas versionner de gros jeux de données dans Git. Favoriser le streaming, les formats tuilés/partiels, les LOD, la compression et un cache joueur borné avec expiration. Le cache applicatif sera nettoyé selon un budget ; le navigateur ne permet toutefois pas de garantir la suppression de son cache HTTP général à la fermeture.

Le VPS dispose d'environ 10 Mbit/s : ne pas l'utiliser comme proxy pour les orthophotos, MNT ou nuages LiDAR lourds.

## Technologies et déploiement

- JavaScript natif, sans TypeScript et sans étape de compilation obligatoire.
- Three.js chargé en module depuis jsDelivr.
- Servir le dossier via Apache/Nginx en HTTP(S), jamais en file://.
- Le prototype nécessite une connexion Internet pour charger Three.js.

## Étapes à venir

- Ajouter le fallback mondial Copernicus DEM et améliorer la résolution adaptative du relief.
- Étendre le streaming aux chunks de bâtiments, routes, eau et végétation ; ajouter LOD et cache borné.
- Améliorer le rendu architectural (toitures/façades), ajouter végétation réelle, collisions, gravité et interactions.
- Construire des intérieurs explorables sans les présenter comme des données réelles si leur géométrie est simulée.
- Ajouter une météo 3D et un environnement dynamique crédibles.
- Mesurer FPS, mémoire GPU, RAM, stockage cache et débit réseau sur la machine cible.

Voir docs/architecture.md et docs/storage-strategy.md.
