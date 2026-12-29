# Architecture

## Current prototype

The browser client currently owns a minimal Three.js scene. The globe is a visual placeholder and must not be mistaken for real geographic coverage.

## Planned modules

- `data-catalog/`: dataset registry, source URLs, licences, attribution, coverage and timestamps.
- `ingestion/`: reproducible import and validation jobs.
- `geo-store/`: PostGIS schemas and spatial indexes.
- `tiling/`: geographic tile/chunk addressing and level-of-detail selection.
- `world-streaming/`: client-side loading, caching and eviction.
- `rendering/`: terrain, buildings, roads, materials and vegetation.
- `interiors/`: optional building interior generation from valid footprints and constraints.

## Data integrity rules

Every dataset must record its source, licence, attribution requirements, geographic coverage, resolution, capture/update date and processing version. Conflicting sources must retain provenance and confidence; do not silently overwrite one source with another.

## France-first, global-ready

Use standard geographic coordinates and a global tile scheme from the beginning. France is the initial data coverage, not a hard-coded world boundary.
