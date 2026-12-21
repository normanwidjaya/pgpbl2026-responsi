<div align="center">
  <img src="assets/brand-mark.png" alt="Logo PetaKerja" width="88" />
  <h1>PetaKerja</h1>
  <p><strong>Ruang kerja pemetaan lapangan yang bekerja di ponsel, tablet, dan laptop.</strong><br/>
  Template React Native (Expo Web) mobile-first untuk menandai titik, menggambar garis, dan membatasi area — dengan penyimpanan Firebase Realtime Database yang siap dihubungkan.</p>
</div>

<p align="center">
  <img alt="Expo SDK 58" src="https://img.shields.io/badge/Expo_SDK-58-0D3B2F?style=flat-square" />
  <img alt="React Native Web" src="https://img.shields.io/badge/React_Native-Web-19654F?style=flat-square" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-2377A4?style=flat-square" />
  <img alt="Leaflet" src="https://img.shields.io/badge/Peta-Leaflet_%2B_OSM_%2B_Satelit-1E7A5E?style=flat-square" />
  <img alt="Tema terang dan gelap" src="https://img.shields.io/badge/Tema-Terang_%2F_Gelap-19654F?style=flat-square" />
  <img alt="Firebase RTDB" src="https://img.shields.io/badge/Realtime_DB-siap-F59E0B?style=flat-square" />
  <img alt="Playwright" src="https://img.shields.io/badge/E2E-Playwright-0D3B2F?style=flat-square" />
</p>

> [!IMPORTANT]
> **Proyek ini sudah terhubung ke Firebase `spatiora`.** Konfigurasi web tersimpan di `.env` lokal (di-ignore Git), dan Realtime Database sudah aktif di region `asia-southeast1`. Tanpa file `.env`, aplikasi tetap berjalan penuh dalam **Mode lokal** dan menyimpan objek sebagai draf di browser (`localStorage`). Integrasi sudah diuji memakai **Firebase RTDB Emulator** (termasuk sinkronisasi real-time dua klien) dan sekarang juga sudah diverifikasi terhadap proyek Firebase asli: koneksi, tulis, baca, dan hapus. Aturan pengembangan yang berlaku membuka node `features` — baca peringatan keamanan sebelum dipakai di produksi.

<img src="docs/screenshots/01-laptop-workspace.png" alt="Tampilan PetaKerja di laptop: sidebar ruang kerja di kiri dan peta interaktif di kanan" width="100%" />

## Daftar isi

- [Sekilas](#sekilas)
- [Fitur](#fitur)
- [Contoh kasus: Banjir Sukoharjo](#contoh-kasus-banjir-sukoharjo)
- [Pratinjau](#pratinjau)
- [Menjalankan proyek](#menjalankan-proyek)
- [Menghubungkan Firebase nanti](#menghubungkan-firebase-nanti)
- [Cara memakai aplikasi](#cara-memakai-aplikasi)
- [Model data](#model-data)
- [Arsitektur & struktur folder](#arsitektur--struktur-folder)
- [Pengujian](#pengujian)
- [Kustomisasi cepat](#kustomisasi-cepat)
- [Keamanan, batasan & catatan penting](#keamanan-batasan--catatan-penting)
- [Troubleshooting](#troubleshooting)
- [Dokumentasi lain & kredit](#dokumentasi-lain--kredit)

## Sekilas

PetaKerja adalah **template proyek React Native (Expo SDK 58)** yang dijalankan sebagai **aplikasi web** melalui React Native Web. Sesuai arahan, fokus dan target pengujiannya adalah **web untuk perangkat bergerak**: ponsel menjadi desain utama, lalu melebar mulus ke tablet dan laptop. Peta interaktif memakai **Leaflet** dengan pilihan basemap **OpenStreetMap** (peta jalan) dan **citra satelit Esri World Imagery**, serta tema **terang/gelap**.

| Target | Perilaku |
| --- | --- |
| **Ponsel** (±390×844) | Peta di atas, bottom sheet untuk daftar/detail, tombol sentuh besar, dock mode gambar yang nyaman dijangkau jempol. |
| **Tablet** (±820×1180) | Bottom sheet lebih lapang dan terpusat, top bar menampilkan nama peta, area sentuh tetap nyaman. |
| **Laptop** (≥1024 px) | Sidebar ruang kerja persisten di kiri, peta penuh tinggi di kanan, dukungan mouse, hover preview, dan pintasan keyboard. |

**Cakupan platform:** aplikasi ini tetap web-first (Leaflet, CSS custom property, `localStorage`). Untuk **Expo Go di Android/iOS**, `App.native.tsx` merender seluruh workspace web lewat **Expo DOM component** (`'use dom'` di `src/dom/WebWorkspace.tsx`) — UI berjalan di WebView, bukan ditulis ulang sebagai view native. Dengan begitu fitur yang sama (peta Leaflet, contoh kasus, Firebase, tema) bisa dibuka dari ponsel lewat Expo Go. Ini belum build native mandiri: untuk aplikasi rilis yang benar-benar native, ganti `MapCanvas` dengan peta native (mis. `react-native-maps`) dan petakan token `var(--pk-*)` ke palet JS.

## Fitur

### Menggambar & mengelola peta

- **Titik (point)** — ketuk/klik peta untuk menaruh pin sementara, lalu simpan lewat form nama & keterangan.
- **Garis (polyline)** — tambahkan minimal 2 titik; garis menghubungkan titik-titik dengan casing putih + warna objek.
- **Area (polygon)** — tambahkan minimal 3 sudut; Leaflet menutup dan mengisi area secara otomatis. Titik akhir tidak digandakan di data.
- **Mode gambar yang jelas** — toolbar ringan beraksen warna objek menampilkan jumlah titik, validasi minimal, tombol **Undo**, **Batal**, dan **Simpan titik/garis/area**; pada laptop tersedia hover preview ke kursor (termasuk garis penutup area).
- **Nama & keterangan setelah digitasi** — begitu tombol simpan ditekan untuk titik, garis, atau area, muncul form dengan nama otomatis yang bisa diganti dan kolom **Keterangan** opsional (maks. 500 karakter, boleh multi-baris). Menutup form mengembalikan draft ke peta tanpa menyimpan apa pun.
- **Keterangan bisa diubah kapan saja** — tampil di detail objek dan sebagai cuplikan di daftar objek; tambah, ubah, atau kosongkan dari blok **Keterangan** di detail.
- **Detail objek** — ganti nama & keterangan, pilih 6 warna, fokuskan kamera ke objek, atau hapus dengan dialog konfirmasi.
- **Ukuran otomatis** — panjang polyline (haversine), keliling dan luas area (spherical excess), jumlah titik; satuan Indonesia (`m`, `km`, `m²`, `ha`, `km²`).
- **Kamera & lokasi** — zoom ±, tampilkan semua objek, fokus ke objek, dan tombol **lokasi saya** (izin geolocation browser; perlu `localhost` atau HTTPS).
- **Daftar & pencarian visual** — objek terurut dari yang terbaru, ikon dan warna sesuai jenis, koordinat ditampilkan dalam format `LS/LU · BT/BB` (WGS 84).
- **Peta bersih** — tile OpenStreetMap diberi grade warna hangat agar menyatu dengan UI; atribusi tetap terlihat. Jenis peta dapat diganti ke **citra satelit** (lihat bagian berikut).

### Tampilan peta: mode terang/gelap & citra satelit

Tombol **Tampilan** di kanan bawah peta membuka dialog pengaturan yang berisi dua pilihan:

| Pengaturan | Pilihan | Perilaku |
| --- | --- | --- |
| **Jenis peta** | Peta jalan · OpenStreetMap; Citra satelit · Esri World Imagery | Menukar tile layer Leaflet saja — kamera, objek, draft, seleksi, dan geometri studi kasus tidak berubah. Atribusi tile mengikuti basemap aktif. |
| **Tema antarmuka** | Terang; Gelap | Mengganti seluruh palet UI (sidebar/bottom sheet, dialog, tombol, kartu penyimpanan) dan warna fitur peta. Dialog tetap terbuka sehingga hasilnya bisa langsung dibandingkan. |

- **Tersimpan otomatis** — tema di `localStorage` key `petakerja:theme:v1`, basemap di `petakerja:basemap:v1`. Keduanya dipulihkan setelah reload.
- **Mengikuti sistem** — sebelum pengguna memilih tema secara eksplisit, aplikasi mengikuti `prefers-color-scheme` perangkat (termasuk perubahan langsung saat sistem berganti). Pilihan eksplisit selalu menang. Skrip kecil di `<head>` memasang tema tersimpan sebelum paint pertama sehingga tidak ada kilatan tema terang.
- **Peta ikut bertema** — di mode gelap, tile OpenStreetMap diberi filter peta tinta (tetap terbaca, tanpa silau putih) dan citra satelit diredupkan. Warna fitur (pin, garis, area, kotak ikon) memakai varian yang lebih terang di latar gelap; di mode terang tampilannya tetap seperti semula.
- **Satu sumber token** — palet terang dan gelap didefinisikan sebagai CSS custom property di `src/styles/global.css` (`:root` dan `html[data-theme='dark']`). `src/theme/tokens.ts` memetakannya ke `var(--pk-*)`, sehingga komponen React Native Web, SVG, dan atribut Leaflet memakai nilai yang sama tanpa membuat ulang StyleSheet.
- **Basemap kustom** — URL tile peta jalan/satelit dapat ditimpa lewat variabel lingkungan (lihat [Kustomisasi cepat](#kustomisasi-cepat) dan `.env.example`).

<img src="docs/screenshots/08-laptop-mode-gelap-satelit.png" alt="Mode gelap dengan citra satelit Esri di laptop" width="100%" />

<sub>Mode gelap + citra satelit. Tersedia juga tangkapan layar ponsel dan tablet: `08-mobile-mode-gelap-satelit.png`, `08-tablet-mode-gelap-satelit.png`.</sub>

### Penyimpanan

- **Mode lokal (default saat `.env` kosong)** — draf disimpan di `localStorage` browser dengan key `petakerja:features:v1`; tidak pernah menginisialisasi Firebase. Cocok untuk mencoba template sebelum API tersedia.
- **Mode Firebase (otomatis saat `EXPO_PUBLIC_FIREBASE_DATABASE_URL` diisi)** — setiap objek ditulis ke `features/{id}` pada Realtime Database. Perubahan dari klien lain masuk real-time lewat `onValue`; status koneksi diambil dari `.info/connected`.
- **Badge penyimpanan yang jujur** — “Belum terhubung”, “Menghubungkan…”, “Tersambung”, atau “Tidak terhubung”; klik badge/kartu penyimpanan untuk membuka **status koneksi Firebase** di dalam aplikasi.
- **Penanganan error** — kegagalan tulis/baca memunculkan banner yang bisa ditutup, bukan gagal diam-diam; draft gambar yang belum selesai dipertahankan bila penyimpanan gagal.
- **Draf lokal ≠ Firebase** — keduanya ruang terpisah dan **tidak** dimigrasikan otomatis. Detailnya ada di [Menghubungkan Firebase nanti](#menghubungkan-firebase-nanti).

### Responsif, aksesibel, dan siap dipasang di layar utama

- Layout adaptif berbasis lebar: bottom sheet ↔ sidebar; target sentuh 38–50 px; `viewport-fit=cover` + safe-area; `100dvh` untuk browser ponsel yang bilah alamatnya muncul/hilang.
- Tombol dan ikon memiliki label aksesibilitas; jalur vektor punya area klik lebar 30 px, `role="button"`, dan bisa diaktifkan dengan keyboard (Enter/Space).
- Pintasan laptop: `Esc` membatalkan draft, `Enter` menyimpan, `Ctrl/Cmd+Z` menghapus titik terakhir.
- **PWA/Web App Manifest** (`public/manifest.webmanifest`, ikon 192/512 + maskable, apple-touch-icon), tautan manifest, meta OG/Twitter di `public/index.html`. Bisa dipasang ke layar utama lewat menu browser; belum ada service worker untuk mode offline.
- Tipografi **Plus Jakarta Sans** + **JetBrains Mono** dimuat lokal (tanpa CDN), ikon dari `@expo/vector-icons` (Ionicons + Material Community Icons).

## Contoh kasus: Banjir Sukoharjo

Tab **Contoh kasus** membundel tiga shapefile Praktikum SDA Acara 08 sebagai layer studi kasus
**baca-saja** di Spatiora. Tab **Objek saya** tetap menjadi tampilan awal dan seluruh alur
buat/ubah/hapus objek tidak berubah — data contoh tidak ditulis ke Firebase maupun `localStorage`.

<img src="docs/screenshots/06-laptop-contoh-kasus.png" alt="Mode Contoh kasus Banjir Sukoharjo di laptop: panel ringkasan di kiri, poligon genangan biru di peta" width="100%" />

| Layer contoh | Poligon | Luas geodesik | Keterangan |
| --- | ---: | ---: | --- |
| **Genangan banjir** | 447 | 436,23 ha | Poligon berlubang (50 hole) + estimasi `penduduk` per poligon |
| **Pertanian tergenang** | 408 | 430,84 ha | Bagian genangan pada lahan pertanian (51 hole) |
| **Permukiman tergenang** | 63 | 3,23 ha | Bagian genangan pada permukiman/lahan terbangun |

- **Membuka:** pilih tab **Contoh kasus**, atau gunakan deep link `/?kasus=banjir-sukoharjo-2023`
  (tetap aktif setelah reload/bookmark).
- **Layer:** tampilan awal hanya menampilkan genangan biru; aktifkan **Pertanian tergenang** dan
  **Permukiman tergenang** lewat sakelar di panel. Pertanian/permukiman adalah irisan dari genangan,
  bukan tambahan luas.
- **Menjelajah:** ketuk/klik poligon untuk detail baca-saja (luas, jumlah piksel, estimasi penduduk,
  lubang, titik tengah), lalu **Fokus ke poligon** untuk memperbesar. Pemilihan memakai jarak layar
  sehingga fragmen kecil tetap mudah diketuk.
- **Angka ringkasan:** 436,23 ha genangan · 430,84 ha pertanian terdampak · 3,23 ha permukiman
  terdampak · estimasi **427 jiwa** terdampak (jumlah atribut `penduduk` 426,87 jiwa). Angka dihitung
  dari geometri/atribut shapefile yang dibundel, bukan data resmi atau peringatan dini.
- **Sumber & regenerasi:** salinan shapefile ada di [`data/shapefiles/sukoharjo/`](data/shapefiles/sukoharjo/);
  `npm run data:banjir` menjalankan [`scripts/convert-flood-shapefiles.mjs`](scripts/convert-flood-shapefiles.mjs)
  untuk menghasilkan [`src/data/caseStudy/banjirSukoharjo.json`](src/data/caseStudy/banjirSukoharjo.json)
  (SHP/DBF dibaca tanpa dependensi eksternal, lubang dipertahankan, luas sferis dihitung ulang).
- **Panduan lengkap:** [`docs/CONTOH_KASUS_BANJIR.md`](docs/CONTOH_KASUS_BANJIR.md) — asal data,
  pemetaan atribut, batasan estimasi, arsitektur, dan pengujian.

Pratinjau ponsel/tablet: [`06-mobile-contoh-kasus.png`](docs/screenshots/06-mobile-contoh-kasus.png) ·
[`06-tablet-contoh-kasus.png`](docs/screenshots/06-tablet-contoh-kasus.png) ·
[`07-laptop-detail-kasus.png`](docs/screenshots/07-laptop-detail-kasus.png).

## Pratinjau

<table>
  <tr>
    <td align="center" width="27%">
      <img src="docs/screenshots/01-mobile-workspace.png" alt="Tampilan ponsel dengan bottom sheet" width="240" /><br/>
      <sub><b>Ponsel</b> — peta sentuh + bottom sheet</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/01-tablet-workspace.png" alt="Tampilan tablet" width="330" /><br/>
      <sub><b>Tablet</b> — ruang lebih lapang untuk daftar objek</sub>
    </td>
    <td align="center" width="40%">
      <img src="docs/screenshots/01-laptop-workspace.png" alt="Tampilan laptop dengan sidebar" width="540" /><br/>
      <sub><b>Laptop</b> — sidebar ruang kerja + peta</sub>
    </td>
  </tr>
</table>

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/02-mobile-detail.png" alt="Detail area di ponsel" width="240" /><br/>
      <sub><b>Detail objek</b> — ukuran, koordinat, warna, aksi</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/03-mobile-drawing.png" alt="Mode menggambar area di ponsel" width="240" /><br/>
      <sub><b>Mode gambar</b> — draft area + dock aksi</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/04-mobile-guide.png" alt="Status koneksi Firebase di ponsel" width="240" /><br/>
      <sub><b>Status Firebase</b> — terhubung atau belum</sub>
    </td>
  </tr>
</table>

Screenshot laptop untuk detail, mode gambar, dan status Firebase ada di [`docs/screenshots/`](docs/screenshots/). Tangkapan layar form nama & keterangan tersedia sebagai `05-mobile-keterangan.png`, `05-tablet-keterangan.png`, dan `05-laptop-keterangan.png` di folder yang sama, sedangkan mode gelap + satelit tersedia untuk ketiga perangkat sebagai `08-<perangkat>-mode-gelap-satelit.png`. Brand sheet ada di [`docs/brand/preview.png`](docs/brand/preview.png).

## Menjalankan proyek

**Prasyarat:** Node.js `22.13+`, `24.3+`, atau `26+` (rentang `engines` Expo SDK 58; template diuji di Node 26.8.1), npm, dan Chrome/Edge modern untuk mencoba. Playwright E2E memakai Google Chrome yang terpasang di sistem.

```powershell
# 1. Pasang dependensi
npm install

# 2. Jalankan mode pengembangan (Expo Web)
npm run web
# → buka http://localhost:8081
```

Perintah lain yang berguna:

| Perintah | Fungsi |
| --- | --- |
| `npm run web` | Dev server Expo Web (`.env` dibaca saat start; restart setelah mengubah `.env`). |
| `npm start` | Dev server Expo untuk **Expo Go** (QR code); tekan `w` di terminal untuk membuka web. |
| `npm run android` / `npm run ios` | Buka proyek langsung di emulator Android / simulator iOS yang sudah menyala. |
| `npm run build:web` | Build produksi statis ke folder `dist/` (siap di-hosting di Netlify, Vercel, Cloudflare Pages, server statis, dsb.). |
| `npm run preview:web` | Menyajikan hasil build `dist/` secara lokal (default `http://localhost:8081` atau port kosong berikutnya). |
| `npm run typecheck` | TypeScript strict, tanpa emit. |
| `npm test` | Unit test Vitest untuk domain, format, dan data layer. |
| `npm run test:e2e` | Build produksi + Playwright E2E untuk ponsel, tablet, dan laptop (port 8090). |
| `npm run data:banjir` | Regenerasi dataset contoh Banjir Sukoharjo dari shapefile sumber di `data/shapefiles/sukoharjo/`. |

**Mencoba di ponsel:** cara paling andal adalah `npm run build:web`, lalu hosting folder `dist/` di HTTPS (mis. Netlify Drop/Vercel) dan buka dari ponsel — sekaligus menguji manifest/ikon PWA. Untuk pengembangan di Wi-Fi yang sama, `npm run web -- --host lan` lalu buka `http://<IP-komputer>:8081`; pastikan firewall mengizinkan port tersebut. Fitur lokasi saya memerlukan HTTPS atau `localhost`.

### Membuka di HP lewat Expo Go

1. Pasang **Expo Go** dari Play Store (Android) / App Store (iOS). Versi Expo Go harus yang mendukung **SDK 58** (gunakan versi terbaru).
2. Sambungkan HP dan komputer ke Wi-Fi yang sama, lalu jalankan dari folder proyek:

   ```powershell
   npm start
   # sama dengan: npx expo start
   ```

3. Terminal menampilkan QR code. **Android:** buka Expo Go → **Scan QR code**. **iOS:** pindai dengan aplikasi **Kamera** bawaan, lalu buka tautannya di Expo Go. Bisa juga mengetik alamat `exp://<IP-komputer>:8081` dari baris "Metro waiting on…" ke menu **Enter URL manually** di Expo Go.
4. Saat pertama dibuka, Expo akan mem-build dua bundel: bundel native untuk Expo Go dan bundel DOM component untuk workspace. Setelah selesai, Spatiora tampil penuh — peta, tab **Contoh kasus**, penyimpanan Firebase, tema gelap, dan tombol **Lokasi saya**.
5. Bila HP tidak menemukan server: izinkan Node.js di Windows Firewall untuk jaringan privat, pastikan Wi-Fi tidak memakai *client isolation*, atau jalankan `npx expo start --tunnel` lalu pindai QR baru. Untuk kembali ke browser gunakan `npm run web`.

Contoh tampilan di Expo Go (emulator Android; tombol roda gigi kanan atas adalah menu dev Expo Go): [`docs/screenshots/09-expo-go-android.png`](docs/screenshots/09-expo-go-android.png).

**Cara kerjanya (singkat):**

- `App.tsx` tetap menjadi entry web. Metro memilih `App.native.tsx` hanya untuk Android/iOS; file itu berisi `SafeAreaView` + `<WebWorkspace dom={{ … }} />`.
- `src/dom/WebWorkspace.tsx` adalah pohon UI yang sama dengan pembuka `'use dom'`, sehingga berjalan di WebView via Expo DOM component.
- DOM component memakai `react-native-webview` (sudah tersedia di Expo Go SDK 58; di-*install* lewat `npx expo install react-native-webview`) dengan `useExpoDOMWebView: false` dan `domStorageEnabled: true`. Alasannya: `@expo/dom-webview` di Android SDK 58 belum menyalakan DOM storage sehingga `localStorage` bernilai `null`; tanpa itu preferensi tema/basemap dan draf lokal tidak tersimpan. Prop `injectedJavaScriptBeforeContentLoaded: 'true;'` diperlukan agar `react-native-webview` menyuntikkan initial props komponen DOM sebelum halaman berjalan.
- Tombol **Lokasi saya** di Expo Go memakai *native action* `getDevicePosition` (memanggil `expo-location` di runtime native dari `App.native.tsx`); di web tetap memakai `expo-location` versi web.
- Batasan: UI berjalan di WebView (bukan peta/tampilan native), jadi terasa sedikit berbeda dari aplikasi native penuh. Pintasan keyboard desktop dan deep link `?kasus=` dari luar tidak relevan di mode ini. Verifikasi otomatis dilakukan di **emulator Android 16 dengan Expo Go 58.0.6**; bundel iOS berhasil diekspor tetapi belum diuji di perangkat/simulator iOS.

Build produksi bersifat SPA satu halaman (`output: "single"`); tidak ada rute klien yang perlu aturan rewrite khusus.

## Menghubungkan Firebase nanti

**Tidak perlu mengubah kode.** Proyek di workspace ini sudah dikonfigurasi lewat `.env` lokal: database `spatiora-default-rtdb` berada di region Singapura (`asia-southeast1`) dan aturan dari `firebase/database.rules.json` sudah dipublikasikan. File `.env` tidak ikut Git, jadi salin ulang dari `.env.example` saat melakukan clone baru. Untuk memakai proyek Firebase lain, ikuti langkah berikut:

1. Buat **Realtime Database** di Firebase Console (bukan Cloud Firestore).
2. Salin `.env.example` menjadi `.env` di root proyek.
3. Isi variabel dari **Project settings → Your apps → Web app** dan URL Realtime Database:

   ```dotenv
   EXPO_PUBLIC_FIREBASE_DATABASE_URL=https://<project-id>-default-rtdb.<region>.firebasedatabase.app
   EXPO_PUBLIC_FIREBASE_API_KEY=...
   EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=...
   EXPO_PUBLIC_FIREBASE_PROJECT_ID=...
   EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=...
   EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
   EXPO_PUBLIC_FIREBASE_APP_ID=...
   ```

   **Hanya `EXPO_PUBLIC_FIREBASE_DATABASE_URL` yang wajib** untuk mengaktifkan mode Firebase. Variabel lain opsional untuk RTDB, tetapi disarankan agar konfigurasi web lengkap. Jangan pernah menaruh *service account*, private key, atau database secret di `.env` — semua `EXPO_PUBLIC_*` ikut ter-inline ke bundle web.
4. Terapkan aturan pengembangan [`firebase/database.rules.json`](firebase/database.rules.json):

   ```powershell
   npx firebase-tools deploy --only database --project <project-id>
   ```

   Aturan contoh membuka baca/tulis pada node `features` dan menolak akses ke node lain. **Ini hanya untuk pengembangan.** Untuk produksi, tambahkan Firebase Authentication dan batasi aturan sesuai pengguna/workspace.
5. **Hentikan lalu jalankan ulang** `npm run web` (atau build ulang `npm run build:web`; nilai `EXPO_PUBLIC_*` dibaca saat bundling). Badge akan berubah menjadi **Tersambung** dan data baru masuk ke `features/{id}`.

Perilaku setelah aktif:

- Daftar objek dimuat dari RTDB dan diperbarui real-time; dua perangkat/klien yang membuka aplikasi akan saling melihat perubahan.
- Objek lokal yang sempat dibuat dalam Mode lokal **tidak otomatis diunggah**. Jika perlu, tambahkan ulang atau salin manual; ini disengaja agar tidak ada penggabungan data tak terduga.
- Jika koneksi/izin gagal, badge berubah menjadi “Tidak terhubung” dan banner error menjelaskan penyebabnya. Cek `firebase/database.rules.json` dan nilai `databaseURL`.

Panduan lengkap (termasuk uji emulator, namespace, dan keamanan produksi): [`docs/FIREBASE.md`](docs/FIREBASE.md).

<details>
<summary><b>Menguji koneksi Firebase secara lokal dengan RTDB Emulator (opsional)</b></summary>

Butuh Java 21+ (template diuji dengan JDK 23 + `firebase-tools@15.39.0`). Emulator tidak menambah dependensi ke proyek.

```powershell
# Terminal A — emulator RTDB (project demo, tanpa kredensial Google)
$env:JAVA_HOME='C:\Program Files\Java\jdk-23'   # sesuaikan path JDK Anda
$env:Path="$env:JAVA_HOME\bin;$env:Path"
npx --yes firebase-tools@15.39.0 emulators:start --only database --project demo-petakerja

# Terminal B — build web yang diarahkan ke emulator
$env:EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST='127.0.0.1:9000'
$env:EXPO_PUBLIC_FIREBASE_PROJECT_ID='demo-petakerja'
npx expo export --platform web --output-dir dist-firebase
npx expo serve dist-firebase --port 8083

# Terminal C — E2E realtime dua klien (ponsel + laptop)
$env:E2E_FIREBASE='1'; $env:E2E_BASE_URL='http://127.0.0.1:8083'; $env:E2E_NO_WEBSERVER='1'
npx playwright test e2e/firebase.spec.ts --project=mobile
```

Tes ini membuktikan: objek dari UI masuk ke `features/{id}`, klien kedua menerima data tanpa reload, rename & recolor tersinkron, hapus dari klien kedua membersihkan pilihan klien pertama, muat ulang tetap menampilkan data, dan Mode Firebase tidak menulis ke draf lokal. Emulator memakai fallback namespace `demo-petakerja` (aturan tidak diterapkan di namespace itu); detail aturan + namespace ada di [`docs/FIREBASE.md`](docs/FIREBASE.md) §7.

</details>

## Cara memakai aplikasi

1. **Tambah objek** — pilih salah satu kartu **Titik**, **Garis**, atau **Area** di panel (ponsel/tablet) atau sidebar (laptop).
2. **Gambar di peta** — ketuk/klik peta untuk menandai titik. **Titik** tampil sebagai pin sementara; **Garis** minimal 2 titik; **Area** minimal 3 sudut. Di laptop, gerakkan kursor untuk melihat pratinjau; di ponsel cukup ketuk.
3. **Simpan & beri keterangan** — tekan **Simpan titik / Simpan garis / Simpan area**, lalu isi (atau biarkan) nama dan **Keterangan** di form yang muncul. Menutup form dengan **Kembali/Batal** mempertahankan draft. Setelah disimpan, detail objek terbuka.
4. **Kelola objek** — buka dari daftar atau ketuk objek di peta. Di detail: pensil untuk ganti nama & keterangan, blok **Keterangan** untuk menambah/mengubah catatan, bulatan warna untuk mengganti warna, **Fokus ke peta**, atau **Hapus** (dengan konfirmasi).
5. **Navigasi peta** — tombol `+`/`−`, ikon bidik untuk lokasi saya, ikon bingkai untuk menampilkan semua objek.
6. **Status Firebase** — ketuk badge status (ponsel/tablet) atau kartu penyimpanan (laptop) untuk melihat apakah Firebase sudah terhubung atau belum.

Pintasan keyboard (laptop): `Esc` = batalkan draft (atau tutup form), `Enter` = lanjut ke form simpan, `Ctrl/Cmd+Z` = undo titik terakhir. `Enter`/`Space` pada pin atau garis/area yang terfokus juga memilih objek.

## Model data

Koordinat disimpan sebagai objek `{ latitude, longitude }` dalam derajat WGS 84 (bukan urutan `[lng, lat]` GeoJSON) agar mudah dibaca dan ditulis ke RTDB.

```jsonc
// features/{id} — contoh tiga jenis objek
{
  "ftr_m3x9k2_a1b2c3d4": {
    "id": "ftr_m3x9k2_a1b2c3d4",
    "type": "point",
    "name": "Titik 0 KM UGM",
    "description": "Titik awal pengukuran jarak, tepat di seberang Balairung.",
    "color": "clay",
    "coordinate": { "latitude": -7.7713, "longitude": 110.3778 },
    "createdAt": 1766296800000,
    "updatedAt": 1766296920000
  },
  "ftr_m3x9k3_e5f6a7b8": {
    "id": "ftr_m3x9k3_e5f6a7b8",
    "type": "polyline",
    "name": "Rute Sepeda Kampus",
    "description": "Lewat gerbang timur. Ramai di dekat perpustakaan sekitar pukul 07.30.",
    "color": "forest",
    "coordinates": [
      { "latitude": -7.7688, "longitude": 110.3718 },
      { "latitude": -7.7706, "longitude": 110.3742 },
      { "latitude": -7.7698, "longitude": 110.3772 }
    ],
    "createdAt": 1766296500000,
    "updatedAt": 1766296680000
  },
  "ftr_m3x9k4_c9d0e1f2": {
    "id": "ftr_m3x9k4_c9d0e1f2",
    "type": "polygon",
    "name": "Area Parkir Timur",
    "description": "Parkir motor mahasiswa. Muat sekitar 40 kendaraan.",
    "color": "ocean",
    "coordinates": [
      { "latitude": -7.7756, "longitude": 110.3824 },
      { "latitude": -7.7747, "longitude": 110.3864 },
      { "latitude": -7.7778, "longitude": 110.3871 },
      { "latitude": -7.7795, "longitude": 110.384 }
    ],
    "createdAt": 1766296080000,
    "updatedAt": 1766296260000
  }
}
```

| Field | Keterangan |
| --- | --- |
| `id` | ID aman untuk key RTDB (`[A-Za-z0-9_-]{1,128}`), dibuat di klien agar draf lokal dan RTDB konsisten. Key RTDB = `id`. |
| `type` | `point`, `polyline`, atau `polygon`. |
| `name` | Nama yang bisa diubah; default `Titik N` / `Garis N` / `Area N`; dibatasi 60 karakter di dialog (normalizer menerima hingga 120). |
| `description` | Opsional — isi kolom **Keterangan**. Teks bebas hingga 500 karakter; baris baru dipertahankan, spasi berlebih dirapikan. Nilai kosong tidak disimpan (field dihilangkan), jadi data lama tanpa field ini tetap valid. |
| `color` | Key palet: `forest`, `ocean`, `clay`, `amber`, `plum`, `slate` — bukan hex, sehingga tema mudah diubah. |
| `coordinate` | Hanya `point`: satu `{ latitude, longitude }`. |
| `coordinates` | Hanya `polyline`/`polygon`: array minimal 2/3 titik. Polygon **tidak** menggandakan titik pertama di akhir; penutupan terjadi saat render dan perhitungan. |
| `createdAt`, `updatedAt` | Unix timestamp milidetik. Urutan daftar: `updatedAt` terbaru dulu. |

**Draf lokal** disimpan sebagai array JSON di `localStorage` key `petakerja:features:v1` (di web; AsyncStorage di native). Normalizer memvalidasi koordinat, jumlah titik minimum, warna, id, dan timestamp; entri rusak dilewati tanpa membuat aplikasi crash.

## Arsitektur & struktur folder

```text
UI (React Native Web)
  App.tsx → MapWorkspace
    ├─ MapCanvas (Leaflet, ref imperative: zoom, focus, fit)
    ├─ Sidebar / BottomSheet / DrawDock / dialogs
    └─ useFeatureStore  ← satu-satunya penghubung UI ke data
          │
          ▼
   FeatureRepository (src/data/contracts.ts)
     ├─ LocalFeatureRepository     → AsyncStorage/localStorage (mode lokal)
     └─ FirebaseFeatureRepository  → RTDB features/{id} + .info/connected
```

UI tidak pernah memanggil Firebase atau AsyncStorage secara langsung. Untuk mengganti backend, cukup implementasikan `FeatureRepository` dan pilih di `src/data/index.ts`.

```text
.
├─ App.tsx                       # entry web: font loader, SafeAreaProvider, MapWorkspace
├─ App.native.tsx                # entry Expo Go: SafeAreaView + DOM component + native location action
├─ app.json                      # konfigurasi Expo, manifest web, splash, plugin
├─ public/
│  ├─ index.html                 # template HTML: viewport-fit, manifest, OG/Twitter
│  ├─ manifest.webmanifest       # PWA manifest
│  └─ icon-*.png, apple-touch-icon.png, og-image.png
├─ assets/                       # ikon app/adaptive/splash + brand-mark
├─ data/shapefiles/sukoharjo/    # salinan shapefile sumber (3 layer, WGS 84)
├─ src/
│  ├─ components/
│  │  ├─ map/                    # MapCanvas.tsx, mapVisuals.ts, leaflet.css
│  │  ├─ caseStudy/              # CaseStudyPanel, CaseStudyPolygonDetail, ikon layer
│  │  ├─ dialogs/                # StorageStatusDialog, FeatureFormDialog, ConfirmDialog
│  │  ├─ ui/                     # AppText, Button, IconButton, featureIcons
│  │  ├─ Sidebar.tsx, BottomSheet.tsx, TopBar.tsx, DrawDock.tsx, WorkspaceTabs.tsx
│  │  ├─ MapAppearanceMenu.tsx   # dialog tema terang/gelap + peta jalan/satelit
│  │  ├─ FeatureList.tsx, FeatureDetail.tsx, EmptyState.tsx, MapControls.tsx
│  │  └─ StorageBadge.tsx, StorageCard.tsx, Toast.tsx, ErrorBanner.tsx, ...
│  ├─ config/map.ts              # pusat peta, zoom, registry basemap (OSM + satelit), atribusi
│  ├─ dom/                       # WebWorkspace.tsx ('use dom') + tipe native action deviceLocation.ts
│  ├─ data/                      # contracts, firebaseConfig, normalizeFeature,
│  │                             # localRepository, firebaseRepository, index, tests,
│  │                             # caseStudy/banjirSukoharjo.json, sukoharjoFloodCase.ts
│  ├─ domain/                    # feature.ts (tipe + palet), geometry.ts (ukur), caseStudy.ts
│  ├─ hooks/useFeatureStore.ts   # state, error, aksi create/update/delete
│  ├─ lib/                       # format, id, storageStatus
│  ├─ screens/MapWorkspace.tsx   # state layar, mode, draft, dialog, kamera
│  ├─ styles/global.css          # token palet terang/gelap, reset, 100dvh, scrollbar, selection
│  ├─ theme/tokens.ts            # token warna (var CSS), font, radius, shadow, breakpoint
│  ├─ theme/ThemeProvider.tsx    # mode terang/gelap, prefers-color-scheme, localStorage
│  └─ types/assets.d.ts
├─ e2e/                          # Playwright: workspace, case-study, visual, firebase (opsional)
├─ docs/
│  ├─ FIREBASE.md                # panduan RTDB lengkap
│  ├─ CONTOH_KASUS_BANJIR.md     # asal data, konversi, batasan & arsitektur contoh kasus
│  ├─ brand/BRAND.md, preview.png
│  └─ screenshots/               # hasil tangkapan layar 3 perangkat + Expo Go (01–09)
├─ firebase/database.rules.json  # aturan pengembangan (baca/tulis node features)
├─ firebase.json
├─ scripts/
│  ├─ generate-brand-assets.mjs
│  └─ convert-flood-shapefiles.mjs  # parser SHP/DBF → JSON contoh kasus (npm run data:banjir)
├─ playwright.config.ts
├─ vitest.config.ts
├─ .env.example
└─ README.md
```

## Pengujian

Semua hasil di bawah dijalankan pada build web produksi (`dist/`), bukan mock atau dev server.

| Lapisan | Perintah | Cakupan | Hasil terakhir |
| --- | --- | --- | --- |
| TypeScript | `npm run typecheck` | strict, seluruh `src/` + konfigurasi | **0 error** |
| Unit | `npm test` | geometri (haversine, luas, keliling), format Indonesia, normalisasi data (termasuk keterangan opsional), pemilihan mode, status koneksi penyimpanan, repository lokal (mock storage), repository Firebase (mock SDK), konfigurasi/env, error, validasi dataset Banjir Sukoharjo (918 poligon, lubang, luas geodesik, ringkasan, helper kamera), **tema terang/gelap (resolusi mode, kelengkapan token CSS kedua palet)**, **registry basemap OSM + satelit** | **191 lulus, 2 dilewati** (integrasi emulator di-skip kecuali diaktifkan) |
| E2E browser | `npm run test:e2e` | Playwright + Chrome: alur buat → form nama/keterangan → simpan → muat ulang → ubah → ganti warna → fokus → hapus untuk titik/garis/area; keterangan opsional/diubah/dikosongkan; batal form mempertahankan draft; sentuh di ponsel/tablet; mouse & keyboard di laptop; seleksi via peta; fit; geolocation; layout; PWA manifest/ikon; mode **Contoh kasus** (tab, 3 layer, detail, deep link, data pengguna tetap utuh); **tema terang/gelap (pilihan, persistensi, prefers-color-scheme)**, **basemap satelit ↔ OSM (tile, atribusi, kamera & objek tetap)**; screenshot | **28 lulus, 2 dilewati** |
| E2E Firebase | lihat [opsi emulator](#menghubungkan-firebase-nanti) | dua klien (ponsel + laptop) terhadap RTDB Emulator: tulis, realtime rename/recolor, hapus lintas klien, reload, verifikasi data di RTDB & tidak ada tulisan lokal | **1 lulus** |
| Verifikasi live `spatiora` | SDK Firebase + Playwright terhadap build produksi | `.info/connected`, badge **Tersambung**, pembuatan titik lewat UI sampai tercatat di `features/{id}`, lalu penghapusan lewat UI; data uji dibersihkan | **lulus** |
| Expo Go Android | manual di emulator Android 16 + **Expo Go 58.0.6** | boot lewat DOM component, Firebase **Tersambung**, tab **Contoh kasus**, tombol **Lokasi saya** + dialog izin, tema gelap tetap tersimpan setelah aplikasi di-restart | **lulus** |

Catatan:

- E2E memakai `channel: 'chrome'` (Google Chrome yang terpasang). Jika Chrome tidak ada, jalankan `npx playwright install chromium` lalu hapus `channel: 'chrome'` di `playwright.config.ts`.
- `npm run test:e2e` membangun ulang `dist/` dan menyajikannya di port **8090** agar tidak bertabrakan dengan dev server 8081. Butuh ±1,5–2 menit untuk pertama kali.
- Suite E2E bawaan selalu berjalan dalam Mode lokal: `EXPO_NO_DOTENV=1` dipakai saat membangun server ujinya agar data di database `spatiora` tidak tersentuh. Build aplikasi biasa tetap membaca `.env`.
- 2 tes yang dilewati pada suite utama adalah tes pintasan keyboard yang hanya relevan untuk proyek `laptop` (dijalankan 2× untuk mobile & tablet sebagai skip) — bukan kegagalan. Tes Firebase tidak ikut suite utama kecuali `E2E_FIREBASE=1`.
- Screenshot workspace/detail/drawing/status (`01`–`05`) dibuat oleh `e2e/visual.spec.ts` dengan data demo di `e2e/helpers.ts` (disimpan sebagai draf lokal lewat `localStorage` sebelum aplikasi dimuat); screenshot mode contoh kasus (`06`–`07`) dibuat oleh `e2e/case-study.spec.ts`; screenshot mode gelap + citra satelit (`08-<perangkat>-mode-gelap-satelit.png`) dibuat oleh `e2e/appearance.spec.ts`.
- Batas pengujian: kredensial Firebase asli sudah diverifikasi untuk koneksi dan alur tulis/baca/hapus, sedangkan sinkronisasi real-time dua klien tetap diuji terhadap emulator resmi Firebase. Tidak ada perangkat fisik/HP nyata yang dipakai; viewport sentuh disimulasikan lewat Playwright dengan `hasTouch` dan `isMobile`, sedangkan Expo Go diuji di emulator Android 16 (Expo Go 58.0.6) — iOS belum diuji.

## Kustomisasi cepat

| Ingin mengubah | Lokasi |
| --- | --- |
| Titik awal peta, zoom, label area | `src/config/map.ts` (`initialCenter`, `initialZoom`, `areaLabel`) |
| Shapefile/data contoh Banjir Sukoharjo | Ganti berkas di `data/shapefiles/sukoharjo/`, sesuaikan daftar layer di `scripts/convert-flood-shapefiles.mjs`, lalu jalankan `npm run data:banjir` |
| Teks, warna, atau ringkasan layer contoh | Metadata layer di generator; tampilan di `src/components/caseStudy/` dan `src/domain/caseStudy.ts` |
| Penyedia tile peta jalan | `EXPO_PUBLIC_MAP_TILE_URL` di `.env` (lihat `.env.example`); default OpenStreetMap |
| Penyedia tile citra satelit | `EXPO_PUBLIC_MAP_SATELLITE_TILE_URL` + `EXPO_PUBLIC_MAP_SATELLITE_ATTRIBUTION`; default Esri World Imagery. Registry basemap ada di `src/config/map.ts` |
| Warna objek & default per jenis | `FEATURE_COLORS`, `FEATURE_TYPE_META` di `src/domain/feature.ts` |
| Palet terang/gelap (warna, shadow, filter tile) | CSS custom property `--pk-*` di `src/styles/global.css` (`:root` = terang, `html[data-theme='dark']` = gelap) |
| Pemetaan token, font, radius | `src/theme/tokens.ts` |
| Perilaku tema (awal, persistensi, ikut sistem) | `src/theme/ThemeProvider.tsx` + skrip boot di `public/index.html` (kunci `petakerja:theme:v1`) |
| Nama aplikasi, slug, bundle ID | `app.json`; sesuaikan juga title/OG di `public/index.html` dan manifest |
| Logo & ikon | Ganti `assets/brand-mark.png` / jalankan `node scripts/generate-brand-assets.mjs`; lihat `docs/brand/BRAND.md` |
| Teks status penyimpanan | `src/components/dialogs/StorageStatusDialog.tsx` + `src/lib/storageStatus.ts` |
| Struktur folder RTDB / aturan | `src/data/firebaseRepository.ts` (`FEATURES_ROOT`) + `firebase/database.rules.json` |
| Menambah field objek | Tambah di `src/domain/feature.ts`, validasi di `src/data/normalizeFeature.ts`, lalu tampilkan di `FeatureDetail`/`FeatureList`; RTDB menerima field tambahan selama lolos normalizer |

**Penting untuk tile:** tile OpenStreetMap gratis cocok untuk pengembangan/demo dengan trafik rendah dan wajib mematuhi [usage policy OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/). Citra satelit default memakai layanan **Esri World Imagery** publik beserta atribusinya; untuk produksi/trafik tinggi gunakan penyedia berbayar (MapTiler, Stadia, Esri dengan kunci sendiri, dsb.) atau server tile sendiri. Isi `EXPO_PUBLIC_MAP_TILE_URL` untuk peta jalan dan `EXPO_PUBLIC_MAP_SATELLITE_TILE_URL` (+ `EXPO_PUBLIC_MAP_SATELLITE_ATTRIBUTION`) untuk satelit; jangan menghapus atribusi penyedia.

**Tema & preferensi:** tema dan basemap hanya preferensi tampilan perangkat — tidak ditulis ke Firebase. Nilai yang tersimpan (`petakerja:theme:v1`, `petakerja:basemap:v1`) hanya dibaca di browser yang sama dan dapat dihapus lewat pengaturan situs. Bila `localStorage` diblokir, pilihan tetap berlaku selama sesi.

## Keamanan, batasan & catatan penting

- **Aturan RTDB contoh bersifat terbuka untuk pengembangan.** Siapa pun yang mengetahui `databaseURL` dapat membaca/menulis node `features`. Jangan pakai aturan ini di produksi sebelum menambahkan Firebase Authentication dan aturan berbasis pengguna/workspace. Root `.read`/`.write` sudah `false` sehingga node lain tertutup.
- **API key Firebase web bukan rahasia** dan memang tampil di bundle; keamanan data bergantung pada RTDB Rules + Auth.
- **Draf lokal tidak terenkripsi** dan tersimpan di browser perangkat. Jangan gunakan untuk data sensitif.
- **Belum termasuk:** login/auth, peran pengguna, multi-workspace, impor/ekspor GeoJSON, importer shapefile umum (contoh Sukoharjo dibundel lewat skrip konversi khusus), pencarian/filter lanjutan, kolaborasi kursor, service worker/offline penuh, build native mandiri (APK/IPA) di luar Expo Go. Di Expo Go UI berjalan lewat DOM component WebView.
- **Aturan Firebase yang aktif adalah aturan pengembangan.** Database asli sudah berisi aturan terbuka untuk node `features`; jangan dipakai untuk data sensitif atau produksi sebelum menambahkan Firebase Authentication dan aturan berbasis pengguna.
- **Draf lokal tidak otomatis pindah ke Firebase.** Saat `.env` diisi, aplikasi langsung membaca `features/` di RTDB; data lokal tetap di `localStorage` sebagai ruang terpisah.
- **Atribusi peta wajib dipertahankan** — “Spatiora · © OpenStreetMap contributors” untuk tile OSM dan “Tiles © Esri — Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community” untuk citra satelit. Atribusi berganti otomatis mengikuti basemap aktif.
- **Tile default membutuhkan internet.** Tanpa internet, peta akan menampilkan latar kertas kosong; objek dan UI tetap berjalan.

## Troubleshooting

| Gejala | Penyebab & solusi |
| --- | --- |
| Expo Go merah: `ReferenceError: Property 'document' doesn't exist` | Kode web-only (Leaflet membutuhkan `document`) dijalankan di runtime native. Pastikan `App.native.tsx` ada dan Metro memilihnya (bukan `App.tsx`), lalu muat ulang proyek: hentikan server, jalankan `npx expo start --clear`. Sejak DOM component ditambahkan, error ini tidak muncul lagi di Expo Go. |
| Badge tetap “Belum terhubung” padahal `.env` sudah diisi | Restart `npm run web` (env di-inline saat bundling). Pastikan variabel diawali `EXPO_PUBLIC_`, tidak ada spasi/quote aneh, dan `EXPO_PUBLIC_FIREBASE_DATABASE_URL` terisi. Untuk build produksi, isi env sebelum `npm run build:web`. |
| Badge “Tidak terhubung” / banner “Akses ditolak…” | Aturan RTDB belum sesuai. Deploy `firebase/database.rules.json` untuk pengembangan, atau periksa aturan produksi Anda. Pastikan URL database mengarah ke instance RTDB yang benar. |
| Banner “Tidak dapat terhubung ke Firebase…” | Periksa koneksi internet dan nilai `EXPO_PUBLIC_FIREBASE_DATABASE_URL`. Untuk emulator, pastikan emulator berjalan di `127.0.0.1:9000` dan `EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST=127.0.0.1:9000`. |
| Peta kosong / tile tidak muncul | Periksa internet dan akses ke `tile.openstreetmap.org` (peta jalan) atau `server.arcgisonline.com` (citra satelit); coba `EXPO_PUBLIC_MAP_TILE_URL` / `EXPO_PUBLIC_MAP_SATELLITE_TILE_URL` lain. Tile OSM memblokir klien tanpa User-Agent/Referer yang wajar; browser normal sudah mengirimnya. Lihat console jaringan. |
| Citra satelit tidak muncul / atribusi salah | Pastikan `EXPO_PUBLIC_MAP_SATELLITE_TILE_URL` memakai pola `{z}/{y}/{x}` seperti Esri (bukan `{z}/{x}/{y}`) dan sertakan atribusi penyedia lewat `EXPO_PUBLIC_MAP_SATELLITE_ATTRIBUTION`. Kembalikan ke nilai kosong untuk memakai Esri World Imagery bawaan. |
| Tombol “Lokasi saya” gagal | Browser memblokir geolocation di origin non-HTTPS. Gunakan `http://localhost` atau HTTPS; izinkan izin lokasi di pengaturan situs. |
| “Gambar” tidak bisa disimpan | Garis perlu ≥2 titik, area ≥3 titik. Lihat indikator progres di dock; tombol Simpan nonaktif sampai jumlah cukup. Jika penyimpanan gagal, draft tetap ada dan banner error menjelaskan penyebabnya. |
| Draf lokal hilang setelah `.env` diisi | Dua ruang terpisah. Kembalikan sementara `.env` ke kosong untuk melihat draf lokal, lalu migrasikan manual bila perlu. |
| `npm run test:e2e` gagal karena Chrome | Pasang Google Chrome, atau `npx playwright install chromium` lalu hapus `channel: 'chrome'` di `playwright.config.ts`. Pastikan port 8090 bebas. |
| Font/ikon tampil kotak | Tunggu halaman selesai memuat font, lalu muat ulang. Font & ikon dimuat dari aset bundle di `/_expo/static/...`; pastikan folder `dist/` disajikan utuh, bukan hanya `index.html`. |

## Dokumentasi lain & kredit

- [`docs/FIREBASE.md`](docs/FIREBASE.md) — panduan mendalam Realtime Database, aturan, bentuk data, emulator, keamanan produksi, troubleshooting.
- [`docs/CONTOH_KASUS_BANJIR.md`](docs/CONTOH_KASUS_BANJIR.md) — studi kasus banjir Sukoharjo: sumber shapefile, cara konversi, pemetaan atribut, rancangan layer baca-saja, batasan estimasi, dan hasil pengujian.
- [`docs/brand/BRAND.md`](docs/brand/BRAND.md) — brand sheet “Pin Peta Lipat”: makna, palet, tipografi, aturan penggunaan, regenerasi aset.
- [`src/components/map/README.md`](src/components/map/README.md) — kontrak `MapCanvas`, selector DOM untuk pengujian, perilaku kamera, dan catatan integrasi.
- [`docs/screenshots/`](docs/screenshots/) — screenshot nyata ponsel, tablet, laptop untuk workspace, detail, mode gambar, status Firebase, serta contoh kasus Banjir Sukoharjo.

**Kredit & lisensi:** PetaKerja dibuat sebagai template orisinal untuk praktikum/kebutuhan pemetaan. Brand & ilustrasi dibuat khusus untuk proyek ini. Font **Plus Jakarta Sans** dan **JetBrains Mono** (SIL Open Font License), **Leaflet** (BSD-2-Clause), tile & data **© OpenStreetMap contributors**, citra satelit **© Esri — Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community** (Esri World Imagery), serta **Expo / React Native / Firebase** (masing-masing lisensi masing-masing). File [`LICENSE`](LICENSE) bawaan scaffold Expo (MIT) dipertahankan; periksa lisensi pihak ketiga sebelum distribusi komersial.

<p align="center"><sub>Dibuat untuk pemetaan lapangan yang rapi di layar mana pun. — PetaKerja</sub></p>
