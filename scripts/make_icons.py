from PIL import Image, ImageDraw, ImageFont
import os

OUT = "/home/user/tienda-barrio/icons"
os.makedirs(OUT, exist_ok=True)

BG = (27, 79, 216)      # --accent
TAG = (255, 210, 63)    # --tag
TAG_INK = (42, 32, 0)   # --tag-ink


def draw_tag_icon(size, pad_ratio, path):
    img = Image.new("RGB", (size, size), BG)
    d = ImageDraw.Draw(img)
    pad = int(size * pad_ratio)
    w = size - 2 * pad
    h = int(w * 0.62)
    x0, y0 = pad, (size - h) // 2
    x1, y1 = x0 + w, y0 + h
    radius = int(h * 0.18)
    d.rounded_rectangle([x0, y0, x1, y1], radius=radius, fill=TAG)
    # Notch (bottom-left corner) to look like a price tag, matching the app's price chip.
    notch = int(h * 0.22)
    d.polygon([(x0, y1), (x0 + notch, y1), (x0, y1 - notch)], fill=BG)
    try:
        fsize = int(h * 0.42)
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", fsize)
    except Exception:
        font = ImageFont.load_default()
    text = "$"
    bbox = d.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    d.text((cx - tw / 2 - bbox[0], cy - th / 2 - bbox[1]), text, fill=TAG_INK, font=font)
    img.save(path)


draw_tag_icon(192, 0.16, os.path.join(OUT, "icon-192.png"))
draw_tag_icon(512, 0.16, os.path.join(OUT, "icon-512.png"))
# Maskable: keep content well inside the safe zone (bigger padding).
draw_tag_icon(512, 0.26, os.path.join(OUT, "icon-maskable-512.png"))
print("Icons written to", OUT)
