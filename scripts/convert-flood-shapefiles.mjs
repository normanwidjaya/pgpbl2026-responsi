#!/usr/bin/env node
/**
 * Converts the three Sukoharjo flood shapefiles into the small, read-only
 * dataset that the app ships as its "Contoh kasus Banjir Sukoharjo" view.
 *
 *   npm run data:banjir
 *
 * The parser intentionally uses only Node built-ins: ESRI Shapefile polygon
 * records (type 5) + dBASE III attribute tables. It validates the source,
 * keeps outer rings and holes, computes geodesic polygon areas, and writes a
 * deterministic JSON file (no timestamps, one polygon per line for tidy diffs).
 *
 * Coordinates in the generated file are [latitude, longitude] pairs rounded to
 * 7 decimal places (~1 cm), matching what Leaflet receives in MapCanvas.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_DIR = join(ROOT, 'data', 'shapefiles', 'sukoharjo');
const OUTPUT_FILE = join(
  ROOT,
  'src',
  'data',
  'caseStudy',
  'banjirSukoharjo.json',
);

const COORDINATE_DECIMALS = 7;
const EARTH_RADIUS_METERS = 6_378_137;

/** Source order doubles as the map paint order: flood base, then land uses. */
const SOURCE_LAYERS = [
  {
    file: 'genangan_vektor_sukoharjo',
    id: 'genangan',
    name: 'Genangan banjir',
    shortName: 'Genangan',
    singularLabel: 'Genangan',
    colorKey: 'ocean',
    description:
      'Poligon genangan hasil deteksi Sentinel-1 beserta estimasi penduduk terdampak pada tiap poligon.',
    expectedFeatures: 447,
    hasPopulation: true,
  },
  {
    file: 'pertanian_tergenang_sukoharjo',
    id: 'pertanian',
    name: 'Pertanian tergenang',
    shortName: 'Pertanian',
    singularLabel: 'Lahan pertanian',
    colorKey: 'forest',
    description:
      'Bagian genangan yang beririsan dengan lahan pertanian (ESA WorldCover kelas 40).',
    expectedFeatures: 408,
    hasPopulation: false,
  },
  {
    file: 'permukiman_tergenang_sukoharjo',
    id: 'permukiman',
    name: 'Permukiman tergenang',
    shortName: 'Permukiman',
    singularLabel: 'Permukiman',
    colorKey: 'clay',
    description:
      'Bagian genangan yang beririsan dengan permukiman atau lahan terbangun (ESA WorldCover kelas 50).',
    expectedFeatures: 63,
    hasPopulation: false,
  },
];

function round(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

function readRequiredBuffer(path) {
  try {
    return readFileSync(path);
  } catch (error) {
    throw new Error(
      `Tidak dapat membaca ${relative(ROOT, path)}. Pastikan seluruh sidecar shapefile tersedia. (${error.message})`,
    );
  }
}

/**
 * Minimal dBASE III reader. Returns records in on-disk order so record N can
 * be paired with polygon N from the .shp file.
 */
function parseDbf(buffer, fileName) {
  if (buffer.length < 33 || buffer[0] !== 0x03) {
    throw new Error(`${fileName}: format DBF tidak dikenali (versi 0x${buffer[0]?.toString(16)}).`);
  }

  const recordCount = buffer.readUInt32LE(4);
  const headerLength = buffer.readUInt16LE(8);
  const recordLength = buffer.readUInt16LE(10);
  const fields = [];

  let cursor = 32;
  while (cursor < buffer.length && buffer[cursor] !== 0x0d) {
    const name = buffer
      .subarray(cursor, cursor + 11)
      .toString('ascii')
      .replace(/\0/g, '')
      .trim();
    const type = String.fromCharCode(buffer[cursor + 11]);
    const length = buffer[cursor + 16];
    if (!name || length === 0) {
      throw new Error(`${fileName}: deskriptor field DBF tidak valid pada offset ${cursor}.`);
    }
    fields.push({ name, type, length });
    cursor += 32;
  }
  if (buffer[cursor] !== 0x0d) {
    throw new Error(`${fileName}: penanda akhir header DBF tidak ditemukan.`);
  }

  const records = [];
  for (let index = 0; index < recordCount; index += 1) {
    const start = headerLength + index * recordLength;
    if (start + recordLength > buffer.length) {
      throw new Error(`${fileName}: record DBF ke-${index + 1} terpotong.`);
    }
    if (buffer[start] === 0x2a) {
      throw new Error(`${fileName}: record DBF ke-${index + 1} ditandai terhapus; data sumber tidak didukung.`);
    }

    let offset = start + 1;
    const record = {};
    for (const field of fields) {
      const text = buffer
        .subarray(offset, offset + field.length)
        .toString('utf8')
        .trim();
      offset += field.length;
      if (field.type === 'N' || field.type === 'F') {
        record[field.name] = text === '' ? null : Number(text);
        if (record[field.name] !== null && !Number.isFinite(record[field.name])) {
          throw new Error(
            `${fileName}: nilai ${field.name} pada record ${index + 1} bukan angka (${JSON.stringify(text)}).`,
          );
        }
      } else {
        record[field.name] = text;
      }
    }
    records.push(record);
  }

  return records;
}

/**
 * Iterates polygon records of an ESRI shapefile and returns every ring as
 * [latitude, longitude] tuples, rounded but still closed.
 */
function readPolygonRings(buffer, fileName) {
  if (buffer.length < 100 || buffer.readInt32BE(0) !== 9994) {
    throw new Error(`${fileName}: header SHP tidak dikenali.`);
  }
  if (buffer.readInt32LE(28) !== 1000) {
    throw new Error(`${fileName}: shapefile harus dalam satuan little-endian.`);
  }

  const declaredLength = buffer.readInt32BE(24) * 2;
  if (declaredLength !== buffer.length) {
    throw new Error(
      `${fileName}: panjang file SHP tidak cocok (header ${declaredLength}, aktual ${buffer.length}).`,
    );
  }

  const features = [];
  let offset = 100;
  let expectedRecordNumber = 1;

  while (offset < buffer.length) {
    if (offset + 8 > buffer.length) {
      throw new Error(`${fileName}: header record SHP terpotong.`);
    }
    const recordNumber = buffer.readInt32BE(offset);
    const contentLength = buffer.readInt32BE(offset + 4) * 2;
    const contentStart = offset + 8;
    const contentEnd = contentStart + contentLength;
    if (contentLength <= 0 || contentEnd > buffer.length) {
      throw new Error(`${fileName}: record SHP ke-${recordNumber} tidak valid.`);
    }
    if (recordNumber !== expectedRecordNumber) {
      throw new Error(
        `${fileName}: urutan record SHP tidak terduga (${recordNumber}, diharapkan ${expectedRecordNumber}).`,
      );
    }

    const shapeType = buffer.readInt32LE(contentStart);
    if (shapeType !== 5) {
      throw new Error(
        `${fileName}: record ${recordNumber} bukan Polygon (shape type ${shapeType}).`,
      );
    }

    const numParts = buffer.readInt32LE(contentStart + 36);
    const numPoints = buffer.readInt32LE(contentStart + 40);
    const partsStart = contentStart + 44;
    const pointsStart = partsStart + numParts * 4;
    if (
      numParts < 1 ||
      numPoints < 4 ||
      pointsStart + numPoints * 16 > contentEnd
    ) {
      throw new Error(`${fileName}: jumlah part/titik record ${recordNumber} tidak valid.`);
    }

    const parts = [];
    for (let part = 0; part < numParts; part += 1) {
      parts.push(buffer.readInt32LE(partsStart + part * 4));
    }
    parts.push(numPoints);

    const rings = [];
    for (let part = 0; part < numParts; part += 1) {
      const start = parts[part];
      const end = parts[part + 1];
      if (!(start >= 0 && end <= numPoints && start < end)) {
        throw new Error(`${fileName}: indeks part record ${recordNumber} tidak valid.`);
      }
      const ring = [];
      for (let point = start; point < end; point += 1) {
        const x = buffer.readDoubleLE(pointsStart + point * 16);
        const y = buffer.readDoubleLE(pointsStart + point * 16 + 8);
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
          throw new Error(`${fileName}: koordinat non-finite pada record ${recordNumber}.`);
        }
        ring.push([round(y, COORDINATE_DECIMALS), round(x, COORDINATE_DECIMALS)]);
      }
      const first = ring[0];
      const last = ring[ring.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) {
        ring.push([...first]);
      }
      if (ring.length < 4) {
        throw new Error(`${fileName}: ring record ${recordNumber} kurang dari 4 titik.`);
      }
      rings.push(ring);
    }

    features.push(rings);
    offset = contentEnd;
    expectedRecordNumber += 1;
  }

  return features;
}

/** Planar shoelace area in [lat, lng] space; only used to read ring winding. */
function signedPlanarArea(ring) {
  let twiceArea = 0;
  for (let index = 0; index < ring.length; index += 1) {
    const [latA, lngA] = ring[index];
    const [latB, lngB] = ring[(index + 1) % ring.length];
    twiceArea += lngA * latB - lngB * latA;
  }
  return twiceArea / 2;
}

/**
 * Signed spherical-excess area, m². With the ESRI winding convention used by
 * this source, clockwise outer rings are positive and holes are negative.
 */
function signedGeodesicArea(ring) {
  let total = 0;
  for (let index = 0; index < ring.length; index += 1) {
    const [latA, lngA] = ring[index];
    const [latB, lngB] = ring[(index + 1) % ring.length];
    total +=
      toRadians(lngB - lngA) *
      (2 + Math.sin(toRadians(latA)) + Math.sin(toRadians(latB)));
  }
  return (total * EARTH_RADIUS_METERS * EARTH_RADIUS_METERS) / 2;
}

function pointInRing(point, ring) {
  const [latitude, longitude] = point;
  let inside = false;
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index, index += 1) {
    const [latA, lngA] = ring[index];
    const [latB, lngB] = ring[previous];
    if (
      latA > latitude !== latB > latitude &&
      longitude < ((lngB - lngA) * (latitude - latA)) / (latB - latA) + lngA
    ) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * every source record happens to have exactly one clockwise outer ring plus
 * zero or more counter-clockwise holes. Validate that assumption instead of
 * silently drawing a hole as an outer polygon.
 */
function normalisePolygonRings(rings, fileName, recordNumber) {
  const outer = [];
  const holes = [];
  for (const ring of rings) {
    const planarArea = signedPlanarArea(ring);
    if (planarArea < 0) outer.push(ring);
    else if (planarArea > 0) holes.push(ring);
    else throw new Error(`${fileName}: ring record ${recordNumber} memiliki luas nol.`);
  }
  if (outer.length !== 1) {
    throw new Error(
      `${fileName}: record ${recordNumber} memiliki ${outer.length} outer ring; konversi ini mengharapkan tepat satu.`,
    );
  }
  for (const hole of holes) {
    // A hole may touch the outer boundary at a shared vertex (present in the
    // source), so only require that at least one of its vertices is inside.
    if (!hole.slice(0, -1).some((point) => pointInRing(point, outer[0]))) {
      throw new Error(`${fileName}: hole record ${recordNumber} berada di luar outer ring.`);
    }
  }

  const orderedRings = [outer[0], ...holes];
  const areas = orderedRings.map(signedGeodesicArea);
  const netSquareMeters =
    areas[0] + areas.slice(1).reduce((sum, area) => sum + area, 0);
  if (!Number.isFinite(netSquareMeters) || netSquareMeters <= 0) {
    throw new Error(`${fileName}: luas record ${recordNumber} tidak valid.`);
  }
  return { rings: orderedRings, areaHa: netSquareMeters / 10_000 };
}

function convertLayer(config) {
  const layerDir = join(SOURCE_DIR, config.file);
  const fileName = (extension) => join(layerDir, `${config.file}.${extension}`);
  const dbf = parseDbf(readRequiredBuffer(fileName('dbf')), `${config.file}.dbf`);
  const geometries = readPolygonRings(
    readRequiredBuffer(fileName('shp')),
    `${config.file}.shp`,
  );
  const projection = readRequiredBuffer(fileName('prj')).toString('utf8');
  if (!projection.includes('GEOGCS["WGS 84"') || !projection.includes('AUTHORITY["EPSG","4326"]')) {
    throw new Error(`${config.file}.prj: konversi ini hanya mendukung WGS 84 / EPSG:4326.`);
  }
  if (dbf.length !== geometries.length) {
    throw new Error(
      `${config.file}: jumlah record DBF (${dbf.length}) dan geometri SHP (${geometries.length}) berbeda.`,
    );
  }
  if (dbf.length !== config.expectedFeatures) {
    throw new Error(
      `${config.file}: jumlah fitur berubah (${dbf.length}, diharapkan ${config.expectedFeatures}). Periksa sumber sebelum memperbarui data contoh.`,
    );
  }

  const polygons = dbf.map((record, index) => {
    const recordNumber = index + 1;
    const pixelCount = record.count;
    if (!Number.isInteger(pixelCount) || pixelCount <= 0) {
      throw new Error(
        `${config.file}: atribut count record ${recordNumber} tidak valid (${String(pixelCount)}).`,
      );
    }
    const population = config.hasPopulation ? record.penduduk : undefined;
    if (
      config.hasPopulation &&
      (typeof population !== 'number' || !Number.isFinite(population) || population < 0)
    ) {
      throw new Error(`${config.file}: atribut penduduk record ${recordNumber} tidak valid.`);
    }
    const normalised = normalisePolygonRings(
      geometries[index],
      config.file,
      recordNumber,
    );

    return {
      id: `${config.id}-${String(recordNumber).padStart(3, '0')}`,
      number: recordNumber,
      areaHa: round(normalised.areaHa, 4),
      pixelCount,
      ...(population !== undefined ? { population: round(population, 6) } : {}),
      rings: normalised.rings,
    };
  });

  return {
    id: config.id,
    name: config.name,
    shortName: config.shortName,
    singularLabel: config.singularLabel,
    colorKey: config.colorKey,
    description: config.description,
    polygons,
  };
}

function computeBounds(layers) {
  let south = Infinity;
  let west = Infinity;
  let north = -Infinity;
  let east = -Infinity;
  for (const layer of layers) {
    for (const polygon of layer.polygons) {
      for (const ring of polygon.rings) {
        for (const [latitude, longitude] of ring) {
          south = Math.min(south, latitude);
          north = Math.max(north, latitude);
          west = Math.min(west, longitude);
          east = Math.max(east, longitude);
        }
      }
    }
  }
  return { south, west, north, east };
}

/**
 * Pretty-ish JSON: metadata is indented, but each polygon (and its coordinate
 * rings) stays on a single line. That keeps a ~750 KB generated file compact
 * and reviewable without printing tens of thousands of coordinate lines.
 */
function serialiseDataset(dataset) {
  const lines = ['{'];
  const topLevelKeys = Object.keys(dataset).filter((key) => key !== 'layers');
  for (const key of topLevelKeys) {
    const value = dataset[key];
    const rendered =
      key === 'bounds'
        ? `{\n${Object.entries(value)
            .map(([boundKey, boundValue]) => `      ${JSON.stringify(boundKey)}: ${boundValue}`)
            .join(',\n')}\n    }`
        : JSON.stringify(value);
    lines.push(`  ${JSON.stringify(key)}: ${rendered},`);
  }

  lines.push('  "layers": [');
  dataset.layers.forEach((layer, layerIndex) => {
    lines.push('    {');
    const layerKeys = Object.keys(layer).filter((key) => key !== 'polygons');
    for (const key of layerKeys) {
      lines.push(`      ${JSON.stringify(key)}: ${JSON.stringify(layer[key])},`);
    }
    lines.push('      "polygons": [');
    layer.polygons.forEach((polygon, polygonIndex) => {
      const trailing = polygonIndex < layer.polygons.length - 1 ? ',' : '';
      lines.push(`        ${JSON.stringify(polygon)}${trailing}`);
    });
    lines.push('      ]');
    lines.push(`    }${layerIndex < dataset.layers.length - 1 ? ',' : ''}`);
  });
  lines.push('  ]');
  lines.push('}');
  return `${lines.join('\n')}\n`;
}

function main() {
  const layers = SOURCE_LAYERS.map(convertLayer);
  const bounds = computeBounds(layers);
  const dataset = {
    schemaVersion: 1,
    id: 'banjir-sukoharjo-2023',
    title: 'Banjir Sukoharjo',
    areaLabel: 'Kabupaten Sukoharjo, Jawa Tengah',
    periodLabel: '16–28 Februari 2023',
    summary:
      'Sebaran genangan terdeteksi Sentinel-1 dan tutupan lahan terdampak di Kabupaten Sukoharjo.',
    caveat:
      'Contoh kasus Praktikum SDA Acara 08. Estimasi penginderaan jauh, bukan data resmi atau peringatan dini. Pertanian dan permukiman merupakan bagian dari genangan, bukan tambahan luas.',
    sourceLabel: 'Shapefile Praktikum SDA Acara 08',
    bounds,
    layers,
  };

  mkdirSync(dirname(OUTPUT_FILE), { recursive: true });
  writeFileSync(OUTPUT_FILE, serialiseDataset(dataset), 'utf8');

  const allPolygons = layers.flatMap((layer) => layer.polygons);
  const pointCount = allPolygons.reduce(
    (total, polygon) =>
      total + polygon.rings.reduce((sum, ring) => sum + ring.length, 0),
    0,
  );
  console.log(`Dataset ditulis ke ${relative(ROOT, OUTPUT_FILE)}`);
  for (const layer of layers) {
    const area = layer.polygons.reduce((total, polygon) => total + polygon.areaHa, 0);
    const holes = layer.polygons.reduce(
      (total, polygon) => total + Math.max(0, polygon.rings.length - 1),
      0,
    );
    console.log(
      `  ${layer.id.padEnd(11)} ${String(layer.polygons.length).padStart(3)} poligon · ${String(holes).padStart(2)} lubang · ${area.toFixed(2)} ha`,
    );
  }
  const population = layers[0].polygons.reduce(
    (total, polygon) => total + polygon.population,
    0,
  );
  console.log(
    `  Total       ${allPolygons.length} poligon · ${pointCount} titik · estimasi penduduk ${population.toFixed(2)} jiwa`,
  );
  console.log(
    `  Bounds      S ${bounds.south}, W ${bounds.west}, N ${bounds.north}, E ${bounds.east}`,
  );
}

main();
