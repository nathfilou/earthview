# EarthView

**EarthView est un jeu d'exploration 3D du monde réel**, pas une carte 3D. Le dépôt contient maintenant un premier prototype jouable basé sur Three.js, avec déplacement libre, caméra à la première ou troisième personne et un terrain local de test.

## Prototype actuel

- Moteur 3D WebGL avec Three.js, JavaScript natif ES modules, HTML et CSS.
- Déplacement WASD / flèches, course avec Shift, regard à la souris via Pointer Lock.
- Bascule première / troisième personne.
- Terrain réel du Pas-de-Calais chargé à la demande depuis le service altimétrique IGN RGE ALTI, découpé en chunks de 256 m et échantillonné sur une grille de 65 × 65 points (pas de 4 m). Éclairage solaire lié à l'heure locale.
- Coordonnées géographiques approximatives calculées depuis la zone de départ du Pas-de-Calais.
- Aucun pack de textures ou de modèles volumineux : texture du sol générée en mémoire, géométries simples et arbres instanciés.

**Limite importante :** les volumes utilisent les empreintes BD TOPO, mais les façades, fenêtres, toitures détaillées et intérieurs ne sont pas encore reconstruits. Les routes sont simplifiées pour le rendu. La couverture dépend des données disponibles ; l’accès WFS et l’alignement complet doivent encore être validés dans le navigateur.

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
- Ajouter le streaming de chunks, le LOD et la libération des ressources hors champ.
- Améliorer le rendu architectural (toitures/façades), ajouter végétation réelle, orthophotos et collisions.
- Ajouter collisions, gravité, interaction et exploration des intérieurs.
- Ajouter une météo 3D et un environnement dynamique crédibles.
- Mesurer FPS, mémoire GPU, RAM, stockage cache et débit réseau sur la machine cible.

Voir docs/architecture.md et docs/storage-strategy.md.
