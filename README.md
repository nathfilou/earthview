# EarthView

Explorateur 3D de la Terre, construit à partir de données cartographiques réelles. Le prototype démarre en France et utilise un système de coordonnées mondial dès le départ.

## Ce qui fonctionne déjà

- Globe interactif, navigation, inclinaison et zoom.
- Fond cartographique vectoriel OpenStreetMap via OpenFreeMap.
- Relief 3D via le jeu de tuiles de démonstration MapLibre.
- Extrusion des bâtiments cartographiés lorsque le zoom est suffisant et que les tuiles les fournissent.
- Affichage des routes, contrôle du relief et des bâtiments.
- Recherche de lieux et adresses via Photon (Komoot).
- Géolocalisation du navigateur.
- URL partageable avec position, zoom, inclinaison et orientation (hash MapLibre).

## Hébergement statique (sans build)

Le site fonctionne directement depuis `index.html`. Aucun Node.js, npm, TypeScript ou bundler n'est nécessaire. Il suffit de servir le dossier du dépôt avec Apache, Nginx ou un hébergement de fichiers statiques.

Pour tester localement :

```bash
python3 -m http.server 8080
```

MapLibre est chargé depuis un CDN et les données viennent de services distants : une connexion Internet est nécessaire.

## Données et limites actuelles

Le rendu utilise des services de tuiles publics distants : aucune base de données nationale n'est téléchargée dans ce dépôt. La couverture, les attributs et les détails dépendent des données OpenStreetMap et des fournisseurs. Les bâtiments 3D sont des extrusions de géométries cartographiques, pas des scans photogrammétriques ni des modèles d'intérieur. Le relief de démonstration est adapté au prototypage, pas à une production à grande échelle.

Sources et attributions : OpenStreetMap contributors (ODbL), OpenFreeMap, MapLibre demo terrain, Photon/Komoot. Les attributions visibles dans la carte doivent rester activées. Respecter les politiques d'utilisation et limites de chaque service ; ne pas lancer de téléchargements massifs depuis des endpoints publics.

## Feuille de route

1. Pipeline d'import contrôlé des jeux IGN (BD TOPO, BD ORTHO, RGE ALTI, LiDAR HD) et OSM régional.
2. Stockage PostGIS, tuiles vectorielles auto-hébergées et cache CDN.
3. Maillage terrain haute résolution, textures aériennes licenciées et LOD.
4. Façades réalistes via imagerie explicitement licenciée.
5. Intérieurs procéduraux cohérents avec les empreintes et usages des bâtiments ; intérieurs réels uniquement avec des sources autorisées.

Voir [docs/data-policy.md](docs/data-policy.md) et [docs/architecture.md](docs/architecture.md).