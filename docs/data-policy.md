# Politique de données

EarthView vise une représentation géographique fidèle. Chaque source doit être traçable et ses conditions de réutilisation respectées.

## Interdictions du projet

- Pas de scraping de Google Street View ni de réutilisation d'images/produits dérivés hors des droits accordés.
- Pas de contournement de clés, quotas, restrictions géographiques ou conditions de service.
- Pas de téléchargement massif depuis un service public non prévu pour cela.
- Pas de mélange silencieux entre géométrie réelle et contenu généré.

## Manifeste minimal

```json
{
  "id": "example-dataset",
  "provider": "publisher",
  "sourceUrl": "https://example.org/dataset",
  "version": "2026-01",
  "acquiredAt": "2026-01-01",
  "publishedAt": "2026-01-01",
  "coverage": "France",
  "crs": "EPSG:2154",
  "license": "À renseigner",
  "attribution": "À renseigner",
  "redistribution": "À vérifier",
  "commercialUse": "À vérifier",
  "transformations": []
}
```

## Attribution

Conserver les crédits visibles et les notices de licence exigées par chaque fournisseur. Les obligations peuvent différer entre données brutes, bases dérivées, tuiles et captures d'écran. Faire une revue juridique avant une distribution commerciale.