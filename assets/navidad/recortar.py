# Recorta la hoja de Navidad (fondo magenta) en dibujos sueltos con transparencia.
# Uso: python recortar.py hoja.webp
import sys
import numpy as np
from PIL import Image

im = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32)
r, g, b = im[..., 0], im[..., 1], im[..., 2]
# cuánto se parece cada pixel al magenta del fondo (1 = fondo puro)
key = np.clip((np.minimum(r, b) - g - 35) / 80, 0, 1)
a = 1 - key
# se le saca el tinte magenta a los bordes: P = a*C + (1-a)*M  ->  C = (P - (1-a)*M) / a
M = np.array([255, 0, 255], np.float32)
safe = np.maximum(a, 0.05)[..., None]
col = np.clip((im - key[..., None] * M) / safe, 0, 255)
rgba = np.dstack([col, a * 255]).astype(np.uint8)
H, W = a.shape
nombres = ['arbol-a', 'arbol-b', None, None, None, None]   # en la hoja también venían gorros y un regalo: no se usan
for i, n in enumerate(nombres):
    if not n: continue
    cx, cy = i % 3, i // 3
    x0, x1, y0, y1 = cx * W // 3, (cx + 1) * W // 3, cy * H // 2, (cy + 1) * H // 2
    sub = rgba[y0:y1, x0:x1]
    ys, xs = np.where(sub[..., 3] > 40)
    pad = 4
    bx0, bx1, by0, by1 = max(xs.min() - pad, 0), min(xs.max() + pad + 1, x1 - x0), max(ys.min() - pad, 0), min(ys.max() + pad + 1, y1 - y0)
    out = sub[by0:by1, bx0:bx1].copy()
    out[..., 3][out[..., 3] < 12] = 0
    # sin restos rosados en los bordes: donde el rojo y el azul le ganan al verde, se bajan
    o = out[..., :3].astype(np.int16); m = np.minimum(o[..., 0], o[..., 2]) - o[..., 1]
    fr = m > 25
    o[..., 0][fr] -= (m[fr] - 25) // 2; o[..., 2][fr] -= (m[fr] - 25)
    out[..., :3] = np.clip(o, 0, 255).astype(np.uint8)
    img = Image.fromarray(out, 'RGBA')
    img = img.resize((round(img.width * 300 / img.height), 300), Image.LANCZOS)   # se dibuja a ~130 px de alto
    img.save(f'{n}.png')
    print(n, out.shape[1], 'x', out.shape[0])
