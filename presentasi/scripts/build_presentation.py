#!/usr/bin/env python3
"""Bangun berkas presentasi Spatiora untuk Responsi Praktikum PGPBL.

Seluruh slide ditata manual di atas kanvas 16:9. Warna, tipografi, ilustrasi,
dan tangkapan layar mengacu pada poster Spatiora yang sudah ada di repositori.
"""

from __future__ import annotations

from pathlib import Path
from typing import Iterable

from lxml import etree
from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Inches, Pt


ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "presentasi" / "assets"
OUT = ROOT / "presentasi" / "output"
OUT.mkdir(parents=True, exist_ok=True)

# ---------------------------------------------------------------------------
# Palet poster Spatiora
# ---------------------------------------------------------------------------
BG = "EDF5DA"          # latar hijau krem
FOREST = "0E6B52"      # hijau hutan
FOREST_DEEP = "0A5843" # hijau tua untuk bidang gelap dan judul
FOREST_INK = "123E32"  # hijau sangat tua
INK = "223D33"         # tinta utama
MUTED = "3D6254"       # teks sekunder
SUN = "FFD052"         # kuning
BUTTER = "FFF2BE"      # krem kuning
PEACH = "FFD9C6"       # persik
MINT = "D8F0DE"        # mint
SKY = "D9F0F0"         # biru langit
APRICOT = "FFE3A3"     # aprikot
OCEAN = "2377A4"       # biru info
CLAY = "D96F4B"        # aksen hangat
CREAM = "FFF9E8"       # krem terang di atas hijau tua
PALE_MINT = "D8ECDD"   # teks pendukung di bidang gelap
FOOT_DARK = "A9C9B7"   # teks kecil di bidang gelap
LINE_SOFT = "BFD3BD"   # garis tipis pada latar terang

BODY = "Plus Jakarta Sans"
DISPLAY = "Archivo Black"
SERIF = "Gama-Serif"

SLIDE_W = 13.333
SLIDE_H = 7.5
MARGIN = 0.78
RIGHT = SLIDE_W - MARGIN
TOTAL_SLIDES = 14


def rgb(value: str) -> RGBColor:
    return RGBColor.from_string(value)


def new_deck() -> Presentation:
    prs = Presentation()
    prs.slide_width = Inches(SLIDE_W)
    prs.slide_height = Inches(SLIDE_H)
    return prs


def new_slide(prs: Presentation, bg: str):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    background = slide.background
    background.fill.solid()
    background.fill.fore_color.rgb = rgb(bg)
    return slide


def no_line(shape) -> None:
    shape.line.fill.background()


def add_rect(
    slide,
    x: float,
    y: float,
    w: float,
    h: float,
    fill: str,
    *,
    radius: float | None = None,
    line: str | None = None,
    line_w: float = 0.75,
    shape: MSO_SHAPE | None = None,
):
    if shape is None:
        shape = MSO_SHAPE.ROUNDED_RECTANGLE if radius is not None else MSO_SHAPE.RECTANGLE
    item = slide.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
    if radius is not None and shape == MSO_SHAPE.ROUNDED_RECTANGLE:
        item.adjustments[0] = min(0.5, radius / min(w, h))
    item.fill.solid()
    item.fill.fore_color.rgb = rgb(fill)
    if line:
        item.line.color.rgb = rgb(line)
        item.line.width = Pt(line_w)
    else:
        no_line(item)
    item.shadow.inherit = False
    # Buang effectRef bawaan tema agar bidang tetap datar seperti kartu poster.
    style = item._element.find(qn("p:style"))
    if style is not None:
        item._element.remove(style)
    item.text_frame.text = ""
    return item


def add_oval(slide, x: float, y: float, d: float, fill: str, *, line: str | None = None, line_w: float = 1.0):
    return add_rect(slide, x, y, d, d, fill, shape=MSO_SHAPE.OVAL, line=line, line_w=line_w)


def add_line(slide, x1: float, y1: float, x2: float, y2: float, color: str, width: float = 1.0):
    ln = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
    ln.line.color.rgb = rgb(color)
    ln.line.width = Pt(width)
    style = ln._element.find(qn("p:style"))
    if style is not None:
        ln._element.remove(style)
    return ln


def _style_run(run, text: str, font: str, size: float, color: str, bold: bool, italic: bool, tracking: float) -> None:
    run.text = text
    f = run.font
    f.name = font
    f.size = Pt(size)
    f.bold = bold
    f.italic = italic
    f.color.rgb = rgb(color)
    rpr = run._r.get_or_add_rPr()
    if tracking:
        rpr.set("spc", str(int(tracking * 100)))
    rpr.set("lang", "id-ID")


def add_text(
    slide,
    x: float,
    y: float,
    w: float,
    h: float,
    text: str,
    *,
    size: float = 18,
    color: str = INK,
    font: str = BODY,
    bold: bool = False,
    italic: bool = False,
    align=PP_ALIGN.LEFT,
    valign=MSO_ANCHOR.TOP,
    line: float = 1.12,
    tracking: float = 0,
    margins: tuple[float, float, float, float] = (0, 0, 0, 0),
    wrap: bool = True,
):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.clear()
    tf.word_wrap = wrap
    tf.margin_left = Inches(margins[0])
    tf.margin_right = Inches(margins[1])
    tf.margin_top = Inches(margins[2])
    tf.margin_bottom = Inches(margins[3])
    tf.vertical_anchor = valign
    lines = text.split("\n")
    for i, line_text in enumerate(lines):
        para = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        para.alignment = align
        para.line_spacing = line
        para.space_before = Pt(0)
        para.space_after = Pt(0)
        run = para.add_run()
        _style_run(run, line_text, font, size, color, bold, italic, tracking)
    return box


def add_runs(
    slide,
    x: float,
    y: float,
    w: float,
    h: float,
    runs: Iterable[tuple[str, dict]],
    *,
    align=PP_ALIGN.LEFT,
    valign=MSO_ANCHOR.TOP,
    line: float = 1.12,
):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.clear()
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = valign
    p = tf.paragraphs[0]
    p.alignment = align
    p.line_spacing = line
    p.space_before = Pt(0)
    p.space_after = Pt(0)
    for text, opts in runs:
        r = p.add_run()
        _style_run(
            r,
            text,
            opts.get("font", BODY),
            opts.get("size", 18),
            opts.get("color", INK),
            opts.get("bold", False),
            opts.get("italic", False),
            opts.get("tracking", 0),
        )
    return box


def add_bullets(
    slide,
    x: float,
    y: float,
    w: float,
    h: float,
    items: Iterable[str],
    *,
    size: float = 14.6,
    color: str = INK,
    bullet_color: str = FOREST,
    line: float = 1.18,
    after: float = 7,
    indent: float = 0.245,
):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.clear()
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = MSO_ANCHOR.TOP
    for i, item in enumerate(items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.line_spacing = line
        p.space_before = Pt(0)
        p.space_after = Pt(after)
        pPr = p._p.get_or_add_pPr()
        pPr.set("marL", str(int(Inches(indent))))
        pPr.set("indent", str(-int(Inches(indent))))
        buClr = etree.SubElement(pPr, qn("a:buClr"))
        etree.SubElement(buClr, qn("a:srgbClr")).set("val", bullet_color)
        etree.SubElement(pPr, qn("a:buSzPct")).set("val", "88000")
        etree.SubElement(pPr, qn("a:buFont")).set("typeface", "Arial")
        etree.SubElement(pPr, qn("a:buChar")).set("char", "•")
        r = p.add_run()
        _style_run(r, item, BODY, size, color, False, False, 0)
    return box


def add_pic(slide, filename: str, x: float, y: float, *, width: float | None = None, height: float | None = None, alt: str = ""):
    path = ASSETS / filename
    with Image.open(path) as im:
        iw, ih = im.size
    if width is None and height is None:
        raise ValueError("width atau height harus diisi")
    if width is None:
        width = height * iw / ih
    if height is None:
        height = width * ih / iw
    pic = slide.shapes.add_picture(str(path), Inches(x), Inches(y), Inches(width), Inches(height))
    if alt:
        pic._element.nvPicPr.cNvPr.set("descr", alt)
    return pic


def add_footer(slide, number: int, *, dark: bool = False) -> None:
    color = FOOT_DARK if dark else "557B69"
    rule = "356858" if dark else LINE_SOFT
    add_line(slide, MARGIN, 7.055, RIGHT, 7.055, rule, 0.65)
    add_text(
        slide, MARGIN, 7.115, 8.5, 0.2,
        "SPATIORA   ·   RESPONSI PRAKTIKUM PGPBL",
        size=8.3, color=color, bold=True, tracking=1.0, line=0.95,
    )
    add_text(
        slide, RIGHT - 1.2, 7.115, 1.2, 0.2, f"{number:02d} / {TOTAL_SLIDES:02d}",
        size=8.3, color=color, bold=True, tracking=0.9, align=PP_ALIGN.RIGHT, line=0.95,
    )


def add_header(slide, kicker: str, title: str, *, dark: bool = False, title_size: float = 32.0, title_y: float = 0.77) -> None:
    add_text(
        slide, MARGIN, 0.43, 11.6, 0.26, kicker.upper(),
        size=10.0, color=SUN if dark else FOREST, bold=True, tracking=1.65, line=1.0,
    )
    add_text(
        slide, MARGIN - 0.015, title_y, RIGHT - MARGIN + 0.03, 0.75, title,
        size=title_size, color=CREAM if dark else FOREST_DEEP, bold=True, line=1.0, tracking=-0.25,
    )


def add_notes(slide, text: str) -> None:
    slide.notes_slide.notes_text_frame.text = text.strip()


def add_dot(slide, x: float, y: float, d: float, color: str) -> None:
    add_oval(slide, x, y, d, color)


# ---------------------------------------------------------------------------
# 01 — Sampul
# ---------------------------------------------------------------------------
def slide_01(prs):
    s = new_slide(prs, BG)
    add_text(s, 0.80, 0.55, 6.2, 0.27, "RESPONSI PRAKTIKUM PGPBL", size=11.0, color=FOREST, bold=True, tracking=1.85)
    add_text(s, 0.74, 0.98, 6.5, 1.22, "SPATIORA", size=74, color=FOREST, font=DISPLAY, line=0.93)
    add_text(s, 0.80, 2.32, 5.3, 0.42, "Ruang kerja pemetaan lapangan", size=21.5, color=FOREST_DEEP, bold=True, tracking=-0.1)

    # Pita kecil dengan semangat yang sama seperti pita pada poster.
    add_rect(s, 0.80, 3.00, 2.72, 0.48, FOREST_DEEP, radius=0.24)
    add_oval(s, 1.03, 3.17, 0.14, SUN)
    add_text(s, 1.29, 3.075, 2.08, 0.30, "PETA YANG BEKERJA", size=10.2, color=CREAM, bold=True, tracking=1.6, valign=MSO_ANCHOR.MIDDLE)

    add_text(s, 0.80, 4.25, 4.3, 0.23, "DISUSUN OLEH", size=9.4, color=MUTED, bold=True, tracking=1.5)
    add_text(s, 0.80, 4.49, 4.3, 0.40, "Norman Addie Widjaya", size=20.0, color=FOREST_DEEP, bold=True, tracking=-0.2)
    add_text(s, 0.80, 4.96, 4.25, 0.30, "NIM 24/535102/SV/24150", size=13.0, color=INK, bold=False, tracking=0.15)
    add_text(s, 0.80, 5.34, 4.25, 0.30, "Sistem Informasi Geografis", size=12.7, color=MUTED, bold=True, tracking=0.15)

    # Kaki institusi: lambang emas di atas bidang hijau tua, seperti poster.
    add_rect(s, 0.80, 6.05, 4.34, 0.77, FOREST_DEEP, radius=0.16)
    add_pic(s, "logo-ugm-gold.png", 0.98, 6.145, height=0.58, alt="Lambang emas Universitas Gadjah Mada")
    add_text(s, 1.66, 6.135, 3.30, 0.239, "UNIVERSITAS GADJAH MADA", size=12.8, color=CREAM, font=SERIF, line=1.0, tracking=0.35)
    add_text(s, 1.66, 6.405, 3.30, 0.23, "SISTEM INFORMASI GEOGRAFIS", size=8.8, color=SUN, font=BODY, bold=True, line=1.0, tracking=0.92)

    add_pic(
        s, "hero-crop.png", 5.27, 4.22, width=7.34,
        alt="Ilustrasi dua tangan memegang bumi yang menampilkan Indonesia, diapit bunga kuning.",
    )
    add_notes(
        s,
        "Selamat pagi/siang. Saya Norman Addie Widjaya, NIM 24/535102/SV/24150. "
        "Di responsi Praktikum PGPBL ini saya mempresentasikan Spatiora, ruang kerja pemetaan lapangan yang saya bangun. "
        "Alurnya akan saya bawa dari masalah di lapangan, solusi dan fiturnya, cara kerjanya, hasil pengujian, sampai batasannya.",
    )


# ---------------------------------------------------------------------------
# 02 — Latar belakang
# ---------------------------------------------------------------------------
def slide_02(prs):
    s = new_slide(prs, BG)
    add_header(s, "Latar belakang", "Catatan di lapangan,\npeta di layar.", title_size=35.5, title_y=0.76)
    add_text(
        s, 0.80, 2.38, 5.55, 1.86,
        "Pencatatan lapangan sering terpisah dari pengolahan peta digital. "
        "Titik, garis, dan area sudah ditemukan di lapangan, tetapi belum tentu langsung "
        "menjadi objek peta yang bisa diukur dan dikelola.",
        size=18.7, color=INK, line=1.31,
    )
    add_rect(s, 0.80, 4.80, 0.075, 0.90, CLAY, radius=0.035)
    add_text(
        s, 1.07, 4.77, 5.05, 0.90,
        "Akibatnya, data perlu dipindahkan dan dihitung ulang sebelum bisa dipakai bersama.",
        size=16.0, color=FOREST_DEEP, bold=True, line=1.32,
    )

    # Kartu lapangan dan kartu digital, dipisahkan oleh celah alur.
    x, w = 6.58, 5.97
    add_rect(s, x, 1.66, w, 1.82, BUTTER, radius=0.24)
    add_text(s, x + 0.32, 1.91, w - 0.64, 0.25, "DI LAPANGAN", size=10.2, color="8A5B22", bold=True, tracking=1.35)
    add_text(s, x + 0.32, 2.23, w - 0.64, 0.45, "Catat titik, garis, dan area.", size=22.0, color=FOREST_DEEP, bold=True, tracking=-0.2)
    for i, label in enumerate(["Titik", "Garis", "Area"]):
        px = x + 0.32 + i * 1.15
        add_rect(s, px, 2.90, 1.02, 0.38, CREAM, radius=0.19)
        add_text(s, px, 2.965, 1.02, 0.24, label, size=12.0, color=FOREST_DEEP, bold=True, align=PP_ALIGN.CENTER)

    add_line(s, x + w / 2, 3.48, x + w / 2, 3.75, "6E9A87", 1.15)
    pill_w = 2.08
    add_rect(s, x + w / 2 - pill_w / 2, 3.73, pill_w, 0.46, CLAY, radius=0.23)
    add_text(s, x + w / 2 - pill_w / 2, 3.805, pill_w, 0.28, "belum satu alur", size=11.2, color=CREAM, bold=True, align=PP_ALIGN.CENTER)
    add_line(s, x + w / 2, 4.19, x + w / 2, 4.45, "6E9A87", 1.15)

    add_rect(s, x, 4.45, w, 1.77, SKY, radius=0.24)
    add_text(s, x + 0.32, 4.69, w - 0.64, 0.25, "DI PETA DIGITAL", size=10.2, color="1C6879", bold=True, tracking=1.35)
    add_text(s, x + 0.32, 5.00, w - 0.64, 0.45, "Olah, ukur, dan bagikan.", size=22.0, color=FOREST_DEEP, bold=True, tracking=-0.2)
    for i, label in enumerate(["Ukur", "Kelola", "Bagikan"]):
        px = x + 0.32 + i * 1.20
        add_rect(s, px, 5.64, 1.07, 0.38, CREAM, radius=0.19)
        add_text(s, px, 5.705, 1.07, 0.24, label, size=12.0, color="185D6B", bold=True, align=PP_ALIGN.CENTER)
    add_footer(s, 2)
    add_notes(
        s,
        "Yang melatarbelakangi Spatiora adalah pemisahan antara pencatatan lapangan dan pengolahan peta digital. "
        "Di lapangan, titik, garis, dan area sudah ditemukan. Namun supaya menjadi peta digital yang terukur, "
        "data masih harus dipindahkan dan dihitung lagi. Jarak itulah yang ingin didekatkan oleh Spatiora.",
    )


# ---------------------------------------------------------------------------
# 03 — Tujuan dan manfaat
# ---------------------------------------------------------------------------
def slide_03(prs):
    s = new_slide(prs, FOREST_DEEP)
    add_header(s, "Tujuan dan manfaat", "Peta yang bekerja,\ndi satu ruang kerja.", dark=True, title_size=40.0, title_y=1.05)
    # Judul memakai Archivo Black, seperti judul poster.
    s.shapes[-1].text_frame.paragraphs[0].runs[0].font.name = DISPLAY
    s.shapes[-1].text_frame.paragraphs[1].runs[0].font.name = DISPLAY
    s.shapes[-1].text_frame.paragraphs[0].line_spacing = 1.01
    s.shapes[-1].text_frame.paragraphs[1].line_spacing = 1.01
    add_rect(s, MARGIN, 2.72, 0.55, 0.065, SUN, radius=0.032)
    add_text(s, MARGIN, 2.98, 5.6, 0.23, "TUJUAN", size=10.0, color=SUN, bold=True, tracking=1.6)
    add_text(
        s, MARGIN, 3.28, 5.78, 1.55,
        "Menghadirkan ruang kerja mobile-first yang ringan, akurat secara spasial, "
        "dan mudah digunakan di lapangan.",
        size=18.6, color=CREAM, line=1.32,
    )

    cards = [
        (SUN, "01", "Pencatatan lebih cepat", "Titik, garis, dan area dicatat langsung di peta."),
        (PEACH, "02", "Pengukuran otomatis", "Jarak, keliling, dan luas dihitung dari koordinat."),
        (MINT, "03", "Data mudah dipakai bersama", "Tersimpan lokal atau tersinkron lewat Firebase Realtime Database."),
    ]
    x, w, h = 7.02, 5.53, 1.50
    for i, (fill, num, title, sub) in enumerate(cards):
        y = 1.27 + i * 1.72
        add_rect(s, x, y, w, h, fill, radius=0.19)
        add_text(s, x + 0.25, y + 0.20, 0.56, 0.40, num, size=20.0, color=FOREST_DEEP, font=DISPLAY, line=1.0)
        add_text(s, x + 0.93, y + 0.175, w - 1.16, 0.22, f"MANFAAT {num}", size=9.1, color=FOREST_DEEP, bold=True, tracking=1.15)
        add_text(s, x + 0.93, y + 0.425, w - 1.16, 0.34, title, size=19.0, color=FOREST_DEEP, bold=True, tracking=-0.25, line=1.0)
        add_text(s, x + 0.93, y + 0.82, w - 1.16, 0.52, sub, size=13.0, color=INK, line=1.23)
    add_footer(s, 3, dark=True)
    add_notes(
        s,
        "Spatiora adalah ruang kerja pemetaan lapangan mobile-first. Tujuannya menghadirkan alur yang ringan, "
        "akurat secara spasial, dan tetap enak dipakai di lapangan. Ada tiga manfaat praktis yang saya kejar: "
        "pencatatan lebih cepat karena objek langsung dibuat di peta, pengukuran otomatis dari koordinat, "
        "dan data yang lebih mudah dipakai bersama lewat penyimpanan lokal maupun Firebase.",
    )


# ---------------------------------------------------------------------------
# 04 — Metode
# ---------------------------------------------------------------------------
def slide_04(prs):
    s = new_slide(prs, BG)
    add_header(s, "Metode pengembangan", "Dibangun bertahap, diverifikasi berlapis.", title_size=32.0)
    add_rect(s, 0.78, 1.73, 11.77, 4.62, FOREST, radius=0.26)
    steps = [
        ("01", "Rancang alur", "Kebutuhan lapangan diterjemahkan menjadi alur mobile-first."),
        ("02", "Bangun antarmuka", "React Native Web, TypeScript strict, dan Leaflet."),
        ("03", "Integrasikan data", "FeatureRepository menghubungkan UI ke penyimpanan lokal atau Firebase RTDB."),
        ("04", "Verifikasi berlapis", "Uji unit untuk logika, E2E Playwright untuk alur, Expo Go untuk Android."),
    ]
    widths, gap = 2.52, 0.36
    x0 = 1.08
    # Garis proses tipis di belakang nomor.
    add_line(s, x0 + 0.275, 2.33, x0 + 3 * (widths + gap) + 0.275, 2.33, "4D9A85", 1.3)
    for i, (num, title, body) in enumerate(steps):
        x = x0 + i * (widths + gap)
        add_oval(s, x, 2.05, 0.57, SUN)
        add_text(s, x, 2.185, 0.57, 0.28, num, size=13.0, color=FOREST_DEEP, font=DISPLAY, align=PP_ALIGN.CENTER, line=1.0)
        add_text(s, x, 2.83, widths, 0.40, title, size=19.2, color=CREAM, bold=True, tracking=-0.25)
        add_text(s, x, 3.31, widths, 1.62, body, size=14.4, color=PALE_MINT, line=1.37)
        if i < len(steps) - 1:
            add_line(s, x + widths + gap / 2, 2.10, x + widths + gap / 2, 5.20, "2B806A", 0.75)
    add_line(s, 1.08, 5.53, 12.25, 5.53, "3E8C78", 0.8)
    add_text(
        s, 1.08, 5.72, 11.17, 0.34,
        "Satu alur kerja: gambar di peta, ukur, kelola, lalu simpan.",
        size=14.3, color=SUN, bold=True, tracking=0.05,
    )
    add_footer(s, 4)
    add_notes(
        s,
        "Spatiora dibangun dalam empat langkah. Pertama, kebutuhan lapangan dirancang menjadi alur mobile-first. "
        "Kedua, antarmuka dibangun dengan React Native Web, TypeScript strict, dan Leaflet. "
        "Ketiga, data dihubungkan lewat FeatureRepository agar bisa memakai penyimpanan lokal atau Firebase. "
        "Terakhir, saya memverifikasi logika lewat uji unit, alur pengguna lewat Playwright, dan pembukaan di Expo Go Android. "
        "Pembagian ini membuat masalah bisa ditelusuri per lapisan.",
    )


# ---------------------------------------------------------------------------
# 05 — Fitur: digitasi tiga geometri
# ---------------------------------------------------------------------------
def slide_05(prs):
    s = new_slide(prs, BG)
    add_header(s, "Fitur 1 · Digitasi tiga geometri", "Mulai dari ketukan di peta.", title_size=32.0)
    add_text(
        s, 0.80, 1.53, 7.95, 0.45,
        "Pilih bentuk, tandai di peta, lalu simpan sebagai objek.",
        size=17.0, color=INK, line=1.2,
    )
    rows = [
        ("Titik", "Tandai satu lokasi sebagai titik.", BUTTER, "icon-point.png"),
        ("Garis", "Hubungkan minimal dua titik untuk merekam rute atau batas linear.", MINT, "icon-line.png"),
        ("Area", "Tutup minimal tiga sudut untuk membentuk poligon.", SKY, "icon-polygon.png"),
    ]
    x, w, h = 0.78, 8.34, 1.05
    for i, (title, body, fill, icon) in enumerate(rows):
        y = 2.19 + i * 1.19
        add_rect(s, x, y, w, h, fill, radius=0.16)
        add_pic(s, icon, x + 0.23, y + 0.19, width=0.66, alt=f"Ikon geometri {title.lower()}")
        add_text(s, x + 1.09, y + 0.155, 6.85, 0.36, title, size=20.0, color=FOREST_DEEP, bold=True, tracking=-0.2)
        add_text(s, x + 1.09, y + 0.57, 6.85, 0.33, body, size=14.4, color=INK, line=1.1)
    add_dot(s, 0.84, 5.99, 0.13, CLAY)
    add_text(
        s, 1.08, 5.90, 8.02, 0.5,
        "Setelah tersimpan: ubah nama, keterangan, warna, fokuskan, atau hapus.",
        size=14.2, color=FOREST_DEEP, bold=True, line=1.2,
    )
    add_rect(s, 9.56, 0.93, 3.20, 5.87, FOREST_INK, radius=0.25)
    add_pic(
        s, "mobile-drawing.png", 9.905, 1.075, width=2.51,
        alt="Tangkapan layar ponsel Spatiora saat menggambar area dengan tiga titik di peta Yogyakarta.",
    )
    add_text(s, 9.72, 6.515, 2.88, 0.22, "Tangkapan layar ponsel · data demo", size=8.8, color=PALE_MINT, bold=False, align=PP_ALIGN.CENTER, tracking=0.15)
    add_footer(s, 5)
    add_notes(
        s,
        "Slide ini menunjukkan mode menggambar area di ponsel. Pengguna memilih bentuknya, lalu mengetuk peta untuk menambah sudut. "
        "Di tangkapan layar, area biru sudah punya tiga titik dan indikator di bawah menyatakan siap disimpan. "
        "Tersedia undo dan batal sebelum menyimpan. Titik cukup satu ketukan, garis minimal dua titik, area minimal tiga sudut. "
        "Setelah tersimpan, objek bisa diberi nama dan keterangan, diubah warnanya, difokuskan, atau dihapus dengan konfirmasi.",
    )


# ---------------------------------------------------------------------------
# 06 — Fitur: pengukuran geodesik
# ---------------------------------------------------------------------------
def slide_06(prs):
    s = new_slide(prs, BG)
    add_header(s, "Fitur 2 · Pengukuran geodesik", "Ukurannya dihitung, bukan dikira-kira.", title_size=31.0)
    add_text(
        s, 0.80, 1.55, 6.75, 0.72,
        "Koordinat WGS 84 menjadi dasar perhitungan. Panjang, keliling, dan luas tidak dihitung manual.",
        size=17.0, color=INK, line=1.26,
    )
    measures = [
        (CLAY, "Panjang garis", "Jarak antartitik dijumlahkan memakai formula haversine."),
        (OCEAN, "Keliling area", "Total panjang semua sisi poligon."),
        (FOREST, "Luas area", "Dihitung dengan spherical excess dari koordinat; tampil dalam m², ha, atau km²."),
    ]
    for i, (color, title, body) in enumerate(measures):
        y = 2.57 + i * 1.17
        add_dot(s, 0.84, y + 0.175, 0.17, color)
        add_text(s, 1.15, y + 0.075, 6.20, 0.35, title, size=19.5, color=FOREST_DEEP, bold=True, tracking=-0.2)
        add_text(s, 1.15, y + 0.49, 6.18, 0.56, body, size=14.9, color=INK, line=1.25)
    add_dot(s, 0.84, 6.205, 0.125, FOREST)
    add_text(
        s, 1.08, 6.11, 6.45, 0.54,
        "Ukuran tampil otomatis di detail objek, bersama jumlah titik dan koordinatnya.",
        size=14.0, color=FOREST_DEEP, bold=True, line=1.2,
    )

    add_rect(s, 8.83, 1.21, 3.93, 5.51, APRICOT, radius=0.27)
    add_pic(
        s, "detail-panel.png", 9.11, 1.47, width=3.37,
        alt="Panel detail objek Area Parkir Timur yang menampilkan luas 21,08 ha, keliling 1,78 km, lima titik, koordinat, warna, fokus, dan hapus.",
    )
    add_text(s, 9.06, 6.35, 3.47, 0.24, "Contoh data demo · Area Parkir Timur", size=9.3, color=FOREST_DEEP, bold=True, align=PP_ALIGN.CENTER, tracking=0.08)
    add_footer(s, 6)
    add_notes(
        s,
        "Begitu objek tersimpan, ukurannya langsung tersedia. Panel di kanan adalah contoh data demo Area Parkir Timur: "
        "luas 21,08 hektare, keliling 1,78 kilometer, dengan lima titik. Panjang garis dihitung dari jarak antartitik memakai haversine. "
        "Keliling area adalah jumlah panjang semua sisinya, sedangkan luas dihitung dengan spherical excess. "
        "Jadi hasilnya berasal dari koordinat, bukan sekadar perkiraan visual di peta.",
    )


# ---------------------------------------------------------------------------
# 07 — Responsif
# ---------------------------------------------------------------------------
def slide_07(prs):
    s = new_slide(prs, BG)
    add_header(s, "Tampilan · Responsif", "Satu ruang kerja, tiga ukuran layar.", title_size=32.0)
    add_text(
        s, 0.80, 1.51, 11.5, 0.36,
        "Ponsel menjadi desain utama. Tata letak lalu melebar mengikuti ruang yang tersedia.",
        size=17.0, color=INK, line=1.2,
    )
    # Tinggi sama, lebar mengikuti rasio tangkapan layar asli.
    top, height = 2.075, 4.01
    shots = [
        ("mobile-workspace.png", 780, 1688, "Ponsel", "Peta + bottom sheet"),
        ("tablet-workspace.png", 1230, 1770, "Tablet", "Tata letak lebih lapang"),
        ("laptop-workspace.png", 1440, 900, "Laptop", "Sidebar tetap, mouse & keyboard"),
    ]
    widths = [height * w / h for _, w, h, _, _ in shots]
    gap = (RIGHT - MARGIN - sum(widths)) / (len(shots) - 1)
    x = MARGIN
    for (filename, _, _, name, desc), w in zip(shots, widths):
        add_pic(s, filename, x, top, width=w, height=height, alt=f"Tangkapan layar Spatiora pada {name.lower()} dengan data demo.")
        add_text(s, x, 6.19, w, 0.31, name, size=15.4, color=FOREST_DEEP, bold=True, tracking=-0.05)
        add_text(s, x, 6.515, w + 0.03, 0.35, desc, size=11.15, color=INK, line=1.1)
        x += w + gap
    add_footer(s, 7)
    add_notes(
        s,
        "Dari kiri ke kanan: ponsel, tablet, dan laptop. Ponsel adalah desain utama dengan peta penuh dan bottom sheet untuk daftar serta detail. "
        "Di tablet ruangnya lebih lapang, sedangkan di laptop sidebar tetap di kiri dan peta mengisi sisi kanan. "
        "Bukan hanya ukurannya yang berubah: di laptop ada hover dan pintasan keyboard, sementara target sentuh di ponsel dan tablet tetap besar.",
    )


# ---------------------------------------------------------------------------
# 08 — Peta dan tema
# ---------------------------------------------------------------------------
def slide_08(prs):
    s = new_slide(prs, FOREST_INK)
    add_header(s, "Tampilan · Peta dan tema", "Peta dan tema mengikuti kebutuhan.", dark=True, title_size=32.0)
    add_text(
        s, 0.80, 1.56, 6.28, 0.72,
        "Ganti basemap atau suasana antarmuka tanpa kehilangan objek, kamera, draf, atau seleksi.",
        size=17.3, color=PALE_MINT, line=1.29,
    )
    add_text(s, 0.80, 2.63, 3.2, 0.25, "JENIS PETA", size=10.0, color=SUN, bold=True, tracking=1.55)
    # Dua pilihan basemap; yang terisi adalah yang tampil di layar kanan.
    add_rect(s, 0.80, 2.97, 2.92, 0.55, FOREST, radius=0.275, line="77AE9C", line_w=0.8)
    add_text(s, 0.80, 3.105, 2.92, 0.26, "Peta jalan · OpenStreetMap", size=12.7, color=CREAM, bold=True, align=PP_ALIGN.CENTER)
    add_rect(s, 3.84, 2.97, 3.03, 0.55, SUN, radius=0.275)
    add_text(s, 3.84, 3.105, 3.03, 0.26, "Citra satelit · Esri", size=12.7, color=FOREST_DEEP, bold=True, align=PP_ALIGN.CENTER)

    add_text(s, 0.80, 3.79, 3.4, 0.25, "TEMA ANTARMUKA", size=10.0, color=SUN, bold=True, tracking=1.55)
    add_rect(s, 0.80, 4.12, 1.63, 0.55, FOREST, radius=0.275, line="77AE9C", line_w=0.8)
    add_text(s, 0.80, 4.255, 1.63, 0.26, "Terang", size=12.7, color=CREAM, bold=True, align=PP_ALIGN.CENTER)
    add_rect(s, 2.55, 4.12, 1.63, 0.55, SUN, radius=0.275)
    add_text(s, 2.55, 4.255, 1.63, 0.26, "Gelap", size=12.7, color=FOREST_DEEP, bold=True, align=PP_ALIGN.CENTER)
    add_text(
        s, 4.46, 4.02, 2.60, 0.78,
        "Pilihan tersimpan otomatis. Sebelum memilih, tema mengikuti preferensi sistem.",
        size=12.6, color=PALE_MINT, line=1.25,
    )
    add_rect(s, 0.80, 5.33, 6.08, 0.98, FOREST, radius=0.18)
    add_text(s, 1.06, 5.495, 5.62, 0.26, "YANG TETAP SAMA", size=9.5, color=SUN, bold=True, tracking=1.3)
    add_text(
        s, 1.06, 5.765, 5.62, 0.34,
        "Objek, kamera, draf, seleksi, dan geometri contoh.",
        size=14.4, color=CREAM, bold=True, line=1.1,
    )

    add_rect(s, 9.45, 0.93, 3.38, 5.96, BG, radius=0.29)
    add_pic(
        s, "mobile-dark-satellite.png", 9.862, 1.08, width=2.55,
        alt="Tangkapan layar ponsel mode gelap dengan citra satelit Esri; objek titik, garis, dan area tetap tampak di atas citra.",
    )
    add_text(s, 9.62, 6.615, 3.04, 0.22, "Mode gelap + citra satelit Esri · data demo", size=8.5, color=FOREST_DEEP, bold=True, align=PP_ALIGN.CENTER, tracking=0.02)
    add_footer(s, 8, dark=True)
    add_notes(
        s,
        "Di sini saya menampilkan mode gelap dengan citra satelit Esri. Ada dua pilihan yang independen: jenis peta jalan atau satelit, "
        "lalu tema antarmuka terang atau gelap. Saat basemap ditukar, yang berganti hanya lapisan tile; kamera, objek, draf, dan seleksi tetap. "
        "Pilihan tema dan basemap disimpan di perangkat. Sebelum pengguna memilih, tema awal mengikuti preferensi sistem. "
        "Pada mode gelap, warna objek juga disesuaikan agar tetap terbaca.",
    )


# ---------------------------------------------------------------------------
# 09 — Arsitektur dan penyimpanan
# ---------------------------------------------------------------------------
def slide_09(prs):
    s = new_slide(prs, BG)
    add_header(s, "Arsitektur · Penyimpanan data", "Satu pintu data, dua pilihan penyimpanan.", title_size=31.0)

    # Diagram alur data.
    cx = 3.44
    add_rect(s, 1.32, 1.70, 4.24, 0.66, BUTTER, radius=0.18)
    add_text(s, 1.32, 1.865, 4.24, 0.30, "UI · React Native Web", size=15.2, color=FOREST_DEEP, bold=True, align=PP_ALIGN.CENTER)
    add_rect(s, cx - 0.105, 2.405, 0.21, 0.215, FOREST, shape=MSO_SHAPE.DOWN_ARROW)
    add_rect(s, 1.32, 2.66, 4.24, 0.66, SKY, radius=0.18)
    add_text(s, 1.32, 2.825, 4.24, 0.30, "useFeatureStore", size=15.6, color=FOREST_DEEP, bold=True, align=PP_ALIGN.CENTER)
    add_rect(s, cx - 0.105, 3.355, 0.21, 0.215, FOREST, shape=MSO_SHAPE.DOWN_ARROW)
    add_rect(s, 1.31, 3.605, 4.26, 0.77, FOREST, radius=0.18)
    add_text(s, 1.31, 3.795, 4.26, 0.33, "FeatureRepository", size=16.3, color=CREAM, bold=True, align=PP_ALIGN.CENTER)

    # Percabangan ke dua implementasi repositori.
    junction_y = 4.70
    add_line(s, cx, 4.375, cx, junction_y, FOREST, 1.7)
    add_line(s, 2.07, junction_y, 4.83, junction_y, FOREST, 1.7)
    add_line(s, 2.07, junction_y, 2.07, 4.935, FOREST, 1.7)
    add_line(s, 4.83, junction_y, 4.83, 4.935, FOREST, 1.7)
    add_oval(s, cx - 0.052, junction_y - 0.052, 0.104, FOREST)
    add_rect(s, 0.78, 4.935, 2.58, 1.48, PEACH, radius=0.19)
    add_text(s, 0.96, 5.125, 2.22, 0.33, "Penyimpanan lokal", size=16.6, color=FOREST_DEEP, bold=True, align=PP_ALIGN.CENTER, tracking=-0.2)
    add_text(s, 0.96, 5.545, 2.22, 0.25, "LocalFeatureRepository", size=10.7, color=INK, align=PP_ALIGN.CENTER)
    add_text(s, 0.96, 5.865, 2.22, 0.25, "localStorage / AsyncStorage", size=10.7, color=INK, align=PP_ALIGN.CENTER)
    add_rect(s, 3.54, 4.935, 2.58, 1.48, MINT, radius=0.19)
    add_text(s, 3.72, 5.125, 2.22, 0.33, "Firebase RTDB", size=16.6, color=FOREST_DEEP, bold=True, align=PP_ALIGN.CENTER, tracking=-0.2)
    add_text(s, 3.72, 5.545, 2.22, 0.25, "FirebaseFeatureRepository", size=10.7, color=INK, align=PP_ALIGN.CENTER)
    add_text(s, 3.72, 5.865, 2.22, 0.25, "features/{id} · real-time", size=10.7, color=INK, align=PP_ALIGN.CENTER)

    # Penjelasan mode penyimpanan.
    rx, rw = 6.72, 5.83
    add_text(s, rx, 1.745, rw, 0.36, "UI tidak perlu tahu datanya disimpan di mana.", size=17.0, color=FOREST_DEEP, bold=True, tracking=-0.15)
    add_rect(s, rx, 2.29, rw, 1.53, PEACH, radius=0.20)
    add_text(s, rx + 0.27, 2.48, rw - 0.54, 0.23, "MODE LOKAL · DEFAULT", size=9.5, color="8C4A20", bold=True, tracking=1.25)
    add_text(s, rx + 0.27, 2.76, rw - 0.54, 0.31, "Untuk mencoba tanpa Firebase.", size=17.2, color=FOREST_DEEP, bold=True, tracking=-0.2)
    add_text(
        s, rx + 0.27, 3.19, rw - 0.54, 0.52,
        "Saat .env kosong, draf objek disimpan di localStorage browser. Firebase tidak diinisialisasi.",
        size=13.1, color=INK, line=1.25,
    )
    add_rect(s, rx, 4.00, rw, 2.08, MINT, radius=0.20)
    add_text(s, rx + 0.27, 4.19, rw - 0.54, 0.23, "MODE FIREBASE · REALTIME", size=9.5, color=FOREST, bold=True, tracking=1.25)
    add_text(s, rx + 0.27, 4.47, rw - 0.54, 0.31, "Untuk sinkronisasi antarklien.", size=17.2, color=FOREST_DEEP, bold=True, tracking=-0.2)
    add_text(
        s, rx + 0.27, 4.90, rw - 0.54, 0.85,
        "Saat database URL diisi, objek ditulis ke features/{id} di Realtime Database. Perubahan dari klien lain masuk lewat onValue.",
        size=13.1, color=INK, line=1.27,
    )
    add_text(s, rx, 6.25, rw, 0.28, "Status koneksi ditampilkan apa adanya: belum terhubung, tersambung, atau tidak terhubung.", size=11.4, color=MUTED, bold=True, line=1.15)
    add_footer(s, 9)
    add_notes(
        s,
        "Dari sisi arsitektur, UI tidak memanggil Firebase atau localStorage secara langsung. Semua lewat useFeatureStore dan kontrak FeatureRepository. "
        "Ada dua implementasi. LocalFeatureRepository menyimpan draf di browser dan dipakai saat .env kosong. "
        "FirebaseFeatureRepository menulis ke features/{id} di Realtime Database ketika URL database diisi; perubahan dari klien lain masuk lewat onValue. "
        "Karena itu backend bisa diganti tanpa membongkar antarmuka. Status penyimpanan juga ditampilkan apa adanya lewat badge, termasuk saat gagal.",
    )


# ---------------------------------------------------------------------------
# 10 — Studi kasus Banjir Sukoharjo
# ---------------------------------------------------------------------------
def slide_10(prs):
    s = new_slide(prs, BG)
    add_header(s, "Studi kasus · Banjir Sukoharjo", "Banjir Sukoharjo, dibaca lewat tiga layer.", title_size=32.0)
    add_text(
        s, 0.80, 1.535, 4.22, 0.84,
        "Tiga layer baca-saja dari shapefile Praktikum SDA Acara 08. "
        "Data Sentinel-1 periode 16–28 Februari 2023.",
        size=14.1, color=INK, line=1.28,
    )
    # Tabel ringkas tiga layer.
    tx, ty, tw, th = 0.78, 2.47, 4.26, 1.98
    add_rect(s, tx, ty, tw, th, CREAM, radius=0.19)
    add_text(s, tx + 0.44, ty + 0.15, 1.85, 0.23, "LAYER", size=8.7, color=MUTED, bold=True, tracking=1.0)
    add_text(s, tx + 2.18, ty + 0.15, 0.82, 0.23, "POLIGON", size=8.5, color=MUTED, bold=True, tracking=0.65, align=PP_ALIGN.RIGHT)
    add_text(s, tx + 3.08, ty + 0.15, 0.98, 0.23, "LUAS", size=8.7, color=MUTED, bold=True, tracking=1.0, align=PP_ALIGN.RIGHT)
    add_line(s, tx + 0.19, ty + 0.45, tx + tw - 0.19, ty + 0.45, LINE_SOFT, 0.75)
    table_rows = [
        (OCEAN, "Genangan banjir", "447", "436,23 ha"),
        ("349965", "Pertanian tergenang", "408", "430,84 ha"),
        (CLAY, "Permukiman tergenang", "63", "3,23 ha"),
    ]
    for i, (color, name, count, area) in enumerate(table_rows):
        yy = ty + 0.59 + i * 0.445
        add_dot(s, tx + 0.22, yy + 0.09, 0.115, color)
        add_text(s, tx + 0.44, yy, 2.26, 0.30, name, size=12.95, color=INK, bold=True, tracking=-0.08)
        add_text(s, tx + 2.32, yy, 0.68, 0.30, count, size=13.1, color=FOREST_DEEP, bold=True, align=PP_ALIGN.RIGHT)
        add_text(s, tx + 3.08, yy, 0.98, 0.30, area, size=13.1, color=FOREST_DEEP, bold=True, align=PP_ALIGN.RIGHT)

    add_rect(s, tx, 4.60, tw, 1.48, BUTTER, radius=0.19)
    add_text(
        s, tx + 0.24, 4.77, tw - 0.48, 0.31,
        "Luasnya tidak boleh dijumlahkan.",
        size=15.0, color=FOREST_DEEP, bold=True, tracking=-0.15,
    )
    add_text(
        s, tx + 0.24, 5.16, tw - 0.48, 0.78,
        "Pertanian dan permukiman adalah irisan genangan. Total 918 poligon; estimasi penduduk terdampak 427 jiwa.",
        size=12.5, color=INK, line=1.27,
    )
    add_text(
        s, tx, 6.20, tw, 0.46,
        "Angka penduduk adalah estimasi atribut GHSL, bukan pendataan langsung. Mode ini bukan peringatan dini.",
        size=10.2, color=MUTED, line=1.23,
    )

    add_pic(
        s, "laptop-case-study.png", 5.35, 1.76, width=7.17,
        alt="Tangkapan layar laptop mode Contoh kasus: ringkasan luas dan tiga layer Banjir Sukoharjo di panel kiri, sebaran genangan biru pada peta di kanan.",
    )
    add_text(
        s, 5.38, 6.315, 7.11, 0.24,
        "Tangkapan layar laptop · mode Contoh kasus dengan data studi kasus",
        size=9.3, color=MUTED, align=PP_ALIGN.CENTER, tracking=0.08,
    )
    add_footer(s, 10)
    add_notes(
        s,
        "Sebagai studi kasus, Spatiora membundel tiga shapefile hasil Praktikum SDA Acara 08 sebagai layer baca-saja. "
        "Datanya berasal dari Sentinel-1 untuk periode 16 sampai 28 Februari 2023. Ada 447 poligon genangan seluas 436,23 hektare, "
        "408 poligon pertanian tergenang seluas 430,84 hektare, dan 63 poligon permukiman tergenang seluas 3,23 hektare. "
        "Penting: pertanian dan permukiman adalah irisan dari genangan, jadi luasnya tidak boleh dijumlahkan. Total poligonnya 918. "
        "Estimasi penduduk terdampak sekitar 427 jiwa berasal dari atribut GHSL dan belum divalidasi lapangan. "
        "Mode ini untuk eksplorasi, bukan peringatan dini atau pengganti peta resmi.",
    )


# ---------------------------------------------------------------------------
# 11 — Verifikasi
# ---------------------------------------------------------------------------
def slide_11(prs):
    s = new_slide(prs, BG)
    add_header(s, "Verifikasi · Bukti uji", "Diuji pada build produksi, bukan sekadar mock.", title_size=32.0)
    metrics = [
        (SUN, "TYPESCRIPT STRICT", "0", "error", "Di seluruh src/ dan konfigurasi."),
        ("64B66E", "UJI UNIT", "191", "lulus · 2 dilewati", "Logika geometri, data, tema, studi kasus."),
        (OCEAN, "E2E PLAYWRIGHT", "28", "lulus · 2 dilewati", "Alur pengguna di ponsel, tablet, laptop."),
        (CLAY, "FIREBASE EMULATOR", "1", "lulus · dua klien", "Tulis, ubah, hapus, dan sinkronisasi realtime."),
    ]
    w = 2.74
    gap = (RIGHT - MARGIN - 4 * w) / 3
    for i, (color, label, value, status, detail) in enumerate(metrics):
        x = MARGIN + i * (w + gap)
        add_rect(s, x, 1.80, 0.58, 0.09, color, radius=0.045)
        add_text(s, x, 2.00, w, 0.24, label, size=9.6, color=MUTED, bold=True, tracking=1.12)
        add_text(s, x - 0.025, 2.26, w, 0.89, value, size=50, color=FOREST_DEEP, font=DISPLAY, line=0.97)
        add_text(s, x, 3.24, w, 0.32, status, size=16.4, color=FOREST_DEEP, bold=True, tracking=-0.15)
        add_text(s, x, 3.66, w - 0.10, 0.52, detail, size=12.15, color=MUTED, line=1.22)
        if i < 3:
            add_line(s, x + w + gap / 2, 1.94, x + w + gap / 2, 4.19, LINE_SOFT, 0.75)
    add_rect(s, 0.78, 4.48, 11.77, 1.66, FOREST, radius=0.20)
    add_text(s, 1.06, 4.655, 10.9, 0.23, "VERIFIKASI TAMBAHAN", size=9.4, color=SUN, bold=True, tracking=1.3)
    add_text(s, 1.06, 4.94, 5.0, 0.30, "Live di Firebase asli", size=15.8, color=CREAM, bold=True, tracking=-0.1)
    add_text(
        s, 1.06, 5.32, 5.0, 0.60,
        "Satu titik dibuat lewat UI, tercatat di features/{id}, lalu dihapus. Data uji dibersihkan.",
        size=12.8, color=PALE_MINT, line=1.24,
    )
    add_line(s, 6.24, 4.93, 6.24, 5.84, "3B8B75", 0.75)
    add_text(s, 6.52, 4.94, 5.6, 0.30, "Expo Go Android", size=15.8, color=CREAM, bold=True, tracking=-0.1)
    add_text(
        s, 6.52, 5.32, 5.67, 0.60,
        "Boot lewat DOM component di emulator Android 16. Firebase tersambung; tema gelap tetap tersimpan setelah restart.",
        size=12.8, color=PALE_MINT, line=1.24,
    )
    add_text(
        s, 0.80, 6.29, 11.72, 0.54,
        "Catatan: E2E dijalankan di Chrome pada build produksi. Dua uji unit dan dua uji E2E dilewati karena cakupan khusus. "
        "Sinkronisasi dua klien diuji dengan RTDB Emulator; Expo Go di emulator Android 16; iOS belum diuji.",
        size=9.9, color=MUTED, line=1.25,
    )
    add_footer(s, 11)
    add_notes(
        s,
        "Verifikasi saya lakukan pada build produksi. TypeScript strict menghasilkan nol error. Uji unit mencatat 191 lulus dan dua dilewati, "
        "yaitu integrasi emulator yang diaktifkan terpisah. E2E Playwright mencatat 28 lulus dan dua dilewati karena tes pintasan keyboard memang khusus laptop. "
        "Uji Firebase dengan dua klien terhadap RTDB Emulator lulus. Ada juga verifikasi live pada database asli dan pencobaan Expo Go di emulator Android 16. "
        "Dua hal yang belum: perangkat fisik dan iOS.",
    )


# ---------------------------------------------------------------------------
# 12 — Batasan dan arah pengembangan
# ---------------------------------------------------------------------------
def slide_12(prs):
    s = new_slide(prs, BUTTER)
    add_header(s, "Catatan jujur · Batasan", "Sudah bekerja, tetapi belum untuk semuanya.", title_size=32.0)
    add_text(
        s, 0.80, 1.52, 11.6, 0.35,
        "Cakupan yang sudah tersedia dan hal-hal yang masih terbuka untuk dikembangkan.",
        size=16.5, color=INK, line=1.2,
    )
    card_w, top, card_h = 5.78, 2.04, 3.77
    # Kolom kiri: yang sudah ada.
    lx = MARGIN
    add_rect(s, lx, top, card_w, card_h, MINT, radius=0.23)
    add_text(s, lx + 0.34, top + 0.235, card_w - 0.68, 0.37, "Sudah bisa dipakai", size=20.0, color=FOREST_DEEP, bold=True, tracking=-0.2)
    add_bullets(
        s, lx + 0.32, top + 0.83, card_w - 0.54, card_h - 0.98,
        [
            "Digitasi titik, garis, area; ukuran dihitung otomatis.",
            "Ubah nama, keterangan, warna; fokuskan atau hapus objek.",
            "Penyimpanan lokal atau Firebase realtime.",
            "Studi kasus banjir baca-saja, tema, dan basemap.",
            "Dibuka lewat Expo Go Android; tersedia sebagai PWA.",
        ],
        size=14.1, color=INK, bullet_color=FOREST, line=1.16, after=7.2, indent=0.24,
    )
    # Kolom kanan: yang belum.
    rx = 6.77
    add_rect(s, rx, top, card_w, card_h, PEACH, radius=0.23)
    add_text(s, rx + 0.34, top + 0.235, card_w - 0.68, 0.37, "Belum atau masih terbatas", size=20.0, color=FOREST_DEEP, bold=True, tracking=-0.2)
    add_bullets(
        s, rx + 0.32, top + 0.83, card_w - 0.54, card_h - 0.98,
        [
            "Belum ada autentikasi, peran pengguna, atau multi-workspace.",
            "Aturan RTDB masih terbuka; draf lokal belum terenkripsi.",
            "Belum ada impor/ekspor umum, offline penuh, atau build native mandiri.",
            "iOS belum diuji di perangkat nyata; ponsel diuji lewat emulator.",
            "Data banjir: estimasi penginderaan jauh, bukan peringatan dini.",
        ],
        size=12.9, color=INK, bullet_color="A34C2D", line=1.15, after=6.0, indent=0.235,
    )
    add_rect(s, 0.78, 6.01, 11.77, 0.70, FOREST_DEEP, radius=0.18)
    add_text(s, 1.06, 6.245, 1.70, 0.23, "RENCANA LANJUT", size=9.2, color=SUN, bold=True, tracking=1.25)
    add_text(
        s, 2.82, 6.12, 9.48, 0.48,
        "Autentikasi & aturan pengguna   →   impor/ekspor data spasial   →   dukungan offline & build native",
        size=13.15, color=CREAM, bold=True, align=PP_ALIGN.LEFT, line=1.2,
    )
    add_footer(s, 12)
    add_notes(
        s,
        "Saya juga perlu menyampaikan batasannya. Fitur inti sudah berjalan, tetapi Spatiora belum punya autentikasi, peran pengguna, dan multi-workspace. "
        "Aturan Realtime Database yang aktif masih aturan pengembangan, jadi database ini belum aman untuk data sensitif. Draf lokal juga belum terenkripsi. "
        "Belum ada impor atau ekspor umum, mode offline penuh, maupun build APK/IPA mandiri. Pengujian ponsel masih memakai emulator atau viewport, dan iOS belum diuji. "
        "Untuk data banjir, angka terdampak adalah estimasi penginderaan jauh. Langkah berikutnya adalah autentikasi dan aturan berbasis pengguna, impor/ekspor spasial, lalu offline dan build native.",
    )


# ---------------------------------------------------------------------------
# 13 — Kesimpulan
# ---------------------------------------------------------------------------
def slide_13(prs):
    s = new_slide(prs, FOREST_DEEP)
    add_header(s, "Kesimpulan", "Peta yang bekerja,\ndari lapangan sampai data.", dark=True, title_size=38.0, title_y=1.04)
    # Judul memakai Archivo Black, seperti judul poster.
    header_title = s.shapes[-1]
    for p in header_title.text_frame.paragraphs:
        for r in p.runs:
            r.font.name = DISPLAY
            r.font.size = Pt(38)
        p.line_spacing = 1.01
    add_text(
        s, 0.80, 2.69, 8.18, 0.98,
        "Spatiora menyatukan digitasi, pengukuran, pengelolaan, dan sinkronisasi data spasial "
        "dalam satu alur mobile-first yang ringan dan modular.",
        size=18.3, color=CREAM, line=1.32,
    )
    points = [
        (SUN, "Catat & ukur", "Titik, garis, dan area menjadi objek terukur, bukan catatan yang terpisah dari peta."),
        (PEACH, "Kelola & simpan", "Mode lokal untuk mencoba; Firebase untuk sinkronisasi real-time antarklien."),
        (MINT, "Uji & batasi", "Verifikasi berlapis menunjukkan yang sudah berjalan, sekaligus batas yang perlu dilanjutkan."),
    ]
    x0, colw, gap = 0.80, 2.58, 0.26
    for i, (color, title, body) in enumerate(points):
        x = x0 + i * (colw + gap)
        add_rect(s, x, 4.08+0.30, 0.52, 0.07, color, radius=0.035)
        add_text(s, x, 4.29+0.30, colw, 0.32, title, size=17.0, color=CREAM, bold=True, tracking=-0.1)
        add_text(s, x, 4.76+0.30, colw, 1.20, body, size=13.2, color=PALE_MINT, line=1.30)
    # Bumi sebagai penanda penutup, memakai ilustrasi poster.
    add_oval(s, 9.80, 3.23, 3.02, FOREST)
    add_pic(s, "globe-crop.png", 9.91, 3.34, width=2.80, alt="Ilustrasi bola bumi berpusat di Indonesia, dari poster Spatiora.")
    add_dot(s, 9.71, 3.45, 0.10, SUN)
    add_dot(s, 12.52, 4.52, 0.14, SUN)
    add_dot(s, 12.03, 3.03, 0.075, PEACH)
    add_footer(s, 13, dark=True)
    add_notes(
        s,
        "Kalau saya tarik menjadi tiga hal: pertama, Spatiora mempertemukan pencatatan dan pengukuran dalam objek peta yang sama. "
        "Kedua, pengelolaan dan penyimpanan dibuat cukup fleksibel untuk kebutuhan lokal maupun bersama. "
        "Ketiga, pengujian dan catatan batasan membuat saya tahu apa yang sudah bisa diandalkan dan apa yang belum. "
        "Itulah wujud peta yang bekerja menurut saya: bukan yang paling banyak fiturnya, tetapi yang alurnya jelas dan batasnya jujur.",
    )


# ---------------------------------------------------------------------------
# 14 — Penutup
# ---------------------------------------------------------------------------
def slide_14(prs):
    s = new_slide(prs, BG)
    # Ilustrasi dibuat full-bleed agar potongan daun dan perbukitan jatuh di
    # tepi kanvas, tidak tampak sebagai bidang persegi di tengah slide.
    add_pic(
        s, "hero-full-crop.png", 0, SLIDE_H - 13.333 * 960 / 1685, width=13.333,
        alt="Ilustrasi penuh poster Spatiora: dua tangan memegang bumi, bunga kuning, perbukitan, dan dedaunan.",
    )
    add_text(
        s, 0.80, 0.43, 11.73, 0.25, "UNIVERSITAS GADJAH MADA  ·  SISTEM INFORMASI GEOGRAFIS",
        size=9.8, color=FOREST, bold=True, tracking=1.45, align=PP_ALIGN.CENTER,
    )
    add_text(s, 0.80, 0.68, 11.73, 0.94, "Terima kasih.", size=50, color=FOREST, font=DISPLAY, align=PP_ALIGN.CENTER, line=1.0)
    add_text(s, 0.80, 1.70, 11.73, 0.39, "Spatiora · Peta yang bekerja.", size=19.0, color=FOREST_DEEP, bold=True, align=PP_ALIGN.CENTER, tracking=0.05)
    add_text(
        s, 0.80, 2.185, 11.73, 0.28,
        "Norman Addie Widjaya  ·  NIM 24/535102/SV/24150  ·  Responsi Praktikum PGPBL",
        size=11.2, color=MUTED, bold=False, align=PP_ALIGN.CENTER, tracking=0.12,
    )
    add_notes(
        s,
        "Terima kasih sudah menyimak. Saya membuka kesempatan untuk pertanyaan, koreksi, dan masukan, "
        "baik tentang alurnya, teknologinya, maupun studi kasusnya.",
    )


def build() -> Path:
    # Aset lambang disalin dari paket poster agar nama berkas di slide konsisten.
    emblem = ROOT / "poster" / "assets" / "ugm" / "Lambang UGM-emas.png"
    logo_out = ASSETS / "logo-ugm-gold.png"
    if not logo_out.exists():
        logo_out.write_bytes(emblem.read_bytes())

    prs = new_deck()
    builders = [
        slide_01, slide_02, slide_03, slide_04, slide_05, slide_06, slide_07,
        slide_08, slide_09, slide_10, slide_11, slide_12, slide_13, slide_14,
    ]
    for builder in builders:
        builder(prs)

    props = prs.core_properties
    props.title = "Spatiora — Presentasi Responsi Praktikum PGPBL"
    props.subject = "Ruang kerja pemetaan lapangan mobile-first"
    props.author = "Norman Addie Widjaya"
    props.last_modified_by = "Norman Addie Widjaya"
    props.keywords = "Spatiora, PGPBL, pemetaan lapangan, Web GIS, React Native Web, Leaflet, Firebase"
    props.comments = "Disusun dari poster dan dokumentasi proyek Spatiora. Catatan pembicara tersedia di setiap slide."
    props.language = "id-ID"

    out = OUT / "Spatiora_Presentasi_Responsi_PGPBL.pptx"
    prs.save(out)
    print(f"Tersimpan: {out}")
    print(f"Jumlah slide: {len(prs.slides)}")
    return out


if __name__ == "__main__":
    build()
