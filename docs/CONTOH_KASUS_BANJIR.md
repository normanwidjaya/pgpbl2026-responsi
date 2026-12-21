# Contoh Kasus: Banjir Sukoharjo, Februari 2023

Mode **Contoh kasus** di Spatiora membundel tiga shapefile hasil Praktikum SDA Acara 08 sebagai layer
baca-saja. Tujuannya adalah menyediakan studi kasus nyata yang langsung dapat dijelajahi — tanpa
mengubah data objek pengguna, aturan Firebase, atau alur digitasi yang sudah ada.

<img src="screenshots/06-laptop-contoh-kasus.png" alt="Mode Contoh kasus Banjir Sukoharjo di laptop: panel ringkasan di kiri dan sebaran genangan biru di peta" width="100%" />

## Cara membuka

1. Jalankan aplikasi seperti biasa (`npm run web`, atau buka build produksi).
2. Pilih tab **Contoh kasus** di panel kiri (laptop) atau bottom sheet (ponsel/tablet).
3. Atau buka deep link berikut — bisa di-bookmark dan tetap aktif setelah reload:

   ```text
   http://localhost:8081/?kasus=banjir-sukoharjo-2023
   ```

Tab **Objek saya** tetap menjadi tampilan awal aplikasi, dengan peta, objek, dan penyimpanan yang sama
seperti sebelumnya. Parameter `?kasus=` hanya mengatur tampilan contoh kasus.

## Yang tersedia di mode ini

| Bagian | Perilaku |
| --- | --- |
| Ringkasan | Luas genangan, luas pertanian terdampak, luas permukiman terdampak, dan estimasi penduduk terdampak dihitung dari data yang dibundel. |
| Lapisan peta | **Genangan banjir** tampil saat pertama membuka mode ini. **Pertanian tergenang** dan **Permukiman tergenang** dapat dinyalakan/dimatikan sebagai overlay. |
| Warna | Biru `ocean` untuk genangan, hijau `forest` untuk pertanian, terakota `clay` untuk permukiman — memakai palet objek yang sama dengan aplikasi. |
| Detail poligon | Ketuk/klik poligon untuk melihat luas, jumlah piksel sumber, estimasi penduduk (khusus genangan), jumlah lubang, tentang lapisan, dan titik tengah kotak batas (bbox). |
| Fokus | Tombol **Fokus ke poligon** menyorot dan memperbesar poligon terpilih. |
| Peta | Zoom awal 12 untuk tablet/laptop dan 11 untuk ponsel agar fragmen kecil tetap terlihat. Tombol **tampilkan semua** menampilkan seluruh batas Kabupaten Sukoharjo. |
| Navigasi | Kembali ke **Objek saya** menghilangkan layer contoh dan mengembalikan kamera ke objek pengguna (atau tampilan awal Yogyakarta bila belum ada objek). |

Tidak ada aksi edit/hapus/warna pada data contoh. Mode ini memakai state terpisah dan **tidak menulis
ke Firebase maupun localStorage**. Objek pengguna tetap berada di repositori `FeatureRepository`
seperti biasa.

## Data sumber

Sumber: folder praktikum `Acara_08` — tiga shapefile WGS 84 / EPSG:4326 dari pengolahan Sentinel-1
untuk periode **16–28 Februari 2023**. Salinan sumber yang tidak diubah tersimpan di:

```text
data/shapefiles/sukoharjo/
├─ genangan_vektor_sukoharjo/
├─ pertanian_tergenang_sukoharjo/
└─ permukiman_tergenang_sukoharjo/
```

Setiap folder berisi `.shp`, `.shx`, `.dbf`, `.prj`, dan `.cpg`. Tabel di bawah merangkum isi yang
dihitung dari geometri/atribut shapefile tersebut:

| Layer | Fitur poligon | Lubang (hole) | Luas geodesik | Atribut sumber |
| --- | ---: | ---: | ---: | --- |
| `genangan` — Genangan banjir | 447 | 50 | 436,23 ha | `penduduk`, `count`, `luas_ha`, `label` |
| `pertanian` — Pertanian tergenang | 408 | 51 | 430,84 ha | `count`, `label` |
| `permukiman` — Permukiman tergenang | 63 | 0 | 3,23 ha | `count`, `label` |
| **Total poligon** | **918** | **101** | — | 25.585 titik (termasuk titik penutup ring) |

Estimasi penduduk diambil dari penjumlahan atribut `penduduk` pada layer genangan: **426,87 jiwa**
(ditampilkan sebagai **427 jiwa**). Angka ini adalah estimasi berbasis data GHSL pada shapefile, bukan
pendataan langsung warga terdampak.

> **Catatan angka.** Luas di aplikasi adalah luas geodesik yang dihitung konsisten dari koordinat
> poligon (setelah lubang dikurangkan). Nilainya dapat berbeda tipis dari kolom `luas_ha` atau angka
> panel GEE di laporan praktikum karena perbedaan pembulatan/versi ekspor. Aplikasi memakai isi
> shapefile dan geometri yang dibundel sebagai acuan. Pertanian dan permukiman merupakan **bagian
> irisan dari genangan**, jadi luas ketiga layer tidak boleh dijumlahkan.

## Alur konversi

Shapefile tidak dibaca langsung oleh browser. Skrip Node tanpa dependensi eksternal mengubahnya
menjadi satu berkas JSON statis:

```powershell
npm run data:banjir
```

Skrip: [`scripts/convert-flood-shapefiles.mjs`](../scripts/convert-flood-shapefiles.mjs)
→ keluaran: [`src/data/caseStudy/banjirSukoharjo.json`](../src/data/caseStudy/banjirSukoharjo.json)
(±725 KB).

Langkah yang dilakukan skrip:

1. **Validasi sumber** — header SHP little-endian, shape type `5` (Polygon), proyeksi WGS 84 / EPSG:4326,
   jumlah record DBF sama dengan geometri, dan jumlah fitur per layer harus 447 / 408 / 63. Skrip gagal
   jika sumber berubah sehingga data contoh tidak diam-diam rusak.
2. **Membaca DBF dan SHP** — record ke-*n* pada `.dbf` dipasangkan dengan record ke-*n* pada `.shp`.
3. **Mempertahankan topologi** — sumber memiliki tepat satu *outer ring* searah jarum jam per record
   ditambah nol atau lebih *hole* berlawanan arah jarum jam. Ring pertama menjadi outer; sisanya menjadi
   lubang. Koordinat dibulatkan ke 7 desimal (±1 cm) dan tetap dalam urutan `[latitude, longitude]`
   seperti yang diterima Leaflet.
4. **Menghitung luas** — luas sferis (*spherical excess*) dihitung dengan radius 6.378.137 m; luas
   outer dikurangi total luas lubang, lalu dibulatkan 4 desimal hektare.
5. **Atribut** — `count` menjadi `pixelCount`; `penduduk` hanya disimpan pada layer genangan sebagai
   `population` (6 desimal). `label` sumber bernilai konstan `1` dan tidak dibawa.
6. **Menulis JSON deterministik** — tanpa timestamp; metadata di atas dan satu poligon per baris agar
   perubahan data mudah diperiksa.

Berkas turunan juga divalidasi oleh unit test `src/domain/__tests__/caseStudy.test.ts`: jumlah fitur,
keunikan id, ring tertutup, koordinat dalam batas wilayah, jumlah lubang, luas terhadap perhitungan
independen, total ringkasan, dan helper kamera.

## Rancangan tampilan

- **Tipe domain terpisah.** `MapFeature` yang dapat diedit adalah satu ring; shapefile ini memiliki
  lubang (sampai 8 lubang pada `genangan-275`). Karena itu contoh kasus memakai `CaseStudyDataset` /
  `CaseStudyLayer` / `CaseStudyPolygon` di [`src/domain/caseStudy.ts`](../src/domain/caseStudy.ts)
  dengan `rings: [outer, ...holes]`, tanpa mengubah kontrak CRUD atau normalizer penyimpanan.
- **Layer peta.** [`MapCanvas`](../src/components/map/MapCanvas.tsx) menggambar poligon contoh di pane
  khusus (`zIndex 400`) di bawah objek pengguna, dengan `fill-rule: evenodd` sehingga lubang benar-benar
  dilubangi. Ring yang dipilih dinaikkan ke depan dan dipertebal.
- **Pemilihan adil.** Fragmen genangan bisa hanya beberapa piksel pada zoom wilayah. Pemilihan tidak
  memakai hit-path Leaflet yang saling menutupi; klik ditranslasikan ke koordinat layar lalu dicari
  poligon yang memuat titik (yang terkecil bila overlay tumpang tindih) atau batas poligon terdekat
  dalam radius 18 px. Dengan demikian poligon kecil tetap dapat dipilih.
- **Kamera.** Masuk mode contoh memilih pusat Kabupaten Sukoharjo pada zoom 12 (tablet/laptop) atau 11
  (ponsel); tombol **fit-to-content** menampilkan seluruh batas. Kembali ke **Objek saya** memfokuskan
  objek pengguna atau tampilan Yogyakarta semula.
- **Aksesibilitas.** Tab memakai `role="tab"` + `aria-selected`; sakelar layer memakai
  `role="switch"` + `aria-checked`; ikon sumbu/koordinat tetap terbaca. Deep link memperbarui URL tanpa
  merender ulang halaman.

## Berkas terkait

| Berkas | Peran |
| --- | --- |
| [`data/shapefiles/sukoharjo/`](../data/shapefiles/sukoharjo/) | Salinan shapefile sumber + README asal data. |
| [`scripts/convert-flood-shapefiles.mjs`](../scripts/convert-flood-shapefiles.mjs) | Parser SHP/DBF + generator JSON. |
| [`src/data/caseStudy/banjirSukoharjo.json`](../src/data/caseStudy/banjirSukoharjo.json) | Dataset statis yang dibundel. |
| [`src/data/sukoharjoFloodCase.ts`](../src/data/sukoharjoFloodCase.ts) | Import bertipe `CaseStudyDataset`. |
| [`src/domain/caseStudy.ts`](../src/domain/caseStudy.ts) | Tipe + helper ringkasan/nama/titik tengah/zoom. |
| [`src/components/caseStudy/`](../src/components/caseStudy/) | Panel ringkasan, sakelar layer, detail poligon. |
| [`src/components/WorkspaceTabs.tsx`](../src/components/WorkspaceTabs.tsx) | Tab **Objek saya** ↔ **Contoh kasus**. |
| [`src/components/map/MapCanvas.tsx`](../src/components/map/MapCanvas.tsx) | Render poligon berlubang + pemilihan layar. |
| [`src/screens/MapWorkspace.tsx`](../src/screens/MapWorkspace.tsx) | State tampilan, URL, kamera, seleksi. |
| [`e2e/case-study.spec.ts`](../e2e/case-study.spec.ts) | Uji browser tiga ukuran layar untuk mode contoh. |
| [`e2e/helpers.ts`](../e2e/helpers.ts) | Helper `pressCasePolygon` + seed data pengguna. |

## Pengujian

Lingkup yang diuji untuk mode ini:

- unit: struktur dataset, 918 poligon, lubang, luas geodesik, ringkasan, helper, format hektare;
- E2E ponsel/tablet/laptop: tab, ringkasan, sakelar layer (447 → 855 → 918 → 447), detail poligon,
  highlight, fokus kamera, kembali ke objek pengguna, URL `?kasus=`, reload, dan bukti bahwa isi
  `localStorage` pengguna tidak berubah;
- regresi: seluruh suite lama (pembuatan/ubah/hapus objek, form keterangan, kamera, lokasi, status
  penyimpanan, keyboard, tangkapan layar) tetap lulus.

Perintah:

```powershell
npm run data:banjir      # regenerasi JSON dari shapefile
npm run typecheck
npm test                 # termasuk validasi dataset contoh
npm run test:e2e         # build produksi + Playwright (mobile, tablet, laptop)
```

Tangkapan layar hasil E2E: `06-{mobile,tablet,laptop}-contoh-kasus.png` dan
`07-{mobile,tablet,laptop}-detail-kasus.png` di [`docs/screenshots/`](screenshots/).

## Batasan & etika data

- Data adalah **contoh/studi kasus praktikum**, bukan data operasional, bukan peringatan dini, dan
  bukan pengganti peta resmi BPBD/BMKG.
- Deteksi genangan adalah estimasi penginderaan jauh Sentinel-1; tidak ada validasi lapangan dalam
  praktikum. Genangan di permukiman padat dapat terlewat karena *double bounce*, dan sawah irigasi yang
  sengaja digenangi dapat terbaca sebagai genangan.
- Data penduduk (GHSL 2020) dan tutupan lahan (ESA WorldCover 2021) tidak satu tahun dengan kejadian
  2023; angka terdampak adalah estimasi, bukan korban/kerugian terverifikasi.
- Mode ini bukan importer shapefile umum. Menambah studi kasus lain memerlukan skrip/tipe serupa atau
  perluasan fitur; data contoh tidak memengaruhi aturan keamanan Firebase.
