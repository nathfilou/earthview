# Catalogue des données

Ce catalogue décrit les sources à intégrer. Une source listée n'est pas forcément déjà importée : le champ **État** le précise.

| Source | Données | État | Licence / vigilance |
|---|---|---|---|
| OpenStreetMap | Routes, bâtiments, adresses, POI, hydrographie | Affichée via tuiles OpenFreeMap | ODbL ; attribution et obligations de partage à vérifier selon les dérivés |
| OpenFreeMap | Tuiles vectorielles dérivées d'OSM | Connectée au client | Respecter les conditions et quotas du service |
| MapLibre demo terrain | Modèle numérique de terrain en tuiles | Connecté, prototype seulement | Service de démonstration, ne pas considérer comme SLA de production |
| Photon / Komoot | Géocodage et recherche de lieux | Connecté | Service public ; respecter les limites et politiques |
| IGN BD TOPO | Bâtiments, routes, hydrographie, équipements | À intégrer | Licence Etalab 2.0 selon le jeu |
| IGN BD ORTHO | Orthophotographies aériennes | À intégrer | Vérifier millésime, emprise et licence de chaque diffusion |
| IGN RGE ALTI | Altitudes et terrain | À intégrer | Vérifier licence et résolution du produit |
| IGN LiDAR HD | Nuages de points haute densité | À intégrer | Vérifier licence, disponibilité géographique et conditions |
| BDNB | Caractéristiques du bâti | À intégrer | Vérifier version, licence et champs autorisés |
| Mapillary | Images de rue et métadonnées | À évaluer | API et licence ; ne pas aspirer les images hors autorisation |
| KartaView | Images de rue | À évaluer | Vérifier licence, API et conditions de réutilisation |
| IGN Géoplateforme WMTS | Orthophotos et autres fonds raster IGN publiés en tuiles | Service identifié, couches à configurer | Vérifier la couche, l'attribution et les conditions du produit |
| IGN Géoplateforme WMS-Raster | Images raster géographiques à la demande | Service identifié, couches à configurer | Service ouvert ; limites d'appels et attribution à respecter |
| Open-Meteo Forecast API | Météo actuelle et prévisions horaires : température, pluie, neige, nuages, vent | Connectée au panneau météo du prototype | Attribution CC BY 4.0 ; offre gratuite destinée aux usages non commerciaux, vérifier les conditions avant toute exploitation commerciale |
| Météo-France API | Modèles météo nationaux et données radar | À évaluer pour les couches avancées | Compte et souscription API nécessaires ; respecter les conditions de chaque produit |

## Règles d'import

Chaque jeu importé doit avoir un manifeste avec : identifiant, éditeur, URL de source, date d'acquisition, date de publication, version, emprise, CRS, résolution, licence, attribution, droits de redistribution, usage commercial, transformations et empreinte du fichier. Ne pas importer une source si ces champs ne sont pas établis.

Aucun jeu national n'est actuellement embarqué dans le dépôt. La carte web consomme des tuiles distantes ; elle ne constitue pas un miroir complet des bases sources.