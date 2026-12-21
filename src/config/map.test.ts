import { describe, expect, it } from 'vitest';

import {
  BASEMAP_IDS,
  BASEMAP_STORAGE_KEY,
  DEFAULT_BASEMAP_ID,
  basemapList,
  basemaps,
  getBasemap,
  isBasemapId,
  mapConfig,
} from './map';

describe('basemap registry', () => {
  it('offers OpenStreetMap streets and Esri satellite imagery', () => {
    expect(BASEMAP_IDS).toEqual(['streets', 'satellite']);
    expect(DEFAULT_BASEMAP_ID).toBe('streets');
    expect(basemapList).toHaveLength(2);

    expect(basemaps.streets.label).toBe('Peta jalan');
    expect(basemaps.streets.hint).toBe('OpenStreetMap');
    expect(basemaps.streets.tileUrl).toBe(
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    );
    expect(basemaps.streets.attribution).toContain('OpenStreetMap');

    expect(basemaps.satellite.label).toBe('Citra satelit');
    expect(basemaps.satellite.tileUrl).toContain(
      'server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile',
    );
    expect(basemaps.satellite.tileUrl).toContain('{z}/{y}/{x}');
    expect(basemaps.satellite.attribution).toContain('Esri');
    expect(basemaps.satellite.attribution).toContain('Vantor');
    expect(basemaps.satellite.attribution).toContain('Earthstar Geographics');
  });

  it('keeps the two basemaps distinct and has no retina placeholder by default', () => {
    expect(basemaps.streets.tileUrl).not.toBe(basemaps.satellite.tileUrl);
    expect(basemaps.streets.detectRetina).toBe(false);
    expect(basemaps.satellite.detectRetina).toBe(false);
    for (const definition of basemapList) {
      expect(definition.tileUrl).toMatch(/\{z\}/);
      expect(definition.tileUrl).toMatch(/\{x\}/);
      expect(definition.tileUrl).toMatch(/\{y\}/);
      expect(definition.attribution.length).toBeGreaterThan(0);
      expect(definition.id).toBeDefined();
    }
  });

  it('validates persisted basemap ids and falls back safely', () => {
    expect(isBasemapId('streets')).toBe(true);
    expect(isBasemapId('satellite')).toBe(true);
    expect(isBasemapId('terrain')).toBe(false);
    expect(isBasemapId(null)).toBe(false);
    expect(isBasemapId(42)).toBe(false);

    expect(getBasemap('satellite')).toBe(basemaps.satellite);
    expect(getBasemap(undefined)).toBe(basemaps.streets);
    expect(getBasemap(null)).toBe(basemaps.streets);
    // A stale value from an older build must not crash the map.
    expect(getBasemap('lyrs=s' as unknown as 'streets')).toBe(
      basemaps.streets,
    );

    expect(BASEMAP_STORAGE_KEY).toBe('petakerja:basemap:v1');
  });

  it('keeps the legacy mapConfig tile fields pointed at the street basemap', () => {
    expect(mapConfig.tileUrl).toBe(basemaps.streets.tileUrl);
    expect(mapConfig.tileAttribution).toBe(basemaps.streets.attribution);
    expect(mapConfig.maxZoom).toBeGreaterThanOrEqual(19);
  });
});
