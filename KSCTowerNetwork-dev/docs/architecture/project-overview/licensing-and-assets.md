# Licensing

KSCTowerNetwork code, configs, schemas, scripts and original art are released
under the **MIT License** (see [`LICENSE`](../../../LICENSE)).

Some bundled **map** art is third-party work and carries its own license:

- **`web/public/maps/earth-topo5*.svg`** — adapted from Wikimedia Commons
  *World_topo_5layers.svg* by Dbachmann, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) /
  GFDL.

Kerbin’s default tower plate is in-repo (**`kerbin-base-schematic.svg`**) or live
textures from the player’s game session — not NC-licensed chart plates.

Third-party notes for anything else live in [`NOTICE.md`](../../NOTICE.md).

## Optional chart installation

Third-party chart bundles are not included. `web/scripts/install_charts.py` renders and indexes a separately downloaded upstream PDF into `web/dist/charts/` after the web build (or an explicit output folder). `web/scripts/chart-requirements.txt` lists the Python dependencies. `web/scripts/install-charts.ps1` and `web/scripts/install-charts.sh` set up an isolated Python environment and run the installer. The empty Charts page links to the upstream PDF and `web/public/charts/README.md`. See [installation instructions](../reference/AEROCHART_REFERENCE.md).

## Restored planet globe files

The solar-system view includes `web/src/components/SystemArtwork.tsx` and
`PlanetGlobe.tsx`, integrated by `SystemSchematic.tsx`. Globe source selection
and provenance live in `web/src/data/globeTextures.ts` and
`globeAssetSources.ts`; texture selection has a focused regression suite.
`scripts/import-globe-textures.py` imports optional local images into ignored
`web/public/globes/`; license/source manifests and the asset README remain in
Git. `web/globe-preview.html` and `src/previews/GlobePreview.tsx` provide the
development gallery. See [WEB_SPA.md](../components/WEB_SPA.md#solar-system-artwork-and-planet-globes).

For the October 10 legacy comparison, restored map/globe connections and verification evidence, see [MIGRATION_PARITY.md](../../archive/MIGRATION_PARITY.md).
