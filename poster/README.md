# Poster Spatiora — edisi ilustratif hijau pastel

Poster **A3 portrait (297 × 420 mm)** untuk Spatiora, ruang kerja pemetaan lapangan
mobile-first dari Praktikum PGPBL. Desain mengadaptasi kartu referensi bernuansa
lingkungan: latar hijau krem, judul huruf blok hijau tua, bumi di dalam genggaman,
bunga kuning, dedaunan, perbukitan, dan pita bertuliskan tagline. Isi akademik
ditempatkan pada kartu pastel yang rapi agar tetap berwarna tanpa menjadi ramai.

## Berkas final

| Berkas | Spesifikasi | Penggunaan |
| --- | --- | --- |
| [`output/Poster_Spatiora_Norman_Addie_Widjaya_A3.pdf`](output/Poster_Spatiora_Norman_Addie_Widjaya_A3.pdf) | 1 halaman, A3 portrait ±297 × 420 mm, teks & ilustrasi vektor | Diserahkan atau dicetak |
| [`output/Poster_Spatiora_Norman_Addie_Widjaya_A3_hi-res.png`](output/Poster_Spatiora_Norman_Addie_Widjaya_A3_hi-res.png) | 3369 × 4764 px, RGB, ±288 dpi pada A3 | Unggah atau kirim ke kelompok cetak |
| [`output/Poster_Spatiora_Norman_Addie_Widjaya_A3.png`](output/Poster_Spatiora_Norman_Addie_Widjaya_A3.png) | 1123 × 1588 px, RGB | Pratinjau cepat |

PDF dan kedua PNG dihasilkan dari halaman HTML yang sama. PDF sudah diperiksa ulang
dengan merasterisasinya menjadi gambar: satu halaman, tidak ada teks/tangkapan layar
yang terpotong, dan seluruh font tertanam (font variabel/OTF tertentu dikonversi
Chrome menjadi outline Type 3 agar tetap tajam).

## Isi poster

- **Kepala:** judul **SPATIORA**, subjudul *Ruang kerja pemetaan lapangan*, ilustrasi
  bumi dipeluk dua tangan dengan bunga dan perbukitan, serta pita **PETA YANG BEKERJA**.
- **Identitas penyusun:** Norman Addie Widjaya · NIM 24/535102/SV/24150 · Responsi
  Praktikum PGPBL.
- **01 Latar Belakang** — pemisahan pencatatan lapangan dari pengolahan peta digital.
- **02 Tujuan dan Manfaat** — tujuan ruang kerja mobile-first serta manfaat praktisnya.
- **03 Metode** — rancang alur, bangun antarmuka, integrasikan data, verifikasi berlapis.
- **04 Komponen dan Fitur** — enam komponen fungsional (digitasi tiga geometri,
  pengukuran geodesik, pengelolaan objek, penyimpanan data, peta dan tema, studi kasus
  banjir) serta alur data `UI → useFeatureStore → FeatureRepository → penyimpanan`.
- **05 Hasil Tampilan** — tangkapan layar asli ruang kerja desktop dan tampilan ponsel
  gelap–satelit; ditandai **data demo**.
- **06 Kesimpulan** — ringkasan capaian dan arah pengembangan.
- **Kaki hijau tua:** lambang UGM berwarna emas, tulisan **UNIVERSITAS GADJAH MADA**
  dengan **SISTEM INFORMASI GEOGRAFIS** di bawahnya dalam font resmi yang sama,
  yaitu **Gama Serif**, serta logo dan nama **Visual Studio Code**, **Firebase Realtime
  Database**, dan **Android Studio**.

## Warna dan tipografi

- Latar hijau krem `#EDF5DA`; hijau hutan `#0E6B52`; kuning `#FFD052`; krem `#FFF2BE`;
  persik `#FFD9C6`; mint `#D8F0DE`; biru langit `#D9F0F0`; aprikot `#FFE3A3`.
- **Archivo Black** untuk judul dan pita; **Plus Jakarta Sans** (400–800) untuk isi;
  **Gama Serif Regular** untuk nama universitas dan program studi.
- Semua font disimpan lokal di `assets/fonts/`; poster tidak mengambil aset dari CDN.

## Aset dan kredit

- **Lambang UGM emas** dari paket resmi *Lambang dan Logo UGM* di
  [brand.ugm.ac.id → Downloads](https://brand.ugm.ac.id/downloads/).
- **Gama Serif Regular** dari paket resmi *Font UGM* pada halaman yang sama. Dipakai
  untuk dua baris teks institusi di kaki poster.
- **Ikon Visual Studio Code** — versi resmi dari
  [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Visual_Studio_Code_1.35_icon.svg)
  (unggahan dari aset brand code.visualstudio.com), diwarnai sesuai aslinya.
- **Logo Android Studio (2023)** — versi resmi dari
  [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Android_Studio_icon_(2023).svg),
  berasal dari developer.android.com/studio.
- **Logomark Firebase Realtime Database** — dari paket aset resmi
  [Firebase Brand Guidelines](https://firebase.google.com/brand-guidelines)
  (`Product_Logomark_Realtime_Database_Full_Color.png`).
- **Ilustrasi bumi, tangan, bunga, dan dedaunan** dibuat khusus sebagai vektor.
  Bola bumi diproyeksikan secara ortografis dengan `d3-geo` dari data
  [Natural Earth/world-atlas](https://github.com/topojson/world-atlas); kode
  pembuatnya ada di `make-globe.mjs` dan `make-hero.mjs`. Referensi kartu hanya
  dipakai untuk arah gaya, bukan gambar tempel.
- **Tangkapan layar aplikasi** dari `docs/screenshots/01-laptop-workspace.png` dan
  `docs/screenshots/08-mobile-mode-gelap-satelit.png`.
- **Peta:** © OpenStreetMap contributors. **Citra satelit:** Tiles © Esri — Source:
  Esri, Vantor, Earthstar Geographics, and the GIS User Community. Atribusi lengkap
  tercantum di kaki poster.
- **Lisensi font:** Archivo Black (OFL, salinan di `assets/fonts/ArchivoBlack-OFL.txt`),
  Plus Jakarta Sans (OFL), dan Gama Serif (font resmi UGM dari paket *Font UGM*).

## Berkas sumber

- [`index.html`](index.html) — struktur, naskah, dan penanda ilustrasi.
- [`styles.css`](styles.css) — tata letak, palet, font, dan gaya kartu.
- [`assets/hero-art.svg`](assets/hero-art.svg) — ilustrasi vektor utama (dihasilkan
  `make-hero.mjs`).
- [`assets/globe.svg`](assets/globe.svg) — bola bumi ortografis berpusat di Indonesia
  (dihasilkan `make-globe.mjs`).
- [`render.mjs`](render.mjs) — ekspor PDF + dua PNG dengan Playwright/Chrome.
- [`layout-audit.json`](layout-audit.json) — hasil ukur posisi komponen untuk QA.
- `assets/` — tangkapan layar, logo, lambang, dan font yang dipakai.

## Regenerasi

Prasyarat ekspor standar: Node.js, dependensi proyek (`npm install`), dan Google
Chrome untuk Playwright.

```powershell
node poster/render.mjs
```

Skrip memuat kanvas A3 96 dpi, mengekspor satu PDF dan dua PNG ke `output/`, lalu
menulis `layout-audit.json`. Untuk membuat ulang gambar vektor:

```powershell
node poster/make-hero.mjs   # tanpa dependensi tambahan
node poster/make-globe.mjs  # opsional; butuh d3-geo, topojson-client, world-atlas
```
