<div align="center">
  <img src="assets/brand-mark.png" alt="Logo Spatiora" width="88" />
  <h1>Spatiora</h1>
  <p><strong>Ruang kerja pemetaan lapangan untuk ponsel, tablet, dan laptop.</strong></p>
  <p>Catat titik, gambar garis, dan tandai area. Data dapat disimpan di browser atau di Firebase Realtime Database.</p>
</div>

<img src="docs/screenshots/01-laptop-workspace.png" alt="Halaman utama Spatiora di laptop" width="100%" />

## Tentang proyek

Spatiora dikembangkan untuk Praktikum PGPBL. Aplikasi berjalan di web dengan React Native Web dan Expo SDK 58. Peta interaktifnya memakai Leaflet, dengan pilihan peta jalan OpenStreetMap dan citra satelit Esri World Imagery.

Pengguna dapat mulai tanpa konfigurasi apa pun. Jika `.env` belum diisi, Spatiora menyimpan objek sebagai draf di browser. Jika konfigurasi Firebase tersedia, objek disimpan dan disinkronkan melalui Realtime Database.

Kode yang sama juga dapat dibuka di Expo Go untuk Android dan iOS. Antarmuka web dirender di dalam WebView melalui Expo DOM component, jadi tampilan dan fiturnya tetap sama. Build native mandiri di luar Expo Go belum disiapkan.

## Fitur

* Tiga jenis objek: titik, garis, dan area.
* Digitasi langsung di peta, dengan pratinjau, undo, batal, dan validasi jumlah titik.
* Form nama dan keterangan muncul setelah objek selesai digambar. Keterangan dapat diubah atau dikosongkan kapan saja.
* Panjang garis, keliling area, luas area, jumlah titik, dan koordinat dihitung otomatis dengan satuan Indonesia.
* Warna objek dapat diganti. Kamera dapat diarahkan ke objek tertentu atau menampilkan semua objek.
* Tombol lokasi saya memakai geolocation browser, atau `expo-location` saat dijalankan lewat Expo Go.
* Tema terang, tema gelap, peta jalan, dan citra satelit. Tema dan basemap tersimpan di perangkat.
* Daftar objek dengan ikon dan warna sesuai jenisnya. Koordinat ditampilkan dalam format LS/LU dan BT/BB.
* Tab Contoh kasus berisi tiga layer Banjir Sukoharjo yang hanya dapat dilihat dan tidak mengubah data pengguna.
* Manifest PWA dan ikon untuk dipasang ke layar utama. Mode offline penuh belum tersedia karena belum ada service worker.

Tangkapan layar ponsel, tablet, laptop, mode gelap, dan Expo Go tersedia di [`docs/screenshots/`](docs/screenshots/). Brand sheet ada di [`docs/brand/preview.png`](docs/brand/preview.png).

## Menjalankan proyek

Prasyarat: Node.js `22.13+`, `24.3+`, atau `26+`; npm; dan Chrome atau Edge. Proyek ini diuji dengan Node 26.8.1.

```bash
npm install
npm run web
```

Setelah server berjalan, buka `http://localhost:8081`.

| Perintah | Kegunaan |
| --- | --- |
| `npm run web` | Menjalankan Expo Web. Restart setelah mengubah `.env`. |
| `npm start` | Menjalankan server Expo untuk Expo Go. Tekan `w` untuk membuka versi web. |
| `npm run android` | Membuka proyek di emulator Android yang sudah menyala. |
| `npm run ios` | Membuka proyek di simulator iOS yang sudah menyala. |
| `npm run build:web` | Membuat build produksi statis di folder `dist/`. |
| `npm run preview:web` | Menyajikan isi `dist/` di komputer sendiri. |
| `npm run typecheck` | Memeriksa TypeScript tanpa menghasilkan file. |
| `npm test` | Menjalankan unit test dengan Vitest. |
| `npm run test:e2e` | Menjalankan build dan pengujian Playwright. |
| `npm run data:banjir` | Mengolah ulang shapefile Banjir Sukoharjo menjadi JSON. |

Untuk mencoba dari ponsel di jaringan WiFi yang sama, jalankan `npm run web -- --host lan`, lalu buka alamat IP komputer dengan port `8081`. Fitur lokasi memerlukan HTTPS atau `localhost`.

### Menjalankan di Expo Go

1. Pasang Expo Go versi yang mendukung SDK 58 di perangkat Android atau iOS.
2. Sambungkan perangkat dan komputer ke jaringan WiFi yang sama.
3. Jalankan `npm start`, lalu pindai QR code. Di Android, pindai dari aplikasi Expo Go. Di iOS, pindai dengan aplikasi Kamera.
4. Jika perangkat tidak dapat menemukan server, coba `npx expo start --tunnel` lalu pindai QR code yang baru.

Tampilan di emulator Android ada di [`docs/screenshots/09-expo-go-android.png`](docs/screenshots/09-expo-go-android.png).

## Firebase

Konfigurasi Firebase dibaca dari `.env`. File ini tidak ikut ke Git, sehingga setelah clone Anda perlu menyalin `.env.example` menjadi `.env` dan mengisi nilai yang diperlukan. Hanya `EXPO_PUBLIC_FIREBASE_DATABASE_URL` yang wajib untuk mengaktifkan mode Firebase. Variabel `EXPO_PUBLIC_FIREBASE_*` lainnya bersifat opsional.

Untuk memakai proyek Firebase sendiri:

1. Buat Realtime Database di Firebase Console.
2. Isi variabel Firebase di `.env`. Nilainya dapat dilihat di Project settings, bagian Your apps, dan di menu Realtime Database.
3. Terapkan aturan pengembangan dari [`firebase/database.rules.json`](firebase/database.rules.json):

   ```bash
   npx firebase-tools deploy --only database --project <project-id>
   ```

4. Hentikan lalu jalankan ulang `npm run web`, atau buat ulang build web.

Aturan contoh membuka baca dan tulis untuk node `features`, jadi hanya cocok untuk pengembangan. Untuk produksi, tambahkan Firebase Authentication dan batasi aturan sesuai pengguna.

Saat mode Firebase aktif, daftar objek dimuat dari `features/{id}` dan perubahan dari perangkat lain langsung diterima lewat `onValue`. Status koneksi diambil dari `.info/connected`. Draf lokal tidak dipindahkan otomatis ke Firebase.

Untuk menguji secara lokal, tersedia Firebase Realtime Database Emulator:

```bash
npx --yes firebase-tools@15.39.0 emulators:start --only database --project demo-spatiora
```

Isi `EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST=127.0.0.1:9000` di `.env`, lalu restart Expo. Panduan lengkap tentang variabel, aturan, emulator, dan pengujian dua klien ada di [`docs/FIREBASE.md`](docs/FIREBASE.md).

## Cara memakai

1. Pilih Titik, Garis, atau Area dari panel atau sidebar.
2. Untuk titik, ketuk atau klik peta sekali. Garis memerlukan minimal dua titik, sedangkan area memerlukan minimal tiga titik.
3. Tekan tombol simpan. Isi nama dan keterangan, lalu simpan form. Menutup form akan mengembalikan draft ke peta.
4. Objek dapat dibuka dari daftar atau dengan mengetuknya di peta. Dari halaman detail, ubah nama, keterangan, atau warna; arahkan kamera ke objek; atau hapus objek setelah konfirmasi.
5. Badge atau kartu penyimpanan menunjukkan status koneksi Firebase. Tombol Tampilan mengatur tema dan jenis peta.

Pintasan keyboard di laptop: `Esc` untuk membatalkan draft atau menutup form, `Enter` untuk melanjutkan ke form simpan, dan `Ctrl/Cmd+Z` untuk membatalkan titik terakhir. Objek yang sedang fokus juga dapat dipilih dengan `Enter` atau `Space`.

## Data yang disimpan

Koordinat ditulis sebagai objek `{ latitude, longitude }` dalam derajat WGS 84, bukan urutan `[lng, lat]` seperti GeoJSON. Data Firebase berada di `features/{id}` dengan bentuk berikut.

| Field | Isi |
| --- | --- |
| `id` | ID objek. Nilai ini juga dipakai sebagai key di Realtime Database. |
| `type` | `point`, `polyline`, atau `polygon`. |
| `name` | Nama objek. Nilai bawaannya `Titik N`, `Garis N`, atau `Area N`. |
| `description` | Keterangan opsional, maksimal 500 karakter. Field tidak disimpan jika kosong. |
| `color` | Nama warna: `forest`, `ocean`, `clay`, `amber`, `plum`, atau `slate`. |
| `coordinate` | Pasangan latitude dan longitude untuk objek `point`. |
| `coordinates` | Array titik untuk `polyline` dan `polygon`. |
| `createdAt`, `updatedAt` | Waktu pembuatan dan perubahan terakhir dalam milidetik. |

Di browser, draf lokal disimpan di `localStorage` dengan key `spatiora:features:v1`. Tema tersimpan di `spatiora:theme:v1` dan basemap di `spatiora:basemap:v1`. Pada perangkat native, draf memakai AsyncStorage.

Kunci penyimpanan lokal kini memakai awalan `spatiora`. Draf, pilihan tema, dan pilihan basemap dari versi sebelumnya tidak dibaca otomatis. Data Firebase tidak terpengaruh karena berada di node `features`.

## Struktur proyek

```text
src/
  components/   tampilan peta, panel, dialog, ikon, dan ilustrasi
  config/       pusat peta, zoom, daftar basemap, atribusi
  data/         kontrak, repository lokal, repository Firebase, normalisasi
  domain/       model objek, palet, perhitungan geometri, studi kasus
  hooks/        useFeatureStore untuk state dan aksi data
  screens/      MapWorkspace sebagai penyusun layar
  styles/       token warna terang dan gelap serta CSS Leaflet
  theme/        ThemeProvider dan pemetaan token
  dom/          pembungkus WebWorkspace untuk Expo DOM component
public/         HTML, manifest PWA, favicon, dan gambar sosial
assets/         ikon aplikasi, splash, dan brand mark
data/           shapefile sumber Banjir Sukoharjo
docs/           panduan Firebase, studi kasus, brand, dan tangkapan layar
e2e/            pengujian Playwright
scripts/        generator aset merek dan konversi shapefile
poster/         sumber dan hasil poster
presentasi/     sumber dan hasil presentasi
firebase/       aturan Realtime Database
```

Komponen UI tidak memanggil Firebase atau penyimpanan secara langsung. Semua akses data melewati `useFeatureStore` dan antarmuka `FeatureRepository` di `src/data/contracts.ts`. Implementasi yang tersedia adalah `LocalFeatureRepository` dan `FirebaseFeatureRepository`, lalu dipilih di `src/data/index.ts`.

## Pengujian

```bash
npm run typecheck
npm test
npm run test:e2e
```

`npm test` mencakup perhitungan geometri, format angka, normalisasi data, pemilihan mode penyimpanan, repository lokal, repository Firebase dengan SDK tiruan, konfigurasi Firebase, tema, dan basemap serta validasi dataset Banjir Sukoharjo.

`npm run test:e2e` membuat build produksi lalu menjalankannya di port `8090`. Pengujian memakai Google Chrome yang terpasang. Jika Chrome tidak tersedia, jalankan `npx playwright install chromium` dan hapus `channel: 'chrome'` di `playwright.config.ts`. Suite utama berjalan dalam mode lokal sehingga tidak menyentuh database Firebase sebenarnya.

Pengujian sinkronisasi Firebase membutuhkan emulator dan dijalankan terpisah. Langkahnya ada di [`docs/FIREBASE.md`](docs/FIREBASE.md).

## Kustomisasi

| Yang ingin diubah | Lokasi |
| --- | --- |
| Titik awal peta, zoom, label area | `src/config/map.ts` |
| URL tile peta jalan | `EXPO_PUBLIC_MAP_TILE_URL` di `.env` |
| URL tile citra satelit dan atribusinya | `EXPO_PUBLIC_MAP_SATELLITE_TILE_URL` dan `EXPO_PUBLIC_MAP_SATELLITE_ATTRIBUTION` |
| Warna dan token tema | `src/theme/tokens.ts` dan variabel `--sp-*` di `src/styles/global.css` |
| Nama aplikasi, slug, scheme, bundle ID | `app.json` |
| Logo, ikon, dan brand sheet | `scripts/generate-brand-assets.mjs` lalu jalankan skrip tersebut |
| Dataset contoh Banjir Sukoharjo | `data/shapefiles/sukoharjo/` dan `scripts/convert-flood-shapefiles.mjs` |
| Struktur data dan aturan Firebase | `src/data/firebaseRepository.ts` dan `firebase/database.rules.json` |

Generator aset membutuhkan Chrome atau Edge dan menulis ulang berkas di `assets/`, `public/`, serta `docs/brand/preview.png`. Detail palet dan aturan penggunaan logo ada di [`docs/brand/BRAND.md`](docs/brand/BRAND.md).

## Catatan penting

* Aturan Realtime Database yang aktif masih membuka baca dan tulis untuk node `features`. Jangan gunakan untuk data sensitif sebelum menambahkan Authentication dan aturan yang lebih ketat.
* API key aplikasi web Firebase memang ikut ke bundle. Jangan menaruh service account, private key, atau database secret di `.env` karena semua variabel `EXPO_PUBLIC_*` dapat dibaca dari aplikasi.
* Draf lokal tidak terenkripsi dan hanya tersimpan di browser yang sama. Draf tersebut tidak diunggah otomatis ke Firebase.
* Atribusi OpenStreetMap dan Esri ditampilkan otomatis oleh aplikasi. Jangan menghapus saat mengganti penyedia tile.
* Tile peta membutuhkan koneksi internet. Tanpa internet, peta berhenti memuat ubin, tetapi objek dan antarmuka tetap berfungsi.
* Fitur yang belum tersedia antara lain autentikasi, peran pengguna, banyak ruang kerja, impor dan ekspor GeoJSON, impor shapefile umum, mode offline penuh, serta build APK atau IPA mandiri.

## Dokumentasi lain

* [`docs/FIREBASE.md`](docs/FIREBASE.md): Realtime Database, aturan, emulator, dan pengujian sinkronisasi.
* [`docs/CONTOH_KASUS_BANJIR.md`](docs/CONTOH_KASUS_BANJIR.md): sumber data, konversi shapefile, atribut, dan batasan estimasi Banjir Sukoharjo.
* [`docs/brand/BRAND.md`](docs/brand/BRAND.md): logo, palet, tipografi, dan aset merek.
* [`src/components/map/README.md`](src/components/map/README.md): kontrak MapCanvas dan catatan integrasi Leaflet.
* [`poster/README.md`](poster/README.md) dan [`presentasi/README.md`](presentasi/README.md): berkas poster dan presentasi untuk responsi.
* [`docs/screenshots/`](docs/screenshots/): tangkapan layar aplikasi.

## Lisensi dan kredit

Spatiora dibuat untuk kebutuhan Praktikum PGPBL. Lisensi proyek mengikuti berkas [`LICENSE`](LICENSE).

Font Plus Jakarta Sans dan JetBrains Mono memakai SIL Open Font License. Leaflet memakai BSD 2 Clause. Data peta dan tile berasal dari OpenStreetMap contributors serta Esri World Imagery. Expo, React Native, dan Firebase memiliki lisensinya sendiri.

<p align="center"><sub>Spatiora, ruang kerja pemetaan lapangan.</sub></p>
