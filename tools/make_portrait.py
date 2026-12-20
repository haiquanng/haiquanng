"""Turn the mascot image into portrait.txt for render.mjs.

    python3 tools/make_portrait.py assets/otter.png portrait.txt [cols]

Background (the flat teal / transparent area) becomes spaces. The figure uses RAMP by
class: outlines @, fur +, light fur (belly, muzzle, paws) ., like an ink drawing.
The same text is drawn in the theme's text colour in both the dark and light card.

Needs: pip install pillow numpy opencv-python
"""
import sys
import cv2
import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
cols = int(sys.argv[3]) if len(sys.argv) > 3 else 150
CELL_ASPECT = 2.08  # glyph height / width, same as GLYPH_ASPECT in render.mjs

rgba = np.array(Image.open(src).convert("RGBA")).astype(np.float32)
rgb, alpha = rgba[..., :3], rgba[..., 3]
bg = rgb[rgb.shape[0] // 2, 5]  # flat background colour, sampled at the left edge
fig = ((np.linalg.norm(rgb - bg, axis=2) > 45) & (alpha > 128)).astype(np.float32)

# crop to the figure's bounding box with a small margin
ys, xs = np.where(fig > 0)
m = 0.03 * max(ys.max() - ys.min(), xs.max() - xs.min())
y0, y1 = int(max(0, ys.min() - m)), int(min(fig.shape[0], ys.max() + m))
x0, x1 = int(max(0, xs.min() - m)), int(min(fig.shape[1], xs.max() + m))
fig, rgb = fig[y0:y1, x0:x1], rgb[y0:y1, x0:x1]

lum = (rgb @ np.array([0.299, 0.587, 0.114], dtype=np.float32)) / 255

# flat-colour art: classify every pixel, then pick one character per cell by class
outline = ((lum < 0.24) & (fig > 0)).astype(np.float32)
fur = ((lum >= 0.24) & (lum < 0.62) & (fig > 0)).astype(np.float32)
light = ((lum >= 0.62) & (fig > 0)).astype(np.float32)

rows = round(cols * (fig.shape[0] / fig.shape[1]) / CELL_ASPECT)
size = (cols, rows)
cell = lambda m: cv2.resize(m, size, interpolation=cv2.INTER_AREA)
cover, c_out, c_fur, c_light = cell(fig), cell(outline), cell(fur), cell(light)

OUTLINE, FUR, LIGHT = "@", "+", "."  # outline densest, light fur faintest; keep it simple and readable
lines = []
for r in range(rows):
    row = ""
    for c in range(cols):
        if cover[r, c] < 0.4:
            row += " "
        elif c_out[r, c] >= 0.24:
            row += OUTLINE
        elif c_fur[r, c] >= c_light[r, c]:
            row += FUR
        else:
            row += LIGHT
    lines.append(row)
open(dst, "w").write("\n".join(lines).rstrip("\n") + "\n")
print(f"{cols}x{rows} -> {dst}")
