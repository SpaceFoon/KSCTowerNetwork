# `kerbin-stock` body basemaps

Equirectangular vector basemaps for stock-Kerbol bodies. Loaded by `BodyMap.tsx`
via the URL pattern `/maps/kerbin-stock/{bodyName}.svg`.

## Why placeholders are committed

The plugin no longer emits per-body SVG plates. `TowerBasemapBaker` now
extracts the home body's scaled-space color and biome textures as PNG layers
(`bytesBase64`) and POSTs them to `/v1/world-maps/{sessionId}`; there is no
`BakeAllBodies`/`BakeBody` bulk-bake button and no multi-body route. Regenerating
a non-home body plate is currently not supported; edit the placeholder by hand.

Until those bakes exist, this directory ships **simple flat-color placeholders**
(one solid rect per body, in roughly the body's in-game appearance) so the
TowerDesk map renders something recognizable when a controller focuses Mun /
Minmus / Duna / etc. The placeholder viewBox matches the real bake (596x298) so
the navaid and graticule overlays line up either way.

## How to replace a placeholder with a real bake

1. Start KSP with **only stock parts + the KSCTowerNetwork plugin** (no planet
   packs).
2. Enter the Space Center and let `TowerBasemapBaker` run for the home body
   (Kerbin) - it auto-publishes via the existing flow.
3. Non-home bodies cannot be baked yet (see above); skip this step.
4. Commit. Drop the placeholder.

The home body (Kerbin) default basemap is controlled by `web/public/maps/basemap.json`
(`kerbin-base-schematic.svg` plus live bake when connected). This directory is for
**other** bodies when the operator focuses them in the tower UI.

