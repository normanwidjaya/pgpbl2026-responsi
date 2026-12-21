import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const out = path.join(here, 'output');
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1123, height: 1588 },
    deviceScaleFactor: 1,
  });
  await page.emulateMedia({ media: 'print' });
  await page.goto(pathToFileURL(path.join(here, 'index.html')).href, { waitUntil: 'load' });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images).map((img) => img.decode().catch(() => {})));
  });

  const title = 'Poster_Spatiora_Norman_Addie_Widjaya_A3';
  const pdfPath = path.join(out, `${title}.pdf`);
  const previewPath = path.join(out, `${title}.png`);

  const audit = await page.evaluate(() => {
    const poster = document.querySelector('#poster');
    const rect = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: +r.top.toFixed(1), bottom: +r.bottom.toFixed(1), left: +r.left.toFixed(1), right: +r.right.toFixed(1), width: +r.width.toFixed(1), height: +r.height.toFixed(1) };
    };
    const overflow = Array.from(document.querySelectorAll('#poster *')).filter((el) => {
      if (el.closest('svg') || el.classList.contains('tool-icon')) return false;
      const cs = getComputedStyle(el);
      if (cs.overflow === 'visible') return false;
      return el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
    }).slice(0, 20).map((el) => ({ tag: el.tagName, cls: typeof el.className === 'string' ? el.className : '', sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight }));
    return {
      poster: rect('#poster'), hero: rect('.hero'), heroArt: rect('.hero-art'), topline: rect('.topline'), titleWrap: rect('.title-wrap'),
      h1: rect('h1'), subtitle: rect('.subtitle'), globe: rect('.globe'), ribbon: rect('.ribbon'), info: rect('.info'),
      cards: Array.from(document.querySelectorAll('.info > .card')).map((el) => ({ cls: el.className, top: +el.getBoundingClientRect().top.toFixed(1), bottom: +el.getBoundingClientRect().bottom.toFixed(1), height: +el.getBoundingClientRect().height.toFixed(1) })),
      result: rect('.result'), desktopImg: rect('.result .desktop'), phoneImg: rect('.result .phone'), arch: rect('.arch'),
      siteFooter: rect('.site-footer'), footerMain: rect('.footer-main'), ugmEmblem: rect('.ugm-emblem'), ugmName: rect('.ugm-name'), ugmProgram: rect('.ugm-program'),
      toolsRow: rect('.tools-row'), credit: rect('.credit'),
      overflow,
      fonts: Array.from(document.fonts).filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight}`),
    };
  });
  fs.writeFileSync(path.join(here, 'layout-audit.json'), JSON.stringify(audit, null, 2));

  await page.screenshot({ path: previewPath, fullPage: false });

  const page2 = await browser.newPage({ viewport: { width: 1123, height: 1588 }, deviceScaleFactor: 3 });
  await page2.emulateMedia({ media: 'print' });
  await page2.goto(pathToFileURL(path.join(here, 'index.html')).href, { waitUntil: 'load' });
  await page2.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images).map((img) => img.decode().catch(() => {})));
  });
  const hiPath = path.join(out, `${title}_hi-res.png`);
  await page2.screenshot({ path: hiPath, fullPage: false });
  await page2.close();

  await page.pdf({ path: pdfPath, width: '297mm', height: '420mm', printBackground: true, preferCSSPageSize: true, margin: { top: '0', right: '0', bottom: '0', left: '0' } });
  console.log(JSON.stringify(audit, null, 2));
  console.log('\nWrote:\n' + [pdfPath, previewPath, hiPath].join('\n'));
} finally {
  await browser.close();
}
