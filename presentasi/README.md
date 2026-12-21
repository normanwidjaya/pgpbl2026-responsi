# Presentasi Spatiora — Responsi Praktikum PGPBL

Presentasi 16:9 berisi **14 slide** untuk Norman Addie Widjaya
(NIM 24/535102/SV/24150). Isi disusun dari poster dan dokumentasi proyek
Spatiora yang ada di repositori ini.

## Berkas final

| Berkas | Kegunaan |
| --- | --- |
| [`output/Spatiora_Presentasi_Responsi_PGPBL.pptx`](output/Spatiora_Presentasi_Responsi_PGPBL.pptx) | Berkas presentasi utama; dapat disunting di PowerPoint. Catatan pembicara ada di setiap slide. |
| [`output/Spatiora_Presentasi_Responsi_PGPBL.pdf`](output/Spatiora_Presentasi_Responsi_PGPBL.pdf) | Pratinjau/cadangan 14 halaman, diekspor langsung dari PowerPoint. |

## Alur slide

1. Sampul dan identitas penyusun
2. Latar belakang: catatan lapangan dan peta digital yang terpisah
3. Tujuan dan manfaat Spatiora
4. Metode pengembangan empat tahap
5. Fitur digitasi titik, garis, dan area
6. Pengukuran panjang, keliling, dan luas
7. Tampilan responsif di ponsel, tablet, laptop
8. Basemap dan tema terang/gelap
9. Arsitektur data dan dua mode penyimpanan
10. Studi kasus Banjir Sukoharjo
11. Bukti pengujian
12. Batasan dan rencana lanjut
13. Kesimpulan
14. Penutup

## Tema visual

Warna diambil langsung dari poster: latar `#EDF5DA`, hijau hutan `#0E6B52`,
hijau tua `#0A5843`, kuning `#FFD052`, serta kartu pastel `#FFF2BE`,
`#FFD9C6`, `#D8F0DE`, `#D9F0F0`, dan `#FFE3A3`.

Tipografi memakai **Archivo Black**, **Plus Jakarta Sans**, dan **Gama Serif**
dari folder font poster. Tangkapan layar berasal dari `docs/screenshots/`.
Ilustrasi bumi, tangan, bunga, dan perbukitan dibangun ulang dari aset vektor
poster; tidak memakai gambar stok.

## Regenerasi

Jalankan dari akar repositori. Font poster perlu terpasang (atau tersedia
untuk aplikasi Office) agar hasil render sama.

```powershell
node presentasi/scripts/render_assets.mjs     # hanya jika aset vektor berubah
python presentasi/scripts/prepare_assets.py
python presentasi/scripts/build_presentation.py
```

Untuk memperbarui PDF, buka berkas PPTX di PowerPoint lalu ekspor ke PDF.
Skrip pembangun hanya menghasilkan berkas PPTX.
