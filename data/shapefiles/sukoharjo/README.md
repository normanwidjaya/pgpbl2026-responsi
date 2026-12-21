# Shapefile sumber — Studi Kasus Banjir Sukoharjo

Salinan file dari folder praktikum `SDA/Acara_08` (tiga layer vektor hasil pengolahan Google Earth
Engine, periode 16–28 Februari 2023). File `.shp`, `.shx`, `.dbf`, `.prj`, dan `.cpg` di sini tidak
diubah; hanya dipakai oleh `npm run data:banjir` untuk menghasilkan
`src/data/caseStudy/banjirSukoharjo.json`.

| Folder | Isi | Fitur | Koordinat |
| --- | --- | ---: | --- |
| `genangan_vektor_sukoharjo/` | Poligon genangan + atribut `penduduk`, `count`, `luas_ha`, `label` | 447 | WGS 84 / EPSG:4326 |
| `pertanian_tergenang_sukoharjo/` | Poligon bagian genangan pada lahan pertanian + `count`, `label` | 408 | WGS 84 / EPSG:4326 |
| `permukiman_tergenang_sukoharjo/` | Poligon bagian genangan pada permukiman + `count`, `label` | 63 | WGS 84 / EPSG:4326 |

Catatan:

- Layer genangan/pertanian berisi poligon multipart-esque secara visual: satu outer ring dengan lubang
  (hole) di dalamnya. Jumlah total lubang: 50 (genangan) dan 51 (pertanian).
- Nilai `label` seluruh record adalah `1`; tidak dipakai di aplikasi.
- `count` adalah jumlah piksel raster sumber. `penduduk` hanya tersedia pada layer genangan dan
  merupakan estimasi. Lihat [`docs/CONTOH_KASUS_BANJIR.md`](../../../docs/CONTOH_KASUS_BANJIR.md)
  untuk ringkasan nilai dan batasannya.
- File `.fix` (indeks QGIS) dan berkas raster `.tif` dari folder praktikum tidak disalin karena tidak
  diperlukan oleh konversi poligon.

## SHA-256 file sumber yang disalin

```text
3ad3031f5503a4404af825262ee8232cc04d4ea6683d42c5dd0a2f2a27ac9824  semua .cpg (UTF-8)
de5c1395a1ffc517ee2112b217c89595d01a7944eb65374c06547d4771b29167  semua .prj (WGS 84 / EPSG:4326)
96d17f001da4f545540ef7bf0984989bef0c37212693e31ae7fbe72b2747ea2b  genangan_vektor_sukoharjo.dbf
c478045af582682ad2f722a61b3dd52ec4b0f1a5a826a85b47bd3ee19f282457  genangan_vektor_sukoharjo.shp
f3195792bc63d3896d8c69e9976d99f69cf9260bd0d11498c48153aa245df29a  genangan_vektor_sukoharjo.shx
80d320e8ea910cce0b1d96291f5fe54bfc6fbf2f3c5975af0044122b60093134  pertanian_tergenang_sukoharjo.dbf
7d747184dadc74e6c3c846fadfe008cdb31388c7a739326c815a28fc5a8d56ed  pertanian_tergenang_sukoharjo.shp
fa05bff943d373fa227458d0e461e62a1dd162d3074e1ccad7396d6d98a4e8e5  pertanian_tergenang_sukoharjo.shx
c11b7a6e6e2b64de0bbcd194e9c6109265d53496cdbbab9cca8992d6f2c93838  permukiman_tergenang_sukoharjo.dbf
3a9bc0356f895838ab4c69e03674ba41b0ccf7fe5ea5142457a801493855becb  permukiman_tergenang_sukoharjo.shp
fb5f42daca7e3aa70abd06ba0182c90fb70e0d20cf7d3d7575b01ebe966a4dd7  permukiman_tergenang_sukoharjo.shx
```
