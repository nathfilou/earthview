# Stratégie de stockage — plafond EarthView

## Contrainte matérielle

Le serveur dispose de 20 Go au total, mais EarthView doit se limiter à **15 Go maximum** afin de laisser au moins 5 Go libres pour le système, les autres projets, les mises à jour et les opérations temporaires.

Cette limite s'applique à l'ensemble des données EarthView stockées localement, pas seulement aux fichiers sources. Les fichiers téléchargés, fichiers transformés, caches, index et temporaires doivent tous être comptés.

## Règle principale : ne pas héberger le monde entier

EarthView ne doit jamais télécharger le monde complet, le planet OSM, l'ensemble des orthophotos IGN ou tous les nuages LiDAR. Les données doivent être consultées à distance ou acquises par petites emprises utiles.

- Privilégier les services de tuiles officiels quand leurs conditions autorisent cet usage.
- Pour les rasters, préférer le streaming COG par requêtes HTTP Range plutôt qu'une copie locale complète. Un COG permet de ne lire que les blocs nécessaires si le serveur et le client prennent en charge les requêtes Range. Voir [OGC COG](https://www.ogc.org/standards/ogc-cloud-optimized-geotiff/).
- Pour les tuiles vectorielles, utiliser PMTiles hébergé à distance ou un fournisseur de tuiles autorisé. PMTiles est un archive unique consultable par requêtes Range, mais reste en lecture seule : une mise à jour nécessite de reconstruire l'archive. Voir [Protomaps PMTiles](https://docs.protomaps.com/pmtiles/).
- Pour OSM, extraire uniquement une petite région ou les objets utiles. Le planet complet est beaucoup trop gros pour ce serveur ; les extractions régionales sont prévues pour cet usage. Voir [OSM — téléchargements](https://wiki.openstreetmap.org/wiki/Downloading_data).
- Pour les nuages de points, garder uniquement les dalles LiDAR du secteur pilote, au format compressé LAZ/COPC si les droits le permettent.
- Ne pas dupliquer les données brutes et transformées si une seule version de travail suffit ; les sources originales importantes restent traçables par provenance et empreinte.
- Les gros fichiers de données ne vont jamais dans Git. Git ne contient que le code, la configuration, les manifestes et la documentation.

## Budget strict (15 Go)

| Poste | Budget maximal |
|---|---:|
| Données brutes de la zone pilote | 1,5 Go |
| Données normalisées / vectorielles | 2,5 Go |
| Terrain et élévation | 1,5 Go |
| Textures / orthophotos locales | 1,5 Go |
| Tuiles et maillages générés | 1,5 Go |
| Cache local | 0,75 Go |
| Temporaires / espace de traitement | 0,75 Go |
| Base de données, index et métadonnées | 0,5 Go |
| Marge interne non allouée | 4,5 Go |
| **Total EarthView** | **15,0 Go** |
| **Réserve hors EarthView** | **au moins 5,0 Go** |

Ce budget est une enveloppe de départ, pas une obligation de remplir chaque poste. Les quotas de catégorie doivent être contrôlés avant chaque import. Si un poste est plein, supprimer ou remplacer les anciennes versions avant d'en importer une nouvelle.

## Organisation des répertoires

```text
/opt/earthview-data/
  raw/          # lots sources de la zone pilote
  processed/    # données nettoyées / normalisées
  terrain/      # MNT et tuiles d'élévation
  imagery/      # orthophotos découpées et compressées
  tiles/        # PMTiles, MVT, maillages
  cache/        # cache jetable, purgeable
  tmp/          # téléchargements incomplets et traitements
  metadata/     # manifestes, rapports, checksums
```

Les fichiers de données sont stockés hors du dépôt Git. Le chemin de données est configurable ; ne pas supposer que le dépôt Git est l'emplacement de stockage.

## Politique de téléchargement

1. Définir une petite emprise pilote avant toute acquisition.
2. Calculer / estimer la taille du lot et vérifier qu'il rentre dans son quota.
3. Télécharger un seul produit à la fois, dans `tmp/`.
4. Vérifier intégrité, licence, CRS, couverture et taille.
5. Transformer en produit de diffusion compact.
6. Valider le produit final puis déplacer atomiquement vers son dossier.
7. Supprimer le temporaire et les sources intermédiaires qui ne sont pas nécessaires.
8. Enregistrer source, version, date, licence, taille et SHA-256 dans le manifeste.
9. Refaire le contrôle global ; arrêter tout import qui ferait dépasser 15 Go.

Ne jamais télécharger une archive complète sans connaître sa taille. Ne jamais extraire une archive sans vérifier l'espace nécessaire à la fois pour l'archive et le contenu décompressé.

## Stratégie par type de données

| Données | Stratégie retenue |
|---|---|
| OSM | Petite extraction régionale ; conserver les objets utiles, pas l'historique complet ni le planet |
| Bâtiments / routes | Stockage vectoriel simplifié et indexé ; conserver les identifiants source |
| MNT | Petites dalles locales et niveaux de résolution adaptés ; fallback distant pour le reste |
| LiDAR | Seulement dalles nécessaires au secteur pilote ; ne pas garder les nuages bruts après conversion et validation si leur conservation n'est pas nécessaire |
| Orthophotos | Streaming distant si autorisé ; sinon petite emprise, compression et pyramides de résolution |
| Occupation du sol | Raster catégoriel compact ou tuiles, pas de copie multi-millésime par défaut |
| Météo | Pas d'archives locales massives ; cache de courte durée et données horodatées |
| Images de rue | Ne pas mettre en cache ni redistribuer sans autorisation explicite |
| Maillages 3D | Charger à la demande ; LOD et compression ; pas de doublons de versions |

## Cache et versions

- Cache avec TTL et taille maximale explicite.
- Cache supprimable sans perte des données sources.
- Pas de cache permanent d'un fournisseur si ses conditions l'interdisent.
- Une seule version active par produit et emprise ; anciennes versions supprimées après validation de la nouvelle, sauf besoin historique explicite.
- Les temporaires sont purgés après succès ou échec.
- Pas de duplication de fichiers par copie : préférer déplacement atomique, liens ou stockage objet selon le système.

## Seuils de sécurité

- À 12 Go : avertissement (80 % du plafond).
- À 13,5 Go : bloquer les nouveaux imports (90 %).
- À 15 Go : plafond dur ; aucun import, génération ou cache additionnel.
- Toujours conserver au moins 5 Go libres sur le volume total de 20 Go.
- Si les autres projets consomment davantage, réduire le plafond EarthView en conséquence : 15 Go est un maximum, pas une réservation garantie.

## Ce qui ne doit pas être fait

- Pas de planet OSM, ni de miroir mondial.
- Pas de téléchargement France entière de LiDAR HD ou d'orthophotos.
- Pas de copie complète de Copernicus / Sentinel.
- Pas de stockage de gros binaires dans le dépôt Git.
- Pas de cache sans limite.
- Pas de téléchargement simultané de gros lots.
- Pas de suppression automatique des données sources validées sans sauvegarde / règle de rétention.

## Références techniques

- [OGC Cloud Optimized GeoTIFF](https://www.ogc.org/standards/ogc-cloud-optimized-geotiff/)
- [PMTiles](https://docs.protomaps.com/pmtiles/)
- [OpenStreetMap — téléchargement des données](https://wiki.openstreetmap.org/wiki/Downloading_data)


## Streaming côté joueur et limite réseau du VPS

- Les tuiles cartographiques, le relief et les API météo/géographiques doivent être demandés directement par le navigateur au fournisseur lorsque ses conditions CORS, quotas et licences le permettent. Le VPS EarthView ne doit pas servir de proxy aux gros flux.
- Ne jamais télécharger une dalle LiDAR complète pour simplement afficher une petite zone. Préférer COPC/HTTP Range si le fournisseur autorise et expose réellement les requêtes partielles ; sinon utiliser des dérivés raster WMTS/COG ou des tuiles 3D multi-LOD.
- Le client ne garde que les données utiles à la vue courante. Annuler les requêtes obsolètes, limiter la concurrence, les points visibles, la résolution et le nombre de tuiles.
- Les effets météo et l’éclairage solaire sont calculés en mémoire dans le navigateur. Ils ne nécessitent aucun pack d’assets permanent.
- Le cache HTTP natif du navigateur reste sous le contrôle du navigateur et du fournisseur. Un futur cache applicatif IndexedDB devra être borné, versionné, évictable (LRU) et désactivable ; aucune copie hors ligne permanente par défaut.
- Ne pas promettre que les ressources temporaires sont toutes supprimées à la fermeture : le cache HTTP standard peut survivre selon les règles du navigateur. Les ressources mémoire/canvas de l’application sont, elles, libérées à la fermeture de la page.
- À environ 10 Mbit/s sur le VPS, le trafic des tuiles et données directement chargées par le joueur ne doit pas transiter par le VPS. Le débit du joueur et celui du fournisseur restent les limites réelles.
