from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter


ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "presentasi" / "assets"
SHOTS = ROOT / "docs" / "screenshots"


def trim_alpha(src: Path, dst: Path) -> None:
    image = Image.open(src).convert("RGBA")
    box = image.getchannel("A").getbbox()
    if box is None:
        raise ValueError(f"No opaque region in {src}")
    image.crop(box).save(dst, optimize=True)
    print(dst.name, image.crop(box).size)


def round_mask(size: tuple[int, int], radius: int, scale: int = 4) -> Image.Image:
    w, h = size
    hi = Image.new("L", (w * scale, h * scale), 0)
    ImageDraw.Draw(hi).rounded_rectangle(
        (0, 0, w * scale - 1, h * scale - 1), radius * scale, fill=255
    )
    return hi.resize((w, h), Image.Resampling.LANCZOS)


def rounded(
    src: Path,
    dst: Path,
    radius: int,
    crop: tuple[int, int, int, int] | None = None,
    shadow: bool = False,
) -> None:
    image = Image.open(src).convert("RGBA")
    if crop:
        image = image.crop(crop)
    w, h = image.size
    mask = round_mask((w, h), radius)
    image.putalpha(mask)
    if shadow:
        # Soft, low-contrast shadow included in the PNG so that it travels with
        # the screenshot in every PowerPoint renderer.
        pad = 36
        canvas = Image.new("RGBA", (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0))
        shadow_alpha = Image.new("L", canvas.size, 0)
        shadow_alpha.paste(mask, (pad, pad + 9))
        shadow_alpha = shadow_alpha.filter(ImageFilter.GaussianBlur(15))
        shadow_alpha = shadow_alpha.point(lambda a: int(a * 0.17))
        shadow_fill = Image.new("RGBA", canvas.size, (21, 63, 50, 255))
        shadow_fill.putalpha(shadow_alpha)
        canvas.alpha_composite(shadow_fill)
        canvas.alpha_composite(image, (pad, pad))
        canvas.save(dst, optimize=True)
    else:
        image.save(dst, optimize=True)
    print(dst.name, image.size)


def main() -> None:
    trim_alpha(ASSETS / "hero-art-no-foliage.png", ASSETS / "hero-crop.png")
    trim_alpha(ASSETS / "hero-art.png", ASSETS / "hero-full-crop.png")
    trim_alpha(ASSETS / "globe.png", ASSETS / "globe-crop.png")

    # Tampilan nyata aplikasi, hanya dipotong sudutnya agar menyatu dengan
    # bidang pastel pada slide. Tidak ada isi antarmuka yang diubah.
    rounded(SHOTS / "03-mobile-drawing.png", ASSETS / "mobile-drawing.png", 42)
    rounded(SHOTS / "01-mobile-workspace.png", ASSETS / "mobile-workspace.png", 42)
    rounded(SHOTS / "01-tablet-workspace.png", ASSETS / "tablet-workspace.png", 34)
    rounded(SHOTS / "01-laptop-workspace.png", ASSETS / "laptop-workspace.png", 22)
    rounded(SHOTS / "06-laptop-contoh-kasus.png", ASSETS / "laptop-case-study.png", 22)
    rounded(
        SHOTS / "08-mobile-mode-gelap-satelit.png",
        ASSETS / "mobile-dark-satellite.png",
        42,
        shadow=False,
    )

    # Potongan panel detail dari tangkapan layar laptop, untuk memperbesar
    # informasi luas, keliling, jumlah titik, dan koordinat objek.
    rounded(
        SHOTS / "02-laptop-detail.png",
        ASSETS / "detail-panel.png",
        22,
        crop=(12, 142, 375, 660),
    )


if __name__ == "__main__":
    main()
