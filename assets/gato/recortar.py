"""Recorta la hoja de poses del gato (5 x 3, fondo magenta) en 15 PNG transparentes alineados.

Uso:  python recortar.py fila1.png fila2.png fila3.png   (o una sola hoja de 5 x 3)
Cada pose queda con el piso (las rueditas) abajo de todo y el pie de la silla centrado,
así se pueden intercambiar sin que el gato salte. Escribe poses.json con el tamaño de cada una.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
COLS, ROWS = 5, 3
NAMES = ["taza", "sorbo", "pensar", "festejo", "susto", "pregunta", "leer", "dormir",
         "espalda-teclear", "espalda", "perfil-teclear", "perfil-soldar", "perfil-destornillar",
         "perfil-senalar", "perfil"]


def key_out(rgb):
    """Alfa a partir de cuánto se parece cada pixel al magenta, y le saca el tinte rosa al borde."""
    a = rgb.astype(np.float32) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mag = np.clip((np.minimum(r, b) - g - 0.18) / 0.32, 0, 1)        # 1 = fondo
    alpha = 1 - mag
    # sacar el tinte magenta (en el borde y en la silla) sin tocar el rosa de orejas y nariz:
    # el magenta tiene rojo ≈ azul, el rosa tiene bastante más rojo que azul
    spill = np.clip(np.minimum(r, b) - g - np.abs(r - b) * 0.8, 0, 1)
    out = np.dstack([r - spill, g, b - spill, alpha])
    return (out * 255).astype(np.uint8)


def masks(rgb_cell, alpha):
    """Máscaras para cambiar colores: R = pelaje (gris neutro oscuro), G = ojos (verde)."""
    a = rgb_cell.astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    lum = (r + g + b) / 3
    tint = np.minimum(r, b) - g                    # la silla del original tiene tinte violeta; el pelo es neutro
    sat = a.max(axis=2) - a.min(axis=2)
    fur = (tint < 8) & (b - r < 6) & (sat < 22) & (lum < 125) & (alpha > 0)
    eye = (g > r + 15) & (g > b + 15) & (g > 70) & (alpha > 0)
    # la compresión deja bloquecitos: cerrar huecos y suavizar
    fm = Image.fromarray((fur * 255).astype(np.uint8), "L")
    fm = fm.filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
    fm = fm.filter(ImageFilter.MedianFilter(5))
    m = np.zeros(a.shape[:2] + (3,), np.uint8)
    m[..., 0] = np.array(fm) * (alpha > 0)
    m[..., 1] = eye * 255
    return Image.fromarray(m, "RGB").filter(ImageFilter.GaussianBlur(0.5))


def eyes(img):
    """Dónde están los ojos verdes (para hacerlos parpadear): [x, y, ancho, alto] de cada uno."""
    a = np.array(img).astype(int)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    m = (g > r + 15) & (g > b + 15) & (g > 70) & (al > 200)
    ys, xs = np.nonzero(m)
    if len(xs) < 6:
        return []
    groups = [xs]
    order = np.sort(xs)
    gaps = np.diff(order)
    if len(gaps) and gaps.max() > 4:
        cut = order[gaps.argmax()]
        groups = [xs[xs <= cut], xs[xs > cut]]
    out = []
    for gx in groups:
        sel = np.isin(xs, gx)
        if sel.sum() < 4:
            continue
        x0, x1, y0, y1 = xs[sel].min(), xs[sel].max(), ys[sel].min(), ys[sel].max()
        out.append([int(x0) - 1, int(y0) - 2, int(x1 - x0) + 3, int(y1 - y0) + 4])
    return out


def main(srcs):
    # una hoja de 5 x 3, o tres imágenes de una fila de 5 cada una (se apilan)
    ims = [Image.open(f).convert("RGB") for f in srcs]
    if len(ims) > 1:
        st = Image.new("RGB", (ims[0].width, sum(i.height for i in ims)))
        y = 0
        for i in ims:
            st.paste(i.resize((ims[0].width, i.height)), (0, y)); y += i.height
        im = st
    else:
        im = ims[0]
    W, H = im.size
    raw = np.array(im)
    rgba = Image.fromarray(key_out(raw), "RGBA")
    # alfa un poquito más limpio (sin pelusa suelta)
    a = rgba.getchannel("A").filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.6))
    rgba.putalpha(a)
    cw, ch = W / COLS, H / ROWS
    info = {}
    for i, name in enumerate(NAMES):
        cx, cy = i % COLS, i // COLS
        box = (round(cx * cw), round(cy * ch), round((cx + 1) * cw), round((cy + 1) * ch))
        cell = rgba.crop(box)
        mcell = masks(raw[box[1]:box[3], box[0]:box[2]], np.array(cell.getchannel("A")))
        al = np.array(cell.getchannel("A"))
        al[al < 40] = 0
        ys, xs = np.nonzero(al)
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        # centro de la base de la silla: las rueditas (el 12 % de abajo)
        base = al[int(y1 - (y1 - y0) * 0.12):y1]
        bxs = np.nonzero(base.max(axis=0))[0]
        foot = (bxs.min() + bxs.max()) / 2
        half = int(max(foot - x0, x1 - foot)) + 4
        top = y0 - 4
        out = Image.new("RGBA", (half * 2, y1 - top + 2), (0, 0, 0, 0))
        out.paste(cell.crop((int(foot - half), top, int(foot + half), y1 + 2)), (0, 0))
        out.save(os.path.join(HERE, f"{name}.png"))
        mout = Image.new("RGB", out.size, (0, 0, 0))
        mout.paste(mcell.crop((int(foot - half), top, int(foot + half), y1 + 2)), (0, 0))
        mout.save(os.path.join(HERE, f"{name}-m.png"))
        info[name] = {"w": out.width, "h": out.height, "ojos": eyes(out)}
    with open(os.path.join(HERE, "poses.json"), "w", encoding="utf-8") as f:
        json.dump(info, f, indent=1)
    print(json.dumps(info))


if __name__ == "__main__":
    main(sys.argv[1:] or [os.path.join(HERE, f) for f in ("fila1.png", "fila2.png", "fila3.png")])
