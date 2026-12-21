import type { Coordinate } from '../domain/feature';

const envStreetTileUrl = (process.env.EXPO_PUBLIC_MAP_TILE_URL ?? '').trim();
const envSatelliteTileUrl = (
  process.env.EXPO_PUBLIC_MAP_SATELLITE_TILE_URL ?? ''
).trim();
const envSatelliteAttribution = (
  process.env.EXPO_PUBLIC_MAP_SATELLITE_ATTRIBUTION ?? ''
).trim();

/**
 * Basemaps available from the "Tampilan peta" menu. Street tiles are
 * OpenStreetMap by default; satellite tiles are Esri World Imagery. Both can
 * be overridden from `.env` (see `.env.example`).
 */
export type BasemapId = 'streets' | 'satellite';

export interface BasemapDefinition {
  id: BasemapId;
  /** Menu title, e.g. "Citra satelit". */
  label: string;
  /** Short provider hint shown under the title. */
  hint: string;
  tileUrl: string;
  /** HTML attribution shown in the Leaflet credit pill. */
  attribution: string;
  /** Enable Leaflet's `{r}` retina placeholder when the URL supports it. */
  detectRetina: boolean;
}

export const BASEMAP_IDS: readonly BasemapId[] = ['streets', 'satellite'];
export const DEFAULT_BASEMAP_ID: BasemapId = 'streets';
/** localStorage key used to remember the user's basemap choice. */
export const BASEMAP_STORAGE_KEY = 'petakerja:basemap:v1';

const streetTileUrl =
  envStreetTileUrl || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const satelliteTileUrl =
  envSatelliteTileUrl ||
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

const streetAttribution =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';
const satelliteAttribution =
  envSatelliteAttribution ||
  'Tiles &copy; <a href="https://www.esri.com/" target="_blank" rel="noreferrer">Esri</a> &mdash; Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community';

export const basemaps: Record<BasemapId, BasemapDefinition> = {
  streets: {
    id: 'streets',
    label: 'Peta jalan',
    hint: 'OpenStreetMap',
    tileUrl: streetTileUrl,
    attribution: streetAttribution,
    detectRetina: streetTileUrl.includes('{r}'),
  },
  satellite: {
    id: 'satellite',
    label: 'Citra satelit',
    hint: 'Esri World Imagery',
    tileUrl: satelliteTileUrl,
    attribution: satelliteAttribution,
    detectRetina: satelliteTileUrl.includes('{r}'),
  },
};

/** Ordered list for the appearance menu. */
export const basemapList: readonly BasemapDefinition[] = BASEMAP_IDS.map(
  (id) => basemaps[id],
);

export function isBasemapId(value: unknown): value is BasemapId {
  return (
    typeof value === 'string' &&
    (BASEMAP_IDS as readonly string[]).includes(value)
  );
}

export function getBasemap(id: BasemapId | null | undefined): BasemapDefinition {
  return (id && basemaps[id]) || basemaps[DEFAULT_BASEMAP_ID];
}

/**
 * Default map view: the UGM / Yogyakarta area. Change `initialCenter` and
 * `initialZoom` to point the template at another city or campus.
 */
export const mapConfig = {
  initialCenter: { latitude: -7.7713, longitude: 110.3778 } as Coordinate,
  initialZoom: 14,
  minZoom: 3,
  maxZoom: 19,
  /** Street basemap (kept for backwards compatibility with older docs). */
  tileUrl: basemaps.streets.tileUrl,
  tileAttribution: basemaps.streets.attribution,
  areaLabel: 'Yogyakarta, DIY',
} as const;
