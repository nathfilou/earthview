# Plan d'ingestion des données

Ce plan transforme le catalogue en pipeline réalisable. Il ne déclenche aucun téléchargement massif : chaque lot est limité à une emprise utile, vérifié et versionné.

## Étapes obligatoires par jeu

1. Enregistrer fournisseur, URL, version, date d'acquisition, date de publication et couverture.
2. Vérifier licence exacte, crédits, usage commercial, redistribution et droits sur les dérivés.
3. Télécharger par emprise ou par tuiles selon les conditions du fournisseur.
4. Conserver les fichiers bruts immuables et calculer SHA-256.
5. Valider format, CRS horizontal et vertical, unités, géométries invalides et valeurs manquantes.
6. Convertir vers un format de travail sans perdre identifiants ni métadonnées.
7. Dédupliquer et fusionner avec règles documentées.
8. Générer les produits de diffusion et tests de qualité.
9. Publier les attributions et journaliser mise à jour ou retrait.

## Manifeste de chaque lot

```json
{
  "datasetId": "ign-bdtopo",
  "provider": "IGN",
  "product": "BD TOPO",
  "sourceUrl": "https://geoservices.ign.fr/bdtopo",
  "version": "edition exacte",
  "acquiredAt": "YYYY-MM-DD",
  "publishedAt": "YYYY-MM-DD",
  "coverage": "emprise ou identifiant de tuile",
  "horizontalCrs": "EPSG:2154",
  "verticalDatum": "à renseigner",
  "resolution": "à renseigner",
  "license": "licence exacte",
  "attribution": "crédit exact",
  "commercialUse": "allowed | restricted | unknown",
  "redistribution": "allowed | restricted | unknown",
  "derivativeRights": "à documenter",
  "sha256": "empreinte du fichier brut",
  "transformations": [],
  "qualityReport": "chemin du rapport"
}
```

## Lots pilotes

### A — France, zone test
Choisir une petite zone avec centre-ville, pavillonnaire, routes, cours d'eau, agriculture et relief. Ne pas commencer par la France entière.

- BD TOPO : bâtiments, transport, hydrographie et équipements.
- RGE ALTI : MNT de référence.
- BD ORTHO : texture aérienne, après validation des droits.
- OSM : chemins et attributs complémentaires.
- LiDAR HD : seulement si la zone pilote est couverte.

### B — Fallback mondial
- OSM extrait par pays ou région.
- Copernicus DEM GLO-30.
- ESA WorldCover.
- Natural Earth pour les niveaux de zoom éloignés.

### C — Environnement
- Open-Meteo pour prototype météo.
- Sentinel-2 / CLMS pour végétation et occupation du sol.
- Sentinel-1 et services météo/radar pour les phénomènes nuageux et précipitations, après vérification des produits et conditions.

## Tests qualité minimum

- Couverture et trous spatiaux calculés.
- Géométries invalides et auto-intersections.
- Bâtiments en double et conflits d'identifiants.
- Hauteurs nulles, aberrantes ou sans unité.
- Cohérence des routes aux intersections et des cours d'eau.
- Continuité du terrain aux frontières de tuiles.
- Résolution, millésime et décalage d'orthophoto.
- Taille, temps de décodage, mémoire et débit par chunk.
- Attribution exigée présente dans l'interface et les exports.

## Repli

Si la donnée haute résolution est absente, interdite de redistribution ou trop coûteuse à servir, utiliser le niveau de couverture inférieur et conserver un indicateur de confiance. Ne jamais fabriquer une fausse donnée observée pour masquer un trou.
