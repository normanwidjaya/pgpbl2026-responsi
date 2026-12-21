# Firebase Realtime Database untuk PetaKerja

Panduan ini menjelaskan cara menghubungkan PetaKerja ke **Firebase Realtime
Database (RTDB)**, cara menguji sinkronisasi nyata dengan **Emulator Suite**,
dan hal-hal yang wajib diperhatikan sebelum dipakai di produksi.

> **Ringkasnya:** biarkan semua variabel Firebase kosong → aplikasi berjalan
> dalam **mode draf lokal** (`localStorage` di web, tanpa menyentuh jaringan).
> Isi `EXPO_PUBLIC_FIREBASE_DATABASE_URL` (atau host emulator) → aplikasi
> otomatis memakai **Firebase** dan menyinkronkan fitur secara realtime.

---

## Daftar isi

1. [Dua mode penyimpanan](#1-dua-mode-penyimpanan)
2. [Membuat Realtime Database](#2-membuat-realtime-database)
3. [Mengisi `.env`](#3-mengisi-env)
4. [Aturan keamanan (development only)](#4-aturan-keamanan-development-only)
5. [Bentuk data di RTDB](#5-bentuk-data-di-rtdb)
6. [API data layer untuk UI](#6-api-data-layer-untuk-ui)
7. [Menguji dengan Emulator](#7-menguji-dengan-emulator)
8. [Keamanan produksi (WAJIB dibaca)](#8-keamanan-produksi-wajib-dibaca)
9. [Troubleshooting](#9-troubleshooting)
10. [File terkait](#10-file-terkait)

---

## 1. Dua mode penyimpanan

Mode dipilih **otomatis saat aplikasi berjalan**, hanya dari environment:

| Kondisi environment | Mode | Penyimpanan | `connected` |
| --- | --- | --- | --- |
| `EXPO_PUBLIC_FIREBASE_DATABASE_URL` kosong **dan** host emulator kosong | `local` | AsyncStorage (`localStorage` di web), key `petakerja:features:v1` | selalu `false` |
| `EXPO_PUBLIC_FIREBASE_DATABASE_URL` terisi | `firebase` | RTDB `features/{id}` | dari `.info/connected` |
| Hanya `EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST` terisi | `firebase` | Emulator RTDB (URL cadangan `http://127.0.0.1:9000?ns=demo-petakerja`) | dari `.info/connected` |

Poin penting:

- **Kosong = aman.** Tanpa env Firebase, SDK Firebase tidak pernah
  diinisialisasi dan aplikasi tidak mencoba terhubung ke mana pun. Aplikasi
  tetap bisa membuat, mengubah, dan menghapus fitur sebagai draf lokal.
- **Hanya `EXPO_PUBLIC_FIREBASE_DATABASE_URL` yang wajib** untuk mengaktifkan
  Firebase. Variabel web-app lain (`API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID`,
  `STORAGE_BUCKET`, `MESSAGING_SENDER_ID`, `APP_ID`) opsional dan hanya
  diteruskan ke `initializeApp()` bila diisi.
- **Draf lokal dan data Firebase terpisah.** Fitur yang dibuat saat mode lokal
  tidak otomatis diunggah ke Firebase setelah `.env` diisi, dan sebaliknya.
  Pindahkan data secara manual bila perlu.
- **Env dibaca saat bundling.** Setelah mengubah `.env`, hentikan dan jalankan
  ulang `npx expo start --web` (bila perlu `--clear`). Variabel `EXPO_PUBLIC_*`
  ditanam ke bundle web sehingga **bukan rahasia**.

---

## 2. Membuat Realtime Database

1. Buka [Firebase Console](https://console.firebase.google.com/) → **Add
   project** (atau pilih project yang sudah ada).
2. **Build → Realtime Database → Create Database.**
   - Pilih lokasi database, misalnya `asia-southeast1` (Singapore).
   - Mulai dalam **locked mode**; aturan akan kita deploy dari repo ini.
3. Setelah database dibuat, catat **URL database** yang tampil di bagian atas
   halaman Data, misalnya:
   - `https://<project-id>-default-rtdb.asia-southeast1.firebasedatabase.app`
   - atau `https://<project-id>.firebaseio.com` (project lama)
   - atau `https://<project-id>-default-rtdb.firebaseio.com`
   URL inilah yang diisikan ke `EXPO_PUBLIC_FIREBASE_DATABASE_URL`.
4. Untuk mengambil konfigurasi web lengkap: **Project settings → Your apps →
   Web app** (`</>`). Salin `apiKey`, `authDomain`, `projectId`,
   `storageBucket`, `messagingSenderId`, `appId` bila ingin diisi. **Hanya
   `databaseURL` yang benar-benar dibutuhkan aplikasi ini.**

> Aplikasi ini tidak memakai Authentication, Cloud Storage, atau Firestore.
> Cukup Realtime Database.

---

## 3. Mengisi `.env`

Salin template lalu isi:

```powershell
Copy-Item .env.example .env
```

Contoh `.env` minimal (hanya URL database):

```env
EXPO_PUBLIC_FIREBASE_DATABASE_URL=https://petakerja-xxxxx-default-rtdb.asia-southeast1.firebasedatabase.app
```

Contoh lengkap (semua opsional terisi):

```env
EXPO_PUBLIC_FIREBASE_API_KEY=AIza...
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=petakerja-xxxxx.firebaseapp.com
EXPO_PUBLIC_FIREBASE_DATABASE_URL=https://petakerja-xxxxx-default-rtdb.asia-southeast1.firebasedatabase.app
EXPO_PUBLIC_FIREBASE_PROJECT_ID=petakerja-xxxxx
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=petakerja-xxxxx.appspot.com
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=1234567890
EXPO_PUBLIC_FIREBASE_APP_ID=1:1234567890:web:abcdef123456
```

Lalu jalankan ulang Expo:

```powershell
npx expo start --web
```

Cek mode aktif: UI dapat memanggil `getStorageInfo()` (lihat
[bagian 6](#6-api-data-layer-untuk-ui)); mode `firebase` dan
`isFirebaseConfigured: true` berarti env sudah terbaca.

> **Jangan** menaruh service account, private key, atau database secret di
> `.env`. Semua `EXPO_PUBLIC_*` terlihat oleh pengguna web. Keamanan data
> diatur oleh **RTDB Rules** (bagian 4 & 8), bukan dengan menyembunyikan
> konfigurasi web Firebase.
>
> `.env*.local` sudah di-ignore oleh git. Jangan commit `.env` berisi data
> sensitif; `.env.example` sengaja dibiarkan kosong.

---

## 4. Aturan keamanan (development only)

Aturan pengembangan ada di [`firebase/database.rules.json`](../firebase/database.rules.json):

```json
{
  "rules": {
    ".read": false,
    ".write": false,
    "features": {
      ".read": true,
      ".write": true,
      ".indexOn": ["updatedAt", "type"]
    }
  }
}
```

- Root `.read`/`.write` **false**: tidak ada akses ke luar subtree `features`.
- `features` `.read`/`.write` **true**: siapa pun yang memiliki URL database
  dapat membaca, membuat, mengubah, dan menghapus fitur. **Ini hanya untuk
  development / demo.**
- `.indexOn` untuk `updatedAt` dan `type` membuat query terurut/terfilter
  efisien (aplikasi saat ini mengambil seluruh `features`, tetapi index tetap
  disiapkan untuk fitur pencarian/urut berikutnya).

Deploy aturan (butuh Firebase CLI dan login; `npx` akan mengunduh CLI bila
belum ada):

```powershell
npx --yes firebase-tools login
npx --yes firebase-tools deploy --only database --project <project-id>
```

Alternatif tanpa CLI: buka **Realtime Database → Rules** di Firebase Console,
tempel isi `firebase/database.rules.json`, lalu **Publish**.

`firebase.json` di root sudah menunjuk ke `firebase/database.rules.json` dan
mengatur port emulator database `127.0.0.1:9000`.

> **Peringatan:** aturan di atas membuka akses tulis penuh. Jangan pernah
> memakai aturan ini di produksi. Lihat [bagian 8](#8-keamanan-produksi-wajib-dibaca).

---

## 5. Bentuk data di RTDB

Setiap fitur disimpan sebagai satu objek lengkap di path `features/{id}`:

```text
features
└── ftr_m9x2k1_a1b2c3d4
    ├── id: "ftr_m9x2k1_a1b2c3d4"
    ├── name: "Kantor Kelurahan"
    ├── description: "Buka Senin–Jumat, pukul 08.00–15.00."
    ├── color: "clay"
    ├── type: "point"
    ├── createdAt: 1766300000000
    ├── updatedAt: 1766300100000
    └── coordinate: { latitude: -7.7713, longitude: 110.3778 }
```

Contoh untuk ketiga tipe:

```json
{
  "features": {
    "ftr_point_1": {
      "id": "ftr_point_1",
      "name": "Kantor Kelurahan",
      "description": "Buka Senin–Jumat, pukul 08.00–15.00.",
      "color": "clay",
      "type": "point",
      "createdAt": 1766300000000,
      "updatedAt": 1766300100000,
      "coordinate": { "latitude": -7.7713, "longitude": 110.3778 }
    },
    "ftr_line_1": {
      "id": "ftr_line_1",
      "name": "Garis Rute",
      "description": "Rute angkutan sampah, hanya pagi hari.",
      "color": "forest",
      "type": "polyline",
      "createdAt": 1766300000000,
      "updatedAt": 1766300100000,
      "coordinates": [
        { "latitude": -7.7713, "longitude": 110.3778 },
        { "latitude": -7.78, "longitude": 110.38 }
      ]
    },
    "ftr_area_1": {
      "id": "ftr_area_1",
      "name": "Area Kampus",
      "description": "Area resapan air.\nJangan ditimbun.",
      "color": "ocean",
      "type": "polygon",
      "createdAt": 1766300000000,
      "updatedAt": 1766300100000,
      "coordinates": [
        { "latitude": -7.7713, "longitude": 110.3778 },
        { "latitude": -7.78, "longitude": 110.38 },
        { "latitude": -7.79, "longitude": 110.39 }
      ]
    }
  }
}
```

| Field | Tipe | Aturan normalisasi |
| --- | --- | --- |
| `id` | string | Wajib; hanya `A-Z a-z 0-9 _ -`, 1–128 karakter. Aplikasi membuat id `ftr_<timestamp base36>_<acak>` (lihat `src/lib/id.ts`). Kunci RTDB yang valid selalu dipakai sebagai id saat membaca objek `features`. |
| `type` | `"point" \| "polyline" \| "polygon"` | Wajib; tipe lain → entri dilewati. |
| `name` | string | Di-trim, spasi/baris baru dirapatkan, maks. 120 karakter. Jika kosong/bukan string → `"Titik"`, `"Garis"`, atau `"Area"` sesuai tipe. |
| `description` | string (opsional) | Isi kolom **Keterangan**. Di-trim, spasi/tab berlebih dirapatkan, baris baru dipertahankan, maks. 500 karakter. Kosong/bukan string → field dihilangkan. Data lama tanpa field ini tetap valid. |
| `color` | `"forest" \| "ocean" \| "clay" \| "amber" \| "plum" \| "slate"` | Warna di luar palet → warna default tipe (`clay` / `forest` / `ocean`). |
| `createdAt`, `updatedAt` | number (ms epoch) | Bilangan finite ≥ 0; string angka juga diterima. Hilang/tidak valid → diambil dari pasangannya, lalu `Date.now()`. |
| `coordinate` | `{ latitude, longitude }` | Khusus `point`; wajib, finite, lat −90…90, lng −180…180. |
| `coordinates` | array `{ latitude, longitude }` | Khusus `polyline` (min. 2) dan `polygon` (min. 3). Vertex tidak valid dibuang; jika sisa < minimum, entri dilewati. |

Catatan:

- **Tidak ada auth** di template ini: tidak ada `ownerId`/`uid` pada data.
- **Polygon tidak disimpan tertutup** (vertex terakhir tidak diulang ke vertex
  pertama); Leaflet menutupnya secara visual.
- **Data tidak valid tidak membuat aplikasi crash.** Normalizer
  (`src/data/normalizeFeature.ts`) melewati entri yang tidak bisa diselamatkan.
  Jika sebuah fitur tidak muncul di UI, periksa bentuk datanya di RTDB.
- **`updatedAt` menentukan urutan tampilan** (terbaru dulu), lalu `createdAt`,
  lalu `id`. Saat memperbarui fitur, pastikan `updatedAt` ikut diperbarui
  (UI sudah melakukannya).
- `.info/connected` bukan data aplikasi; itu metadata RTDB yang dipantau untuk
  mengisi `connected`.

---

## 6. API data layer untuk UI

Semua impor berasal dari satu pintu: **`src/data/index.ts`**.

```ts
import { getRepository, getStorageInfo } from './src/data';
import type { MapFeature, RepositorySnapshot } from './src/data';

const repository = getRepository(); // singleton: LocalFeatureRepository | FirebaseFeatureRepository
const info = getStorageInfo();
// { mode: 'local' | 'firebase', isFirebaseConfigured, projectId?, emulator, isLocalDraft }

// Berlangganan: snapshot awal (bisa langsung dari cache) + setiap perubahan.
const unsubscribe = repository.subscribe(
  ({ features, connected }: RepositorySnapshot) => {
    // features sudah dinormalisasi & terurut (updatedAt desc, createdAt desc, id asc)
    // connected: true hanya di mode Firebase saat websocket RTDB tersambung
  },
  (error) => {
    // error baca/permission/koneksi; pesan sudah berbahasa Indonesia + pesan asli
  },
);

await repository.upsert(feature); // membuat/mengganti fitur di features/{id}
await repository.remove(feature.id); // menghapus; resolve walau id tidak ada

unsubscribe(); // melepas listener (di Firebase: kedua listener, features + .info/connected)
```

### Kontrak (`src/data/contracts.ts`)

```ts
interface FeatureRepository {
  readonly mode: 'local' | 'firebase';
  subscribe(
    onData: (snapshot: RepositorySnapshot) => void,
    onError: (error: Error) => void,
  ): () => void;
  upsert(feature: MapFeature): Promise<void>;
  remove(id: string): Promise<void>;
}
```

### Perilaku yang dijamin

| Aspek | Mode lokal | Mode Firebase |
| --- | --- | --- |
| Sumber `features` | AsyncStorage key `petakerja:features:v1` | RTDB `features/{id}` |
| `connected` | selalu `false` | nilai `.info/connected` (boolean) |
| Sinkronisasi antar tab/perangkat | tidak (hanya tab yang sama lewat event repo) | ya, realtime via `onValue` |
| `subscribe` pertama | memuat storage sekali, lalu emit; listener berikutnya mendapat snapshot cache secara sinkron | `onValue` pada `features` dan `.info/connected` |
| Listener ganda | didukung; semua menerima snapshot | tiap `subscribe` memasang listener sendiri |
| `upsert` | dinormalisasi → ditulis ke storage → emit | dinormalisasi → `set(features/{id})` → update datang lewat listener |
| `remove` id tidak ada | resolve tanpa menulis | resolve (RTDB `remove` no-op) |
| Id tidak aman | reject `Error` | reject `Error` |
| Fitur tidak valid | reject `Error` | reject `Error` |
| Gagal baca | `onError` (I/O); JSON rusak dianggap kosong tanpa `onError` | `onError` untuk error `onValue` (mis. `PERMISSION_DENIED`) |
| Gagal tulis | promise reject, state memori tidak berubah | promise reject dengan pesan jelas, data RTDB tidak berubah |
| Penulisan bersamaan | diantrikan (serial) agar tidak saling menimpa | ditangani SDK/RTDB |

Hal lain yang perlu diketahui:

- **Snapshot selalu berisi salinan array baru**; listener tidak bisa mengubah
  state internal repository. Melempar error dari `onData`/`onError` tidak
  memutus aliran data.
- **Local draft corrupt** (JSON rusak / bentuk tak dikenal) dianggap kosong dan
  akan ditimpa pada penulisan berikutnya; ini bukan error yang memanggil
  `onError`. Kegagalan I/O storage (get/set gagal) dilaporkan lewat `onError` /
  promise reject.
- **`onError` tidak dipanggil untuk kegagalan tulis**; kegagalan tulis muncul
  sebagai promise rejection dari `upsert`/`remove` agar UI bisa menampilkan
  banner error (dan pesan inline di dialog) lalu mencoba lagi.
- **`getStorageInfo()` tidak pernah memuat API key atau URL database** — hanya
  `mode`, `isFirebaseConfigured`, `projectId?`, `emulator`, `isLocalDraft`.
- `getRepository()` mengembalikan instance yang sama selama aplikasi hidup.
  `createFeatureRepository()` membuat instance baru (untuk test/DI).
- Fungsi bantu: `isFirebaseConfigured()`, `readFirebaseConfig()`,
  `normalizeFeature()`, `normalizeFeatures()`, `sortFeatures()`,
  `isSafeFeatureId()`, `parseStoredFeatures()`. Untuk test tersedia
  `resetRepositoryForTests()` dan `resetFirebaseSingletonsForTests()`.

> **Contoh integrasi UI** ada di `src/hooks/useFeatureStore.ts` (dipakai
> `src/screens/MapWorkspace.tsx` lewat `App.tsx`): hook tersebut memanggil
> `getRepository()` dan `getStorageInfo()`, lalu `subscribe` di dalam
> `useEffect` dan menyimpan `unsubscribe` untuk cleanup.

---

## 7. Menguji dengan Emulator

Emulator memungkinkan verifikasi sinkronisasi RTDB **tanpa kredensial
Firebase asli**. Kita memakai project demo `demo-petakerja` (tidak pernah
menyentuh layanan Google).

### Prasyarat

- **Java 21+** untuk `firebase-tools` v15.x, atau **Java 25+** untuk v16+
  (rilis terbaru). Jika mesin hanya punya Java 17/23, pakai
  `firebase-tools@15.39.0` dengan `JAVA_HOME` diarahkan ke JDK 21+ (di mesin
  pengembangan template ini tersedia JDK 23 di `C:\Program Files\Java\jdk-23`).
- Koneksi internet saat pertama kali: `npx` mengunduh CLI dan emulator RTDB
  (JAR) ke cache. Tidak ada dependensi baru yang ditambahkan ke `package.json`.

### Langkah 1 — jalankan emulator

Terminal A (PowerShell), dari root project:

```powershell
npx --yes firebase-tools@15.39.0 emulators:start --only database --project demo-petakerja
```

Jika memakai JDK selain default:

```powershell
$env:JAVA_HOME = 'C:\Program Files\Java\jdk-23'
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
npx --yes firebase-tools@15.39.0 emulators:start --only database --project demo-petakerja
```

Tunggu hingga muncul `Realtime Database emulator ... http://127.0.0.1:9000`.
Konfigurasi diambil dari [`firebase.json`](../firebase.json) (port 9000, rules
`firebase/database.rules.json`). Emulator UI (bila aktif) dapat dibuka di
`http://127.0.0.1:4000`.

### Langkah 2 — arahkan aplikasi ke emulator

Di `.env`:

```env
EXPO_PUBLIC_FIREBASE_DATABASE_URL=
EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST=127.0.0.1:9000
```

Dengan begitu `getFirebaseDatabase()` memakai URL cadangan
`http://127.0.0.1:9000?ns=demo-petakerja` lalu memanggil
`connectDatabaseEmulator(db, '127.0.0.1', 9000)`. Restart `npx expo start
--web`, lalu buka **dua tab** aplikasi:

1. Tambah titik/garis/area di tab A → tab B langsung menampilkan fitur yang sama.
2. Ubah nama/warna atau hapus di tab B → tab A ikut berubah.
3. Indikator koneksi di UI berubah menjadi "tersambung" (dari `.info/connected`).

> Jika port emulator diubah di `firebase.json`, URL cadangan (port 9000) tidak
> lagi cocok. Isi juga `EXPO_PUBLIC_FIREBASE_DATABASE_URL=http://127.0.0.1:<port>?ns=demo-petakerja`.

### Langkah 3 — integrasi otomatis

Spec `src/data/__tests__/firebaseRepository.emulator.integration.test.ts`
**dilewati secara default**. Aktifkan dengan:

```powershell
$env:FIREBASE_EMULATOR_INTEGRATION = '1'
npx vitest run src/data/__tests__/firebaseRepository.emulator.integration.test.ts
```

Spec akan membuat fitur `features/it_*`, menguji tulis/baca/hapus dua arah
dengan SDK mentah + repository, normalisasi data dari "klien lain", lalu
membersihkan datanya sendiri.

Env opsional untuk spec:

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `FIREBASE_DATABASE_EMULATOR_HOST` | `127.0.0.1:9000` | host[:port] emulator (boleh juga `EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST`) |
| `FIREBASE_EMULATOR_DATABASE_URL` | URL cadangan `?ns=demo-petakerja` | mis. `http://127.0.0.1:9000?ns=demo-petakerja-default-rtdb` untuk menguji instance yang memakai rules dari `firebase.json` |

Contoh menguji namespace yang memakai rules:

```powershell
$env:FIREBASE_EMULATOR_INTEGRATION = '1'
$env:FIREBASE_EMULATOR_DATABASE_URL = 'http://127.0.0.1:9000?ns=demo-petakerja-default-rtdb'
npx vitest run src/data/__tests__/firebaseRepository.emulator.integration.test.ts
```

### Langkah 4 — uji UI realtime end-to-end (opsional)

Spec `e2e/firebase.spec.ts` menjalankan **UI produksi** pada dua klien terhadap
emulator: ponsel membuat titik, laptop menerima data, rename/recolor tersinkron,
klien laptop menghapus, klien ponsel ikut bersih, lalu data dibuat ulang dan
bertahan setelah reload. Spec ini tidak ikut `npm run test:e2e` biasa.

```powershell
# Terminal A: emulator sudah berjalan (Langkah 1)

# Terminal B: build web dengan env emulator (env di-inline saat build)
$env:EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST = '127.0.0.1:9000'
$env:EXPO_PUBLIC_FIREBASE_PROJECT_ID = 'demo-petakerja'
npx expo export --platform web --output-dir dist-firebase
npx expo serve dist-firebase --port 8083

# Terminal C: jalankan tes UI terhadap server build di port 8083
$env:E2E_FIREBASE = '1'
$env:E2E_BASE_URL = 'http://127.0.0.1:8083'
$env:E2E_NO_WEBSERVER = '1'
npx playwright test e2e/firebase.spec.ts --project=mobile
```

Tes ini memakai namespace fallback `?ns=demo-petakerja` (terbuka, tanpa rules).
Untuk verifikasi aturan sendiri, gunakan pemeriksaan unit/integrasi pada
Langkah 3 dengan namespace `demo-petakerja-default-rtdb`, atau arahkan
`EXPO_PUBLIC_FIREBASE_DATABASE_URL` ke instance tersebut saat membangun UI.

### Catatan namespace emulator

Firebase CLI memuat `firebase/database.rules.json` ke instance default
`<project>-default-rtdb` (`demo-petakerja-default-rtdb`). Saat emulator
berjalan, instance lain seperti `demo-petakerja` juga dapat diakses, tetapi
**tidak memakai rules dari `firebase.json`** (memakai perilaku default
emulator). Karena itu:

- URL cadangan `?ns=demo-petakerja` cocok untuk **verifikasi sinkronisasi**
  (tulis/baca/hapus realtime) tanpa mengisi URL apa pun.
- Untuk **menguji isi `database.rules.json`** (termasuk `.indexOn` dan root
  false), arahkan ke `?ns=demo-petakerja-default-rtdb`:
  `EXPO_PUBLIC_FIREBASE_DATABASE_URL=http://127.0.0.1:9000?ns=demo-petakerja-default-rtdb`
  (plus `EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST=127.0.0.1:9000`).
- Saat memakai project asli, namespace diambil dari URL database Anda; cukup
  isi `EXPO_PUBLIC_FIREBASE_DATABASE_URL` dan deploy rules ke project tersebut.

### Mengintip isi RTDB

Di Emulator UI (`http://127.0.0.1:4000` → Realtime Database) atau lewat REST:

```powershell
curl.exe "http://127.0.0.1:9000/features.json?ns=demo-petakerja"
```

---

## 8. Keamanan produksi (WAJIB dibaca)

Template ini sengaja **tanpa autentikasi** dan memakai aturan terbuka agar
mudah dipakai untuk praktikum/demo. Sebelum produksi:

1. **Aktifkan Firebase Authentication** (minimal anonymous auth, atau
   email/Google) dan inisialisasi Auth di aplikasi. Saat ini
   `firebaseConfig.ts` sengaja tidak memanggil `getAuth()`.
2. **Ganti rules** menjadi berbasis auth, misalnya:

   ```json
   {
     "rules": {
       ".read": false,
       ".write": false,
       "features": {
         ".read": "auth != null",
         ".write": "auth != null",
         ".indexOn": ["updatedAt", "type"],
         "$featureId": {
           ".validate": "newData.hasChildren(['id', 'name', 'color', 'createdAt', 'updatedAt', 'type'])"
         }
       }
     }
   }
   ```

   Untuk kepemilikan per pengguna, tambahkan field `ownerId` pada data dan
   batasi `.read`/`.write` berdasarkan `auth.uid` serta validasi `newData`.
3. **Jangan pernah men-deploy** `firebase/database.rules.json` dari repo ini ke
   project produksi. Aturan itu membolehkan siapa pun membaca/menulis/menghapus
   seluruh fitur.
4. Pertimbangkan **Firebase App Check**, backup/export database, monitoring
   penggunaan, dan pembatasan akses lewat Google Cloud IAM.
5. Ingat: `apiKey` Firebase web **bukan** rahasia dan bukan kontrol keamanan;
   jangan mengandalkan penyembunyiannya. Keamanan ada di Rules + Auth + App
   Check.

---

## 9. Troubleshooting

| Gejala | Penyebab & solusi |
| --- | --- |
| Masih mode lokal padahal `.env` sudah diisi | Restart `npx expo start --web` (env di-inline saat bundling). Pastikan nama variabel diawali `EXPO_PUBLIC_`, file `.env` ada di root project, dan nilainya tidak kosong/spasi saja. Coba `npx expo start --web --clear`. |
| `getStorageInfo().mode === 'firebase'` tapi UI error `Firebase belum dikonfigurasi` | Env berubah di tengah proses/worker tanpa restart; atau URL hanya berisi spasi. Restart proses. |
| `PERMISSION_DENIED` / `Gagal membaca data fitur ...` | Rules belum di-deploy/dipublish; URL database salah project; atau (emulator) namespace tidak memakai rules — lihat [catatan namespace](#catatan-namespace-emulator). |
| `Cannot parse Firebase url` | `EXPO_PUBLIC_FIREBASE_DATABASE_URL` harus berupa URL `https://...` yang benar (atau `http://127.0.0.1:9000?ns=...` untuk emulator). Pesan muncul lewat `onError`/reject saat repository dipakai, bukan saat import. |
| `connected` lama `false` | Cek jaringan & URL database. Saat emulator belum berjalan, `connected` tetap `false`; setelah emulator hidup listener reconnect dan menjadi `true`. Di mode lokal selalu `false` (normal). |
| Fitur tidak muncul di UI setelah ditulis dari tempat lain | Bentuk data tidak valid → dilewati normalizer. Cocokkan dengan [bagian 5](#5-bentuk-data-di-rtdb). Periksa juga Rules. |
| Fitur lokal hilang setelah mode Firebase aktif | Draf lokal dan RTDB terpisah; data lokal tetap di `localStorage` dengan key `petakerja:features:v1` tetapi tidak dibaca di mode Firebase. Tidak ada migrasi otomatis. |
| Emulator gagal: `no longer supports Java version before 25` | `firebase-tools` terbaru butuh Java 25+. Pakai `firebase-tools@15.39.0` dengan Java 21+ (set `JAVA_HOME`), atau pasang JDK 25. |
| Emulator gagal: `Java version before 21` | `firebase-tools` v15 butuh Java 21+. Gunakan JDK 23/25 atau `firebase-tools@14.x` dengan JDK 17+. |
| Port 9000 terpakai | Ubah `emulators.database.port` di `firebase.json`; set `EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST=127.0.0.1:<port>` **dan** `EXPO_PUBLIC_FIREBASE_DATABASE_URL=http://127.0.0.1:<port>?ns=demo-petakerja` (URL cadangan hanya untuk port 9000). |
| Data draf lokal rusak | Tidak crash: dianggap kosong, lalu ditimpa pada penyimpanan berikutnya. Jika perlu, bersihkan `localStorage` key `petakerja:features:v1`. |
| Ingin reset total data lokal | Hapus key `petakerja:features:v1` di DevTools → Application → Local Storage, atau panggil `localStorage.removeItem('petakerja:features:v1')`. |

---

## 10. File terkait

| File | Isi |
| --- | --- |
| `src/data/firebaseConfig.ts` | Pembacaan env statis `EXPO_PUBLIC_FIREBASE_*`, validasi/pure helper (`readFirebaseEnv`, `readFirebaseConfig`, `parseDatabaseEmulatorHost`, `isFirebaseConfigured`), singleton `getFirebaseApp()` / `getFirebaseDatabase()` (lazy, dukung emulator). |
| `src/data/normalizeFeature.ts` | Normalisasi defensif data mentah→`MapFeature`, `sortFeatures`, validasi id aman. |
| `src/data/localRepository.ts` | `LocalFeatureRepository`: draf AsyncStorage/localStorage, multi-listener, antrean tulis serial, toleran data rusak. |
| `src/data/firebaseRepository.ts` | `FirebaseFeatureRepository`: `features/{id}` + `.info/connected`, `set`/`remove`, error jelas, cleanup dua listener. |
| `src/data/index.ts` | API publik UI: `getRepository()`, `createFeatureRepository()`, `getStorageInfo()`, re-export tipe & helper. |
| `src/data/contracts.ts` | Kontrak `FeatureRepository`, `RepositorySnapshot`, `StorageMode`, `STORAGE_KEYS` (jangan diubah). |
| `src/data/__tests__/` | Unit test Vitest (config, normalisasi, local repo, Firebase repo dengan SDK tiruan, index) + spec integrasi emulator opsional. |
| `src/data/errors.ts` | Helper pesan error. |
| `.env.example` | Template env (semua Firebase kosong + emulator + tile peta jalan & citra satelit). |
| `firebase.json` | Konfigurasi rules database & port emulator (`127.0.0.1:9000`). |
| `firebase/database.rules.json` | Aturan RTDB **development only** (root false, `features` read/write true, index `updatedAt`/`type`). |
| `docs/FIREBASE.md` | Dokumen ini. |

Perintah verifikasi cepat:

```powershell
npx vitest run src/data
npx tsc --noEmit
```
