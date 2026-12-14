// Copia la escena (página, scripts y dibujos) adentro de app/web antes de empaquetar,
// así el .exe no depende de ninguna carpeta ni de Python.
const fs = require('fs');
const path = require('path');
const SRC = path.join(__dirname, '..'), DST = path.join(__dirname, 'web');
fs.rmSync(DST, { recursive: true, force: true });
const copy = rel => { const to = path.join(DST, rel); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(SRC, rel), to); };
['index.html', 'extras.js', 'i18n.js', 'ambiente.js', 'limites.js', 'novedades.js', 'assets/taller-recorte.webp', 'assets/gato/poses.json'].forEach(copy);
const poses = Object.keys(JSON.parse(fs.readFileSync(path.join(SRC, 'assets/gato/poses.json'), 'utf8')));
for (const p of poses) { copy(`assets/gato/${p}.png`); copy(`assets/gato/${p}-m.png`); }
console.log('escena copiada en app/web:', fs.readdirSync(DST).join(', '), `(${poses.length} poses)`);
