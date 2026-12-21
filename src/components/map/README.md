# PetaKerja MapCanvas

The hero map surface: a hand-built [Leaflet 1.9.4](https://leafletjs.com/) canvas wrapped in a
`forwardRef` React Native Web component. No `react-leaflet`, no default Leaflet marker images, no
extra chrome (zoom buttons, popups, etc. belong to the parent).

| File | Purpose |
| --- | --- |
| `MapCanvas.tsx` | Leaflet lifecycle, panes, layers, events, camera handle, hover preview. |
| `mapVisuals.ts` | Pure icon/artwork builders (teardrop pins, numbered draft handles, ghost handle) + safe colour/label helpers. |
| `leaflet.css` | Scoped Leaflet overrides (`leaflet/dist/leaflet.css` is imported first by `MapCanvas.tsx`). |
| `types.ts` | Contract for consumers (now includes the optional `basemap` prop). Re-exported from `index.ts`. |
| `index.ts` | Convenience barrel: `MapCanvas` (named + default) and the contract types. |

`MapCanvas.tsx` imports both Leaflet's stylesheet and `./leaflet.css`, so integration needs no extra
CSS wiring.

## Integration

```tsx
import { useRef } from 'react';
import { View } from 'react-native';
import { MapCanvas } from '../components/map/MapCanvas';
import type { MapCanvasHandle } from '../components/map/types';

const mapRef = useRef<MapCanvasHandle>(null);

<View style={{ flex: 1, minHeight: 0 }}>
  <MapCanvas
    ref={mapRef}
    features={features}
    selectedId={selectedId}
    mode={mode}              // 'browse' | 'point' | 'polyline' | 'polygon'
    draft={draft}            // { type: 'polyline' | 'polygon', coordinates } | null
    basemap="satellite"      // optional: 'streets' (default, OSM) | 'satellite' (Esri World Imagery)
    onMapPress={(coordinate) => { /* clear selection / add vertex / create point */ }}
    onFeaturePress={(id) => { /* select (browse mode only) */ }}
    caseStudy={caseStudyDataset}       // optional read-only sample group; null hides it
    visibleCaseLayerIds={['genangan']} // which sample layers render
    selectedCase={null}               // { layerId, polygonId } | null
    onCasePolygonPress={(layerId, polygonId) => { /* show read-only detail */ }}
    onMapReady={() => { /* optional: hide loading overlay */ }}
  />
</View>

mapRef.current?.zoomIn();
mapRef.current?.zoomOut();
mapRef.current?.focusOn(feature);
mapRef.current?.focusOnCoordinate({ latitude: -7.7713, longitude: 110.3778 }, 16);
mapRef.current?.fitAll(features);
mapRef.current?.fitAll([], caseStudyBoundsCorners); // optional extra coordinates
```

The parent **must give the wrapper a height** (the root is `flex: 1; position: relative; min-height: 0`).
In the PetaKerja workspace the map is a sibling of the sidebar / bottom sheet / draw dock — it is not
covered by them. A wrapper `View` with `flex: 1` is all that is needed.

The map is created once per mount. Prop changes rebuild only Leaflet layers in dedicated panes, so
camera position is preserved and the map instance is never recreated. All callbacks are read through
refs, so stale closures are impossible. `onMapReady` fires **once per component instance** (including
under React StrictMode double-effects). Repeated mount/unmount is supported; cleanup removes all
Leaflet DOM and listeners, and a stale container `_leaflet_id` is recovered defensively.

## Behaviour

### Saved features

- **Point** — custom 40×51 teardrop `divIcon` (48×61 when selected): feature-colour fill, cream inner
  dot, white outline, soft ground shadow. Selected adds a cream + feature-colour ground ring, an inner
  cream ring, larger glyph, higher z-order. Hover lifts the glyph; keyboard focus draws a forest glow.
  `title` is `feature.name`.
- **Polyline** — cream casing beneath a rounded coloured stroke (4.2px → 6.4px when selected) plus a
  soft coloured halo and drop shadow when selected. Selected lines show small cream vertex handles.
- **Polygon** — cream casing, translucent coloured fill (0.17 → 0.30 selected), coloured outline
  (2.6px → 3.6px selected), halo/glow, vertex handles when selected.
- Colours come from `FEATURE_COLORS`; malformed colour keys fall back to the type's default palette
  entry. Invalid/"empty" features are skipped rather than throwing. One or two-point drafts are
  handled gracefully.
- Layer order is deterministic via dedicated panes: case-study polygons (400) < casings (405) < fills/strokes (410) < hit targets
  (415) < selected handles (420) < draft (425) < hover preview (430/435) < Leaflet marker/tooltip panes
  (600+). Selected features are added last within each pane.

### Interactions & propagation

- `onMapPress({ latitude, longitude })` fires for clicks/taps on the map background in **every** mode.
  It is suppressed when a saved feature was activated, via both `bubblingMouseEvents: false` and
  marking the native event `_stopped` (Leaflet's map event loop checks that flag).
- In **browse** mode saved pins, polylines and polygons are interactive:
  - Pin: inner real `<button type="button" class="pk-pin__button" aria-label="Pilih objek: <name>"
    aria-pressed>` inside the `.leaflet-marker-icon.pk-pin[title][data-feature-id]` wrapper. Native
    button keyboard activation (Enter/Space) produces a click that bubbles to Leaflet and selects the
    feature — no keydown hack required.
  - Polyline / polygon: a generous invisible `.pk-hit` path (30px stroke for lines, 28px stroke +
    full interior for polygons), `role="button"`, `tabindex="0"`, `aria-label="Pilih objek: <name>"`,
    `aria-pressed`, `data-feature-id`, `data-feature-type`. Enter/Space and pointer/touch activation
    call `onFeaturePress`. Hover (desktop) slightly strengthens the visible stroke/fill; focus-visible
    paints a soft dark halo.
- In **draw** modes (`point` / `polyline` / `polygon`):
  - no hit paths are created, pins render as non-focusable static spans with `pointer-events: none`,
    so taps pass through saved overlays to the map and add a vertex / point;
  - cursor is a crosshair on the map (grabbing while panning);
  - double-click zoom is disabled so double-taps never zoom the canvas while placing vertices.
- All feature text (name/id) is applied via DOM `setAttribute` / Leaflet `title` options — never
  interpolated into HTML strings. Only palette hex values, static SVG and numbers go into `divIcon`
  markup.

### Contoh kasus baca-saja (opsional)

- `caseStudy` is a separate `CaseStudyDataset` contract (not `MapFeature`), because source polygons can
  have holes. Each polygon's `rings` array is `[outer, ...holes]` in `[lat, lng]`; `L.polygon` receives
  the nested rings and SVG `fill-rule: evenodd` punches out the holes. `visibleCaseLayerIds` filters the
  group; passing `caseStudy={null}` clears only this layer group and never touches user features.
- Case-study polygons render in `pk-case-vectors-pane` (`zIndex 400`), below every editable feature
  pane. The visible path is non-interactive. While `mode === 'browse'`, a map click first asks the
  screen-space picker whether any visible case polygon contains the tap (smallest containing polygon
  wins when land-use overlays overlap) or has a boundary within 18 CSS px. This avoids overlapping
  invisible hit paths stealing taps from tiny flood fragments. A picked polygon invokes
  `onCasePolygonPress(layerId, polygonId)` instead of `onMapPress`; a background click still calls
  `onMapPress`.
- Selected case polygons get a thicker/heavier fill, move to the front of the case pane, and are
  reported via `data-case-selected="layerId:polygonId"` on the map root. Pins/lines/polygons from
  `features` remain interactive above the sample as before.

### Draft + hover preview

- Draft polyline: cream casing + dashed coloured line (`9 8`) + numbered handles (1..N). Last handle is
  filled, larger and gently pulsing (disabled under reduced motion). Last vertex emphasis is visible
  while drawing.
- Draft polygon: automatically closes and fills (fill 0.15) once there are 3 vertices; with 2 vertices
  it renders as an open dashed segment so it never looks like a broken area. Numbered handles as above.
- Desktop hover (pointer type `mouse` only): dashed preview from the last vertex to the cursor, plus a
  faded closing edge from the cursor back to the first vertex for polygons (hidden when within 9px of
  the first vertex), a cursor dot, and a dashed **ghost handle** showing the next vertex number.
  Cleared on map mouseout/leave, drag start, zoom start, click, and when the draft prop changes.
- Touch/pen never depend on hover. Touch `pointerdown`/`touchstart` (and any synthetic compatibility
  mouse events within 900ms) clear/suppress the preview; no ghost lingers after a tap.

### Imperative camera handle

| Method | Behaviour |
| --- | --- |
| `zoomIn()` / `zoomOut()` | `setZoom(current ± 1)` with a 280ms animation, clamped to `mapConfig.minZoom/maxZoom`. |
| `focusOn(feature)` | Point or single coordinate → `flyTo(coord, max(currentZoom, 16))`. Line/polygon → `flyToBounds(all vertices, maxZoom 16)` with the asymmetric padding below. Empty/invalid geometry → flies to the initial view. |
| `focusOnCoordinate(coord, zoom?)` | `flyTo` with explicit zoom (clamped to config), or `max(currentZoom, 16)` when omitted. Invalid coordinates are ignored. |
| `fitAll(features, extraCoordinates?)` | All valid coordinates of all features plus optional extra coordinates (the workspace passes four case-study bounds corners): single unique coordinate → `flyTo` zoom 16; multiple → `flyToBounds(..., maxZoom 16)`; empty (or all invalid) → initial center/zoom 14. Polygon/polyline vertices are all included. |

- Animations: `flyTo`/`flyToBounds` use `duration: 0.65`; `prefers-reduced-motion: reduce` switches to
  instant `setView`/`fitBounds` and disables CSS transitions/pulse.
- Padding (from the workspace layout: floating top chrome ≈64px, top-right controls ≈56px wide,
  bottom-left attribution):
  - `paddingTopLeft: [56, 88]`, `paddingBottomRight: [68, 56]`.
  - `fitAll` adds **46px extra top headroom when the fitted set contains point pins** so a pin glyph
    (up to 57px above its coordinate when selected) clears the desktop WorkspaceChip (bottom ≈76px) and
    mobile top bar (bottom ≈66px). Coordinates therefore stay ≥134px from the top when pins are
    fitted; lines/areas alone use 88px.
  - On unusually small containers (< ~300px one side) padding shrinks proportionally (min 60%) so a fit
    still works.
- Leaflet's `zoomSnap: 1` means `fitBounds` floors the computed zoom to an integer. On a 390px-wide
  phone a small feature may therefore be re-centered at its current zoom rather than zoomed in;
  `focusOn(point)`/explicit zooms still reach 16/17. This keeps basemap tiles crisp at integer zooms.

### Basemap: peta jalan & citra satelit

- `basemap` is optional and defaults to `'streets'` (`mapConfig.tileUrl`, OpenStreetMap).
  `'satellite'` uses **Esri World Imagery**
  (`server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`).
  Definitions live in `src/config/map.ts` (`basemaps`, `basemapList`, `isBasemapId`, `getBasemap`).
- The tile layer is created in its own effect: changing `basemap` removes only the old
  `L.TileLayer` and adds the new one. Camera position, panes, saved/draft layers, selection,
  handlers and the Leaflet map instance are untouched. Leaflet's attribution control updates
  automatically (OSM credits ↔ Esri credits).
- The root receives `data-basemap="streets|satellite"` (set in a layout effect before the first
  tile paint) and tile layers get `.pk-basemap-tiles--streets|satellite` classes.
- Tile grading lives in `leaflet.css` and resolves theme tokens from `src/styles/global.css`:
  - light: warm, desaturated OSM; near-natural satellite imagery;
  - dark: OSM tiles are inverted to an ink map (`invert/hue-rotate/...`); satellite imagery is
    dimmed. The grade is applied to `.leaflet-tile-pane`, never to pins/vector overlays.
- Custom providers: `EXPO_PUBLIC_MAP_TILE_URL` (streets),
  `EXPO_PUBLIC_MAP_SATELLITE_TILE_URL` and `EXPO_PUBLIC_MAP_SATELLITE_ATTRIBUTION` (satellite).
  `detectRetina` turns on only when the chosen URL contains `{r}`. Never drop provider attribution.

### Lifecycle, layout & polish

- Panes are created once; the basemap tile layer is swapped by its own effect (see above). `ResizeObserver` on the root schedules
  `map.invalidateSize({ animate: false, pan: false })` in a rAF (plus `window.resize`,
  `orientationchange`, `visualViewport.resize` fallbacks). `pan: false` keeps map content anchored when
  the sheet swaps for the draw dock (map grows/shrinks), so features don't jump; the SVG renderers are
  resized correctly (Leaflet sizes them to viewport × 1.2 for its 10% renderer padding).
- The root `.pk-map` has `position: relative; z-index: 0; isolation: isolate` so all Leaflet
  z-indexes (200–1000) are contained in one stacking context and sibling overlays sit above the map.
  Empty map areas contain no transparent blocker; `.leaflet-container` receives background clicks
  reliably.
- `touch-action: none` on the map container: tapping/dragging/pinching belongs to Leaflet; no browser
  double-tap zoom, pull-to-refresh or scroll chaining. Pin buttons use `touch-action: none` too.
- The attribution control is bottom-left, `prefix: false`, with a small theme-aware blurred pill and
  a "Spatiora ·" brand prefix (CSS `::before`), linking to OpenStreetMap or Esri depending on the
  active basemap. Its corner is constrained on the right (`right: 132px`) so
  the credit never collides with the floating "Tampilan" control at the map's bottom-right. In
  desktop draw mode the floating DrawDock overlaps the map's bottom-centre, so the attribution is
  lifted (`margin-bottom: 106px` at `min-width: 1024px`) to stay readable above the dock. On
  mobile/tablet the dock is a sibling below the map and no lift is needed.
- Tiles inherit the basemap/theme grade described above so stylised overlays stay dominant; tune
  `--pk-tile-filter-*` in `src/styles/global.css` if you swap basemaps.

## E2E / DOM hooks

- Root: `data-testid="map-canvas"` (from RN `testID`), classes `pk-map`, `pk-map--browse` or
  `pk-map--drawing`, Leaflet classes. `data-basemap` (`streets` | `satellite`), `data-mode`,
  `data-zoom`, `data-feature-count`,
  `data-selected-id`, plus `data-case-layer-count`, `data-case-polygon-count`,
  `data-case-visible-layers`, and `data-case-selected` are kept in sync for assertions.
- Pins: `.pk-pin[data-feature-id][title][data-feature-type="point"]`, selected adds
  `pk-pin--selected` + `data-selected="true"`. Browse-mode accessible control:
  `.pk-pin__button[aria-label="Pilih objek: <name>"][aria-pressed]`. Draw mode: `.pk-pin__button--static`.
- Vector hit paths (browse only): `.pk-hit[data-feature-id][role="button"][aria-label][tabindex="0"]`,
  polygons add `.pk-hit--area`, selected adds `aria-pressed="true"` + `data-selected="true"`.
- Visible vectors: `.pk-casing`, `.pk-line`, `.pk-area` (plus `--selected`), `.pk-glow`,
  `.pk-vertex-handle`, `.pk-pin`, `.pk-draft-shape(.pk-draft-shape--area)`, `.pk-draft-casing`,
  `.pk-draft-handle(.pk-draft-handle--last|--ghost)`, `.pk-draft-preview-line`,
  `.pk-draft-preview-closing`, `.pk-draft-preview-cursor`.
- Case-study polygons (non-interactive SVG paths): `.pk-case-polygon` plus
  `.pk-case-polygon--{genangan|pertanian|permukiman}` and `.pk-case-polygon--selected`, with
  `data-case-layer`, `data-case-polygon`, `data-case-polygon-number`. Click/tap picking is resolved
  at map level; e2e helpers click a boundary point from the path's `getPointAtLength`.
- Clicking a `.pk-hit` with `locator.click()` uses the bounding-box centre; for L-shaped polylines
  click a known segment/vertex screen point (or a vertex) instead. Polygon hit areas cover the full
  interior, so centre clicks work for convex shapes.

## Basemap note

The street basemap defaults to OpenStreetMap standard tiles; `mapConfig.tileUrl` /
`tileAttribution` remain as aliases for that definition. `satellite` defaults to Esri World Imagery
(`Tiles © Esri — Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community`).
Both providers are public endpoints with usage policies — for production traffic use your own
provider/key through the environment variables above and keep the required attribution.
`detectRetina` is enabled only when the configured URL contains `{r}`; no `{r}` → normal tiles.
No Leaflet marker images or icon assets are used, so there is no image 404 risk.

## Verification done locally

- `npx tsc --noEmit` clean.
- Expo production web export succeeds; Leaflet + override CSS are bundled into `_expo/static/css`.
- Playwright (system Chrome) against the integrated workspace, desktop 1440×900 and touch
  mobile/tablet 390×844 / 820×1180: pin/line/polygon selection, propagation (no background press on
  feature press), keyboard activation, draw modes (crosshair, non-interactive overlays, dashed draft,
  numbered/last handles, hover preview + closing edge + ghost, mouseout clear, double-click no zoom),
  touch drawing (tap vertices, no hover ghost, saved-pin pass-through), fitAll/focusOn/zoom controls,
  asymmetric padding vs. top chrome/controls/attribution, ResizeObserver invalidation, and live
  browser regression.
- Basemap/tema: OSM ↔ Esri tiles, attribution swap, camera/overlay preservation, light/dark theme
  persistence and `prefers-color-scheme` fallback at all three form factors (`e2e/appearance.spec.ts`).
- Vite contract harness (React StrictMode, temp only): `onMapReady` once per instance, overlay rebuild
  keeps the same map pane/camera, `fitAll([])`/`focusOn(empty)` fallback to initial view, single-point
  fits, explicit/default/invalid `focusOnCoordinate`, complete unmount cleanup, repeated and
  key-based remount cycles, callback freshness, draft prop lifecycle.
