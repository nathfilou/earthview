# EarthView

EarthView is an experimental 3D Earth exploration project. The first prototype targets France, while the architecture is designed to scale globally.

## Goals

- Build a performant, streamed 3D world from verifiable geographic datasets.
- Keep source provenance and licence metadata for every imported dataset.
- Separate data ingestion, geographic storage, world streaming and rendering.
- Avoid invented geographic features: procedural generation may fill visual gaps, but must follow explicit rules.

## Stack

- TypeScript + Vite
- Three.js for the first browser-based rendering prototype
- Later: PostGIS for geographic storage and a dedicated data-processing pipeline

## Development

```bash
npm install
npm run dev
```

## Project status

Early foundation. No real-world dataset is bundled yet. Dataset importers must document source, licence, attribution, coverage, resolution and update date before data is used.
