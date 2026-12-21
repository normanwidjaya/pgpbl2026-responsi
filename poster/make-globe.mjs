// Generator ilustrasi bola bumi untuk poster (opsional, hasilnya sudah tersimpan
// di assets/globe.svg). Membutuhkan d3-geo, topojson-client, dan world-atlas.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));
const req = createRequire(path.join(process.env.TEMP || '', 'd3postertools', 'noop.js'));
const d3 = req('d3-geo');
const topojson = req('topojson-client');
const world = req('world-atlas/countries-110m.json');

const W = 360, H = 360, cx = 180, cy = 180, r = 168;
const projection = d3.geoOrthographic().rotate([-112, -2]).scale(r).translate([cx, cy]).clipAngle(90).precision(0.25);
const geoPath = d3.geoPath(projection);
const countries = topojson.feature(world, world.objects.countries).features;
const fills = ['#7FD283', '#6BCB83', '#88D68B', '#63C786', '#77D08A', '#8CD78C'];
const land = countries.map((c, i) => {
  const d = geoPath(c);
  return d ? `<path d="${d}" fill="${fills[i % fills.length]}"/>` : '';
}).filter(Boolean).join('\n');
const borders = countries.map((c) => { const d = geoPath(c); return d ? `<path d="${d}"/>` : ''; }).join('\n');
const graticule = geoPath(d3.geoGraticule10());

const svg = [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 360" width="360" height="360">`,
  `<defs>`,
  `<clipPath id="ball"><circle cx="180" cy="180" r="168"/></clipPath>`,
  `<radialGradient id="ocean" cx="35%" cy="26%" r="82%"><stop offset="0" stop-color="#65D5C4"/><stop offset=".48" stop-color="#2BAFB4"/><stop offset="1" stop-color="#16849B"/></radialGradient>`,
  `<radialGradient id="shade" cx="34%" cy="28%" r="78%"><stop offset=".45" stop-color="#FFFFFF" stop-opacity="0"/><stop offset=".82" stop-color="#075467" stop-opacity=".2"/><stop offset="1" stop-color="#033F51" stop-opacity=".46"/></radialGradient>`,
  `</defs>`,
  `<circle cx="180" cy="180" r="168" fill="url(#ocean)"/>`,
  `<g clip-path="url(#ball)">`,
  `<g opacity=".25" fill="none" stroke="#D4FBF0" stroke-width=".8">${graticule ? `<path d="${graticule}"/>` : ''}</g>`,
  land,
  `<g fill="none" stroke="#3FAF88" stroke-width=".38" opacity=".55">${borders}</g>`,
  `<circle cx="180" cy="180" r="168" fill="url(#shade)"/>`,
  `</g>`,
  `<circle cx="180" cy="180" r="166.5" fill="none" stroke="#0D6878" stroke-width="3" opacity=".8"/>`,
  `</svg>`,
].join('\n');
fs.writeFileSync(path.join(here, 'assets', 'globe.svg'), svg);
console.log('Wrote assets/globe.svg', svg.length, 'chars');
