# Spatiora · Brand Sheet 01

![Spatiora brand preview](./preview.png)

> **Pemetaan lapangan dalam satu ruang kerja.** Ruang kerja pemetaan lapangan yang tenang, editorial, dan hangat
> seperti buku catatan lapangan: hutan dalam, kertas krem, limau, dan tanah liat.

---

## 1. Makna

**Spatiora** adalah ruang kerja pemetaan lapangan. Catatan, titik, garis, dan area
dikumpulkan di satu tempat agar bisa dilihat dan dipakai bersama.

Logomark-nya bernama **Pin Peta Lipat**. Pin lokasi krem ini terbuat dari selembar peta
lipat: tiga panel kertas dengan lipatan vertikal mengingatkan pada peta lipat buku
lapangan. Di kepalanya ada **lensa limau** dengan **titik tanah liat** · titik tujuan,
fokus pertama mata. **Rute tanah liat** dengan **simpul limau** menuntun dari kiri bawah
ke ujung pin, sementara **garis kontur** tipis menjaga lanskap tetap hadir tanpa berisik.

| Unsur | Peran |
| --- | --- |
| **A · Pin kertas lipat** | Penanda lokasi; bidang krem paling dominan di atas hutan. |
| **B · Lensa limau + titik tanah liat** | Titik tujuan; warna paling terang, terbaca sampai 16 sampai 24 px. |
| **C · Rute & simpul** | Perjalanan menuju titik; detail yang muncul mulai 32 px ke atas. |
| **D · Kontur** | Lanskap; hadir sebagai latar, tidak bersaing dengan pin. |

Pada 32 px mark tetap terbaca sebagai *pin krem di ubin hutan dengan titik limau*;
pada 16 px siluet dan titiknya masih dikenali. Bentuknya sengaja datar (tanpa gradien)
agar terasa seperti cetakan buku lapangan, bukan ikon teknologi.

## 2. Palet warna

| Warna | Hex | Peran |
| --- | --- | --- |
| **Forest Deep** | `#0D3B2F` | Latar ikon & ubin mark; tinta utama di atas kertas |
| **Forest** | `#19654F` | Merek, tombol utama, kontur, tautan |
| **Lime** | `#D9EA9B` | Aksen terang: lensa pin, simpul rute, sorotan |
| **Clay** | `#DB6546` | Aksen hangat: rute, titik tujuan |
| **Ocean** | `#2377A4` | Info, perairan, tautan sekunder |
| **Canvas** | `#F2EFE6` | Latar aplikasi (krem) & splash |
| **Surface** | `#FFFEFA` | Kartu, panel, bidang pin |
| **Cream** | `#FAF5E7` | Teks di atas hutan |
| **Ink** | `#14261F` | Teks utama di atas kertas |

Turunan yang dipakai di antarmuka: `inkSoft #40554C`, `muted #72817A`, `border #E8E3D7`
(sudah selaras dengan `src/theme/tokens.ts`).

## 3. Tipografi

- **Plus Jakarta Sans** · display, judul, dan antarmuka. Wordmark memakai **ExtraBold 800**,
  tracking rapat (−0.05 em); UI memakai 500 sampai 700. Wordmark ditulis sebagai **Spatiora**
  dengan S kapital.
- **JetBrains Mono** · label, koordinat, metadata, kode; Medium 500, uppercase dengan
  tracking 0.08 sampai 0.16 em untuk *eyebrow*.
- Tagline: **“Pemetaan lapangan dalam satu ruang kerja.”** · SemiBold 600, limau di atas hutan.

Semua font sudah tersedia lewat `@expo-google-fonts/plus-jakarta-sans` dan
`@expo-google-fonts/jetbrains-mono` di `node_modules/`.

## 4. Penggunaan

**Lakukan**

- Di latar terang (krem/putih), pakai **ubin hutan** `brand-mark.png` · pin krem tidak
  pernah diletakkan langsung di atas krem.
- Ruang aman minimal **1/8 sisi ikon** (128 px pada kanvas 1024). Jangan tempel mark ke
  tepi kartu atau teks.
- Untuk ikon OS/app store pakai `icon.png` (full-bleed, tanpa alpha); biarkan sistem yang
  membulatkan sudutnya.
- Untuk Android adaptive pakai tiga lapis `android-icon-*`; foreground sudah berada di
  dalam safe zone 66 dp. Untuk ikon bertema pakai `android-icon-monochrome.png` (putih,
  tintable).
- Di web, pakai `public/icon-*.png` **any** untuk ikon biasa dan `icon-maskable-*.png`
  untuk `purpose: "maskable"` (konten sudah diperkecil ke 78%, start rute tidak terpotong).

**Jangan**

- Jangan memutar, memelarkan, memotong, atau mengganti warna pin, lensa, atau titik.
- Jangan menambah gradien, bayangan tambahan, garis tepi, atau efek glow.
- Jangan menaruh wordmark di dalam pin atau menggabungkannya menjadi satu bentuk.
- Jangan memakai `brand-mark.png` sebagai ikon maskable tanpa latar · sudutnya transparan.
- Jangan memakai ulang aset scaffold Expo lama (sudah diganti semua).

## 5. Aset

| Berkas | Ukuran | Latar | Kegunaan |
| --- | --- | --- | --- |
| [`assets/icon.png`](../../assets/icon.png) | 1024×1024 | penuh (RGB) | Ikon aplikasi / app store (`expo.icon`) |
| [`assets/brand-mark.png`](../../assets/brand-mark.png) | 512×512 | transparan (RGBA) | Logomark untuk header & UI di atas krem |
| [`assets/brand-mark.svg`](../../assets/brand-mark.svg) | vektor | transparan | Sumber vektor, `viewBox="0 0 1024 1024"` |
| [`assets/splash-icon.png`](../../assets/splash-icon.png) | 1024×1024 | transparan | Tile 640 px di tengah; untuk splash krem |
| [`assets/favicon.png`](../../assets/favicon.png) | 64×64 | transparan (sudut) | Favicon Expo (`web.favicon`) |
| [`assets/android-icon-foreground.png`](../../assets/android-icon-foreground.png) | 1024×1024 | transparan | Adaptive foreground (safe zone 66 dp) |
| [`assets/android-icon-background.png`](../../assets/android-icon-background.png) | 1024×1024 | penuh | Adaptive background: hutan + kontur |
| [`assets/android-icon-monochrome.png`](../../assets/android-icon-monochrome.png) | 1024×1024 | transparan (putih) | Adaptive monochrome, tintable |
| [`public/icon-192.png`](../../public/icon-192.png), [`icon-512.png`](../../public/icon-512.png) | 192 / 512 | penuh | PWA `any` |
| [`public/icon-maskable-192.png`](../../public/icon-maskable-192.png), [`icon-maskable-512.png`](../../public/icon-maskable-512.png) | 192 / 512 | penuh | PWA `maskable` (konten 78%) |
| [`public/apple-touch-icon.png`](../../public/apple-touch-icon.png) | 180×180 | penuh (RGB) | iOS home screen |
| [`public/favicon.png`](../../public/favicon.png) | 64×64 | transparan (sudut) | Salinan favicon untuk `public/` |
| [`public/manifest.webmanifest`](../../public/manifest.webmanifest) | · | · | Manifest PWA (name Spatiora, standalone) |
| [`public/og-image.png`](../../public/og-image.png) | 1200×630 | penuh | Kartu sosial / Open Graph (opsional) |
| [`docs/brand/preview.png`](./preview.png) | 1600×1610 | penuh | Brand sheet (gambar di atas) |

Semua PNG sudah diperiksa: dimensi sesuai, file opaque benar-benar tanpa alpha, file
transparan memakai RGBA dengan sudut `alpha = 0`, dan foreground/monochrome berada di
dalam safe circle Android (radius maksimum konten ≈ 293 px dari 313 px).

## 6. Regenerasi

```bash
node scripts/generate-brand-assets.mjs
```

- Satu sumber vektor (geometri pin, rute, kontur, dan kipas warna ada di
  `scripts/generate-brand-assets.mjs`), dirender oleh Chrome headless lewat Playwright
  yang sudah ada di devDependencies · **tidak ada paket baru** dan tidak mengubah
  `package.json`.
- Butuh Chrome/Edge lokal. Script mencari `CHROME_PATH`, lalu lokasi standar Chrome/Edge
  Windows, lalu browser Playwright. Semua font diambil dari `node_modules/@expo-google-fonts`.
- Script menulis ulang seluruh berkas di atas lalu memverifikasi ulang header PNG dan isi
  manifest; keluar dengan kode 1 bila ada yang tidak cocok.

## 7. Catatan integrasi & status

- `app.json` sudah diperbarui: `name`/`slug` menjadi Spatiora,
  `android.adaptiveIcon.backgroundColor` → `#0D3B2F`, `expo-splash-screen` memakai
  `splash-icon.png` (`imageWidth: 260`, latar `#F2EFE6`), `web.themeColor #19654F`,
  `web.backgroundColor #F2EFE6`, dan `web.favicon` → `assets/favicon.png`. Semua path
  aset di app.json cocok dengan berkas yang dihasilkan.
- `src/components/BrandMark.tsx` sudah mengimpor `assets/brand-mark.png` (default 36 px,
  `resizeMode="contain"`). Mark 512×512 dengan sudut transparan · aman di atas krem.
- Dengan `imageWidth: 260`, tile splash terlihat ±162 px (640/1024 × 260) karena ada
  padding transparan di `splash-icon.png`.
- `public/` (manifest, ikon PWA, apple-touch-icon, og-image) sudah tersalin ke output
  `expo export` dan dirujuk dari `public/index.html`: `<link rel="manifest"
  href="/manifest.webmanifest">`, `<link rel="apple-touch-icon"
  href="/apple-touch-icon.png">`, dan meta `og:image` (`/og-image.png`). Expo tidak
  menghasilkan manifest web tandingan pada konfigurasi ini, jadi
  `public/manifest.webmanifest` dipakai langsung. Build dan E2E sudah memverifikasi
  `/manifest.webmanifest`, `/icon-192.png`, dan `/icon-512.png`.
- `brand-mark.svg` identik piksel-per-piksel dengan `brand-mark.png` saat dirasterisasi
  (diverifikasi 0 beda piksel pada 512×512) · bisa dipakai di web bila perlu vektor.
