# Catalogue des données géographiques

Ce catalogue est l'inventaire des sources candidates du futur jeu 3D. Une source listée n'est pas forcément téléchargée ou intégrée. Les états distinguent les services utilisés dans le prototype, les services identifiés et les données restant à acquérir.

## Objectif et niveaux de détail

La France est la première zone de qualité maximale, mais le système doit être mondial dès le départ. Utiliser une hiérarchie : monde (données globales), pays/région (référentiels nationaux), zone locale (LiDAR et orthophotos détaillées), site exceptionnel (maillages 3D licenciés). Chaque objet doit conserver provenance, date, précision estimée et confiance.

## 1. France — données prioritaires

| Source | Données utiles au jeu | État | Documentation |
|---|---|---|---|
| IGN BD TOPO | Bâtiments, hauteurs, routes, voies ferrées, ponts, tunnels, hydrographie, équipements, végétation, toponymes, infrastructures | WFS actif pour bâtiments, routes, cours d’eau et végétation ; classes complémentaires à ajouter | [Fiche BD TOPO](https://geoservices.ign.fr/bdtopo) · [data.gouv.fr](https://www.data.gouv.fr/datasets/bd-topo-r) |
| IGN BD TOPO Express | Éditions plus fréquentes pour suivre les évolutions | À étudier | [IGN](https://geoservices.ign.fr/bdtopo) |
| IGN BD TOPO Différentiel | Changements géométriques et attributaires entre éditions | À étudier | [IGN](https://geoservices.ign.fr/bdtopo) |
| IGN BD ORTHO | Orthophotos aériennes RGB / infrarouge selon campagnes | WMS actif pour les chunks du terrain (tentative couche 20 cm, repli photographie standard) ; acquisition locale non effectuée | [IGN](https://geoservices.ign.fr/bdortho) |
| IGN RGE ALTI | Modèle numérique de terrain, relief et pentes | API d’altitude ponctuelle active ; grille d’altitudes RGE ALTI utilisée pour générer les chunks de terrain 3D à la demande | [IGN](https://geoservices.ign.fr/rgealti) |
| IGN LiDAR HD | Nuages de points 3D, terrain, végétation, toitures et structures visibles selon couverture | Priorité haute, à acquérir | [IGN](https://geoservices.ign.fr/lidarhd) |
| IGN BD FORÊT | Essences et peuplements forestiers | À étudier | [Catalogue IGN](https://geoservices.ign.fr/) |
| IGN OCS GE / CoSIA | Occupation du sol détaillée : bâti, végétation, routes, sols artificialisés | À étudier, couverture variable | [Catalogue IGN](https://geoservices.ign.fr/) |
| IGN ADMIN EXPRESS | Pays, régions, départements, communes et limites administratives | À acquérir | [Catalogue IGN](https://geoservices.ign.fr/) |
| Plan IGN | Référence cartographique, noms et contrôle visuel | WMTS actif | [Plan IGN](https://geoservices.ign.fr/planign) |
| Géoplateforme WMTS | Orthophotos et couches raster IGN publiées en tuiles | Plan, BD ORTHO, cadastre et pentes actifs | [GetCapabilities](https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetCapabilities) |
| Géoplateforme WMS-Raster | Couches raster à la demande | Service identifié | [GetCapabilities](https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetCapabilities) |
| Géoplateforme WFS / vecteur / TMS | Objets et tuiles selon les produits diffusés | WFS BD TOPO actif pour 5 classes ; TMS à étudier | [Documentation](https://geoservices.ign.fr/documentation) |
| BDNB | Attributs du parc immobilier, typologies et caractéristiques disponibles | À étudier | [BDNB](https://bdnb.io/) |
| Base Adresse Nationale | Adresses, numéros, voies et points d'adresse | API de recherche active en France ; Photon en secours mondial | [API Adresse](https://adresse.data.gouv.fr/api-doc/adresse) |
| Cadastre / PCI | Parcelles, sections et bâtiments cadastraux ; référence foncière, pas une vérité architecturale | À étudier | [Cadastre Etalab](https://cadastre.data.gouv.fr/) |
| Transport.data.gouv.fr | Données de mobilité et transports publics | À compléter | [Portail transport](https://transport.data.gouv.fr/) |
| Sandre / Hub'Eau | Cours d'eau, plans d'eau, bassins, stations et ouvrages selon jeux | À compléter | [Sandre](https://www.sandre.eaufrance.fr/) · [Hub'Eau](https://hubeau.eaufrance.fr/) |
| Géorisques | Zones inondables, mouvements de terrain et autres aléas | À étudier, couche informative | [Géorisques](https://www.georisques.gouv.fr/) |
| Météo-France | Modèles AROME / ARPEGE et produits radar selon accès | À étudier | [Portail API](https://portail-api.meteofrance.fr/) |

Les produits RGE concernés sont annoncés en Licence Ouverte pour les ressources concernées. Ne pas généraliser cette licence à tous les produits IGN : vérifier la fiche, le millésime et les conditions de chaque ressource.

## 2. Socle mondial et européen

| Source | Couverture / contenu | Utilisation prévue | État |
|---|---|---|---|
| OpenStreetMap | Monde : routes, bâtiments, chemins, adresses, POI, rails, eau, usages du sol | Réseau géographique mondial de base | Utilisé indirectement via le style actuel ; ingestion dédiée à faire |
| Copernicus DEM GLO-30 / GLO-90 | Modèle numérique de surface mondial, résolution nominale 30 m / 90 m selon produit | Relief mondial de secours | À acquérir | 
| Copernicus Land Monitoring Service | Occupation du sol, végétation, eau, imperméabilisation, mouvements du sol et variables de surface | Biomes et environnement | À étudier |
| ESA WorldCover | Couverture terrestre mondiale 10 m, cartes 2020 et 2021 | Arbres, cultures, eau, bâti, herbe et autres classes | À acquérir |
| Sentinel-2 | Imagerie optique multispectrale mondiale et répétée | Textures, végétation, changements | À étudier ; nuages et traitement nécessaires |
| Sentinel-1 | Radar SAR, observation jour/nuit et par temps nuageux | Eau, humidité et changements | À étudier |
| Landsat (USGS / NASA) | Archives optiques et thermiques mondiales | Historique et évolution | À étudier |
| Natural Earth | Pays, frontières, villes, fleuves et côtes à petite échelle | Niveau global éloigné / fallback | À acquérir |
| GEBCO | Bathymétrie mondiale des océans | Fonds marins et relief sous-marin | À étudier ; licence par édition à vérifier |
| WorldPop | Estimations spatialisées de population | Densité d'ambiance agrégée, jamais individus | À étudier |
| Copernicus Urban Atlas | Occupation du sol urbaine européenne et produits spécialisés, dont hauteurs de bâtiments dans certaines zones | Complément urbain européen | À étudier |
| OpenAerialMap | Imagerie aérienne publiée par contributeurs, couverture variable | Complément visuel après contrôle des droits | À étudier |

Références : [Copernicus DEM](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) · [CLMS](https://land.copernicus.eu/) · [Documentation CLMS](https://documentation.dataspace.copernicus.eu/Data/CopernicusServices/CLMS.html) · [ESA WorldCover](https://esa-worldcover.org/en/data-access) · [Copernicus Data Space](https://dataspace.copernicus.eu/) · [Natural Earth](https://www.naturalearthdata.com/) · [GEBCO](https://www.gebco.net/) · [OpenStreetMap](https://www.openstreetmap.org/).

## 3. Images de rue et apparence réelle

| Source | Apport | Règle |
|---|---|---|
| Mapillary | Photos de rue, séquences et métadonnées | Utiliser seulement les API et droits autorisés ; contrôler les droits sur images et dérivés |
| KartaView | Photos de rue contributives | Vérifier API, licence et redistribution |
| IGN / collectivités | Campagnes aériennes et parfois obliques locales | Contrôler droits et millésime |
| Photogrammétrie / scans 3D publics | Maillages réels de sites ou bâtiments | Import uniquement si dérivés et redistribution permis |
| Contributions communautaires | Photos, scans et corrections | Consentement, modération, provenance et licence obligatoires |

Une orthophoto vue du dessus ne révèle pas les façades. Une empreinte et une hauteur ne décrivent pas un bâtiment complet. Les images de rue ne donnent pas automatiquement le droit de reconstruire, entraîner un modèle ou redistribuer un modèle 3D. Aucun scraping de Google Street View.

## 4. Météo, atmosphère et environnement

| Source | Variables / produits | Rôle | État |
|---|---|---|---|
| Open-Meteo Forecast API | Température, ressenti, humidité, pluie, neige, nuages, vent, code météo, prévisions horaires | Météo ponctuelle du prototype | Utilisée dans le panneau |
| Météo-France | Modèles locaux et radar selon catalogue / accès | Météo France plus détaillée | À étudier |
| Copernicus Atmosphere Monitoring Service (CAMS) | Aérosols, poussières, ozone et composition atmosphérique | Brume et qualité de l'air | À étudier |
| NASA FIRMS | Détection satellite de feux actifs | Événements environnementaux horodatés | À étudier |
| Copernicus Marine Service | Océan, vagues, courants et température de surface | Mer dynamique | À étudier |
| Global Surface Water | Étendue et évolution historique de l'eau | Plans d'eau et contexte hydrologique | À étudier |
| Stations météo ouvertes | Observations locales selon réseaux | Comparaison / correction des modèles | À étudier, qualité variable |

Le panneau actuel Open-Meteo interroge le point situé au centre de la carte. Les conditions alimentent désormais des effets locaux simples de pluie/neige et l’horloge solaire pilote la lumière et le ciel. Ce n’est pas encore une couche météo spatiale, une carte radar ou une simulation atmosphérique volumétrique.\n\nLes fonds IGN sont chargés à la demande depuis les services WMTS : ils ne sont pas téléchargés sur le serveur et ne consomment donc pas de quota disque EarthView hors éventuels caches du navigateur ou du fournisseur. Distinguer prévisions, observations et archives.

## 5. Données temporelles et ambiance

- Imagerie satellite multi-dates et archives aériennes : saisons, urbanisation, végétation et changements du littoral.
- Historique OSM : changements cartographiques, sous réserve ODbL et des outils utilisés.
- Données climatiques historiques et normales : saisons et climat, pas météo en direct.
- Éclairage nocturne satellite (NASA Black Marble / VIIRS) : intensité agrégée à grande échelle, pas position exacte de chaque lampe.
- Fuseaux horaires et calcul solaire : lever/coucher du soleil et durée du jour selon coordonnées et date.
- Marées : hauteurs et horaires dans les zones couvertes.
- Événements naturels : feux, inondations, tempêtes et séismes via flux fiables et horodatés.

## 6. Déjà branché au prototype

| Source | Fonction actuelle | Limites |
|---|---|---|
| OpenFreeMap Liberty | Style cartographique vectoriel dérivé d'OSM | Pas de base OSM auto-hébergée dans le projet |
| MapLibre demo terrain | Relief de démonstration | Pas un fournisseur de production |
| Photon / Komoot | Recherche géographique | Service distant, quotas à respecter |
| Open-Meteo | Météo ponctuelle au centre de la caméra | Pas de radar ni météo volumétrique |
| IGN WMTS Plan IGN v2 | Fond topographique IGN sélectionnable dans l'interface | Intégré en flux WMTS, sans stockage local |\n| IGN WMTS BD ORTHO | Photographies aériennes sélectionnables dans l'interface | Intégré en flux WMTS, sans stockage local |\n| IGN WMTS Parcellaire Express | Parcelles cadastrales en surcouche activable | Intégré en flux WMTS, sans stockage local |\n| IGN ADMIN EXPRESS / API découpage administratif | Contour officiel du Pas-de-Calais | Limite GeoJSON affichée dans le prototype |\n| IGN BD TOPO GeoParquet / FlatGeobuf | Bâtiments, routes, hydrographie et équipements | Endpoint et formats identifiés ; import/traitement applicatif restant à faire |

## 7. Ordre d'intégration recommandé

1. Référentiel : OSM régional + BD TOPO + ADMIN EXPRESS + BAN ; dédoublonner et documenter les conflits.
2. Terrain : RGE ALTI et LiDAR HD en France ; Copernicus DEM en fallback mondial.
3. Textures : BD ORTHO et Sentinel-2 / autres images autorisées, avec dates et pyramides multi-résolution.
4. Occupation du sol : CoSIA / OCS GE / BD FORÊT en France ; WorldCover / CLMS en fallback mondial.
5. Bâtiments : hauteurs, toitures et attributs BD TOPO / LiDAR ; BDNB pour enrichissement.
6. Réseaux et eau : routes, ponts, tunnels, rails, rivières, lacs, côtes, ports.
7. Météo et temps : grille météo, radar autorisé, cycle solaire, saisons, nuages et effets atmosphériques.
8. Détails locaux : images de rue et maillages 3D dont les droits sont vérifiés.
9. Monde vivant : population agrégée, éclairage nocturne, marées, événements et changements historiques.

## 8. Vérifications obligatoires

Pour chaque ressource, contrôler licence exacte/version, attribution, partage à l'identique, usage commercial, redistribution et droits sur dérivés ; couverture, résolution, précision horizontale/verticale, date et fréquence ; format, CRS, unités et datum vertical ; quotas, authentification, SLA et autorisation de cache/hébergement ; données personnelles, visages, plaques, propriétés privées et sécurité des infrastructures.

Aucune source n'est « libre pour tout » par défaut. Les licences de plusieurs couches ne doivent pas être fusionnées sans analyse : une base combinée peut créer des obligations spécifiques.

## Références officielles principales

- [Catalogue RGE IGN](https://www.data.gouv.fr/datasets/referentiel-a-grande-echelle-rge)
- [BD TOPO](https://geoservices.ign.fr/bdtopo)
- [Données ouvertes IGN](https://www.ign.fr/institut/des-donnees-et-logiciels-ouverts-au-service-de-la-nation)
- [Données géographiques data.gouv.fr](https://www.data.gouv.fr/pages/donnees-geographiques)
- [Copernicus Land Monitoring Service](https://documentation.dataspace.copernicus.eu/Data/CopernicusServices/CLMS.html)
- [ESA WorldCover — accès et licence](https://esa-worldcover.org/en/data-access)
- [Copernicus DEM](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)


## 9. Intégrations réellement actives dans EarthView

Les intégrations ci-dessous sont des appels distants : elles ne téléchargent pas de base complète sur le serveur.

| Source | Endpoint / couche | Usage réellement implémenté | Limite actuelle |
|---|---|---|---|
| BD TOPO bâtiments | WFS 2.0 `BDTOPO_V3:batiment` | Empreintes et extrusion 3D avec attribut `hauteur`, requête par BBOX | Chargement à partir du zoom 12 ; 1 800 objets max par requête |
| BD TOPO routes | WFS 2.0 `BDTOPO_V3:troncon_de_route` | Réseau routier vectoriel à la demande | Pas encore de routage ni de trafic |
| BD TOPO cours d'eau | WFS 2.0 `BDTOPO_V3:cours_d_eau` et `BDTOPO_V3:plan_d_eau` | Réseau hydrographique vectoriel | Affichage 2D |
| BD TOPO végétation | WFS 2.0 `BDTOPO_V3:zone_de_vegetation` | Polygones de végétation, activation manuelle | Pas encore de détail d'essences |
| RGE ALTI | API altimétrie `resource=ign_rge_alti_wld` | Altitude ponctuelle au centre de la caméra | Ce n'est pas encore le MNT complet utilisé pour le terrain 3D |
| IGN pentes | WMTS `ELEVATION.SLOPES` | Surcouche raster de pentes activable | Visualisation, pas géométrie de terrain |
| Plan IGN v2 / BD ORTHO / Cadastre | WMTS Géoplateforme | Fonds et parcelles à la demande | Couverture, échelle et millésime selon service |

### Endpoints IGN utilisés

- WFS : `https://data.geopf.fr/wfs/ows` ; requêtes WFS 2.0 en `CRS:84`, avec BBOX et sortie GeoJSON.
- Altimétrie : `https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json`.
- WMTS : `https://data.geopf.fr/wmts`.

Les requêtes BD TOPO sont retardées après le déplacement de la carte, annulées lorsqu'une nouvelle emprise arrive et désactivées sous le zoom 12. Cela limite les transferts et évite de charger la France entière. Le plafond de 1 800 objets par classe peut tronquer les secteurs très denses : une vraie diffusion de production devra utiliser des tuiles vectorielles découpées et mises en cache.

## 10. Sources cataloguées mais non intégrées au rendu

- **LiDAR HD** : données classées au format LAZ/COPC. L'IGN décrit des dalles de 1 km² pouvant peser environ 500 Mo à 2 Go chacune ; aucune récupération automatique n'est lancée. Sélectionner une dalle seulement après contrôle de la couverture et du budget disque.
- **BD FORÊT, CoSIA et OCS GE** : disponibles comme référentiels d'occupation du sol, mais pas encore transformés en couches de rendu EarthView.
- **BDNB** : enrichissement sémantique du bâtiment à connecter après contrôle des identifiants, de la couverture et de la licence.
- **BAN** : géocodage/adresses ; le prototype utilise encore Photon pour la recherche.
- **Géorisques, Hub'Eau/Sandre et transport.data.gouv.fr** : sources thématiques recensées, endpoints et couches à sélectionner avant affichage.
- **Copernicus DEM, ESA WorldCover, Sentinel-1/2, CAMS, FIRMS, Copernicus Marine et GEBCO** : socle mondial et environnemental candidat ; pas encore branché au moteur.
- **Mapillary et KartaView** : images de rue soumises à des conditions spécifiques ; aucune image ni géométrie de façade n'est aspirée automatiquement.

Le catalogue n'affirme donc pas que chaque source est déjà disponible dans le jeu. Les états sont distingués dans `config/data-sources.json`. Les sources distantes actives n'occupent pas le quota local de 15 Go hors cache temporaire du navigateur ou des fournisseurs.


La recherche d'adresses utilise désormais la **Base Adresse Nationale (BAN)** en priorité pour la France, avec Photon comme repli lorsque la BAN ne renvoie aucun résultat. La BAN ne remplace pas le géocodeur mondial.


## 11. Terrain réel RGE ALTI branché au moteur

Le moteur Three.js interroge le service altimétrique IGN avec la ressource `ign_rge_alti_wld` (RGE ALTI). Pour chaque chunk de 256 m, le navigateur envoie une grille de 65 × 65 coordonnées géographiques via POST, puis construit un maillage de terrain à partir des altitudes reçues.

- Chargement initial des 9 chunks autour du joueur, puis déplacement de la fenêtre de streaming avec le joueur.
- Les chunks éloignés sont retirés de la scène et leurs buffers GPU sont libérés.
- Une seule file de requêtes sérialisée avec temporisation limite la pression sur le service.
- Aucun MNT n'est stocké dans le dépôt ou sur le VPS ; les altitudes sont récupérées directement par le navigateur.
- La résolution du maillage de jeu est ici de 4 m entre échantillons : c'est un compromis initial de performance, pas la résolution native complète du RGE ALTI.
- Le terrain est ancré autour de 50.53071° N, 2.63947° E (centre-ville de Béthune) pour le secteur pilote. Le référentiel géographique est ensuite converti en coordonnées locales métriques.

La documentation IGN indique que l'API altimétrique accepte des appels POST multi-points et que la ressource `ign_rge_alti_wld` correspond au RGE ALTI. L'API est limitée à 5 requêtes par seconde par adresse IP. Le client limite volontairement sa cadence. Voir la [documentation officielle du calcul altimétrique](https://cartes.gouv.fr/aide/fr/guides-utilisateur/utiliser-les-services-de-la-geoplateforme/calcul-altimetrique/).

**À valider dans le navigateur :** CORS du service, format exact de la réponse selon la ressource, temps de réponse et qualité du maillage. L'intégration est committée mais n'a pas encore été testée dans une session de jeu réelle.


## 12. Premier rendu urbain 3D : BD TOPO et BD ORTHO

Le moteur Three.js interroge désormais les couches IGN BD TOPO `BDTOPO_V3:batiment` et `BDTOPO_V3:troncon_de_route` en WFS autour du joueur. Les empreintes de bâtiments sont extrudées en volumes, avec la hauteur disponible ou une estimation à partir du nombre d’étages. Les tronçons routiers sont convertis en rubans 3D et conformés au relief.

Le relief reçoit également une texture aérienne BD ORTHO depuis le WMS IGN, demandée directement par le navigateur pour chaque chunk de terrain (256 m, image 512 × 512). Les textures sont libérées avec les chunks lorsqu’ils sortent du rayon de streaming ; elles ne sont pas stockées dans Git ni relayées par le VPS.

- Emprise urbaine BD TOPO : environ 440 m de côté autour du joueur (rayon de 220 m).
- Rafraîchissement après environ 140 m de déplacement ; requêtes précédentes annulées.
- Plafonds : 1 400 bâtiments et 900 tronçons routiers par requête.
- Les géométries sont regroupées par matériau pour réduire les draw calls.
- Les façades, ouvertures, toitures détaillées, végétation réelle et intérieurs restent à construire.

Le WFS de la Géoplateforme est documenté en WFS 2.0 et annoncé avec une limite de 30 requêtes/seconde par IP. Voir [la fiche API WFS officielle](https://www.data.gouv.fr/dataservices/api-geoplateforme-diffusion-dobjets-wfs), [les évolutions BD TOPO de décembre 2025](https://cartes.gouv.fr/aide/fr/partenaires/ign/generalites-ign/actualites/2026-01-bdtopo-evolutions/) et [le catalogue RGE](https://www.data.gouv.fr/datasets/referentiel-a-grande-echelle-rge).

**À valider dans le navigateur :** CORS, noms de couches WFS disponibles, format des propriétés, orthophoto WMS et alignement altimétrique. Le code est committé mais n’a pas encore été exécuté dans une session de jeu réelle.


## 13. Textures du monde et matériaux architecturaux

Le terrain reçoit les photographies aériennes IGN par chunk depuis le WMS. EarthView tente d'abord `HR.ORTHOIMAGERY.ORTHOPHOTOS` (BD ORTHO haute résolution), puis revient à `ORTHOIMAGERY.ORTHOPHOTOS` si la couche détaillée n'est pas disponible pour l'emprise. Les images sont demandées en 512 × 512 pixels pour un chunk de 256 m ; la résolution effectivement visible dépend donc aussi de la résolution source et de l'échelle de rendu.

Les bâtiments BD TOPO fournissent notamment les attributs de matériaux des murs et de la toiture, en plus de la hauteur et du nombre d'étages. EarthView utilise ces champs lorsqu'ils existent pour choisir des textures procédurales adaptées : brique, pierre, enduit, béton, bois, tuiles, ardoise et métal. Les surfaces routières reçoivent une texture d'asphalte procédurale.

Ces textures de façade/toiture sont des matériaux répétables générés en mémoire par le navigateur : elles ne sont pas des photographies propres à chaque bâtiment. Les ouvertures, menuiseries, gouttières, cheminées et détails architecturaux restent à reconstruire. Les textures partagées sont mises en cache en mémoire ; elles ne sont pas ajoutées au dépôt et ne sont pas envoyées par le VPS.

Références : [attributs BD TOPO — descriptif officiel](https://geoservices.ign.fr/sites/default/files/2025-08/DC_BDTOPO_3-5.pdf) ; [catalogue BD TOPO](https://www.data.gouv.fr/datasets/bd-topo-r) ; [couches orthophotographiques IGN](https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetCapabilities).
