import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const root = path.resolve("poster/assets");
const out = path.resolve("presentasi/assets");
fs.mkdirSync(out, { recursive: true });

const svg = fs.readFileSync(path.join(root, "hero-art.svg"), "utf8");
const globe = fs.readFileSync(path.join(root, "globe.svg"), "utf8");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({
  viewport: { width: 1400, height: 800 },
  deviceScaleFactor: 1.5,
});

async function shot(name, html, width, height) {
  await page.setViewportSize({ width, height });
  await page.setContent(html, { waitUntil: "load" });
  await page.screenshot({
    path: path.join(out, name),
    omitBackground: true,
    clip: { x: 0, y: 0, width, height },
  });
  console.log("rendered", name);
}

const pageFor = (inner, extra = "") => `<!doctype html><style>
html,body{margin:0;width:100%;height:100%;background:transparent;overflow:hidden}
svg{display:block;width:100vw;height:100vh}
${extra}
</style>${inner}`;

// Varian tanpa dedaunan sudut, untuk sampul yang lebih lapang.
const noFoliage = svg.replace(
  /<g id="foliage">[\s\S]*?<g id="tangan-kiri"/,
  '<g id="tangan-kiri"'
);
if (noFoliage === svg) throw new Error("Gagal memisahkan lapisan dedaunan.");

const globeStyle = `
.hero{position:relative;width:1123px;height:640px}
.hero>svg{display:block;width:1123px;height:640px}
.globe{position:absolute;left:357px;top:208px;width:409px;height:409px}
.globe>svg{display:block;width:409px;height:409px}
`;

// Ilustrasi penuh: bumi di atas dua tangan, bunga, perbukitan, dan dedaunan.
await shot("hero-art.png", pageFor(`<div class="hero">${svg}<div class="globe">${globe}</div></div>`, globeStyle), 1123, 640);

// Varian tanpa dedaunan sudut, untuk sampul yang lebih lapang.
await shot("hero-art-no-foliage.png", pageFor(`<div class="hero">${noFoliage}<div class="globe">${globe}</div></div>`, globeStyle), 1123, 640);

// Bumi saja untuk aksen penutup.
await shot("globe.png", pageFor(globe), 360, 360);

// Ikon geometri kecil untuk daftar fitur. Digambar datar mengikuti palet poster.
const iconSvg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${body}</svg>`;
const pointIcon = iconSvg(`
  <path d="M48 7C29.8 7 15 21.8 15 40c0 23.5 33 50 33 50s33-26.5 33-50C81 21.8 66.2 7 48 7Z" fill="#D96F4B"/>
  <circle cx="48" cy="39" r="13" fill="#FFF9E8"/>
  <circle cx="48" cy="39" r="5.5" fill="#FFD052"/>
`);
const lineIcon = iconSvg(`
  <path d="M16 72 36 38 58 54 81 20" fill="none" stroke="#0E6B52" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="16" cy="72" r="9.5" fill="#FFD052" stroke="#0E6B52" stroke-width="4"/>
  <circle cx="36" cy="38" r="9.5" fill="#FFD9C6" stroke="#0E6B52" stroke-width="4"/>
  <circle cx="58" cy="54" r="9.5" fill="#D9F0F0" stroke="#0E6B52" stroke-width="4"/>
  <circle cx="81" cy="20" r="9.5" fill="#FFD052" stroke="#0E6B52" stroke-width="4"/>
`);
const polygonIcon = iconSvg(`
  <path d="M13 68 28 18 78 24 67 77Z" fill="#D9F0F0" stroke="#2377A4" stroke-width="8" stroke-linejoin="round"/>
  <circle cx="13" cy="68" r="8" fill="#FFF9E8" stroke="#2377A4" stroke-width="4"/>
  <circle cx="28" cy="18" r="8" fill="#FFF9E8" stroke="#2377A4" stroke-width="4"/>
  <circle cx="78" cy="24" r="8" fill="#FFF9E8" stroke="#2377A4" stroke-width="4"/>
  <circle cx="67" cy="77" r="8" fill="#FFF9E8" stroke="#2377A4" stroke-width="4"/>
`);
await shot("icon-point.png", pageFor(pointIcon), 120, 120);
await shot("icon-line.png", pageFor(lineIcon), 120, 120);
await shot("icon-polygon.png", pageFor(polygonIcon), 120, 120);

await browser.close();
