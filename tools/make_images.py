#!/usr/bin/env python3
"""고정비·구독 누수 진단소 아이콘·OG 이미지 생성 (PIL, 자체 도형만 사용)."""
import pathlib

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
IMG = ROOT / "assets" / "img"
IMG.mkdir(parents=True, exist_ok=True)

SANS = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"
SANS_B = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Bold.otf"
SERIF = "/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Regular.otf"
SERIF_B = "/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Bold.otf"

INK = (30, 36, 52)
INK2 = (77, 86, 108)
INK3 = (111, 119, 137)
RED = (168, 63, 44)
CREAM = (246, 231, 200)
GOLD = (193, 145, 58)
PAPER = (255, 253, 248)


def font(path, size):
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.truetype(SANS, size)


def mark(draw, box, scale=1.0):
    """붉은 인장 안의 영수증 + 금색 돋보기."""
    x0, y0, x1, y1 = box
    w = x1 - x0
    r = int(w * 0.2)
    draw.rounded_rectangle(box, radius=r, fill=RED)
    pad = int(w * 0.09)
    draw.rounded_rectangle((x0 + pad, y0 + pad, x1 - pad, y1 - pad), radius=int(r * 0.45),
                           outline=CREAM, width=max(2, int(w * 0.026)))
    # 영수증
    rx0 = x0 + w * 0.24
    ry0 = y0 + w * 0.19
    rx1 = x0 + w * 0.58
    ry1 = y0 + w * 0.73
    lw = max(2, int(w * 0.032))
    draw.rounded_rectangle((rx0, ry0, rx1, ry1), radius=int(w * 0.035), outline=CREAM, width=lw)
    for i in range(3):
        yy = ry0 + (ry1 - ry0) * (0.28 + i * 0.22)
        draw.line((rx0 + w * 0.05, yy, rx1 - w * (0.05 if i < 2 else 0.18), yy), fill=CREAM, width=lw)
    # 돋보기
    cx = x0 + w * 0.685
    cy = y0 + w * 0.615
    cr = w * 0.135
    draw.ellipse((cx - cr, cy - cr, cx + cr, cy + cr), outline=GOLD, width=max(2, int(w * 0.045)))
    draw.line((cx + cr * 0.72, cy + cr * 0.72, cx + cr * 1.75, cy + cr * 1.75),
              fill=GOLD, width=max(3, int(w * 0.055)))


def make_icon(size, path):
    ss = 4
    im = Image.new("RGBA", (size * ss, size * ss), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    mark(d, (0, 0, size * ss - 1, size * ss - 1))
    im = im.resize((size, size), Image.LANCZOS)
    im.save(path)


def hanji_canvas(w, h):
    im = Image.new("RGB", (w, h), (247, 241, 227))
    d = ImageDraw.Draw(im)
    for y in range(h):
        t = y / max(1, h - 1)
        d.line((0, y, w, y), fill=(int(249 - 12 * t), int(244 - 12 * t), int(232 - 13 * t)))
    glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((-w * 0.15, -h * 0.35, w * 0.55, h * 0.55), fill=(193, 145, 58, 26))
    gd.ellipse((w * 0.6, -h * 0.2, w * 1.15, h * 0.5), fill=(42, 88, 92, 24))
    return Image.alpha_composite(im.convert("RGBA"), glow).convert("RGB")


def make_og():
    w, h = 1200, 630
    im = hanji_canvas(w, h)
    d = ImageDraw.Draw(im)

    mark(d, (920, 86, 1120, 286))

    d.rectangle((64, 74, 74, 84), fill=GOLD)
    d.text((88, 62), "SUB AUDIT LAB · 구독·고정비 진단", font=font(SANS_B, 22), fill=GOLD)

    f_big = font(SERIF_B, 66)
    d.text((64, 112), "매달 새는 구독료,", font=f_big, fill=INK)
    d.text((64, 192), "숫자로 보이게", font=f_big, fill=RED)

    f_sub = font(SANS, 25)
    d.text((66, 296), "월·연·5년 고정비와 소득 대비 비중, 안 쓰는 구독의 새는 돈,", font=f_sub, fill=INK2)
    d.text((66, 334), "해지하면 남는 금액까지 한 화면에서 계산합니다.", font=f_sub, fill=INK2)

    chips = ["월·연·5년 합계", "소득 대비 비중", "안 쓰는 돈", "해지 시뮬레이션"]
    f_chip = font(SANS, 20)
    x = 66
    for c in chips:
        tw = d.textlength(c, font=f_chip)
        box = (x, 396, x + tw + 34, 440)
        d.rounded_rectangle(box, radius=22, fill=PAPER, outline=(30, 36, 52, 34), width=1)
        d.text((x + 17, 405), c, font=f_chip, fill=INK2)
        x = box[2] + 10

    d.line((64, 510, w - 64, 510), fill=(30, 36, 52, 40), width=2)
    d.text((64, 534), "ydnhayla.github.io/sub-audit-lab", font=font(SANS, 20), fill=INK3)
    tail = "무료 · 회원가입 없음"
    d.text((w - 64 - d.textlength(tail, font=font(SANS, 20)), 534), tail, font=font(SANS, 20), fill=INK3)

    im.save(IMG / "og.png", quality=95)


def make_favicon_svg():
    svg = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="고정비·구독 누수 진단소">
  <rect width="64" height="64" rx="14" fill="#a83f2c"/>
  <rect x="7" y="7" width="50" height="50" rx="8" fill="none" stroke="#f6e7c8" stroke-width="2.6"/>
  <rect x="18" y="16" width="20" height="30" rx="3" fill="none" stroke="#f6e7c8" stroke-width="2.6"/>
  <path d="M23 24h10M23 30h10M23 36h6" stroke="#f6e7c8" stroke-width="2.6" stroke-linecap="round"/>
  <circle cx="43" cy="40" r="8" fill="none" stroke="#c1913a" stroke-width="3.4"/>
  <path d="M49 46l7 7" stroke="#c1913a" stroke-width="3.8" stroke-linecap="round"/>
</svg>
"""
    (IMG / "favicon.svg").write_text(svg, encoding="utf-8")


if __name__ == "__main__":
    make_favicon_svg()
    make_icon(180, IMG / "apple-touch-icon.png")
    make_icon(192, IMG / "icon-192.png")
    make_icon(512, IMG / "icon-512.png")
    make_og()
    print("done", sorted(p.name for p in IMG.iterdir()))
