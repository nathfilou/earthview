# Secteur pilote — Pas-de-Calais (62)

## Décision

Le premier secteur de données détaillées d'EarthView est le **département du Pas-de-Calais (code INSEE 62)**, dans les Hauts-de-France.

La couverture logique du pilote est le département entier, mais cela ne signifie pas que tous les fichiers seront téléchargés en entier. Le stockage reste plafonné à 15 Go pour EarthView sur un volume de 20 Go partagé avec d'autres projets.

Configuration : [../config/pilot-area.json](../config/pilot-area.json).

## Principe d'acquisition

Le département sert d'emprise de référence pour les requêtes et les extractions. Les données lourdes sont acquises progressivement, et seulement après estimation de leur taille. Les couches qui peuvent être consommées légalement à distance restent en streaming.

### Ordre retenu

1. **Limite administrative** — extraire le polygone officiel du département 62 depuis IGN ADMIN EXPRESS COG. La bbox sera calculée depuis cette géométrie, jamais approximée à la main.
2. **BD TOPO** — bâtiments, routes, voies ferrées, ponts, tunnels, hydrographie et équipements. Privilégier le lot départemental GeoPackage si sa taille est compatible ; sinon utiliser les classes FlatGeobuf / GeoParquet en flux ou une extraction plus petite.
3. **OpenStreetMap** — compléter les attributs utiles et les objets non couverts. Ne pas télécharger France entière. Une extraction régionale Hauts-de-France n'est acceptable que si sa taille est vérifiée et si l'extraction filtrée ne dépasse pas le quota ; sinon utiliser une extraction par emprise via un service adapté.
4. **RGE ALTI** — terrain. Commencer par une résolution adaptée et quelques dalles représentatives ; le MNT national ou départemental haute résolution n'est pas requis pour le premier test.
5. **BD ORTHO** — imagerie aérienne. Priorité au flux IGN autorisé ; pas de copie locale complète du département. Ne mettre en cache que si les conditions du service le permettent.
6. **LiDAR HD** — données très détaillées mais potentiellement volumineuses. Sélectionner des dalles ciblées (zone urbaine, zone rurale, relief ou littoral) après inspection de la couverture et estimation des tailles. Ne pas télécharger tout le département.
7. **Données complémentaires** — BDNB, BAN, CoSIA / OCS GE, Géorisques et hydrographie après vérification de leur licence, couverture et intérêt réel.

## Règles de stockage obligatoires

- Plafond absolu EarthView : **15 000 000 000 octets**.
- Avertissement : 12 Go ; blocage des nouveaux imports : 13,5 Go.
- Au moins 5 Go doivent rester libres sur le volume partagé.
- Un lot brut ne peut pas dépasser 1,5 Go ; un lot traité ne peut pas dépasser 2,5 Go.
- Limite initiale par import : 500 Mo. Un lot plus grand nécessite une décision explicite et un nouveau calcul du budget.
- Un seul téléchargement lourd à la fois.
- Vérifier la taille annoncée avant téléchargement, puis l'espace nécessaire à l'extraction et au traitement.
- Les données temporaires sont supprimées après validation ou échec ; aucun binaire géographique n'est ajouté à Git.
- Pas de téléchargement massif automatique, ni de copie intégrale des orthophotos ou du LiDAR du département.

Ces seuils sont des garde-fous de conception. Le script scripts/check-storage.sh contrôle le volume global ; il ne contrôle pas encore les quotas par catégorie. Chaque import doit donc aussi vérifier les plafonds de ce document et de config/pilot-area.json.

## Première livraison technique visée

La première livraison doit être suffisamment petite pour valider la chaîne de bout en bout :

- géométrie officielle du département 62 ;
- un extrait BD TOPO des bâtiments, routes et hydrographie ;
- un petit échantillon OSM de la même emprise pour comparaison ;
- quelques dalles de terrain ;
- une couche orthophoto consultée à distance, sans copie locale initiale.

Après cette validation, on étendra la couverture à tout le département par lots, sans dépasser le budget. Les bâtiments et routes doivent conserver leurs identifiants source, leur provenance, leur date et les attributs de hauteur disponibles.

## Sources et références

- [Catalogue IGN / cartes.gouv.fr](https://cartes.gouv.fr/catalogue) — sélectionner Pas-de-Calais, puis le format et le millésime.
- [BD TOPO IGN](https://geoservices.ign.fr/bdtopo) — référentiel topographique, diffusion départementale et formats de flux.
- [ADMIN EXPRESS COG](https://geoservices.ign.fr/adminexpress) — limites administratives officielles.
- [BD ORTHO IGN](https://geoservices.ign.fr/bdortho) — orthophotos ; licence ouverte annoncée pour le produit, vérifier l'édition.
- [RGE ALTI IGN](https://geoservices.ign.fr/rgealti) — modèle numérique de terrain.
- [LiDAR HD IGN](https://geoservices.ign.fr/lidarhd) — couverture et téléchargement par dalles.
- [OpenStreetMap](https://www.openstreetmap.org/) — données sous ODbL ; conserver attribution et analyser les obligations de base dérivée.
- [Documentation IGN sur FlatGeobuf et GeoParquet](https://cartes.gouv.fr/aide/fr/partenaires/ign/generalites-ign/actualites/2026-06-flatgeobuf-geoparquet/) — formats permettant lecture en flux.

## État

- [x] Secteur pilote défini : Pas-de-Calais (62).\n- [x] Contour administratif GeoJSON affiché depuis l'API officielle.\n- [x] Fonds IGN Plan IGN v2 et BD ORTHO disponibles en WMTS dans l'interface.\n- [x] Parcellaire cadastral disponible en surcouche WMTS activable.
- [x] BD TOPO WFS 2.0 branchée à la vue : bâtiments 3D, routes, cours d’eau et végétation, à partir du zoom 12.
- [x] API RGE ALTI branchée pour l’altitude ponctuelle au centre de la caméra.
- [x] Couche raster IGN des pentes activable en WMTS.\n- [x] Style d'interface cartographique simplifié, sans panneaux translucides ni dégradés décoratifs.
- [x] Configuration et plafonds enregistrés dans le dépôt.
- [x] Récupérer la géométrie officielle du département 62 à la volée (API administrative ; pas de copie locale).
- [ ] Brancher le MNT RGE ALTI complet au terrain 3D (l’altitude ponctuelle est déjà connectée).
- [ ] Sélectionner des dalles LiDAR HD et contrôler leur taille avant toute récupération.
- [ ] Lister les tailles exactes des éventuels lots locaux BD TOPO, RGE ALTI et LiDAR HD.
- [ ] Vérifier les licences des millésimes retenus.
- [ ] Si un import local devient nécessaire, importer un premier petit lot et mesurer sa taille réelle.
- [ ] Comparer les géométries BD TOPO / OSM et générer un premier rapport qualité.
