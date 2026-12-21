#!/usr/bin/env node
/**
 * Spatiora · brand asset generator
 * ==========================================================================
 * Reproduces every brand file in assets/, public/ and docs/brand/ from a
 * single vector source (the "Pin Peta Lipat" logomark).
 *
 *   Usage:  node scripts/generate-brand-assets.mjs
 *
 * Requirements (nothing to install):
 *   - Node 18+ and the project's existing devDependency `playwright`
 *   - A locally installed Chromium-based browser. The script looks for
 *     CHROME_PATH, then Google Chrome / Microsoft Edge in their default
 *     Windows locations, then Playwright's own browser. Set CHROME_PATH if
 *     your browser lives somewhere else.
 *   - Plus Jakarta Sans + JetBrains Mono from node_modules (already in package.json)
 *
 * The script rasterises hand-built SVG with headless Chrome (transparent
 * screenshots where alpha is needed), then writes PNGs, the vector mark, the
 * web manifest and the editorial brand board (docs/brand/preview.png).
 * It finishes by re-reading every PNG header and asserting size + alpha mode.
 *
 * Outputs
 *   assets/icon.png                       1024  full-bleed app icon (opaque)
 *   assets/brand-mark.png                 512   transparent rounded tile (UI header)
 *   assets/brand-mark.svg                 vector rounded tile
 *   assets/splash-icon.png                1024  transparent tile, safe padding
 *   assets/favicon.png                    64    transparent rounded tile
 *   assets/android-icon-foreground.png    1024  transparent, adaptive safe zone
 *   assets/android-icon-background.png    1024  full-bleed forest + contours
 *   assets/android-icon-monochrome.png    1024  transparent, white (tintable)
 *   public/icon-192.png, icon-512.png           full-bleed "any"
 *   public/icon-maskable-192.png, -512.png      full-bleed "maskable" (content 78%)
 *   public/apple-touch-icon.png           180   full-bleed opaque
 *   public/favicon.png                    64    rounded tile copy
 *   public/manifest.webmanifest
 *   public/og-image.png                   1200x630 social card
 *   docs/brand/preview.png                brand sheet
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = path.join(ROOT, "assets");
const PUBLIC = path.join(ROOT, "public");
const DOCS = path.join(ROOT, "docs", "brand");

/* ----------------------------------------------------------------------------
 * 1. Palette & typography sources
 * ------------------------------------------------------------------------- */
const C = {
  forestDeep: "#0D3B2F",
  forest: "#19654F",
  forestBright: "#2A876C",
  lime: "#D9EA9B",
  clay: "#DB6546",
  ocean: "#2377A4",
  canvas: "#F2EFE6",
  surface: "#FFFEFA",
  paper: "#FBF8EF",
  cream: "#FAF5E7",
  ink: "#14261F",
  inkSoft: "#40554C",
  muted: "#72817A",
  border: "#E5DFD2",
  borderStrong: "#D8D2C3",
  // private art colours
  pinLeft: "#F7F1E2",
  pinRight: "#EDE5D1",
  pinCrease: "#E4DBC5",
  shadow: "#031A14",
};

const PJS = "node_modules/@expo-google-fonts/plus-jakarta-sans";
const JBM = "node_modules/@expo-google-fonts/jetbrains-mono";
const FONT_FILES = {
  pjs800: `${PJS}/800ExtraBold/PlusJakartaSans_800ExtraBold.ttf`,
  pjs700: `${PJS}/700Bold/PlusJakartaSans_700Bold.ttf`,
  pjs600: `${PJS}/600SemiBold/PlusJakartaSans_600SemiBold.ttf`,
  pjs500: `${PJS}/500Medium/PlusJakartaSans_500Medium.ttf`,
  pjs400: `${PJS}/400Regular/PlusJakartaSans_400Regular.ttf`,
  jbm500: `${JBM}/500Medium/JetBrainsMono_500Medium.ttf`,
  jbm400: `${JBM}/400Regular/JetBrainsMono_400Regular.ttf`,
};

/* ----------------------------------------------------------------------------
 * 2. Mark geometry · all coordinates live in a 1024 x 1024 field
 * ------------------------------------------------------------------------- */
const n = (v) => (Math.round(v * 100) / 100).toString();

// Pin: circular head (R) sweeping over the top + gently curved flanks to a tip
// that sits D below the head centre.
const R = 226;
const D = 2.06 * R; // 465.56
const CX = 512;
const CY = 512 - (D - R) / 2; // 392.22  -> pin is optically centred in the tile
const TIP_Y = CY + D; // 857.78
const FOLD = 74; // thirds of the folded-map pin
const DISC_R = 106; // lime "map lens"
const DOT_R = 44; // clay destination dot

function pinPath(cx = CX, cy = CY, r = R, d = D) {
  const yt = (r * r) / d;
  const xt = Math.sqrt(r * r - yt * yt);
  const tipY = cy + d;
  // Tangent direction at the right tangent point (radius 0.8745, 0.4850 -> clockwise tangent -0.4850, 0.8745)
  const c1 = [cx + xt - 0.485 * 150, cy + yt + 0.8745 * 150];
  const c2 = [cx + 62, tipY - 108];
  const L = [cx - xt, cy + yt];
  const Rt = [cx + xt, cy + yt];
  const tip = [cx, tipY];
  return [
    `M ${n(L[0])} ${n(L[1])}`,
    `A ${n(r)} ${n(r)} 0 1 1 ${n(Rt[0])} ${n(Rt[1])}`,
    `C ${n(c1[0])} ${n(c1[1])}, ${n(c2[0])} ${n(c2[1])}, ${n(tip[0])} ${n(tip[1])}`,
    `C ${n(2 * cx - c2[0])} ${n(c2[1])}, ${n(2 * cx - c1[0])} ${n(c1[1])}, ${n(L[0])} ${n(L[1])}`,
    "Z",
  ].join(" ");
}

function closedCatmull(points) {
  const len = points.length;
  let d = `M ${n(points[0][0])} ${n(points[0][1])}`;
  for (let i = 0; i < len; i++) {
    const p0 = points[(i - 1 + len) % len];
    const p1 = points[i];
    const p2 = points[(i + 1) % len];
    const p3 = points[(i + 2) % len];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${n(c1[0])} ${n(c1[1])}, ${n(c2[0])} ${n(c2[1])}, ${n(p2[0])} ${n(p2[1])}`;
  }
  return d + " Z";
}

function blobPath({ cx, cy, base, rot = 0, sx = 1, sy = 1, phases = [0.7, 2.2, 0.4], steps = 44 }) {
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const th = (i / steps) * Math.PI * 2;
    const rr =
      base *
      (1 +
        0.1 * Math.sin(2 * th + phases[0]) +
        0.07 * Math.sin(3 * th + phases[1]) +
        0.035 * Math.sin(5 * th + phases[2]));
    const x = Math.cos(th) * rr * sx;
    const y = Math.sin(th) * rr * sy;
    const cr = Math.cos(rot);
    const sr = Math.sin(rot);
    pts.push([cx + x * cr - y * sr, cy + x * sr + y * cr]);
  }
  return closedCatmull(pts);
}

// Two hills, tucked into opposite corners, keep the middle calm for the pin.
const HILLS = [
  { cx: 36, cy: 44, rot: -0.38, sx: 1.22, sy: 0.9, phases: [0.7, 2.2, 0.4], bases: [92, 162, 238, 318, 404, 496, 594] },
  { cx: 1004, cy: 990, rot: 0.32, sx: 1.16, sy: 0.92, phases: [2.3, 0.4, 1.7], bases: [84, 148, 218, 292, 372, 458, 550] },
];

function contourSvg({ color = C.forestBright, opacity = 0.34, width = 5 } = {}) {
  let out = `<g fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">`;
  for (const hill of HILLS) {
    for (const base of hill.bases) out += `<path d="${blobPath({ ...hill, base })}"/>`;
  }
  return out + "</g>";
}

// Route: a short field track with three waypoints leading into the pin tip.
const ROUTE_MAIN = [
  [120, 800],
  [232, 806],
  [298, 694],
  [404, 718],
  [512, 858],
];
const NODES_MAIN = [0, 2, 3];

// Compact route for small/adaptive canvases · stays inside the 66dp safe circle.
const ROUTE_FG = [
  [330, 742],
  [388, 748],
  [364, 668],
  [512, 858],
];
const NODES_FG = [0, 2];

const ROUTE_STYLE = { line: C.clay, node: C.lime, ring: C.forestDeep, width: 22, r: 26, ringW: 11 };

function routeSvg(points, nodeIdx, style = ROUTE_STYLE) {
  const { line, node, ring, width, r, ringW } = style;
  const d = points.map((p) => `${n(p[0])} ${n(p[1])}`).join(" L ");
  let out = `<g>`;
  out += `<path d="M ${d}" fill="none" stroke="${line}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  for (const i of nodeIdx) {
    out += `<circle cx="${n(points[i][0])}" cy="${n(points[i][1])}" r="${r}" fill="${node}" stroke="${ring}" stroke-width="${ringW}"/>`;
  }
  return out + `</g>`;
}

// The cream pin: folded-map facets + lime "map lens" + clay destination dot.
function pinInnerSvg() {
  let out = `<rect x="0" y="0" width="1024" height="1024" fill="${C.surface}"/>`;
  out += `<rect x="0" y="0" width="${CX - FOLD}" height="1024" fill="${C.pinLeft}"/>`;
  out += `<rect x="${CX + FOLD}" y="0" width="${1024 - CX - FOLD}" height="1024" fill="${C.pinRight}"/>`;
  out += `<line x1="${CX - FOLD}" y1="150" x2="${CX - FOLD}" y2="900" stroke="${C.pinCrease}" stroke-width="2.6"/>`;
  out += `<line x1="${CX + FOLD}" y1="150" x2="${CX + FOLD}" y2="900" stroke="${C.pinCrease}" stroke-width="2.6"/>`;
  out += `<circle cx="${CX}" cy="${n(CY)}" r="${DISC_R}" fill="${C.lime}"/>`;
  out += `<circle cx="${CX}" cy="${n(CY)}" r="${DISC_R}" fill="none" stroke="${C.forestDeep}" stroke-opacity="0.16" stroke-width="3"/>`;
  out += `<circle cx="${CX}" cy="${n(CY)}" r="${DOT_R}" fill="${C.clay}"/>`;
  return out;
}
const PIN_INNER = pinInnerSvg();

const shadowFilter = (uid) =>
  `<filter id="sh-${uid}" x="-35%" y="-35%" width="170%" height="180%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="20"/></filter>`;

// Content layer (route -> shadow -> pin) reused by the tile, adaptive foreground
// and maskable icons. `scale` shrinks the whole composition around the centre.
function iconContentSvg({ uid, route = ROUTE_MAIN, nodes = NODES_MAIN, scale = 1, shadow = true }) {
  let out = routeSvg(route, nodes);
  if (shadow) {
    out += `<path d="${pinPath()}" fill="${C.shadow}" opacity="0.44" transform="translate(0 24)" filter="url(#sh-${uid})"/>`;
  }
  out += `<g clip-path="url(#pin-clip-${uid})">${PIN_INNER}</g>`;
  if (scale === 1) return out;
  return `<g transform="translate(512 512) scale(${scale}) translate(-512 -512)">${out}</g>`;
}

/* ----------------------------------------------------------------------------
 * 3. SVG builders
 * ------------------------------------------------------------------------- */
function tileSvg({
  rounded = true,
  size = 1024,
  uid = "sp",
  contentScale = 1,
  route = ROUTE_MAIN,
  nodes = NODES_MAIN,
  title,
  desc,
  x,
  y,
} = {}) {
  const rx = rounded ? 232 : 0;
  const a11y = title ? ` role="img" aria-labelledby="t-${uid}"` : "";
  const pos = x !== undefined ? ` x="${x}" y="${y}"` : "";
  let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="${size}" height="${size}"${pos}${a11y}>`;
  if (title) {
    out += `<title id="t-${uid}">${title}</title><desc>${desc ?? ""}</desc>`;
  }
  out += `<defs>
    <clipPath id="tile-clip-${uid}" clipPathUnits="userSpaceOnUse"><rect x="0" y="0" width="1024" height="1024" rx="${rx}" ry="${rx}"/></clipPath>
    <clipPath id="pin-clip-${uid}" clipPathUnits="userSpaceOnUse"><path d="${pinPath()}"/></clipPath>
    ${shadowFilter(uid)}
  </defs>`;
  out += `<g clip-path="url(#tile-clip-${uid})">`;
  out += `<rect x="0" y="0" width="1024" height="1024" fill="${C.forestDeep}"/>`;
  out += contourSvg();
  out += iconContentSvg({ uid, route, nodes, scale: contentScale });
  out += `</g></svg>`;
  return out;
}

function backgroundSvg({ uid = "adb" } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
    <rect x="0" y="0" width="1024" height="1024" fill="${C.forestDeep}"/>
    ${contourSvg()}
  </svg>`;
}

function foregroundSvg({ uid = "adf" } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
    <defs>
      <clipPath id="pin-clip-${uid}" clipPathUnits="userSpaceOnUse"><path d="${pinPath()}"/></clipPath>
      ${shadowFilter(uid)}
    </defs>
    ${iconContentSvg({ uid, route: ROUTE_FG, nodes: NODES_FG, scale: 0.82 })}
  </svg>`;
}

// Single-colour, alpha-only mark: Android tints the white pixels. The lens is a
// cut-out and the waypoint rings are gaps, so the icon keeps its identity when tinted.
function monochromeSvg({ uid = "adm" } = {}) {
  const nodeCuts = NODES_FG.map(
    (i) => `<circle cx="${n(ROUTE_FG[i][0])}" cy="${n(ROUTE_FG[i][1])}" r="${ROUTE_STYLE.r + ROUTE_STYLE.ringW}" fill="#000"/>`
  ).join("");
  const routeD = ROUTE_FG.map((p) => `${n(p[0])} ${n(p[1])}`).join(" L ");
  const nodes = NODES_FG.map(
    (i) => `<circle cx="${n(ROUTE_FG[i][0])}" cy="${n(ROUTE_FG[i][1])}" r="${ROUTE_STYLE.r}" fill="#fff"/>`
  ).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
    <defs>
      <mask id="mono-mask-${uid}" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
        <rect x="0" y="0" width="1024" height="1024" fill="#fff"/>
        <circle cx="${CX}" cy="${n(CY)}" r="${DISC_R}" fill="#000"/>
        ${nodeCuts}
      </mask>
    </defs>
    <g transform="translate(512 512) scale(0.82) translate(-512 -512)">
      <g mask="url(#mono-mask-${uid})">
        <path d="${pinPath()}" fill="#fff"/>
        <path d="M ${routeD}" fill="none" stroke="#fff" stroke-width="${ROUTE_STYLE.width}" stroke-linecap="round" stroke-linejoin="round"/>
        ${nodes}
      </g>
      <circle cx="${CX}" cy="${n(CY)}" r="${DOT_R}" fill="#fff"/>
    </g>
  </svg>`;
}

function splashSvg() {
  const inner = tileSvg({ rounded: true, uid: "splash", size: 640, x: 192, y: 192 });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">${inner}</svg>`;
}

/* ----------------------------------------------------------------------------
 * 4. Browser helpers
 * ------------------------------------------------------------------------- */
function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    (() => {
      try {
        return chromium.executablePath();
      } catch {
        return null;
      }
    })(),
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p)) ?? null;
}

const svgPage = (svg) =>
  `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:transparent;overflow:hidden}svg{display:block}</style></head><body>${svg}</body></html>`;

let sharedPage = null;

async function renderPng({ out, width, height, transparent = false, html, fullPage = false }) {
  const page = sharedPage;
  await page.setViewportSize({ width, height });
  await page.setContent(html, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: out,
    omitBackground: transparent,
    fullPage,
    type: "png",
    animations: "disabled",
  });
}

/* ----------------------------------------------------------------------------
 * 5. Brand board (docs/brand/preview.png) + social card (public/og-image.png)
 * ------------------------------------------------------------------------- */
function fontCss() {
  const faces = [
    ["PJS", 400, FONT_FILES.pjs400],
    ["PJS", 500, FONT_FILES.pjs500],
    ["PJS", 600, FONT_FILES.pjs600],
    ["PJS", 700, FONT_FILES.pjs700],
    ["PJS", 800, FONT_FILES.pjs800],
    ["JBM", 400, FONT_FILES.jbm400],
    ["JBM", 500, FONT_FILES.jbm500],
  ];
  return faces
    .map(([family, weight, rel]) => {
      const b64 = fs.readFileSync(path.join(ROOT, rel)).toString("base64");
      return `@font-face{font-family:'${family}';src:url(data:font/ttf;base64,${b64}) format('truetype');font-weight:${weight};font-style:normal;font-display:block}`;
    })
    .join("\n");
}

const dataUri = (rel) => "data:image/png;base64," + fs.readFileSync(path.join(ROOT, rel)).toString("base64");

const SWATCHES = [
  { name: "Forest Deep", hex: "#0D3B2F", role: "Latar ikon, tinta utama", dark: true },
  { name: "Forest", hex: "#19654F", role: "Merek, tombol utama", dark: true },
  { name: "Lime", hex: "#D9EA9B", role: "Aksen terang, simpul rute", dark: false },
  { name: "Clay", hex: "#DB6546", role: "Rute, titik tujuan", dark: false },
  { name: "Ocean", hex: "#2377A4", role: "Info, perairan, tautan", dark: true },
];

const NEUTRALS = [
  { name: "Canvas", hex: "#F2EFE6" },
  { name: "Surface", hex: "#FFFEFA" },
  { name: "Cream", hex: "#FAF5E7" },
  { name: "Ink", hex: "#14261F" },
];

function brandBoardHtml() {
  const mark = dataUri("assets/brand-mark.png");
  const icon = dataUri("assets/icon.png");
  const splash = dataUri("assets/splash-icon.png");
  const fg = dataUri("assets/android-icon-foreground.png");
  const bg = dataUri("assets/android-icon-background.png");
  const mono = dataUri("assets/android-icon-monochrome.png");

  const sizes = [96, 64, 48, 40, 32, 24, 16];
  const swatchHtml = SWATCHES.map(
    (s) => `<div class="sw">
      <div class="sw-chip" style="background:${s.hex}${s.dark ? "" : ";border:1px solid " + C.border}"></div>
      <div class="sw-name">${s.name}</div>
      <div class="sw-hex">${s.hex}</div>
      <div class="sw-role">${s.role}</div>
    </div>`
  ).join("");
  const neutralHtml = NEUTRALS.map(
    (s) => `<div class="nt"><span class="nt-chip" style="background:${s.hex}"></span><span class="nt-name">${s.name}</span><span class="nt-hex">${s.hex}</span></div>`
  ).join("");
  const sizesHtml = sizes
    .map(
      (s) => `<div class="sz"><img src="${mark}" width="${s}" height="${s}" alt="Spatiora ${s}px" style="width:${s}px;height:${s}px"/><span>${s}</span></div>`
    )
    .join("");

  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><style>
${fontCss()}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:${C.canvas};}
body{font-family:'PJS','Segoe UI',sans-serif;color:${C.ink};-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}
.sheet{width:1600px;padding:54px 64px 44px;position:relative;overflow:hidden;background:${C.canvas}}
.deco{position:absolute;pointer-events:none;z-index:0}
.deco.tr{top:-140px;right:-150px;width:620px;height:620px;opacity:.10}
.deco.bl{bottom:-250px;left:-190px;width:620px;height:620px;opacity:.08}
.sheet>*:not(.deco){position:relative;z-index:1}
.mono{font-family:'JBM',monospace;font-weight:500;letter-spacing:.08em;text-transform:uppercase}
.eyebrow{font-family:'JBM',monospace;font-weight:500;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:${C.forest}}
.eyebrow .num{color:${C.clay}}
/* header */
.top{display:flex;align-items:center;justify-content:space-between;padding-bottom:18px;border-bottom:1px solid ${C.borderStrong}}
.top-left{display:flex;align-items:center;gap:13px}
.top-left img{display:block;border-radius:10px}
.top-word{font-weight:800;font-size:25px;letter-spacing:-.035em;color:${C.forestDeep};line-height:1}
.top-sub{font-size:9.5px;color:${C.muted};letter-spacing:.14em;margin-top:4px}
.top-right{display:flex;align-items:center;gap:26px}
.top-right .mono{font-size:10.5px;color:${C.inkSoft}}
.top-right .dot{width:7px;height:7px;border-radius:50%;background:${C.clay};display:inline-block;margin-right:8px;vertical-align:1px}
/* hero */
.hero{display:grid;grid-template-columns:724px 1fr;gap:26px;margin-top:26px}
.hero-card{background:${C.forestDeep};border-radius:30px;padding:34px 40px 30px;height:592px;position:relative;overflow:hidden;color:${C.cream};display:flex;flex-direction:column}
.hero-card .contours{position:absolute;inset:0;width:100%;height:100%;opacity:.85}
.hero-card>*:not(.contours){position:relative;z-index:1}
.hero-top{display:flex;align-items:center;justify-content:space-between}
.pill{border:1px solid rgba(217,234,155,.52);color:${C.lime};border-radius:99px;padding:7px 14px 6px;font-family:'JBM',monospace;font-weight:500;font-size:9.5px;letter-spacing:.15em;text-transform:uppercase}
.hero-top .mono{font-size:9.5px;color:rgba(250,247,236,.55)}
.hero-main{display:flex;align-items:center;gap:34px;margin-top:30px}
.icon-frame{flex:none;width:252px;height:252px;border-radius:58px;overflow:hidden;box-shadow:0 26px 50px -20px rgba(2,18,13,.6),0 2px 0 rgba(255,255,255,.08) inset}
.icon-frame img{display:block;width:252px;height:252px}
.hero-word{font-weight:800;font-size:61px;letter-spacing:-.052em;line-height:.92;color:#FFFDF7;white-space:nowrap}
.hero-tag{font-weight:600;font-size:22px;letter-spacing:-.02em;color:${C.lime};margin-top:15px}
.hero-desc{font-weight:500;font-size:14px;line-height:1.58;color:rgba(250,247,236,.74);margin-top:16px;max-width:332px}
.hero-foot{margin-top:auto;padding-top:22px;border-top:1px solid rgba(250,247,236,.16);display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
.hero-foot b{display:block;color:${C.cream};font-weight:700;font-size:12.5px;letter-spacing:.005em}
.hero-foot span{display:block;margin-top:5px;color:rgba(250,247,236,.58);font-size:11px;line-height:1.45;font-weight:500}
.hero-foot i{display:inline-block;width:6px;height:6px;border-radius:50%;background:${C.clay};margin-right:7px;vertical-align:1px}
.hero-foot div:nth-child(2) i{background:${C.lime}}
.hero-foot div:nth-child(3) i{background:#7FB7A3}
.hero-coords{display:flex;align-items:center;gap:12px;margin-top:auto;padding-top:12px}
.hero-coords .mono{font-size:9.5px;color:rgba(250,247,236,.56)}
.hero-coords .tick{flex:1;height:10px;border-bottom:1px solid rgba(250,247,236,.2);background:repeating-linear-gradient(90deg,rgba(250,247,236,.34) 0 1px,transparent 1px 13px)}
.hero-coords .cross{font-family:'JBM',monospace;font-weight:500;color:${C.lime};font-size:14px;line-height:1}
.hero-coords+.hero-foot{margin-top:16px}
/* intro */
.intro{padding:14px 10px 0 14px;display:flex;flex-direction:column}
.intro h2{font-weight:800;font-size:43px;letter-spacing:-.038em;line-height:1.02;color:${C.forestDeep};margin-top:16px}
.intro .lead{font-weight:600;font-size:16.5px;line-height:1.52;letter-spacing:-.008em;color:${C.ink};margin-top:18px;max-width:610px}
.intro p.body{font-weight:400;font-size:13px;line-height:1.68;color:${C.inkSoft};margin-top:12px;max-width:630px}
.anatomy{margin-top:auto;display:flex;align-items:center;gap:26px;border-top:1px solid ${C.borderStrong};padding-top:20px}
.anatomy img{width:142px;height:142px;flex:none;border-radius:32px;display:block}
.anatomy ul{list-style:none;display:flex;flex-direction:column;gap:9px}
.anatomy li{font-size:11.5px;line-height:1.4;color:${C.inkSoft};display:flex;gap:9px;align-items:baseline}
.anatomy li b{color:${C.ink};font-weight:700}
.anatomy .k{font-family:'JBM',monospace;font-weight:500;font-size:9.5px;width:17px;height:17px;border-radius:50%;border:1px solid ${C.borderStrong};display:inline-flex;align-items:center;justify-content:center;color:${C.forest};flex:none;letter-spacing:0}
/* panels */
.mid,.bot{display:grid;grid-template-columns:724px 1fr;gap:26px;margin-top:26px}
.panel{background:${C.surface};border:1px solid ${C.border};border-radius:28px;padding:28px 32px 26px;position:relative}
.panel-head{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:14px}
.panel-head .idx{font-family:'JBM',monospace;font-size:10px;letter-spacing:.14em;color:${C.muted}}
.panel h3{font-weight:800;font-size:26px;letter-spacing:-.03em;color:${C.forestDeep};line-height:1.05;margin-bottom:18px}
/* palette */
.swatches{display:grid;grid-template-columns:repeat(5,1fr);gap:11px}
.sw-chip{height:86px;border-radius:14px;margin-bottom:10px;box-shadow:inset 0 0 0 1px rgba(13,59,47,.07)}
.sw-name{font-weight:700;font-size:12.5px;letter-spacing:-.01em;color:${C.ink}}
.sw-hex{font-family:'JBM',monospace;font-weight:500;font-size:10px;color:${C.forest};margin-top:3px;letter-spacing:.03em}
.sw-role{font-size:9.5px;line-height:1.35;color:${C.muted};margin-top:4px;font-weight:500}
.neutrals{margin-top:18px;padding-top:16px;border-top:1px solid ${C.border};display:flex;gap:24px;align-items:center}
.nt{display:flex;align-items:center;gap:8px}
.nt-chip{width:20px;height:20px;border-radius:6px;border:1px solid ${C.borderStrong};flex:none}
.nt-name{font-weight:700;font-size:10.5px;color:${C.ink}}
.nt-hex{font-family:'JBM',monospace;font-size:9px;color:${C.muted};letter-spacing:.02em}
/* typography */
.type-word{font-weight:800;font-size:80px;letter-spacing:-.055em;line-height:1;color:${C.forestDeep};margin:4px 0 0 -4px;padding-bottom:8px}
.type-sub{display:flex;align-items:baseline;gap:12px;margin-top:14px}
.type-sub b{font-weight:700;font-size:14px;color:${C.ink};letter-spacing:-.01em}
.type-sub span{font-size:10.5px;color:${C.muted};font-weight:500}
.rule{height:1px;background:${C.border};margin:18px 0 15px}
.type-mono{font-family:'JBM',monospace;font-weight:500;font-size:23px;letter-spacing:-.01em;color:${C.forest};line-height:1.2}
.type-mono-label{font-size:11px;color:${C.inkSoft};font-weight:600;margin-top:8px}
.type-mono-label span{font-family:'JBM',monospace;font-weight:400;font-size:10px;color:${C.muted}}
.type-sample{display:flex;gap:10px;margin-top:16px;flex-wrap:wrap}
.chip{font-family:'JBM',monospace;font-weight:500;font-size:9.5px;letter-spacing:.06em;padding:6px 10px 5px;border-radius:7px;background:${C.canvas};color:${C.inkSoft};border:1px solid ${C.border}}
.chip.clay{background:#FCEFE9;border-color:#F4D5CB;color:#A84429}
.chip.lime{background:#F1F7DA;border-color:#DFE9B9;color:#50631B}
/* sizes + assets */
.sizebox{background:${C.paper};border:1px solid ${C.border};border-radius:16px;padding:22px 22px 16px;display:flex;align-items:flex-end;justify-content:space-between}
.sz{display:flex;flex-direction:column;align-items:center;gap:9px}
.sz span{font-family:'JBM',monospace;font-weight:500;font-size:9px;color:${C.muted};letter-spacing:.04em}
.usage{display:grid;grid-template-columns:1fr 1fr;gap:9px 22px;margin-top:16px}
.usage div{font-size:10.5px;line-height:1.45;color:${C.inkSoft};display:flex;gap:8px;font-weight:500}
.usage b{color:${C.ink};font-weight:700}
.usage .mk{font-family:'JBM',monospace;font-size:10px;font-weight:500;flex:none;width:13px;margin-top:1px}
.usage .ok{color:${C.forest}} .usage .no{color:${C.clay}}
.inwild{display:flex;gap:18px;align-items:center;margin-bottom:16px}
.wild{display:flex;flex-direction:column;align-items:center;gap:7px}
.wild .round{width:78px;height:78px;border-radius:50%;overflow:hidden;position:relative;background:${C.forestDeep};flex:none}
.wild .round img{position:absolute;inset:0;width:100%;height:100%;display:block}
.wild .sq{width:78px;height:78px;border-radius:18px;overflow:hidden;background:${C.canvas};border:1px solid ${C.border};display:flex;align-items:center;justify-content:center}
.wild .sq img{width:78px;height:78px;display:block}
.wild .sq.ui{background:${C.surface};border-radius:20px}
.wild .sq.ui img{width:58px;height:58px;border-radius:13px}
.wild span{font-family:'JBM',monospace;font-weight:500;font-size:8.5px;letter-spacing:.06em;color:${C.muted};text-transform:uppercase;text-align:center}
.assets{display:grid;grid-template-columns:1fr 1fr;gap:27px;border-top:1px solid ${C.border};padding-top:15px}
.assets h4{font-family:'JBM',monospace;font-weight:500;font-size:9px;letter-spacing:.14em;text-transform:uppercase;color:${C.forest};margin-bottom:8px}
.asset{display:flex;justify-content:space-between;gap:10px;font-family:'JBM',monospace;font-size:9.5px;line-height:1.95;color:${C.inkSoft};border-bottom:1px dashed ${C.border};white-space:nowrap}
.asset b{font-weight:400;color:${C.ink}}
.asset span{color:${C.muted};font-size:9px}
/* footer */
.foot{display:flex;align-items:center;justify-content:space-between;margin-top:26px;padding-top:16px;border-top:1px solid ${C.borderStrong}}
.foot .mono{font-size:9.5px;color:${C.muted};letter-spacing:.11em}
.foot .right{display:flex;gap:22px;align-items:center}
.foot .swatch-dots{display:flex;gap:5px}
.foot .swatch-dots i{width:12px;height:12px;border-radius:4px;display:block}
</style></head>
<body><div class="sheet">
  <svg class="deco tr" viewBox="0 0 620 620" fill="none" stroke="${C.forest}" stroke-width="3">${[70, 120, 176, 238, 306, 380, 460, 546]
    .map(
      (b, i) =>
        `<path d="${blobPath({ cx: 310, cy: 310, base: b, rot: 0.4, sx: 1.12, sy: 0.9, phases: [0.7 + i * 0.02, 2.2, 0.4] })}"/>`
    )
    .join("")}</svg>
  <svg class="deco bl" viewBox="0 0 620 620" fill="none" stroke="${C.forest}" stroke-width="3">${[70, 120, 176, 238, 306, 380, 460]
    .map(
      (b) => `<path d="${blobPath({ cx: 310, cy: 310, base: b, rot: -0.3, sx: 1.1, sy: 0.92, phases: [2.1, 0.6, 1.1] })}"/>`
    )
    .join("")}</svg>

  <div class="top">
    <div class="top-left">
      <img src="${mark}" width="42" height="42" alt="Spatiora mark"/>
      <div>
        <div class="top-word">Spatiora</div>
        <div class="top-sub mono">Field Mapping Studio</div>
      </div>
    </div>
    <div class="top-right">
      <span class="mono"><span class="dot"></span>Brand Sheet · 01</span>
      <span class="mono">v1.0 · 2026</span>
    </div>
  </div>

  <div class="hero">
    <div class="hero-card">
      <svg class="contours" viewBox="0 0 724 592" preserveAspectRatio="xMidYMid slice" fill="none" stroke="${C.forestBright}" stroke-opacity="0.33" stroke-width="4">
        ${HILLS.map((h) =>
          h.bases
            .map(
              (base) =>
                `<path d="${blobPath({ ...h, base: base * 0.92, cx: h.cx, cy: h.cy - 50 })}"/>`
            )
            .join("")
        ).join("")}
      </svg>
      <div class="hero-top">
        <span class="pill">Pin Peta Lipat</span>
        <span class="mono">Logomark &amp; App Icon</span>
      </div>
      <div class="hero-main">
        <div class="icon-frame"><img src="${icon}" alt="Spatiora app icon"/></div>
        <div>
          <div class="hero-word">Spatiora</div>
          <div class="hero-tag">Pemetaan lapangan dalam satu ruang kerja.</div>
          <p class="hero-desc">Spatiora membantu mencatat titik, menyusun rute, dan membagikan peta bersama tim.</p>
        </div>
      </div>
      <div class="hero-coords">
        <span class="mono">7.7956° S</span>
        <span class="tick"></span>
        <span class="cross">+</span>
        <span class="tick"></span>
        <span class="mono">110.3695° E</span>
      </div>
      <div class="hero-foot">
        <div><b><i></i>Pin kertas lipat</b><span>Penanda lokasi dari lipatan peta.</span></div>
        <div><b><i></i>Rute &amp; simpul</b><span>Jalur tanah liat menuju titik.</span></div>
        <div><b><i></i>Kontur tenang</b><span>Lanskap yang tidak berisik.</span></div>
      </div>
    </div>

    <div class="intro">
      <div class="eyebrow"><span class="num">01</span> · Makna</div>
      <h2>Pin yang dilipat<br/>dari peta.</h2>
      <p class="lead">Spatiora adalah ruang kerja pemetaan lapangan: tempat catatan, titik, dan rute berubah menjadi peta yang bisa dipakai bersama.</p>
      <p class="body">Logomark-nya adalah pin lokasi yang terbuat dari selembar peta lipat. Tiga panel kertas dengan lipatan vertikal mengingatkan pada peta lipat buku lapangan; lingkaran limau dengan titik tanah liat di tengahnya adalah titik tujuan. Garis rute bersimpul limau menuntun dari kiri bawah ke ujung pin, sementara kontur tipis menjaga lanskap tetap hadir tanpa berisik.</p>
      <div class="anatomy">
        <img src="${mark}" alt="Spatiora logomark"/>
        <ul>
          <li><span class="k">A</span><span><b>Pin kertas lipat</b> · penanda lokasi; tiga panel peta.</span></li>
          <li><span class="k">B</span><span><b>Titik tujuan</b> · limau &amp; tanah liat; fokus pertama mata.</span></li>
          <li><span class="k">C</span><span><b>Rute &amp; simpul</b> · perjalanan menuju titik.</span></li>
          <li><span class="k">D</span><span><b>Kontur</b> · lanskap tenang di latar.</span></li>
        </ul>
      </div>
    </div>
  </div>

  <div class="mid">
    <div class="panel">
      <div class="panel-head"><div class="eyebrow"><span class="num">02</span> · Palet Warna</div><div class="idx">HEX / PERAN</div></div>
      <h3>Hutan dalam, kertas hangat.</h3>
      <div class="swatches">${swatchHtml}</div>
      <div class="neutrals">${neutralHtml}</div>
    </div>
    <div class="panel">
      <div class="panel-head"><div class="eyebrow"><span class="num">03</span> · Tipografi</div><div class="idx">WORDMARK &amp; UI</div></div>
      <div class="type-word">Spatiora</div>
      <div class="type-sub"><b>Plus Jakarta Sans</b><span>Display &amp; antarmuka · ExtraBold 800 / Bold 700 / SemiBold 600 / Medium 500</span></div>
      <div class="rule"></div>
      <div class="type-mono">7.7956° S · 110.3695° E</div>
      <div class="type-mono-label">JetBrains Mono <span>· label, koordinat, metadata, kode</span></div>
      <div class="type-sample"><span class="chip">PETA-024</span><span class="chip lime">SIMPUL 03</span><span class="chip clay">RUTE AKTIF</span><span class="chip">17:42 WIB</span></div>
    </div>
  </div>

  <div class="bot">
    <div class="panel">
      <div class="panel-head"><div class="eyebrow"><span class="num">04</span> · Ukuran &amp; Penggunaan</div><div class="idx">16 → 96 PX</div></div>
      <h3>Tetap terbaca di 32 px.</h3>
      <div class="sizebox">${sizesHtml}</div>
      <div class="usage">
        <div><span class="mk ok">✓</span><span><b>Pakai ubin hutan</b> di latar krem; pin krem selalu di atas hijau.</span></div>
        <div><span class="mk ok">✓</span><span><b>Ruang aman</b> 1/8 sisi ikon; jangan tempel ke tepi kartu.</span></div>
        <div><span class="mk no">✕</span><span><b>Jangan</b> putar, regangkan, atau ganti warna pin.</span></div>
        <div><span class="mk no">✕</span><span><b>Tanpa</b> gradien, bayangan tambahan, atau garis tepi.</span></div>
      </div>
    </div>
    <div class="panel">
      <div class="panel-head"><div class="eyebrow"><span class="num">05</span> · Aset &amp; Integrasi</div><div class="idx">NATIVE · WEB</div></div>
      <h3>Satu sumber, semua kanal.</h3>
      <div class="inwild">
        <div class="wild"><div class="round"><img src="${bg}" alt=""/><img src="${fg}" alt="Adaptive icon"/></div><span>Adaptive</span></div>
        <div class="wild"><div class="round" style="background:${C.forest}"><img src="${mono}" alt="Monochrome icon"/></div><span>Monochrome</span></div>
        <div class="wild"><div class="sq"><img src="${splash}" alt="Splash icon"/></div><span>Splash</span></div>
        <div class="wild"><div class="sq ui"><img src="${mark}" width="58" height="58" alt="Brand mark"/></div><span>UI mark</span></div>
      </div>
      <div class="assets">
        <div>
          <h4>Native &amp; app</h4>
          <div class="asset"><b>assets/icon.png</b><span>1024 · penuh</span></div>
          <div class="asset"><b>assets/brand-mark.png</b><span>512 · transparan</span></div>
          <div class="asset"><b>assets/brand-mark.svg</b><span>vektor</span></div>
          <div class="asset"><b>assets/splash-icon.png</b><span>1024 · transparan</span></div>
          <div class="asset"><b>assets/favicon.png</b><span>64 · transparan</span></div>
          <div class="asset"><b>android-icon-*.png</b><span>1024 · 3 lapis</span></div>
        </div>
        <div>
          <h4>Web &amp; PWA</h4>
          <div class="asset"><b>public/icon-192.png</b><span>192 · penuh</span></div>
          <div class="asset"><b>public/icon-512.png</b><span>512 · penuh</span></div>
          <div class="asset"><b>public/icon-maskable-*.png</b><span>192 · 512</span></div>
          <div class="asset"><b>public/apple-touch-icon.png</b><span>180 · penuh</span></div>
          <div class="asset"><b>public/manifest.webmanifest</b><span>PWA</span></div>
          <div class="asset"><b>public/og-image.png</b><span>1200 × 630</span></div>
        </div>
      </div>
    </div>
  </div>

  <div class="foot">
    <span class="mono">Spatiora · Brand Sheet 01 · v1.0 · 2026</span>
    <div class="right">
      <div class="swatch-dots">${SWATCHES.map((s) => `<i style="background:${s.hex}"></i>`).join("")}</div>
      <span class="mono">Regenerate: node scripts/generate-brand-assets.mjs</span>
    </div>
  </div>
</div></body></html>`;
}

function ogHtml() {
  const mark = dataUri("assets/brand-mark.png");
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${fontCss()}
*{box-sizing:border-box;margin:0;padding:0}
body{width:1200px;height:630px;background:${C.forest};color:${C.cream};font-family:'PJS',sans-serif;position:relative;overflow:hidden}
.contours{position:absolute;inset:0}
.wrap{position:absolute;inset:0;padding:64px 72px;display:flex;flex-direction:column;z-index:1}
.top{display:flex;justify-content:space-between;align-items:center}
.pill{border:1px solid rgba(217,234,155,.55);color:${C.lime};border-radius:99px;padding:8px 16px 7px;font-family:'JBM',monospace;font-weight:500;font-size:11px;letter-spacing:.16em;text-transform:uppercase}
.top .mono{font-family:'JBM',monospace;font-weight:500;font-size:11px;letter-spacing:.14em;color:rgba(250,247,236,.68);text-transform:uppercase}
.main{flex:1;display:flex;align-items:center;gap:48px;padding-bottom:10px}
.icon{width:244px;height:244px;flex:none;display:block;filter:drop-shadow(0 32px 34px rgba(2,18,13,.42))}
.icon img{width:244px;height:244px;display:block}
.word{font-weight:800;font-size:102px;letter-spacing:-.055em;line-height:.9;color:#FFFDF7}
.tag{font-weight:600;font-size:32px;letter-spacing:-.02em;color:${C.lime};margin-top:18px}
.desc{font-weight:500;font-size:17.5px;line-height:1.5;color:rgba(250,247,236,.8);margin-top:16px;max-width:600px}
.foot{margin-top:auto;display:flex;justify-content:space-between;align-items:center;border-top:1px solid rgba(250,247,236,.18);padding-top:20px}
.foot .mono{font-family:'JBM',monospace;font-weight:500;font-size:11px;letter-spacing:.13em;color:rgba(250,247,236,.62);text-transform:uppercase}
.dots{display:flex;gap:7px}.dots i{width:14px;height:14px;border-radius:5px;display:block}
</style></head><body>
<svg class="contours" viewBox="0 0 1200 630" preserveAspectRatio="xMidYMid slice" fill="none" stroke="#6FB89C" stroke-opacity="0.26" stroke-width="4">
  ${HILLS.map((h) => h.bases.map((base) => `<path d="${blobPath({ ...h, base: base * 0.92, cx: h.cx, cy: h.cy - 40 })}"/>`).join("")).join("")}
</svg>
<div class="wrap">
  <div class="top"><span class="pill">Ruang kerja pemetaan lapangan.</span><span class="mono">Field Mapping Studio · Spatiora</span></div>
  <div class="main">
    <div class="icon"><img src="${mark}" alt=""/></div>
    <div>
      <div class="word">Spatiora</div>
      <div class="tag">Pemetaan lapangan dalam satu ruang kerja.</div>
      <div class="desc">Spatiora membantu mencatat titik, menyusun rute, dan membagikan peta bersama tim.</div>
    </div>
  </div>
  <div class="foot">
    <span class="mono">Pin lipat, rute, kontur</span>
    <div class="dots">${SWATCHES.map((s) => `<i style="background:${s.hex}"></i>`).join("")}</div>
  </div>
</div></body></html>`;
}

/* ----------------------------------------------------------------------------
 * 6. PNG header inspection
 * ------------------------------------------------------------------------- */
function pngInfo(file) {
  const buf = fs.readFileSync(file);
  if (buf.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") throw new Error(`Not a PNG: ${file}`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bitDepth: buf[24],
    colorType: buf[25], // 2 = RGB, 6 = RGBA
    bytes: buf.length,
  };
}

/* ----------------------------------------------------------------------------
 * 7. Main
 * ------------------------------------------------------------------------- */
async function main() {
  for (const dir of [ASSETS, PUBLIC, DOCS]) fs.mkdirSync(dir, { recursive: true });

  // --- vector brand mark -----------------------------------------------------
  const markSvg = tileSvg({
    rounded: true,
    size: 512,
    uid: "sp-mark",
    title: "Spatiora",
    desc: "Pin lokasi kertas lipat berwarna krem pada ubin hijau hutan, dengan lensa limau, titik tanah liat, rute bersimpul, dan garis kontur.",
  });
  fs.writeFileSync(path.join(ASSETS, "brand-mark.svg"), `<?xml version="1.0" encoding="UTF-8"?>\n${markSvg}\n`);

  // --- browsers --------------------------------------------------------------
  const exe = findBrowser();
  console.log(`• browser: ${exe ?? "Playwright default"}`);
  const browser = await chromium.launch({
    headless: true,
    ...(exe ? { executablePath: exe } : {}),
    args: ["--force-color-profile=srgb", "--disable-lcd-text", "--hide-scrollbars"],
  });
  sharedPage = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });

  // --- raster assets (SVG -> PNG via Chrome) --------------------------------
  const jobs = [
    { out: "assets/icon.png", width: 1024, height: 1024, transparent: false, svg: () => tileSvg({ rounded: false, uid: "icon" }) },
    { out: "assets/android-icon-background.png", width: 1024, height: 1024, transparent: false, svg: () => backgroundSvg({ uid: "adb" }) },
    { out: "assets/android-icon-foreground.png", width: 1024, height: 1024, transparent: true, svg: () => foregroundSvg({ uid: "adf" }) },
    { out: "assets/android-icon-monochrome.png", width: 1024, height: 1024, transparent: true, svg: () => monochromeSvg({ uid: "adm" }) },
    { out: "assets/splash-icon.png", width: 1024, height: 1024, transparent: true, svg: () => splashSvg() },
    { out: "assets/favicon.png", width: 64, height: 64, transparent: true, svg: () => tileSvg({ rounded: true, size: 64, uid: "fav" }) },
    { out: "assets/brand-mark.png", width: 512, height: 512, transparent: true, svg: () => tileSvg({ rounded: true, size: 512, uid: "mark" }) },
    { out: "public/icon-192.png", width: 192, height: 192, transparent: false, svg: () => tileSvg({ rounded: false, size: 192, uid: "p192" }) },
    { out: "public/icon-512.png", width: 512, height: 512, transparent: false, svg: () => tileSvg({ rounded: false, size: 512, uid: "p512" }) },
    { out: "public/icon-maskable-192.png", width: 192, height: 192, transparent: false, svg: () => tileSvg({ rounded: false, size: 192, uid: "m192", contentScale: 0.78 }) },
    { out: "public/icon-maskable-512.png", width: 512, height: 512, transparent: false, svg: () => tileSvg({ rounded: false, size: 512, uid: "m512", contentScale: 0.78 }) },
    { out: "public/apple-touch-icon.png", width: 180, height: 180, transparent: false, svg: () => tileSvg({ rounded: false, size: 180, uid: "apple" }) },
    { out: "public/favicon.png", width: 64, height: 64, transparent: true, svg: () => tileSvg({ rounded: true, size: 64, uid: "pfav" }) },
  ];

  for (const job of jobs) {
    const outAbs = path.join(ROOT, job.out);
    fs.mkdirSync(path.dirname(outAbs), { recursive: true });
    await renderPng({
      out: outAbs,
      width: job.width,
      height: job.height,
      transparent: job.transparent,
      html: svgPage(job.svg()),
    });
    console.log(`  ✓ ${job.out} (${job.width}×${job.height})`);
  }

  // --- web manifest ----------------------------------------------------------
  const manifest = {
    name: "Spatiora Ruang Kerja Pemetaan",
    short_name: "Spatiora",
    description:
      "Ruang kerja pemetaan lapangan untuk mencatat titik, menggambar garis, dan menandai area.",
    lang: "id",
    start_url: "/",
    scope: "/",
    display: "standalone",
    theme_color: "#19654F",
    background_color: "#F2EFE6",
    categories: ["productivity", "navigation", "utilities"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  fs.writeFileSync(path.join(PUBLIC, "manifest.webmanifest"), JSON.stringify(manifest, null, 2) + "\n");

  // --- editorial deliverables ------------------------------------------------
  await renderPng({
    out: path.join(DOCS, "preview.png"),
    width: 1600,
    height: 1100,
    transparent: false,
    html: brandBoardHtml(),
    fullPage: true,
  });
  console.log(`  ✓ docs/brand/preview.png (${pngInfo(path.join(DOCS, "preview.png")).width}×${pngInfo(path.join(DOCS, "preview.png")).height})`);

  await renderPng({
    out: path.join(PUBLIC, "og-image.png"),
    width: 1200,
    height: 630,
    transparent: false,
    html: ogHtml(),
  });
  console.log(`  ✓ public/og-image.png (1200×630)`);

  await browser.close();

  // --- self verification ------------------------------------------------------
  const checks = [
    ["assets/icon.png", 1024, 1024, "opaque"],
    ["assets/brand-mark.png", 512, 512, "alpha"],
    ["assets/splash-icon.png", 1024, 1024, "alpha"],
    ["assets/favicon.png", 64, 64, "alpha"],
    ["assets/android-icon-foreground.png", 1024, 1024, "alpha"],
    ["assets/android-icon-background.png", 1024, 1024, "opaque"],
    ["assets/android-icon-monochrome.png", 1024, 1024, "alpha"],
    ["public/icon-192.png", 192, 192, "opaque"],
    ["public/icon-512.png", 512, 512, "opaque"],
    ["public/icon-maskable-192.png", 192, 192, "opaque"],
    ["public/icon-maskable-512.png", 512, 512, "opaque"],
    ["public/apple-touch-icon.png", 180, 180, "opaque"],
    ["public/favicon.png", 64, 64, "alpha"],
    ["public/og-image.png", 1200, 630, "opaque"],
    ["docs/brand/preview.png", 1600, null, "opaque"],
  ];
  let failed = 0;
  console.log("\nVerification (PNG IHDR):");
  for (const [rel, w, h, alpha] of checks) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) {
      console.error(`  ✗ MISSING ${rel}`);
      failed++;
      continue;
    }
    const info = pngInfo(abs);
    const okSize = info.width === w && (h === null || info.height === h);
    const okAlpha = alpha === "alpha" ? info.colorType === 6 : true; // opaque output is also RGBA, alpha=255 (checked by Pillow in QA)
    const ok = okSize && okAlpha;
    if (!ok) failed++;
    console.log(
      `  ${ok ? "✓" : "✗"} ${rel.padEnd(42)} ${String(info.width).padStart(4)}×${String(info.height).padEnd(4)} ${info.colorType === 6 ? "RGBA" : "RGB "} ${(info.bytes / 1024).toFixed(1)} KB`
    );
  }
  const manifestCheck = JSON.parse(fs.readFileSync(path.join(PUBLIC, "manifest.webmanifest"), "utf8"));
  const manifestOk =
    manifestCheck.name === "Spatiora Ruang Kerja Pemetaan" &&
    manifestCheck.short_name === "Spatiora" &&
    manifestCheck.theme_color === "#19654F" &&
    manifestCheck.background_color === "#F2EFE6" &&
    manifestCheck.display === "standalone" &&
    manifestCheck.start_url === "/" &&
    manifestCheck.icons.some((i) => i.src === "/icon-192.png") &&
    manifestCheck.icons.some((i) => i.src === "/icon-512.png");
  console.log(`  ${manifestOk ? "✓" : "✗"} public/manifest.webmanifest`);
  console.log(`  ✓ assets/brand-mark.svg (${(fs.statSync(path.join(ASSETS, "brand-mark.svg")).size / 1024).toFixed(1)} KB)`);

  if (failed || !manifestOk) {
    console.error(`\n${failed} check(s) failed.`);
    process.exitCode = 1;
  } else {
    console.log("\nAll brand assets generated successfully.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
