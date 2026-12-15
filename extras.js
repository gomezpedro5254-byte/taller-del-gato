'use strict';
/* Extras del taller: conexión en vivo con Claude Code, ventana flotante, objetos nuevos,
   vida del gato, luz según la hora y sonidos. Usa el núcleo definido en index.html. */

/* ============ Plugins nuevos (LEDs extra en el estante) ============ */
PLUGINS.push(
  { id: 'deploy', name: 'Vercel · Netlify (deploy)', st: 'banco', led: [683, 281], keys: ['vercel', 'netlify', 'deploy', 'cloudflare'] },
  { id: 'docker', name: 'Docker', st: 'banco', led: [727, 293], keys: ['docker', 'compose', 'kubectl'] },
  { id: 'cloud', name: 'AWS · Google Cloud', st: 'banco', led: [672, 330], keys: ['aws', 'gcloud', 'azure', 's3'] },
  { id: 'pagos', name: 'Stripe (pagos)', st: 'codigo', led: [718, 343], keys: ['stripe', 'paypal', 'mercadopago'] },
  { id: 'drive', name: 'Google Drive · Docs', st: 'codigo', led: [687, 372], keys: ['drive', 'gdrive', 'sheets'] },
  { id: 'calendar', name: 'Calendar', st: 'plan', led: [744, 368], keys: ['calendar', 'gcal'] },
  { id: 'npm', name: 'npm · pip (paquetes)', st: 'banco', led: [752, 318], keys: ['npm', 'pnpm', 'yarn', 'pip', 'cargo'] },
  { id: 'musica', name: 'Spotify · música', st: 'espera', led: [752, 268], keys: ['spotify', 'music', 'musica'] },
  { id: 'imagen', name: 'Imágenes (generar)', st: 'codigo', led: [700, 258], keys: ['image', 'imagen', 'dall', 'flux', 'midjourney', 'stable_diffusion', 'ideogram', 'replicate', 'nano_banana'] },
);
PLUGINS.forEach(p => { if (!p.state) p.state = 'idle'; });
{
  const plEl = document.getElementById('plugins');
  PLUGINS.forEach(p => {
    if (document.getElementById('pl-' + p.id)) return;
    const c = document.createElement('span'); c.className = 'chip'; c.id = 'pl-' + p.id;
    c.onclick = () => cyclePlugin(p); plEl.appendChild(c);
  });
}

/* ============ Sonido: ruiditos de trabajo, suaves (todo sintetizado, sin archivos) ============
   Nada de pitidos: casi todo es ruido filtrado con envolventes cortas (foley), pasando por
   un filtro de graves/agudos, una sala chiquita y un compresor, a volumen bajo. */
let soundOn = localStorage.getItem('taller.sonido') === '1';
let AC = null, rumble = null, MASTER = null, ROOM = null, NOISE = null;
let soundVol = +(localStorage.getItem('taller.volumen') || 60) / 100;
function ac() {
  if (!AC) {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    const comp = AC.createDynamicsCompressor(); comp.threshold.value = -26; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500; lp.Q.value = 0.5;
    const hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 70;
    MASTER = AC.createGain(); MASTER.gain.value = soundVol;
    MASTER.connect(hp).connect(lp).connect(comp).connect(AC.destination);
    // sala: reverb corta y oscura, casi imperceptible
    const len = AC.sampleRate * 0.9, ir = AC.createBuffer(2, len, AC.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * 0.5; }
    const conv = AC.createConvolver(); conv.buffer = ir;
    const rlp = AC.createBiquadFilter(); rlp.type = 'lowpass'; rlp.frequency.value = 2600;
    ROOM = AC.createGain(); ROOM.gain.value = 0.16; ROOM.connect(conv).connect(rlp).connect(MASTER);
    NOISE = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
    const d = NOISE.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
function setVolume(v) { soundVol = v; localStorage.setItem('taller.volumen', Math.round(v * 100)); if (MASTER) MASTER.gain.setTargetAtTime(v, AC.currentTime, 0.05); }
const rr = (a, b) => a + Math.random() * (b - a);
function out(node, wet = 1, pan = 0) {
  let n = node;
  if (pan && AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); n.connect(p); n = p; }
  n.connect(MASTER); if (wet) { const g = AC.createGain(); g.gain.value = wet; n.connect(g).connect(ROOM); }
}
// golpecito de ruido filtrado: la base de todo
function grain({ t = 0, dur = 0.03, vol = 0.02, f = 2000, q = 1, type = 'bandpass', atk = 0.002, sweep = 0, wet = 0.6, pan = 0 } = {}) {
  const a = ac(), t0 = a.currentTime + t, src = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
  src.buffer = NOISE; fl.type = type; fl.frequency.setValueAtTime(f, t0); fl.Q.value = q;
  if (sweep) fl.frequency.exponentialRampToValueAtTime(Math.max(40, f + sweep), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(fl).connect(g); out(g, wet, pan);
  src.start(t0, Math.random() * 1.5); src.stop(t0 + dur + 0.05);
}
// cuerpo grave muy corto (madera, mesa)
function body({ t = 0, f = 140, dur = 0.09, vol = 0.03, drop = 0.6, wet = 0.5, pan = 0 } = {}) {
  const a = ac(), t0 = a.currentTime + t, o = a.createOscillator(), g = a.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(f * drop, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); out(g, wet, pan); o.start(t0); o.stop(t0 + dur + 0.05);
}
// nota de marimba de madera, suave (para avisos: nada de pitidos)
function mallet({ t = 0, f = 523, vol = 0.03, dur = 0.7, wet = 1, pan = 0 } = {}) {
  const a = ac(), t0 = a.currentTime + t;
  for (const [mul, v, d] of [[1, 1, 1], [3.98, 0.12, 0.25], [9.2, 0.03, 0.08]]) {
    const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f * mul;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol * v, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * d);
    o.connect(g); out(g, wet, pan); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  grain({ t, dur: 0.02, vol: vol * 0.25, f: 3000, q: 0.8, wet: 0 });
}
// paneo según dónde está el gato en la escena
const panX = () => clamp((cat.x - 672) / 700, -0.7, 0.7);
const SFX = {
  // teclado mecánico suave: clic arriba + "thock" abajo, cada tecla distinta
  key: () => { const p = panX(); grain({ dur: rr(0.012, 0.022), vol: rr(0.006, 0.011), f: rr(3500, 5500), q: 1.5, wet: 0.3, pan: p }); grain({ t: 0.004, dur: rr(0.03, 0.05), vol: rr(0.008, 0.014), f: rr(320, 520), q: 2, wet: 0.4, pan: p }); },
  space: () => { const p = panX(); grain({ dur: 0.05, vol: 0.012, f: 260, q: 1.6, wet: 0.4, pan: p }); grain({ dur: 0.015, vol: 0.006, f: 3000, q: 1, wet: 0.2, pan: p }); },
  click: () => { const p = panX(); grain({ dur: 0.012, vol: 0.012, f: 4200, q: 3, wet: 0.2, pan: p }); grain({ t: 0.07, dur: 0.01, vol: 0.008, f: 3800, q: 3, wet: 0.2, pan: p }); },
  scroll: () => { const p = panX(); for (let i = 0; i < 4; i++) grain({ t: i * 0.035, dur: 0.008, vol: 0.004, f: 2600, q: 4, wet: 0.1, pan: p }); },
  // soldador: siseo bajito con chisporroteo
  solder: () => { const p = panX(), d = rr(0.35, 0.7); grain({ dur: d, vol: 0.006, f: 6000, q: 0.7, atk: 0.06, wet: 0.2, pan: p }); for (let i = 0; i < 4; i++) grain({ t: rr(0, d), dur: 0.006, vol: 0.007, f: rr(4000, 7000), q: 2, wet: 0, pan: p }); },
  // destornillador: tric-tric de criquet, muy chiquito
  screw: () => { const p = panX(), n = 3 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) grain({ t: i * rr(0.045, 0.06), dur: 0.01, vol: rr(0.006, 0.009), f: rr(2800, 3400), q: 6, wet: 0.2, pan: p }); },
  // martillito sobre la mesa: golpe de madera sordo
  // martillito: golpe acolchado y bajito (sin "clack" agudo), como sobre una mesa con paño
  tap: () => { const p = panX(); body({ f: rr(120, 140), dur: 0.07, vol: 0.011, drop: 0.7, wet: 0.3, pan: p }); grain({ dur: 0.04, vol: 0.006, f: rr(450, 600), q: 1.2, type: 'lowpass', wet: 0.3, pan: p }); },
  probe: () => { const p = panX(); grain({ dur: 0.01, vol: 0.006, f: 5000, q: 4, wet: 0, pan: p }); },
  handle: () => { const p = panX(); grain({ dur: rr(0.08, 0.14), vol: 0.005, f: rr(1500, 2500), q: 0.8, atk: 0.02, wet: 0.2, pan: p }); },
  drum: () => { const p = panX(); for (let i = 0; i < 4; i++) { body({ t: i * 0.09, f: rr(220, 260), dur: 0.04, vol: 0.008, wet: 0.2, pan: p }); grain({ t: i * 0.09, dur: 0.02, vol: 0.004, f: 1200, q: 1, wet: 0.2, pan: p }); } },
  // papel, notas, cajones
  page: () => { const p = panX(); for (let i = 0; i < 5; i++) grain({ t: i * rr(0.03, 0.05), dur: rr(0.04, 0.08), vol: rr(0.003, 0.007), f: rr(2500, 5000), q: 0.7, type: 'highpass', wet: 0.3, pan: p }); },
  plop: () => { grain({ dur: 0.04, vol: 0.012, f: 600, q: 1.2, wet: 0.5, pan: 0.2 }); body({ f: 300, dur: 0.05, vol: 0.006, wet: 0.3, pan: 0.2 }); },
  drawer: () => { grain({ dur: 0.35, vol: 0.01, f: 400, q: 0.8, atk: 0.05, sweep: -150, wet: 0.5 }); body({ t: 0.33, f: 120, dur: 0.08, vol: 0.015 }); },
  // café: vertido y sorbito
  pour: () => { for (let i = 0; i < 14; i++) grain({ t: i * 0.11 + rr(0, 0.05), dur: rr(0.08, 0.16), vol: rr(0.004, 0.008), f: rr(700, 1400), q: 3, wet: 0.5, pan: 0.3 }); },
  sip: () => { const p = panX(); grain({ dur: 0.28, vol: 0.006, f: 900, q: 2.5, atk: 0.08, sweep: 900, wet: 0.2, pan: p }); grain({ t: 0.3, dur: 0.12, vol: 0.004, f: 500, q: 1, wet: 0.2, pan: p }); },
  // ronroneo: grave y suave
  purr: () => {
    const a = ac(), t0 = a.currentTime, src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), lfo = a.createOscillator(), lg = a.createGain(), base = a.createGain();
    src.buffer = NOISE; src.loop = true; f.type = 'lowpass'; f.frequency.value = 150;
    lfo.frequency.value = 26; lg.gain.value = 0.5; base.gain.value = 0.5; lfo.connect(lg).connect(base.gain);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.3); g.gain.setTargetAtTime(0.0001, t0 + 2.2, 0.25);
    src.connect(f).connect(base).connect(g); out(g, 0.2, panX()); src.start(t0); lfo.start(t0); src.stop(t0 + 3.2); lfo.stop(t0 + 3.2);
  },
  // avisos: marimba de madera, bajito
  chime: () => { mallet({ f: 523.3, vol: 0.022 }); mallet({ t: 0.11, f: 659.3, vol: 0.02 }); mallet({ t: 0.22, f: 784, vol: 0.018, dur: 1 }); },
  commit: () => { mallet({ f: 659.3, vol: 0.016 }); mallet({ t: 0.09, f: 784, vol: 0.014 }); },
  ask: () => { mallet({ f: 587.3, vol: 0.02 }); mallet({ t: 0.16, f: 784, vol: 0.017 }); },
  error: () => { body({ f: 130, dur: 0.22, vol: 0.03, drop: 0.75, wet: 0.6 }); mallet({ t: 0.02, f: 233, vol: 0.012, dur: 0.5 }); },
  pop: () => { body({ f: 380, dur: 0.07, vol: 0.012, drop: 1.6, wet: 0.4 }); },
  cling: () => { mallet({ f: 1046.5, vol: 0.012, dur: 0.6 }); mallet({ t: 0.08, f: 1318.5, vol: 0.01, dur: 0.8 }); },
  whoosh: () => grain({ dur: 1.2, vol: 0.012, f: 300, q: 0.9, atk: 0.4, sweep: 1800, wet: 0.6 }),
  hiss: () => grain({ dur: 1.1, vol: 0.008, f: 3500, q: 0.6, atk: 0.1, sweep: -1500, wet: 0.5, pan: 0.4 }),
  printer: () => { for (let i = 0; i < 18; i++) grain({ t: i * 0.13, dur: 0.09, vol: 0.005, f: rr(900, 1300), q: 2.5, wet: 0.2, pan: -0.3 }); grain({ dur: 2.4, vol: 0.003, f: 300, q: 1, atk: 0.3, wet: 0.2, pan: -0.3 }); },
  thud: () => { body({ f: 90, dur: 0.12, vol: 0.02 }); grain({ dur: 0.06, vol: 0.008, f: 400, q: 1 }); },
};
const sfxLast = {};
const SFX_GAP = { printer: 2, key: 0.03, click: 0.15, scroll: 0.3, solder: 0.4, screw: 0.35, tap: 0.95, probe: 0.15, page: 0.25, sip: 1, chime: 0.8, error: 0.6, ask: 0.8, pop: 0.3, commit: 0.6 };
const AVISOS = new Set(['chime', 'commit', 'ask', 'error', 'cling', 'pop', 'whoosh', 'hiss']);
function sfx(name) {
  if (!soundOn || !SFX[name]) return;
  const cfg = window.TCFG || {};
  if (AVISOS.has(name) ? cfg.sonAvisos === false : cfg.sonTrabajo === false) return;
  const now = performance.now() / 1000;
  if (sfxLast[name] && now - sfxLast[name] < (SFX_GAP[name] || 0.1)) return;
  sfxLast[name] = now;
  try { SFX[name](); } catch (e) { /* sin audio */ }
}
// ruido de las ruedas de la silla: muy grave y bajito
function updateRumble(sp) {
  if (!soundOn) { if (rumble) rumble.g.gain.value = 0; return; }
  if (!rumble) {
    const a = ac(), src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = NOISE; src.loop = true; f.type = 'lowpass'; f.frequency.value = 140; g.gain.value = 0;
    src.connect(f).connect(g); out(g, 0.2); src.start(); rumble = { g };
  }
  const on = !window.TCFG || TCFG.ruedas !== false;
  rumble.g.gain.setTargetAtTime(on ? Math.min(0.035, sp / 260 * 0.035) : 0, AC.currentTime, 0.1);
}
// ruiditos según lo que está haciendo (frases de tipeo con pausas, chispas, criquet…)
const foley = { t: 0, burst: 0, prevSip: 0 };
function workSounds(dt) {
  if (!soundOn) return;
  const an = cat.act && cat.act.n, sp = cat.hyper ? 1.5 : 1;
  foley.t -= dt * sp;
  if (an === 'teclear') {
    if (foley.burst <= 0 && foley.t <= 0) { foley.burst = 4 + (Math.random() * 14 | 0); foley.t = 0; }
    if (foley.burst > 0 && foley.t <= 0) { sfx(foley.burst === 1 && Math.random() < 0.5 ? 'space' : 'key'); foley.burst--; foley.t = foley.burst ? rr(0.06, 0.15) : rr(0.3, 0.9); }
  } else if (foley.t <= 0) {
    const map = { mouse: ['click', 0.6, 1.6], leer: ['scroll', 1.2, 2.6], lupa: ['scroll', 1.5, 3], soldar: ['solder', 0.5, 1.1], destornillar: ['screw', 0.45, 0.9], medir: ['probe', 0.4, 1.2], inspeccionar: ['handle', 0.8, 1.6], tamborilear: ['drum', 1, 1.6], nota: ['page', 1.5, 2.5], senalar: ['click', 2, 3] };
    const m = map[an];
    if (m) { sfx(m[0]); foley.t = rr(m[1], m[2]); } else foley.t = 0.3;
  }
  // sorbito cuando la taza llega a la boca
  if (cat.sip > 0.9 && foley.prevSip <= 0.9) sfx('sip');
  foley.prevSip = cat.sip;
}

/* ============ Luz según la hora ============ */
const stage = document.getElementById('stage');
const shadeCv = document.createElement('canvas'), glowCv = document.createElement('canvas');
for (const [cv, mode] of [[shadeCv, 'multiply'], [glowCv, 'screen']]) {
  cv.width = W; cv.height = H; cv.style.mixBlendMode = mode; cv.style.pointerEvents = 'none'; { const u = `url("${new URL('assets/taller-recorte.webp', location.href).href}") 0 0/100% 100% no-repeat`; cv.style.webkitMask = u; cv.style.mask = u; }
  stage.insertBefore(cv, document.getElementById('tip'));
}
const sh = shadeCv.getContext('2d'), gl = glowCv.getContext('2d');
let lightMode = localStorage.getItem('taller.luz') || 'auto';
const LIGHT_KEYS = [[0, [62, 70, 118]], [5.5, [66, 72, 120]], [7, [212, 196, 222]], [9, [255, 255, 255]], [17, [255, 252, 246]], [19, [255, 200, 145]], [20.5, [78, 80, 128]], [24, [62, 70, 118]]];
function hourNow() {
  if (lightMode === 'manana') return 8; if (lightMode === 'dia') return 13;
  if (lightMode === 'tarde') return 18.8; if (lightMode === 'noche') return 23;
  const d = new Date(); return d.getHours() + d.getMinutes() / 60;
}
function ambient() {
  const h = hourNow();
  for (let i = 0; i < LIGHT_KEYS.length - 1; i++) {
    const [h0, c0] = LIGHT_KEYS[i], [h1, c1] = LIGHT_KEYS[i + 1];
    if (h >= h0 && h <= h1) { const t = (h - h0) / (h1 - h0); return c0.map((v, k) => Math.round(lerp(v, c1[k], t))); }
  }
  return [255, 255, 255];
}
function softLight(g, x, y, r, a, col = '255,255,255') {
  if (a <= 0.01) return;
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}
let darkness = 0;
function drawLight() {
  const amb = ambient();
  darkness = 1 - (amb[0] * 0.3 + amb[1] * 0.5 + amb[2] * 0.2) / 255;
  sh.globalCompositeOperation = 'source-over';
  sh.fillStyle = `rgb(${amb})`; sh.fillRect(0, 0, W, H);
  gl.clearRect(0, 0, W, H);
  if (darkness < 0.05) return;
  sh.globalCompositeOperation = 'lighter';
  const k = darkness;
  softLight(sh, 300, 360, 170, 0.75 * k, '255,226,170');
  softLight(sh, 1075, 350, 200, 0.75 * k, '255,226,170');
  softLight(sh, 380, 310, 110, (0.35 + act.codigo * 0.4) * k, '200,230,255');
  softLight(sh, 812, 600, 90, 0.35 * k, '255,220,160');
  const L = STATIONS[cat.station].light;
  softLight(sh, L[0], L[1], 160, 0.35 * k, '255,230,190');
  softLight(sh, cat.x, cat.y - 60, 120, 0.3 * k, '255,230,190');
  // brillos que se notan solo de noche
  softLight(gl, 292, 336, 40, 0.5 * k, '255,200,120');
  softLight(gl, 1102, 318, 45, 0.55 * k, '255,200,120');
  if (act.codigo > 0.1) { softLight(gl, 344, 320, 50, 0.4 * k * act.codigo, '120,200,255'); softLight(gl, 421, 302, 50, 0.4 * k * act.codigo, '200,230,255'); }
  // LEDs de los plugins y sus paquetitos de luz: de noche brillan en la oscuridad
  for (const p of PLUGINS) {
    if (p.hidden || p.state === 'off' || !(p.ledA > 0.05)) continue;
    const rgb = hexRgb(PCOLOR[p.state]);
    softLight(gl, p.led[0], p.led[1], p.state === 'activo' ? 18 : 11, Math.min(1, p.ledA) * 0.95 * k, rgb);
    if (p.pk) for (const q of p.pk) if (q.al) softLight(gl, q.px, q.py, 8, 0.85 * q.al * k, rgb);
  }
  if (cat.eyes === 'open' && cat.blink < 0.5 && darkness > 0.35) {
    if (cat.eyeWorld) for (const [ex, ey] of cat.eyeWorld) softLight(gl, ex, ey, 8, 0.9 * k, hexRgb(cat.pal.eye));
    else if (cat.lastView === 'front') {
      const s = cat.drawScale || 1, ey = cat.y + (-101 + cat.lean * 7) * s;
      for (const sd of [-1, 1]) softLight(gl, cat.x + (sd * 8.5 + cat.look * 3.6) * s, ey, 9, 0.9 * k, hexRgb(cat.pal.eye));
    }
  }
}

/* ============ Objetos nuevos del taller ============ */
const OBJ = {
  cohete: { name: 'Compuerta del cohete (deploy)', x: 684, y: 654, plugin: 'deploy', fly: 0 },
  antena: { name: 'Antena de búsqueda web', x: 668, y: 78, spin: 0, on: 0 },
  semaforo: { name: 'Semáforo de permisos', x: 262, y: 162, state: 'verde' },
  calendario: { name: 'Calendario', x: 318, y: 152, plugin: 'calendar', flip: 0 },
  reloj: { name: 'Reloj (CI · tareas programadas)', x: 446, y: 122, plugin: 'ci' },
  radio: { name: 'Radio (música)', x: 548, y: 626, plugin: 'musica' },
  caja: { name: 'Caja registradora (pagos)', x: 1052, y: 534, plugin: 'pagos', ring: 0 },
  docker: { name: 'Contenedores (Docker)', x: 1186, y: 386, plugin: 'docker' },
  paquete: { name: 'Paquetes (npm · pip)', x: 1088, y: 452, plugin: 'npm', drop: 0 },
  libros: { name: 'Libros de skills', x: 300, y: 172, pop: 0 },
  cajon: { name: 'Cajón de memoria', x: 497, y: 392, open: 0 },
  archivo: { name: 'Caja de archivos (Drive)', x: 136, y: 238, plugin: 'drive', open: 0 },
  impresora: { name: 'Impresora de fotos (imágenes generadas)', x: 516, y: 352, plugin: 'imagen' },
};
/* ---- imágenes generadas: se pintan en el monitor, se imprimen y van al corcho ---- */
const IMG = { phase: 'idle', t: 0, seed: 1, print: 0 };
const IMG_RE = /(^|[_\-\s.])(image|images|imagen|img|dall-?e|flux|midjourney|stable[_\- ]?diffusion|ideogram|imagine|text[_\-]?to[_\-]?image|nano[_\-]?banana)/i;
function isImageTool(tool, cmd) {
  if (/^mcp__/i.test(tool)) return IMG_RE.test(tool.replace(/^mcp__/i, '_')) && !/(read|view|list|get|describe|search)_?[a-z]*$/i.test(tool.split('__').pop() || '');
  if (/^(bash|powershell)$/i.test(tool)) return /(generat|genera|create|crear).{0,30}(image|imagen)|dall-?e|flux|midjourney|stable.?diffusion/i.test(cmd || '');
  if (/^skill$/i.test(tool)) return /(image|imagen)/i.test(cmd || '');
  return false;
}
function imgStart(det) {
  IMG.phase = 'gen'; IMG.t = 0; IMG.seed = 1 + (Math.random() * 999 | 0);
  setMode('codigo', det ? `Generando una imagen: ${det}` : 'Generando una imagen'); cat.hint = 'mouse';
  const p = PLUGINS.find(q => q.id === 'imagen'); if (p) p.state = 'activo';
}
function imgDone(ok) {
  const p = PLUGINS.find(q => q.id === 'imagen'); if (p) p.state = ok ? 'ok' : 'error';
  if (!ok) { IMG.phase = 'idle'; return; }
  IMG.phase = 'print'; IMG.t = 0; sfx('printer');
  popWord(500, 300, '¡quedó linda!', '#ffe9c4', 14);
}
const ot = { edit: 0 };
function pState(id) { const p = PLUGINS.find(q => q.id === id); return p ? p.state : 'idle'; }
function line(g, pts, col, w) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.stroke(); }

/* ---- Mesa de Git: los cambios se juntan en una cajita, el commit la cierra y la sella, el push la manda volando ---- */
const GIT_RE = /(^|[;&|]\s*|\s)(git|gh)\s+\w/;
const GBOX = [421, 290];   // ya no hay cajita en la mesa: los avisos salen del monitor derecho
const GITSCR = { pop: 0, merge: 0, push: 0, n: 5 };
const gitBox = {
  on: 0, lid: 0, stamp: 0, fly: 0, show: false, papers: 0,
  start() { this.show = true; this.fly = 0; if (this.lid > 0.5) { this.lid = 0; this.stamp = 0; } this.papers = 1; },
  sellar() { this.show = true; this.lid = 0.001; GITSCR.pop = 1; GITSCR.n++; },
  enviar(pr) { GITSCR.push = 1; if (!this.show) this.show = true; if (this.lid < 1) this.lid = 1; this.stamp = 1; this.fly = 0.001; this.pr = pr; },
  update(dt) {
    this.on = lerp(this.on, this.show ? 1 : 0, 1 - Math.exp(-dt * 5));
    if (this.papers > 0) this.papers = Math.max(0, this.papers - dt * 0.8);
    if (this.lid > 0 && this.lid < 1) { this.lid = Math.min(1, this.lid + dt * 2.6); if (this.lid >= 1) { this.stamp = 0.001; sfx('thud'); } }
    if (this.stamp > 0 && this.stamp < 1) this.stamp = Math.min(1, this.stamp + dt * 3);
    if (this.fly > 0) {
      const f0 = this.fly; this.fly += dt;
      if (f0 < 0.35 && this.fly >= 0.35) { sfx('whoosh'); popWord(GBOX[0], GBOX[1] - 40, this.pr ? '¡PR!' : '¡push!', '#ffe0a0', 16); }
      if (this.fly > 0.35 && Math.random() < dt * 30) { const k = this.fly - 0.35; particles.push({ k: 'humo', x: GBOX[0] + k * 520, y: GBOX[1] - 10 - k * k * 900, vx: -30, r: 2 + Math.random() * 2, life: 0.8, max: 0.8 }); }
      if (this.fly > 1.6) { this.fly = 0; this.show = false; this.on = 0; this.lid = 0; this.stamp = 0; }
    }
    if (this.show && !['git'].includes(cat.mode) && !(CAT2 && CAT2.mode === 'git') && this.fly === 0 && T - (this.seen || 0) > 25) this.show = false;
    if (['git'].includes(cat.mode) || (CAT2 && CAT2.mode === 'git')) this.seen = T;
  },
  draw() {
    return;   // la cajita de la mesa se reemplazó por la pantalla de git en la PC (drawGitScreen)
    if (this.on < 0.02) return;
    let [x, y] = GBOX, sc = 1, rot = 0;
    if (this.fly > 0) {
      const k = Math.max(0, this.fly - 0.35), hop = this.fly < 0.35 ? Math.sin(this.fly / 0.35 * Math.PI) * -8 : 0;
      x += k * 520; y += hop - k * k * 900; sc = 1 - k * 0.3; rot = k * 1.2;
    }
    ctx.save(); ctx.globalAlpha = this.on; ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc);
    E(2, 3, 22, 6, 'rgba(60,36,16,.22)', 0);
    // caja de cartón
    poly([[-18, -16], [18, -16], [18, 4], [-18, 4]], '#c99a5e', 1.6);
    poly([[-18, -16], [-6, -22], [24, -22], [18, -16]], '#ddb377', 1.6);
    poly([[18, -16], [24, -22], [24, -2], [18, 4]], '#a97c45', 1.6);
    // papelitos (los archivos cambiados) entrando
    if (this.papers > 0) for (let i = 0; i < 3; i++) {
      const k = (this.papers * 1.4 + i * 0.33) % 1;
      RR(-8 + i * 7, -40 + k * 22, 8, 10, 1, '#f6f1e4', 1.2);
    }
    // tapas que se cierran
    const L = ease(Math.min(1, this.lid));
    poly([[-18, -16], [-6, -22], [-6 + 0 * L, -22 - 14 * (1 - L)], [-18, -16 - 14 * (1 - L)]], '#e3bd84', 1.4);
    poly([[18, -16], [24, -22], [24, -22 - 14 * (1 - L)], [18, -16 - 14 * (1 - L)]], '#e3bd84', 1.4);
    if (L >= 1) { ctx.strokeStyle = '#b48a52'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-12, -19); ctx.lineTo(21, -19); ctx.stroke(); }
    // sello verde del commit
    if (this.stamp > 0) {
      const k = this.stamp, ss = 1 + (1 - k) * 0.8;
      ctx.save(); ctx.translate(0, -6); ctx.scale(ss, ss); ctx.globalAlpha *= Math.min(1, k * 2);
      E(0, 0, 7.5, 7.5, null, 0); ctx.strokeStyle = '#3e9a4e'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-3.5, 0); ctx.lineTo(-1, 2.8); ctx.lineTo(4, -3); ctx.stroke(); ctx.restore();
    }
    ctx.restore();
  },
};
function drawObjects(dt) {
  const t = T;
  gitBox.update(dt); gitBox.draw();
  // ---- deploy: se abre una compuerta en el piso, sube el cohete, cuenta regresiva y despega
  if (!objHidden('cohete')) drawSilo(dt);
  // ---- antena (gira mientras busca en la web)
  {
    const o = OBJ.antena;
    o.on = Math.max(0, o.on - dt);
    o.spin += dt * (o.on > 0 ? 6 : 0.4);
    ctx.save(); ctx.translate(o.x, o.y);
    line(ctx, [[0, 0], [0, -14]], OUT, 3.5); line(ctx, [[0, 0], [0, -14]], '#8a8f9a', 1.8);
    const w = Math.cos(o.spin) * 11;
    E(0, -18, Math.abs(w) + 2, 6, '#c9ced6', 1.6);
    line(ctx, [[0, -18], [w * 0.7, -24]], OUT, 1.6);
    E(w * 0.7, -24, 1.8, 1.8, o.on > 0 ? '#ffb347' : '#6b6f78', 0);
    ctx.restore();
    if (o.on > 0) {
      glow(o.x + w * 0.7, o.y - 24, 14, 0.6, '255,180,80');
      for (let i = 0; i < 3; i++) {
        const q = ((t * 0.9 + i / 3) % 1), r = 6 + q * 26;
        ctx.strokeStyle = `rgba(255,200,120,${(1 - q) * 0.7})`; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(o.x, o.y - 22, r, -Math.PI * 0.85, -Math.PI * 0.15); ctx.stroke();
      }
    }
  }
  // ---- semáforo de permisos
  {
    const o = OBJ.semaforo, st = cat.mode === 'permiso' ? 'amarillo' : cat.mode === 'error' ? 'rojo' : 'verde';
    ctx.save(); ctx.translate(o.x, o.y); ctx.transform(1, -0.27, 0, 1, 0, 0);
    RR(-6, -18, 12, 34, 3, '#2d2f36', 1.6);
    const cols = { rojo: '#ff5a4a', amarillo: '#ffc24a', verde: '#7fd36a' };
    ['rojo', 'amarillo', 'verde'].forEach((c, i) => {
      const on = st === c && (c !== 'amarillo' || (t * 2) % 1 < 0.7);
      E(0, -11 + i * 10, 3.4, 3.4, on ? cols[c] : '#4a4a52', 1);
    });
    ctx.restore();
    const iy = { rojo: 0, amarillo: 1, verde: 2 }[st];
    glow(o.x, o.y - 11 + iy * 10, 14, st === 'amarillo' && (t * 2) % 1 >= 0.7 ? 0 : 0.55, hexRgb({ rojo: '#ff5a4a', amarillo: '#ffc24a', verde: '#7fd36a' }[st]));
  }
  // ---- calendario de pared
  if (!objHidden('calendario')) {
    const o = OBJ.calendario; o.flip = Math.max(0, o.flip - dt);
    ctx.save(); ctx.translate(o.x, o.y); ctx.transform(1, -0.27, 0, 1, 0, 0);
    RR(-12, -14, 24, 26, 2, '#f4efe4', 1.5);
    ctx.fillStyle = '#c0663a'; ctx.fillRect(-11.2, -13.2, 22.4, 6);
    ctx.fillStyle = '#5a4a3a'; ctx.font = '600 11px "Segoe UI",sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(String(new Date().getDate()), 0, 8);
    if (window.calSemana) calSemana();   // puntitos de la semana (limites.js)
    if (o.flip > 0) {
      const k = 1 - o.flip / 0.8;
      ctx.save(); ctx.translate(0, -8); ctx.rotate(-k * 2.2); ctx.globalAlpha = 1 - k;
      RR(-12, 0, 24, 18, 2, '#f4efe4', 1.2); ctx.restore();
    }
    ctx.restore();
  }
  // ---- reloj (las agujas marcan la hora real; gira rápido con CI)
  if (!objHidden('reloj')) {
    const o = OBJ.reloj, d = new Date(), fast = pState('ci') === 'activo';
    const mn = d.getMinutes() + d.getSeconds() / 60 + (fast ? t * 40 : 0), hr = (d.getHours() % 12) + mn / 60;
    ctx.save(); ctx.translate(o.x, o.y); ctx.transform(1, -0.27, 0, 1, 0, 0);
    E(0, 0, 11, 11, '#f4efe4', 1.8); E(0, 0, 1.3, 1.3, OUT, 0);
    const ang = (v, m) => v / m * Math.PI * 2 - Math.PI / 2;
    line(ctx, [[0, 0], [Math.cos(ang(hr, 12)) * 5.5, Math.sin(ang(hr, 12)) * 5.5]], OUT, 1.8);
    line(ctx, [[0, 0], [Math.cos(ang(mn, 60)) * 8.5, Math.sin(ang(mn, 60)) * 8.5]], OUT, 1.2);
    ctx.restore();
  }
  // ---- radio con notas
  if (!objHidden('radio')) {
    const o = OBJ.radio, on = pState('musica') === 'activo' || pState('musica') === 'ok';
    ctx.save(); ctx.translate(o.x, o.y + (on ? Math.abs(Math.sin(t * 6)) * -1 : 0));
    RR(-15, -12, 30, 16, 3, '#9a5b3a', 1.6);
    E(-7, -4, 4.5, 4.5, '#3b2a22', 1.2); RR(1, -9, 11, 3, 1, '#e7c27a', 0);
    RR(1, -4, 11, 2, 1, '#6b4a35', 0);
    line(ctx, [[10, -12], [16, -24]], OUT, 1.4);
    ctx.restore();
    if (on && Math.random() < dt * 1.6) particles.push({ k: 'nota', x: o.x - 4, y: o.y - 16, life: 2, max: 2, seed: Math.random() * 6 });
  }
  // ---- caja registradora
  if (!objHidden('caja')) {
    const o = OBJ.caja; o.ring = Math.max(0, o.ring - dt);
    ctx.save(); ctx.translate(o.x, o.y);
    poly([[-14, 0], [14, -6], [14, -16], [-14, -10]], '#6f7d86', 1.6);
    poly([[-14, -10], [14, -16], [10, -26], [-12, -20]], '#8e9ca5', 1.6);
    RR(-8, -32 - (o.ring > 0 ? 3 : 0), 14, 8, 1.5, '#2a3238', 1.4);
    ctx.fillStyle = o.ring > 0 ? '#9eff8a' : '#4f6b4a'; ctx.fillRect(-6, -30 - (o.ring > 0 ? 3 : 0), 10, 4);
    if (o.ring > 0) {
      const k = Math.min(1, (1 - o.ring) * 5) * Math.min(1, o.ring * 4);
      ctx.save(); ctx.translate(-2 - k * 4, 2 + k * 6); RR(-11, -3, 22, 7, 1.2, '#3d4a52', 1.2);
      for (const cx of [-6, -1, 4]) E(cx, -1, 2.2, 1.2, '#e7c27a', 0.8);
      ctx.restore();
    }
    ctx.restore();
    if (o.ring > 0.95 && !o.said) { o.said = 1; popWord(o.x, o.y - 44, '¡cha-ching!', '#ffe9a0', 14); popStars(o.x, o.y - 30, 6, '255,220,120', 20); }
    if (o.ring <= 0) o.said = 0;
  }
  // ---- contenedores docker
  if (!objHidden('docker')) {
    const o = OBJ.docker, on = pState('docker') === 'activo';
    const cols = ['#3a8fc4', '#2f7aab', '#4aa3d6'];
    [[0, 0], [16, -4], [7, -10]].forEach(([dx, dy], i) => {
      ctx.save(); ctx.translate(o.x + dx, o.y + dy - (on ? Math.max(0, Math.sin(t * 5 + i)) * 2 : 0));
      RR(-8, -7, 16, 8, 1.5, cols[i], 1.4);
      ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1;
      for (let k = -4; k <= 4; k += 4) { ctx.beginPath(); ctx.moveTo(k, -6); ctx.lineTo(k, 0); ctx.stroke(); }
      ctx.restore();
      if (on) glow(o.x + dx, o.y + dy - 4, 10, 0.3 + 0.2 * Math.sin(t * 6 + i), '90,180,255');
    });
  }
  // ---- paquete npm: cae, rebota aplastándose, abre las solapas y saltan las dependencias
  if (!objHidden('paquete')) {
    const o = OBJ.paquete;
    if (o.drop > 0) {
      o.drop += dt;
      const k = o.drop;
      let y = 0, sx = 1, sy = 1;
      if (k < 0.55) y = -140 * (1 - Math.pow(k / 0.55, 2));
      else if (k < 0.75) { const q = (k - 0.55) / 0.2; sx = 1 + 0.25 * Math.sin(q * Math.PI); sy = 1 - 0.22 * Math.sin(q * Math.PI); }
      else if (k < 1.05) { const q = (k - 0.75) / 0.3; y = -14 * Math.sin(q * Math.PI); }
      if (k > 0.55 && !o.hit) { o.hit = 1; for (let i = 0; i < 8; i++) particles.push({ k: 'dust', x: o.x + (Math.random() - 0.5) * 34, y: o.y + 1, life: 0.7, max: 0.7, r: 3 + Math.random() * 2 }); sfx('thud'); }
      const open = clamp((k - 1.2) / 0.3, 0, 1) * (k > 4.2 ? Math.max(0, 1 - (k - 4.2) / 0.3) : 1);
      const fade = k > 4.6 ? Math.max(0, 1 - (k - 4.6) / 0.4) : 1;
      ctx.save(); ctx.globalAlpha = fade; ctx.translate(o.x, o.y + y); ctx.scale(sx, sy);
      E(0, 2, 16, 4, 'rgba(45,28,12,.2)', 0);
      poly([[-12, 0], [0, 4], [0, -10], [-12, -14]], '#c9925a', 1.5);        // cara izquierda
      poly([[0, 4], [12, 0], [12, -14], [0, -10]], '#b47e48', 1.5);          // cara derecha
      ctx.fillStyle = '#d14a3a'; ctx.fillRect(-7, -9, 3, 7);                 // logo
      if (open < 0.05) poly([[-12, -14], [0, -10], [12, -14], [0, -18]], '#ddaa70', 1.5);
      else {
        poly([[-12, -14], [0, -18], [12, -14], [0, -10]], '#5a3d22', 1.2);    // interior
        poly([[-12, -14], [0, -10], [-6 - open * 8, -18 - open * 6]], '#ddaa70', 1.2);
        poly([[12, -14], [0, -10], [6 + open * 8, -18 - open * 6]], '#e6b87e', 1.2);
      }
      ctx.restore();
      if (k > 1.4 && k < 3.4 && Math.random() < dt * 6) {
        const cols = ['#7fd36a', '#5aa9c7', '#ffc24a', '#f29e8e', '#b9a6e8'];
        particles.push({ k: 'confeti', x: o.x + (Math.random() - 0.5) * 6, y: o.y - 16, vx: (Math.random() - 0.5) * 70, vy: -120 - Math.random() * 60, rot: 0, vr: (Math.random() - 0.5) * 8, col: cols[(Math.random() * 5) | 0], life: 1.2, max: 1.2 });
      }
      if (k > 1.4 && !o.said) { o.said = 1; popWord(o.x, o.y - 40, '¡instalado!', '#ffe0a0', 14); }
      if (k > 5) { o.drop = 0; o.hit = o.said = 0; }
    }
  }
  // ---- libro de skills que sale del estante
  {
    const o = OBJ.libros; o.pop = Math.max(0, o.pop - dt);
    if (o.pop > 0) {
      const k = Math.sin(Math.min(1, (2.2 - o.pop) / 0.35) * Math.PI / 2) * (o.pop < 0.4 ? o.pop / 0.4 : 1);
      ctx.save(); ctx.translate(o.x, o.y - k * 12); ctx.transform(1, -0.27, 0, 1, 0, 0);
      RR(-4, -20, 8, 22, 1.2, '#7c5d8f', 1.4); ctx.fillStyle = '#e7c27a'; ctx.fillRect(-3, -14, 6, 2);
      ctx.restore();
      glow(o.x, o.y - 18 - k * 12, 22, 0.5 * k, '220,190,255');
      if (Math.random() < dt * 8 * k) popStars(o.x + (Math.random() - 0.5) * 14, o.y - 26 - k * 12, 1, '220,190,255', 6);
    }
  }
  // ---- cajón de memoria
  {
    const o = OBJ.cajon; o.open = Math.max(0, o.open - dt);
    const k = o.open > 0 ? Math.min(1, (2.4 - o.open) / 0.3, o.open / 0.3) : 0;
    if (k > 0.01) {
      ctx.save(); ctx.translate(o.x - k * 14, o.y + k * 7);
      poly([[-26, 0], [20, -10], [20, 2], [-26, 12]], '#5b5f68', 1.6);
      poly([[-26, 0], [20, -10], [26, -14], [-20, -4]], '#3a3d44', 1.2);
      RR(-14, -8, 12, 3, 1, '#f4efe4', 0); RR(0, -11, 12, 3, 1, '#e7c27a', 0);
      ctx.restore();
      glow(o.x - k * 10, o.y, 26, 0.45 * k, '255,220,150');
      if (o.open > 1.6 && Math.random() < dt * 10) popStars(o.x - k * 10 + (Math.random() - 0.5) * 20, o.y - 8, 1, '255,230,170', 8);
    }
  }
  // ---- caja de archivos (Drive)
  if (!objHidden('archivo')) {
    const o = OBJ.archivo; o.open = Math.max(0, o.open - dt);
    if (o.open > 0) {
      const k = Math.min(1, (2 - o.open) / 0.25, o.open / 0.3);
      ctx.save(); ctx.translate(o.x, o.y - 14 - k * 8); ctx.rotate(-k * 0.35);
      poly([[-22, 0], [20, -8], [22, -2], [-20, 6]], '#a07a50', 1.4);
      ctx.restore();
      ctx.save(); ctx.translate(o.x + 2, o.y - 18 - k * 14); RR(-6, -8, 12, 14, 1, '#f4efe4', 1.2); ctx.restore();
    }
  }
  // ---- imagen generándose en el monitor derecho + impresora de fotos
  if (!objHidden('impresora')) {
    const o = OBJ.impresora;
    IMG.t += dt;
    if (IMG.phase === 'gen' && IMG.t > 40) IMG.phase = 'idle';
    if (IMG.phase !== 'idle') {
      const rev = IMG.phase === 'gen' ? Math.min(0.93, IMG.t / 6) : 1;
      quad([386, 280], [456, 274], [386, 330], () => {
        ctx.fillStyle = '#1c1f27'; ctx.fillRect(0, 0, 100, 100);
        drawPic(ctx, 8, 8, 84, 64, IMG.seed, rev);
        ctx.fillStyle = '#39404d'; ctx.fillRect(8, 82, 84, 6);
        ctx.fillStyle = IMG.phase === 'gen' ? '#9fd3ff' : '#7fd36a'; ctx.fillRect(8, 82, 84 * rev, 6);
        if (IMG.phase === 'gen') { ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(8 + 84 * rev - 2, 80, 3, 10); }
      });
      if (IMG.phase === 'gen' && Math.random() < dt * 6) { const [sx, sy] = quadPt([386, 280], [456, 274], [386, 330], 10 + Math.random() * 80, 10 + Math.random() * 60); popStars(sx, sy, 1, '200,230,255', 4); }
      glow(421, 300, 46, 0.22, IMG.phase === 'gen' ? '170,210,255' : '180,255,170');
    }
    // impresora: cuerpo, bandeja, ranura y la foto que sale
    const busy = IMG.phase === 'print';
    const shake = busy && IMG.t < 2.4 ? Math.sin(T * 60) * 0.5 : 0;
    ctx.save(); ctx.translate(o.x + shake, o.y);
    poly([[-15, 2], [13, -4], [15, 3], [-13, 9]], '#c9c6bd', 1.6);           // bandeja
    RR(-14, -12, 28, 13, 3, '#e8e4da', 1.8);                                  // cuerpo
    RR(-14, -12, 28, 4, 2, '#d3cfc4', 0);
    ctx.fillStyle = '#2f2b28'; ctx.fillRect(-9, -3, 18, 1.6);                  // ranura
    E(10, -8.5, 1.6, 1.6, busy ? ((T * 4) % 1 < 0.5 ? '#7fd36a' : '#2f5f2a') : IMG.phase === 'gen' ? '#ffc14e' : '#6f8a6a', 0);
    if (busy) {
      const k = Math.min(1, IMG.t / 2.4);
      ctx.save(); ctx.beginPath(); ctx.rect(-12, -2, 24, 20); ctx.clip();
      ctx.translate(0, -2 + k * 11);
      RR(-8, -10, 16, 12, 0.8, '#fbf8f0', 1); drawPic(ctx, -6.5, -8.5, 13, 8, IMG.seed);
      ctx.restore();
      if (IMG.t < 2.4 && Math.random() < dt * 8) particles.push({ k: 'bit', x: o.x + (Math.random() - 0.5) * 16, y: o.y - 12, vy: -12, col: '#ffffff', life: 0.5, max: 0.5, r: 0 });
    }
    ctx.restore();
    if (busy && IMG.t > 2.9) {
      IMG.phase = 'idle';
      const u = 0.12 + Math.random() * 0.72, v = 0.15 + Math.random() * 0.55;
      const [wx, wy] = quadPt([470, 142], [615, 102], [470, 265], u * 100, v * 100);
      particles.push({ k: 'vuela', x: o.x, y: o.y, x0: o.x, y0: o.y + 6, x1: wx, y1: wy, u, v, life: 1.1, max: 1.1, col: '#fff', pic: IMG.seed });
      sfx('page'); cat.hint = 'teclear'; ot.edit = 2.4; cat.detalle = 'Retocando la imagen';
    }
  }
  drawGitScreen(dt);
  // ---- lápiz rojo en el monitor cuando edita
  ot.edit = Math.max(0, ot.edit - dt);
  if (ot.edit > 0 && act.codigo > 0.5) {
    const k = (2.2 - ot.edit) / 2.2;
    quad([311, 300], [377, 283], [311, 357], () => {
      ctx.fillStyle = 'rgba(30,41,48,.92)'; ctx.fillRect(4, 36, 92, 30);
      ctx.fillStyle = '#9fd3c7'; ctx.fillRect(8, 40, 60, 3.4);
      ctx.fillStyle = '#e7c27a'; ctx.fillRect(8, 48, 70, 3.4);
      ctx.strokeStyle = '#ff5a4a'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(6, 49.7); ctx.lineTo(6 + 74 * Math.min(1, k * 2.5), 49.7); ctx.stroke();
      if (k > 0.4) { ctx.fillStyle = '#7fd36a'; ctx.fillRect(8, 56, 66 * Math.min(1, (k - 0.4) * 2.5), 3.4); }
    });
  }
}

/* ---- Deploy: silo en el piso. La compuerta es un rombo del piso (ejes del cuarto: el piso baja ~0,3 por cada 1 de costado). ---- */
const SILO = { w: 30, k: 0.32 };   // medio ancho y cuánto se aplasta en el piso
function siloPts(cx, cy, s) { const w = SILO.w * s, h = w * SILO.k; return [[cx - w, cy], [cx, cy - h], [cx + w, cy], [cx, cy + h]]; }
function cohete(x, y, sc, flame, tilt, err) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(sc, sc);
  if (flame > 0) {
    const fl = (14 + Math.random() * 9) * flame;
    const g = ctx.createLinearGradient(0, 0, 0, fl);
    g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(0.35, 'rgba(255,190,80,.95)'); g.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-4.5, 1); ctx.quadraticCurveTo(0, fl * 1.3, 4.5, 1); ctx.fill();
  }
  poly([[-5, -1], [-10, 3], [-9, -6], [-5, -10]], '#d14a3a', 1.5); poly([[5, -1], [10, 3], [9, -6], [5, -10]], '#d14a3a', 1.5);
  ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(-5, -18); ctx.quadraticCurveTo(-4.5, -26, 0, -32); ctx.quadraticCurveTo(4.5, -26, 5, -18); ctx.lineTo(5, 0); ctx.closePath();
  const bg = ctx.createLinearGradient(-5, 0, 5, 0); bg.addColorStop(0, '#d8cfbf'); bg.addColorStop(0.45, '#fbf6ec'); bg.addColorStop(1, '#bdb3a2');
  ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.save(); ctx.clip(); ctx.fillStyle = '#d14a3a'; ctx.beginPath(); ctx.moveTo(-6, -24); ctx.quadraticCurveTo(0, -36, 6, -24); ctx.lineTo(6, -40); ctx.lineTo(-6, -40); ctx.fill();
  ctx.fillStyle = '#5aa9c7'; ctx.fillRect(-6, -6, 12, 2.5); ctx.restore();
  E(0, -15, 2.6, 2.6, err ? '#ff6a5a' : '#8fd6f0', 1.3); E(-0.8, -15.8, 0.8, 0.8, '#ffffff', 0);
  ctx.restore();
}
function drawSilo(dt) {
  const o = OBJ.cohete, cx = o.x, cy = o.y, err = pState('deploy') === 'error';
  let f = o.fly, open = 0, rise = 0, alt = 0, flame = 0, shake = 0, warn = 0;
  if (f > 0) {
    o.fly += dt; f = o.fly;
    warn = f < 5.2 ? 1 : 0;
    open = f < 0.9 ? ease(clamp((f - 0.25) / 0.65, 0, 1)) : f < 5 ? 1 : 1 - ease(clamp((f - 5) / 0.6, 0, 1));
    rise = ease(clamp((f - 0.9) / 0.9, 0, 1));
    if (!o.s0 && f > 0.25) { o.s0 = 1; sfx('hiss'); for (let i = 0; i < 10; i++) particles.push({ k: 'humo', x: cx + (Math.random() - 0.5) * 50, y: cy, vx: (Math.random() - 0.5) * 50, r: 3 + Math.random() * 3, life: 1.2, max: 1.2 }); }
    if (f > 1.9 && f < 3.3) {                                                    // cuenta regresiva
      shake = Math.sin(f * 70) * (0.3 + (f - 1.9) * 0.8);
      for (const [tt, w] of [[1.95, '3'], [2.4, '2'], [2.85, '1']]) if (!o['c' + w] && f > tt) { o['c' + w] = 1; popWord(cx + 30, cy - 70, w, '#fff4dc', 16); sfx('probe'); }
      flame = f > 3 ? (f - 3) / 0.3 * 0.6 : 0;
      if (Math.random() < dt * 14) particles.push({ k: 'humo', x: cx + (Math.random() - 0.5) * 30, y: cy - 2, vx: (Math.random() - 0.5) * 60, r: 2 + Math.random() * 2, life: 0.9, max: 0.9 });
    }
    if (f >= 3.3) {                                                               // despegue
      if (!o.lit) { o.lit = 1; sfx('whoosh'); for (let i = 0; i < 22; i++) particles.push({ k: 'humo', x: cx + (Math.random() - 0.5) * 40, y: cy, vx: (Math.random() - 0.5) * 160, r: 4 + Math.random() * 5, life: 1.6 + Math.random(), max: 2.6 }); popStars(cx, cy - 10, 10, '255,200,120', 30); }
      const k = f - 3.3; alt = k * k * 260; flame = 1;
      if (alt < 700 && Math.random() < dt * 40) particles.push({ k: 'humo', x: cx + (Math.random() - 0.5) * 5, y: cy - alt + 6, vx: (Math.random() - 0.5) * 16, r: 2.5 + Math.random() * 2.5, life: 1.3, max: 1.3 });
      if (!o.said && f > 4.1) { o.said = 1; popWord(cx, cy - 60, err ? '¡pfff!' : '¡online!', err ? '#ffb0a0' : '#c8ffb8', 16); popStars(cx, cy - 40, 12, err ? '255,150,130' : '180,255,170', 36); sfx(err ? 'error' : 'commit'); }
    }
    if (f > 6.1) { o.fly = 0; o.s0 = o.lit = o.said = o.c3 = o.c2 = o.c1 = 0; open = 0; }
  }
  // sin deploy, el piso queda liso: la compuerta aparece, se abre, se cierra y se vuelve a fundir con el piso
  if (!(o.fly > 0)) return;
  const vis = Math.min(1, f / 0.25, Math.max(0, (6.1 - f) / 0.5));
  // marco con franjas de peligro (siempre, como parte del piso)
  const frame = siloPts(cx, cy, 1.22), hole = siloPts(cx, cy, 1);
  ctx.save(); ctx.globalAlpha = 0.9 * vis;
  poly(frame, '#6b6d74', 1.4);
  ctx.beginPath(); ctx.moveTo(...siloPts(cx, cy, 1.11)[0]); siloPts(cx, cy, 1.11).slice(1).forEach(p => ctx.lineTo(...p)); ctx.closePath();
  ctx.lineWidth = 4.5; ctx.strokeStyle = '#e8b93a'; ctx.stroke(); ctx.setLineDash([4, 4]); ctx.lineDashOffset = warn ? -T * 30 : 0; ctx.strokeStyle = '#2c2a28'; ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
  // hueco (oscuro, con luz que sube cuando el cohete está adentro)
  ctx.save(); ctx.globalAlpha = vis; ctx.beginPath(); ctx.moveTo(...hole[0]); hole.slice(1).forEach(p => ctx.lineTo(...p)); ctx.closePath(); ctx.clip();
  const hg = ctx.createLinearGradient(0, cy - 10, 0, cy + 10); hg.addColorStop(0, '#0d0c0e'); hg.addColorStop(1, '#2b2724');
  ctx.fillStyle = hg; ctx.fillRect(cx - 40, cy - 14, 80, 28);
  if (open > 0.05) glow(cx, cy, 22, 0.4 * open * (flame > 0 ? 1.6 : 1), flame > 0 ? '255,170,80' : '255,120,80');
  // las dos tapas se deslizan hacia los costados (por debajo del piso)
  const dx = open * SILO.w * 1.05;
  ctx.translate(-dx, 0); poly([hole[0], hole[1], [cx, cy], hole[3]], '#8d9098', 1.2); ctx.translate(dx * 2, 0); poly([hole[2], hole[1], [cx, cy], hole[3]], '#7b7e86', 1.2);
  ctx.restore();
  // luz de aviso que gira
  if (warn) { const on = (T * 3) % 1 < 0.5; E(cx + SILO.w * 1.3, cy - 3, 2.6, 2.6, on ? '#ff5a3a' : '#6a2a20', 1); if (on) glow(cx + SILO.w * 1.3, cy - 3, 16, 0.55, '255,90,60'); }
  // el cohete: sube desde el hueco (lo de abajo del borde de adelante no se ve) y despega
  if (f > 0.8 && alt < 900) {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(hole[0][0], hole[0][1]); ctx.lineTo(hole[3][0], hole[3][1]); ctx.lineTo(hole[2][0], hole[2][1]); ctx.lineTo(hole[2][0], -2000); ctx.lineTo(hole[0][0], -2000); ctx.closePath();
    if (alt < 1) ctx.clip();
    cohete(cx + shake, cy + 4 + (1 - rise) * 62 - alt, 1.7, flame, Math.sin(alt / 60) * 0.03, err);
    ctx.restore();
    if (flame > 0) glow(cx + shake, cy - alt + 8, 40, 0.6 * flame, '255,170,80');
  }
}

/* ---- Git en la PC: en el monitor derecho, un ícono de ramas y el gráfico de commits.
   commit: aparece un puntito nuevo · merge: la rama vuelve a la línea principal · push: flecha que sube ---- */
function drawGitScreen(dt) {
  const G = GITSCR;
  G.pop = Math.max(0, G.pop - dt * 0.9); G.push = Math.max(0, G.push - dt * 0.7); G.merge = Math.max(0, G.merge - dt * 0.35);
  G.on = lerp(G.on || 0, (act.git > 0.4 || G.push > 0 || G.merge > 0) ? 1 : 0, 1 - Math.exp(-dt * 4));
  if (G.on < 0.02 || (typeof IMG !== 'undefined' && IMG.phase !== 'idle')) return;
  ctx.globalAlpha = G.on;
  quad([386, 280], [456, 274], [386, 330], () => {
    ctx.fillStyle = '#0f141b'; ctx.fillRect(0, 0, 100, 100);
    // barra de arriba con el ícono: círculo blanco con una rama
    ctx.fillStyle = '#1b222c'; ctx.fillRect(0, 0, 100, 20);
    ctx.fillStyle = '#f0f3f6'; ctx.beginPath(); ctx.arc(11, 10, 7, 0, 7); ctx.fill();
    ctx.strokeStyle = '#1b222c'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(9, 5.5); ctx.lineTo(9, 14.5); ctx.moveTo(9, 12.5); ctx.quadraticCurveTo(13.5, 11, 13.5, 7.5); ctx.stroke();
    ctx.fillStyle = '#1b222c'; for (const [x, y] of [[9, 5.5], [9, 14.5], [13.5, 7]]) { ctx.beginPath(); ctx.arc(x, y, 1.5, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#5b6573'; ctx.fillRect(22, 7, 34, 3.4); ctx.fillStyle = '#3a4350'; ctx.fillRect(22, 12, 22, 2.6);
    // gráfico: línea principal y una rama que sale y vuelve
    const yM = 66, yB = 40, sp = 14, x0 = 10;
    const mergeK = G.merge > 0 ? Math.min(1, (1 - G.merge) * 3) : 1;
    ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.strokeStyle = '#3f7fd0'; ctx.beginPath(); ctx.moveTo(x0, yM); ctx.lineTo(x0 + sp * 6, yM); ctx.stroke();
    ctx.strokeStyle = G.merge > 0 ? '#7fd36a' : '#a371f7';
    ctx.beginPath(); ctx.moveTo(x0 + sp, yM); ctx.quadraticCurveTo(x0 + sp * 1.4, yB, x0 + sp * 2.2, yB); ctx.lineTo(x0 + sp * 3.8, yB);
    if (mergeK > 0) { const ex = x0 + sp * 3.8 + sp * 1.2 * mergeK; ctx.quadraticCurveTo(x0 + sp * 4.6, yB, ex, yB + (yM - yB) * mergeK); }
    ctx.stroke();
    for (let i = 0; i < 7; i++) {   // commits de la línea principal
      const x = x0 + sp * i, last = i === 6, r = last && G.pop > 0 ? 4 + G.pop * 3 : 3.4;
      ctx.fillStyle = last && G.pop > 0 ? '#ffd36e' : '#0f141b'; ctx.strokeStyle = '#3f7fd0'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, yM, r, 0, 7); ctx.fill(); ctx.stroke();
    }
    for (const i of [2.2, 3]) { ctx.fillStyle = '#0f141b'; ctx.strokeStyle = G.merge > 0 ? '#7fd36a' : '#a371f7'; ctx.beginPath(); ctx.arc(x0 + sp * i, yB, 3, 0, 7); ctx.fill(); ctx.stroke(); }
    if (G.merge > 0) { ctx.fillStyle = `rgba(127,211,106,${Math.min(1, G.merge * 2)})`; ctx.fillRect(56, 82, 38, 8); ctx.fillStyle = '#0f141b'; ctx.fillRect(60, 85, 26, 2.4); }
    if (G.push > 0) {   // flecha que sube
      const k = 1 - G.push, y = 78 - k * 60;
      ctx.globalAlpha = G.on * Math.min(1, G.push * 3);
      ctx.fillStyle = '#7fd36a'; ctx.beginPath(); ctx.moveTo(88, y - 9); ctx.lineTo(80, y); ctx.lineTo(85, y); ctx.lineTo(85, y + 10); ctx.lineTo(91, y + 10); ctx.lineTo(91, y); ctx.lineTo(96, y); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = G.on;
    }
    // cursor que titila mientras trabaja
    if (act.git > 0.4 && (T * 2) % 1 < 0.5) { ctx.fillStyle = '#c9d1d9'; ctx.fillRect(8, 86, 3, 6); }
  });
  ctx.globalAlpha = 1;
  glow(421, 300, 40, 0.14 * G.on + (G.merge > 0 ? 0.2 * G.merge : 0), G.merge > 0 ? '170,255,160' : '170,190,255');
}

/* ============ Vida del gato ============ */
let lastAct = 0, errTimes = [], busyStart = 0, napAfter = 75;
const _setMode = setMode;
setMode = function (m, detalle) {
  if (m !== 'dormir') lastAct = T;
  if (m !== cat.mode) cat.ear = 1;   // las orejas se mueven cuando cambia de tarea
  if (m === 'error') {
    errTimes = errTimes.filter(x => T - x < 180); errTimes.push(T);
    if (errTimes.length >= 3) cat.stress = 1;
    sfx('error');
  }
  if (m === 'permiso') sfx('ask');
  if (m === 'listo') sfx('chime');
  if (m === 'cafe') sfx('pour');
  _setMode(m, detalle);
};
function festejo(det) {
  setMode('listo', det || '¡Festejo!');
  const cols = ['#ffb347', '#7fd36a', '#5aa9c7', '#f29e8e', '#b9a6e8', '#ffe29a'];
  for (let i = 0; i < 70; i++) {
    particles.push({ k: 'confeti', x: cat.x + (Math.random() - 0.5) * 40, y: cat.y - 140, vx: (Math.random() - 0.5) * 320, vy: -Math.random() * 260 - 60, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14, col: cols[i % cols.length], life: 2.6, max: 2.6 });
  }
  sfx('chime');
}
// Sin pedidos por un rato: agarra un libro y estudia (antes de la siesta)
const LIBROS = [['Rust desde cero', '#a2543a'], ['Patrones de diseño', '#3f6fb5'], ['Algoritmos con gatitos', '#5c8a4a'], ['El arte de los tests', '#8a4f8f'],
  ['SQL para curiosos', '#b5873f'], ['Historia de Unix', '#4a5a6a'], ['Física de los ovillos', '#b5533f'], ['Tipografía para nerds', '#3f8a85']];
const STUDY_PRE = 'Estudiando: ';
function study(dt) {
  const a = cat.act, reading = a && a.n === 'estudiar';
  if (!reading && cat.detalle && cat.detalle.startsWith(STUDY_PRE)) { cat.detalle = ''; refreshUI(); }
  if (cat.mode === 'skill' && reading && !a.tapa) a.tapa = '#c8902a';
  if ((cat.mode !== 'espera' && cat.mode !== 'skill') || subs.length || cat.sipping) return;
  if (reading) {
    const n = Math.floor(a.t / 3.4);
    if (n !== a.hoja) { a.hoja = n; if (n > 0) { sfx('page'); if (Math.random() < 0.4) popWord(cat.x + 4, cat.y - 150, ['mmm…', '¡ajá!', 'interesante', 'anotado', '¡ah, mirá!'][(Math.random() * 5) | 0], '#ffe9c2', 13); } }
    return;
  }
  if (cat.mode === 'skill') return;
  if (T - lastAct > 16 && T - lastAct < napAfter - 6 && a && a.t > 1 && Math.random() < dt * 0.5) {
    const [titulo, tapa] = LIBROS[(Math.random() * LIBROS.length) | 0];
    cat.act = { n: 'estudiar', d: 10 + Math.random() * 6, t: 0, tapa, hoja: 0 };
    cat.detalle = STUDY_PRE + titulo; refreshUI();
  }
}
function lifeUpdate(dt) {
  // siesta si no pasa nada por un rato
  if (cat.mode === 'espera' && !subs.length && T - lastAct > napAfter) setMode('dormir', 'Zzz… despertalo con un clic o con trabajo');
  study(dt);
  // gotita de estrés
  if (cat.stress > 0.5 && Math.random() < dt * 0.8) particles.push({ k: 'drop', x: cat.x + 18, y: cat.y - 118, vy: -10, life: 0.8, max: 0.8 });
  // tipeo y ruedas
  workSounds(dt);
  if (cat === CAT1) updateRumble(Math.hypot(cat.vx, cat.vy));
}

/* ============ Conexión en vivo con Claude Code ============ */
let CTX_LIMIT = Number(localStorage.getItem('taller.ctx') || 200000);
let liveOn = false, ctxNow = 0;
const hist = [];
function logHist(text) {
  text = tr(text);
  const d = new Date();
  hist.unshift(`<li><time>${d.toTimeString().slice(0, 8)}</time>${text.replace(/</g, '&lt;')}</li>`);
  hist.length = Math.min(hist.length, 60);
  const ul = document.getElementById('histList'); if (ul) ul.innerHTML = hist.join('');
}
const TOOL_TXT = {
  Read: 'leyó', Grep: 'buscó', Glob: 'buscó archivos', Edit: 'editó', Write: 'escribió', MultiEdit: 'editó',
  Bash: 'corrió', PowerShell: 'corrió', WebSearch: 'buscó en la web', WebFetch: 'leyó una página', Skill: 'abrió el skill',
  Agent: 'lanzó un subagente', Task: 'lanzó un subagente', AskUserQuestion: 'te hizo una pregunta',
};
function specials(tool, detail, post) {
  const t = tool.toLowerCase(), d = (detail || '').toLowerCase();
  if (!post) {
    if (t === 'skill') { OBJ.libros.pop = 2.2; sfx('page'); }
    if (t === 'websearch' || t === 'webfetch' || /browser|navigate|playwright/.test(t)) OBJ.antena.on = 3;
    if (/^(edit|multiedit|write|notebookedit)$/.test(t)) ot.edit = 2.2;
    if (/memory|memoria/.test(d) || /memory/.test(t)) { OBJ.cajon.open = 2.4; sfx('drawer'); }
    if (/drive|gdrive/.test(t)) { OBJ.archivo.open = 2; sfx('drawer'); }
    if (/calendar/.test(t)) { OBJ.calendario.flip = 0.8; sfx('page'); }
    if (/(npm|pnpm|yarn) (i|install|add)|pip install|cargo add/.test(d)) OBJ.paquete.drop = 0.001;
  } else {
    if (/vercel|netlify|deploy/.test(t + ' ' + d) && !OBJ.cohete.fly) OBJ.cohete.fly = 0.001;
    if (/stripe|payment|pago/.test(t)) { OBJ.caja.ring = 1; sfx('cling'); }
    if (/gh pr merge|merge_pull_request|git merge/.test(t + ' ' + d)) festejo('¡Mergeado!');
  }
}
/* ---- reacciones a lo que pasa de verdad ---- */
const TEST_RE = /\b(pytest|jest|vitest|mocha|playwright test|npm (run )?test|yarn test|pnpm (run )?test|go test|cargo test|dotnet test|unittest|phpunit|rspec|ctest)\b/i;
const BENCH = [1036, 371];
function humo(x, y, n = 10) {
  for (let i = 0; i < n; i++) particles.push({ k: 'humo', x: x + (Math.random() - 0.5) * 16, y: y - Math.random() * 6, vx: (Math.random() - 0.5) * 18, r: 3 + Math.random() * 4, life: 1.6 + Math.random() * 1.2, max: 2.8 });
}
const reacciones = {
  testsFallan() { humo(...BENCH, 14); setTimeout(() => humo(...BENCH, 8), 500); popWord(BENCH[0], BENCH[1] - 30, '¡fsss!', '#ffb0a0', 16); sfx('hiss'); cat.hint = 'inspeccionar'; logHist('Los tests fallaron: salió humo del banco'); },
  testsPasan() { popStars(BENCH[0], BENCH[1] - 10, 12, '140,255,150', 40); popWord(BENCH[0], BENCH[1] - 30, '¡pasan!', '#c8ffb8', 15); sfx('commit'); logHist('Los tests pasaron'); },
  commit() { const [hx, hy] = catHead(cat); popStars(cat.x, cat.y - 110, 16, '255,220,140', 60); popWord(hx, hy - 6, '¡commit!', '#ffe0a0', 17); sfx('commit'); cat.bv = -60; logHist('Hizo un commit'); },
  archivoGrande(lines) { const [hx, hy] = catHead(cat); popWord(hx, hy, lines > 1500 ? '¡uff, enorme!' : '¡uff!', '#fff4dc', 15); for (let i = 0; i < 3; i++) particles.push({ k: 'drop', x: cat.x + 16 + i * 5, y: cat.y - 120, vy: -30, life: 0.8, max: 0.8 }); cat.hint = 'leer'; },
  archivoNuevo() { const [hx, hy] = catHead(cat); popWord(hx, hy, '¡nuevo!', '#d8f0ff', 13); sfx('page'); },
};
function pluginForTool(tool, detail) {
  if (/^mcp__/i.test(tool)) return pluginFor(tool);
  if (/^(bash|powershell)$/i.test(tool)) return pluginFor(' ' + (detail || '').split(' ').slice(0, 2).join(' ') + ' ');
  if (/^web(search|fetch)$/i.test(tool)) return PLUGINS.find(p => p.id === 'web');
  return null;
}
// Entre una acción y otra, Claude escribe texto (su respuesta o lo que piensa) y no llega ningún hook.
// Si pasa un ratito sin novedades durante un turno, el gato se va a la PC a teclear.
function writingSoon(delay) {
  clearTimeout(curActor.writeTimer);
  curActor.writeTimer = later(() => {
    if (!busyStart || (IMG.phase && IMG.phase !== 'idle') || ['permiso', 'dormir', 'cafe'].includes(cat.mode)) return;
    setMode('codigo', 'Escribiendo la respuesta'); cat.hint = 'teclear'; refreshUI();
  }, delay);
}
/* ---- Varias charlas a la vez: cada sesión de Claude Code tiene su gato (hasta dos) ---- */
const STALE = 6 * 60;                 // una sesión sin novedades por 6 min se da por terminada
const ACT1 = { cat: CAT1, session: '', seen: 0 };
let ACT2 = null, curActor = ACT1;
// corre fn con 'cat' y los relojes de ese actor, y después deja todo como estaba
function withActor(a, fn) {
  if (!a || a === curActor) return fn();
  const prev = curActor;
  prev.busyStart = busyStart; prev.lastAct = lastAct; prev.ctxNow = ctxNow;
  cat = a.cat; busyStart = a.busyStart || 0; lastAct = a.lastAct ?? T; ctxNow = a.ctxNow || 0; curActor = a;
  try { return fn(); } finally {
    a.busyStart = busyStart; a.lastAct = lastAct; a.ctxNow = ctxNow;
    cat = prev.cat; busyStart = prev.busyStart; lastAct = prev.lastAct; ctxNow = prev.ctxNow; curActor = prev;
  }
}
function later(fn, ms) { const a = curActor; return setTimeout(() => { if (a === ACT1 || a === ACT2) withActor(a, fn); }, ms); }
eachCat = fn => { fn(); if (ACT2) withActor(ACT2, fn); };
const freeActor = a => !a.session || T - a.seen > STALE;
function actorFor(session) {
  if (!session) return ACT1;
  const mine = [ACT1, ACT2].find(a => a && a.session === session);
  let a = mine;
  if (!a) {
    if (freeActor(ACT1)) a = ACT1;
    else if (!ACT2) a = ACT2 = newActor2();
    else if (freeActor(ACT2)) a = ACT2;
    else a = ACT1.seen < ACT2.seen ? ACT1 : ACT2;   // tres o más charlas: comparten
    a.session = session;
  }
  a.seen = T;
  return a;
}
// el segundo gato: otro pelaje, otro collar y sus propios lugares en cada estación
function newActor2() {
  const furKey = perfil.pelaje === 'canela' ? 'humo' : 'canela', f = FUR[furKey];
  const c = {
    x: 612, y: 548, appear: 0, vx: 0, vy: 0, a: Math.PI / 2, spin: 0, wheel: 0, mode: 'espera', station: 'espera', prevWork: 'espera', detalle: '',
    lean: 0, blink: 0, blinkT: 2.7, sip: 0, sipT: 6, sipping: false, coffee: 1, ear: 0, earT: 4, armPh: 0, tailPh: 1.4, err: 0, modeT: 0,
    hyper: CAT1.hyper, look: 0, second: true,
    pal: { body: f.body, shade: f.shade, high: f.high, inner: f.inner, eye: perfil.ojos === '#f2c14e' ? '#6fd3f2' : '#f2c14e', collar: '#3f7fd0', led: '#bfe3ff' },
    spots: { espera: [612, 548], codigo: [540, 476], plan: [604, 424], banco: [1052, 514], skill: [548, 560], git: [540, 476], cafe: [705, 612] },
    faces: { plan: [-0.55, -1], skill: [-0.8, 0.5], cafe: [1, -0.3] },
  };
  for (const k in CAT1) if (!(k in c)) { const v = CAT1[k]; c[k] = Array.isArray(v) ? [] : (v && typeof v === 'object') ? null : v; }
  CAT2 = c; poof(c.x, c.y, 12);
  popStars(c.x, c.y - 100, 12, '191,227,255', 40); popWord(c.x, c.y - 150, '¡hola!', '#d8ecff', 15); sfx('pop');
  logHist('Llegó otra charla: apareció un segundo gato');
  return { cat: c, session: '', seen: T, busyStart: 0, lastAct: T, ctxNow: 0 };
}
function byeActor2() {
  const c = CAT2;
  popStars(c.x, c.y - 100, 10, '191,227,255', 40); popWord(c.x, c.y - 150, '¡chau!', '#d8ecff', 15); sfx('pop');
  c.leaving = true; c.appear = 1; ghosts.push(c); poof(c.x, c.y, 12);   // se desvanece en vez de desaparecer de golpe
  clearTimeout(ACT2.writeTimer); CAT2 = null; ACT2 = null; refreshUI();
}
function handleHook(ev) {
  const a = actorFor(ev.session);
  withActor(a, () => handleOne(ev));
  refreshUI();
}
function handleOne(ev) {
  liveOn = true; cat.coffeeLive = true;
  clearTimeout(curActor.writeTimer);
  if (ev.ctx) { ctxNow = ev.ctx; if (ev.ctx > CTX_LIMIT && (!window.TCFG || TCFG.contexto === 'auto')) CTX_LIMIT = 1000000; cat.coffee = clamp(1 - ev.ctx / CTX_LIMIT, 0.03, 1); }
  const tool = ev.tool || '', det = ev.detail || '';
  switch (ev.hook) {
    case 'SessionStart': setMode('espera', 'Sesión nueva'); logHist('Arrancó una sesión'); break;
    case 'UserPromptSubmit': busyStart = busyStart || T || 1; setMode('pensando', 'Leyendo tu pedido'); logHist('Recibió tu pedido'); writingSoon(2600); break;
    case 'PreToolUse': {
      if (!busyStart) busyStart = T;
      if (/^(agent|task)$/i.test(tool)) { spawnSub(det || 'Subagente', ev.id); logHist(`lanzó un subagente: ${det}`); break; }
      if (isImageTool(tool, ev.cmd || det)) { imgStart(det); logHist(`generó una imagen ${det}`); break; }
      const p = pluginForTool(tool, det);
      if (p) { p.state = 'activo'; refreshUI(); }
      specials(tool, ev.cmd || det, false);
      if (/^write$/i.test(tool)) reacciones.archivoNuevo();
      if (/^skill$/i.test(tool) || (/^read$/i.test(tool) && /skill\.md/i.test(det))) {
        const nom = (det || '').replace(/[\\/]?skill\.md$/i, '').split(/[\\/:]/).filter(Boolean).pop() || '';
        OBJ.libros.pop = 2.2; sfx('page'); setMode('skill', nom ? `Aprendiendo la skill ${nom}` : 'Aprendiendo una skill');
        logHist(`abrió el skill ${nom}`); break;
      }
      const gcmd = ev.cmd || det;
      if (/^(bash|powershell)$/i.test(tool) && GIT_RE.test(gcmd)) { setMode('git', det || gcmd); gitBox.start(); }
      else if (/^bash|powershell$/i.test(tool) && p) setMode(p.st, det); else taller.herramienta(tool, 'inicio', det);
      logHist(`${TOOL_TXT[tool] || tool.replace(/^mcp__/, '').replace(/__/g, ' › ')} ${det}`);
      break;
    }
    case 'PostToolUse': case 'PostToolUseFailure': {
      // si estaba pidiendo permiso, la herramienta ya corrió: le dijiste que sí, sigue trabajando
      if (cat.mode === 'permiso') setMode(cat.prevWork && cat.prevWork !== 'espera' ? cat.prevWork : 'pensando', 'Le diste el OK: sigue');
      if (/^(agent|task)$/i.test(tool)) { releaseSub(ev.id); break; }
      if (isImageTool(tool, ev.cmd || det)) { imgDone(!ev.error); if (ev.error) setMode('error', 'No salió la imagen'); break; }
      const p = pluginForTool(tool, det);
      if (p) { p.state = ev.error ? 'error' : 'ok'; refreshUI(); }
      const cmd = ev.cmd || det;
      const shell = /^(bash|powershell)$/i.test(tool);
      if (shell && TEST_RE.test(cmd)) { if (ev.error) reacciones.testsFallan(); else reacciones.testsPasan(); }
      if (shell && !ev.error && /\bgit commit\b/.test(cmd)) { gitBox.sellar(); reacciones.commit(); }
      if (!ev.error && /\bgit merge\b|\bgh pr merge\b|merge_pull_request|\bgit pull\b|\bgit rebase\b/.test(cmd + ' ' + (ev.tool || ''))) { GITSCR.merge = 1; sfx('commit'); }
      if (shell && !ev.error && /\bgit push\b|\bgh pr create\b/.test(cmd)) gitBox.enviar(/\bgh pr\b/.test(cmd));
      if (/^read$/i.test(tool) && ev.lines > 400) reacciones.archivoGrande(ev.lines);
      if (ev.error) { setMode('error', `${tool} falló`); logHist(`falló ${tool} ${det}`); }
      else specials(tool, cmd, true);
      const learned = cat.mode === 'skill' && !ev.error;
      if (learned) later(() => { if (cat.mode === 'skill') { popWord(cat.x, cat.y - 150, '¡aprendido!', '#ffe29a', 16); popStars(cat.x, cat.y - 110, 10, '255,226,150', 40); sfx('chime'); } }, 5200);
      writingSoon(learned ? 6500 : ev.error ? 3200 : 1800);
      break;
    }
    case 'Notification': {
      const msg = ev.message || '';
      if (ev.ntype === 'permission_prompt' || /permission|permiso|approve|aprob/i.test(msg)) { setMode('permiso', 'Necesita tu OK'); logHist('Pidió permiso'); }
      else if (ev.ntype === 'idle_prompt' || /waiting|esperando/i.test(msg)) { setMode('espera', 'Esperando tu respuesta'); }
      break;
    }
    case 'PreCompact': setMode('cafe', 'Compactando la memoria: café nuevo'); logHist('Compactó la conversación'); break;
    case 'Stop': {
      const dur = busyStart ? T - busyStart : 0; busyStart = 0;
      PLUGINS.forEach(p => { if (p.state === 'activo') p.state = 'ok'; });
      setMode('listo', 'Terminó su turno');   // termina el turno aunque el último aviso haya sido de permiso
      if (dur > 180) later(() => { if (cat.mode === 'espera') setMode('bostezo'); }, 3200);
      logHist(`Terminó (${Math.round(dur)} s de trabajo)`);
      break;
    }
  }
  refreshUI();
}
function connect() {
  if (!/^https?:/.test(location.protocol) || !window.EventSource) return;
  const es = new EventSource('/events');
  es.onopen = () => { setLive(true); };
  es.onmessage = e => { try { handleHook(JSON.parse(e.data)); } catch (err) { console.warn(err); } };
  es.onerror = () => setLive(false);
}
function setLive(on) {
  const d = document.getElementById('nowDot'); if (!d) return;
  d.classList.toggle('on', on); d.title = tr(on ? 'Conectado a Claude Code' : 'Sin conexión en vivo');
}

/* ============ Ventana flotante y modo compacto ============ */
let pipWin = null;
async function flotar() {
  if (pipWin) { pipWin.close(); return; }
  if (!('documentPictureInPicture' in window)) { window.open('?compacto=1', 'taller', 'width=760,height=460'); return; }
  const last = JSON.parse(localStorage.getItem('taller.pip') || '[560,330]');
  pipWin = await documentPictureInPicture.requestWindow({ width: last[0], height: last[1] });
  pipWin.addEventListener('resize', () => localStorage.setItem('taller.pip', JSON.stringify([pipWin.innerWidth, pipWin.innerHeight])));
  document.querySelectorAll('style').forEach(s => pipWin.document.head.appendChild(s.cloneNode(true)));
  pipWin.document.title = document.title;
  closeMenu();
  pipWin.document.body.className = 'pip';
  pipWin.document.body.style.cssText = 'margin:0;background:#1d1a17;color:#eadfcf;font:13px "Segoe UI",sans-serif;overflow:hidden';
  const mini = document.getElementById('mini');
  pipWin.document.body.append(stage, mini);
  RAF = cb => pipWin.requestAnimationFrame(cb);
  // en la ventana de atrás: aviso en vez de pantalla vacía
  const away = document.createElement('div'); away.id = 'away';
  away.innerHTML = `<div class="card"><div class="mug">☕</div><b>${(window.catName || 'Claude').replace(/</g, '&lt;')} está en la ventanita flotante</b>
    <p>Podés <b>minimizar</b> esta ventana: la ventanita sigue arriba de todo.<br>No la cierres, porque se cierra también la ventanita.</p>
    <button id="awayBack">Traer el taller acá</button></div>`;
  translateDom(away); document.body.appendChild(away); document.body.classList.add('away');
  away.querySelector('#awayBack').onclick = () => pipWin && pipWin.close();
  pipWin.addEventListener('pagehide', () => {
    away.remove(); document.body.classList.remove('away');
    document.getElementById('holder').append(stage);
    document.getElementById('ui').before(mini);
    pipWin = null;
    RAF = cb => requestAnimationFrame(cb); RAF(frame);
    refreshExtrasUI();
  });
  refreshExtrasUI();
}
if (new URLSearchParams(location.search).has('compacto')) document.body.classList.add('compacto');

/* ============ Barra principal ============ */
function refreshExtrasUI() {
  const sb = document.getElementById('btnSonido');
  sb.classList.toggle('on', soundOn); sb.title = tr(soundOn ? 'Sonido: prendido' : 'Sonido: apagado');
  const fb = document.getElementById('btnFlotar');
  fb.classList.toggle('on', !!pipWin); fb.querySelector('b').textContent = tr(pipWin ? 'Volver al taller' : 'Modo compañero');
  document.getElementById('ctxTag').textContent = ctxNow ? `${Math.round(ctxNow / 1000)}k / ${Math.round(CTX_LIMIT / 1000)}k` : '';
  // plugins en uso (solo lectura): los que no están en reposo
  const use = PLUGINS.filter(p => !p.hidden && p.state !== 'idle' && p.state !== 'off');
  const html = use.map(p => `<span class="chip"><span class="dot" style="background:${PCOLOR[p.state]}"></span>${p.name} · ${PSTATE[p.state]}</span>`).join('');
  const pu = document.getElementById('plugUse'); if (pu.innerHTML !== html) pu.innerHTML = html;
  if (typeof syncDebug === 'function') syncDebug();
}
function setSound(on) {
  soundOn = on; localStorage.setItem('taller.sonido', on ? '1' : '0');
  if (on) { ac(); sfx('pop'); }
  refreshExtrasUI(); if (typeof syncMenu === 'function') syncMenu();
}
document.getElementById('btnFlotar').onclick = flotar;
document.getElementById('btnSonido').onclick = () => setSound(!soundOn);

/* ============ Ajustes (se guardan en este navegador) ============ */
const FUR = {
  negro: { label: 'Negro noche', body: '#26262e', shade: '#1b1b21', high: '#3e3e4c', inner: '#5d4252' },
  carbon: { label: 'Carbón', body: '#3a3b44', shade: '#2c2d35', high: '#55576a', inner: '#6d5060' },
  azul: { label: 'Azul medianoche', body: '#232a3d', shade: '#192032', high: '#3a4766', inner: '#5a4660' },
  humo: { label: 'Gris humo', body: '#6a6d79', shade: '#575a65', high: '#8a8e9c', inner: '#8a6a78' },
  canela: { label: 'Canela', body: '#8a5a36', shade: '#6e4528', high: '#a87650', inner: '#b07a78' },
};
const EYES = { '#b8ee4e': 'Lima', '#f2c14e': 'Ámbar', '#6fd3f2': 'Celeste', '#b48cff': 'Violeta', '#ff8fb1': 'Rosa', '#ff9b4a': 'Naranja' };
const COLLAR_COLS = { '#a8743a': 'Cuero', '#d14a3a': 'Rojo', '#3f8fd1': 'Azul', '#3fae6a': 'Verde', '#c75a8c': 'Fucsia', '#e0c04a': 'Dorado', '#2b2b30': 'Negro' };
const PERFIL_DEF = { nombre: 'Claude', pelaje: 'negro', ojos: '#b8ee4e', collar: '#a8743a', ocultos: [],
  palabras: true, chispas: true, hyper: false, siesta: 75, contexto: 'auto', sonTrabajo: true, sonAvisos: true, ruedas: true };
let perfil = Object.assign({}, PERFIL_DEF, JSON.parse(localStorage.getItem('taller.perfil') || '{}'));
window.TCFG = perfil;
function applyPerfil() {
  const f = FUR[perfil.pelaje] || FUR.negro;
  Object.assign(cat.pal, { body: f.body, shade: f.shade, high: f.high, inner: f.inner, eye: perfil.ojos, collar: perfil.collar });
  window.catName = (perfil.nombre || 'Claude').slice(0, 24);
  document.title = tr(`Taller de ${window.catName}`);
  PLUGINS.forEach(p => { p.hidden = perfil.ocultos.includes(p.id); });
  cat.hyper = !!perfil.hyper;
  napAfter = perfil.siesta > 0 ? perfil.siesta : Infinity;
  if (perfil.contexto === '200k') CTX_LIMIT = 200000;
  else if (perfil.contexto === '1m') CTX_LIMIT = 1000000;
  else CTX_LIMIT = ctxNow > 200000 ? 1000000 : 200000;
  if (ctxNow) cat.coffee = clamp(1 - ctxNow / CTX_LIMIT, 0.03, 1);
  window.TCFG = perfil;
  localStorage.setItem('taller.perfil', JSON.stringify(perfil));
  refreshUI(); refreshExtrasUI();
}
function objHidden(key) { const o = OBJ[key]; return !!(o && o.plugin && perfil.ocultos.includes(o.plugin)); }

const menuEl = document.getElementById('menu');
const sec = t => menuEl.querySelector(`section[data-tab="${t}"]`);
const fld = (label, ctrl, sub) => `<div class="fld"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span>${ctrl}</div>`;
const tg = (id, title) => `<input type="checkbox" class="tg" id="${id}" title="${title || ''}">`;
const opts = (o) => Object.entries(o).map(([v, l]) => `<option value="${v}">${l}</option>`).join('');

translateData();
sec('gato').innerHTML = `
  ${fld('Nombre', '<input type="text" id="pfNombre" maxlength="24">')}
  ${fld('Pelaje', `<select id="pfPelaje">${Object.entries(FUR).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select>`)}
  ${fld('Ojos', `<div class="sw" id="pfOjos">${Object.entries(EYES).map(([c, n]) => `<button title="${n}" data-c="${c}" style="background:${c}"></button>`).join('')}</div>`)}
  ${fld('Collar', `<div class="sw" id="pfCollar">${Object.entries(COLLAR_COLS).map(([c, n]) => `<button title="${n}" data-c="${c}" style="background:${c}"></button>`).join('')}</div>`)}
  ${fld('Siesta', `<select id="pfSiesta">${opts({ 30: 'A los 30 s sin trabajo', 75: 'Al minuto y algo', 180: 'A los 3 minutos', 600: 'A los 10 minutos', 0: 'Nunca' })}</select>`)}
  <details class="mas"><summary>Más</summary>
    ${fld('Onomatopeyas', tg('pfPalabras'), '“tac tac”, “bzzt”, “¡ajá!”…')}
    ${fld('Chispitas y estrellitas', tg('pfChispas'))}
  </details>`;

sec('taller').innerHTML = `
  ${fld('Luz', `<select id="pfLuz">${opts({ auto: 'Según la hora real', manana: 'Mañana', dia: 'Mediodía', tarde: 'Atardecer', noche: 'Noche' })}</select>`)}
  <details class="mas"><summary>Plugins en el estante</summary>
    <div class="pls" id="pfPlugins"></div>
  </details>
  <details class="mas"><summary>Más</summary>
    ${fld('Hyper-foco', tg('pfHyper'), 'Trabaja y rueda más rápido')}
  </details>`;

sec('sonido').innerHTML = `
  ${fld('Sonido', tg('pfSonido'))}
  ${fld('Volumen', '<input type="range" id="pfVol" min="0" max="100">')}
  <details class="mas"><summary>Más</summary>
    ${fld('Ruiditos de trabajo', tg('pfSonTrabajo'), 'Teclas, soldador, papel, café')}
    ${fld('Avisos', tg('pfSonAvisos'), 'Terminó, pide permiso, error (marimba suave)')}
    ${fld('Ruedas de la silla', tg('pfRuedas'))}
  </details>`;

sec('conexion').innerHTML = `
  <div class="okline"><span class="ndot" id="pfDot"></span><span id="pfLive"></span></div>
  <p class="note" id="pfHow"></p>
  <div class="row" style="margin:8px 0 4px"><button id="pfConnect">Conectar en 1 clic</button><button id="pfDisconnect" class="link" style="margin-left:auto">Desconectar</button></div>
  ${fld('Idioma', '<select id="pfLang"><option value="es">Español</option><option value="en">English</option></select>', LANG === 'es' ? 'Language' : 'Idioma')}
  <div id="pfAuto">
    ${fld('Levantar el taller solo', tg('pfAutoSrv'), 'Al abrir una sesión de Claude Code')}
  </div>
  <details class="mas" id="pfPriv"><summary>Privacidad</summary>
  <ul class="priv">
    <li><b>Qué ve:</b> solo las acciones de Claude Code: qué herramienta usa (leer, editar, correr un comando, lanzar un subagente…), el nombre del archivo o el comando abreviado, si salió bien o mal, los avisos de permiso y cuánto contexto lleva la sesión.</li>
    <li><b>Del chat y los límites:</b> con la extensión de Chrome, del chat de claude.ai ve solo si Claude está pensando, escribiendo o terminó. El % usado de tus límites llega por la extensión o por la barra de estado de Claude Code.</li>
    <li><b>Qué no ve:</b> el texto de tus mensajes, las respuestas de Claude ni el contenido de tus archivos.</li>
    <li><b>Dónde queda:</b> en tu computadora. Pasa por un servidor local (127.0.0.1) que nadie más puede ver; nada sale a internet ni se guarda en disco: el historial se borra al cerrar el taller.</li>
    <li><b>De dónde lo saca:</b> de los hooks de Claude Code o, si no están, de los registros de sesión de tu PC, de los que toma solo esos datos.</li>
  </ul></details>
  <details class="mas"><summary>Más</summary>
    ${fld('Contexto máximo', `<select id="pfCtx">${opts({ auto: 'Automático', '200k': '200 mil tokens', '1m': '1 millón de tokens' })}</select>`, 'Define cuándo se vacía la taza')}
    ${fld('Abrir la ventanita', tg('pfAutoWin'), 'Además del servidor')}
    <p class="note" id="pfAutoNote"></p>
    <button id="pfReset" class="btnwide">Volver todo a lo de fábrica</button>
  </details>`;

translateDom(menuEl); translateDom(document.getElementById('ui'));
const $ = id => document.getElementById(id);
$('pfLang').value = LANG;
$('pfLang').onchange = e => { localStorage.setItem('taller.lang', e.target.value); location.reload(); };
window.addEventListener('storage', e => { if (e.key === 'taller.lang') location.reload(); });
function syncMenu() {
  $('pfNombre').value = perfil.nombre; $('pfPelaje').value = perfil.pelaje;
  $('pfOjos').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.c === perfil.ojos));
  $('pfCollar').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.c === perfil.collar));
  $('pfPalabras').checked = perfil.palabras; $('pfChispas').checked = perfil.chispas; $('pfSiesta').value = String(perfil.siesta);
  $('pfLuz').value = lightMode; $('pfHyper').checked = perfil.hyper;
  $('pfPlugins').innerHTML = PLUGINS.map(p => `<label><input type="checkbox" data-id="${p.id}" ${perfil.ocultos.includes(p.id) ? '' : 'checked'}>${p.name}</label>`).join('');
  $('pfSonido').checked = soundOn; $('pfVol').value = Math.round(soundVol * 100);
  $('pfSonTrabajo').checked = perfil.sonTrabajo; $('pfSonAvisos').checked = perfil.sonAvisos; $('pfRuedas').checked = perfil.ruedas;
  $('pfCtx').value = perfil.contexto;

}
const set = (k, v) => { perfil[k] = v; applyPerfil(); };
$('pfNombre').oninput = e => set('nombre', e.target.value.trim() || 'Claude');
$('pfPelaje').onchange = e => set('pelaje', e.target.value);
$('pfOjos').onclick = e => { if (e.target.dataset.c) { set('ojos', e.target.dataset.c); syncMenu(); } };
$('pfCollar').onclick = e => { if (e.target.dataset.c) { set('collar', e.target.dataset.c); syncMenu(); } };
$('pfPalabras').onchange = e => set('palabras', e.target.checked);
$('pfChispas').onchange = e => set('chispas', e.target.checked);
$('pfSiesta').onchange = e => set('siesta', +e.target.value);
$('pfLuz').onchange = e => { lightMode = e.target.value; localStorage.setItem('taller.luz', lightMode); };
$('pfHyper').onchange = e => set('hyper', e.target.checked);
$('pfPlugins').onchange = () => set('ocultos', [...$('pfPlugins').querySelectorAll('input:not(:checked)')].map(x => x.dataset.id));
$('pfSonido').onchange = e => setSound(e.target.checked);
$('pfVol').oninput = e => setVolume(e.target.value / 100);
$('pfVol').onchange = () => sfx('key');
$('pfSonTrabajo').onchange = e => set('sonTrabajo', e.target.checked);
$('pfSonAvisos').onchange = e => set('sonAvisos', e.target.checked);
$('pfRuedas').onchange = e => set('ruedas', e.target.checked);
$('pfCtx').onchange = e => set('contexto', e.target.value);
$('pfReset').onclick = () => {
  perfil = JSON.parse(JSON.stringify(PERFIL_DEF)); lightMode = 'auto'; localStorage.setItem('taller.luz', 'auto');
  setVolume(0.6); applyPerfil(); syncMenu();
};
// arranque automático: lo guarda el servidor local en config.json
function showConn(c) {
  const live = document.getElementById('nowDot').classList.contains('on');
  $('pfDot').classList.toggle('on', live && !!c);
  if (!c) {
    $('pfLive').textContent = tr('El servidor del taller no responde');
    $('pfHow').textContent = tr('Abrí la app del taller y volvé a esta pestaña.');
    $('pfConnect').disabled = $('pfDisconnect').disabled = true; return;
  }
  $('pfConnect').disabled = false; $('pfDisconnect').disabled = !c.hooks;
  // ya conectado pero sin la barra de estado (que trae el % del límite): se ofrece sumarla
  const falta = c.hooks && c.barra === false;
  $('pfConnect').style.display = c.hooks && !falta ? 'none' : '';
  $('pfConnect').textContent = tr(falta ? 'Sumar el % del límite' : 'Conectar en 1 clic');
  $('pfDisconnect').style.display = c.hooks ? '' : 'none';
  if (c.hooks) {
    $('pfLive').textContent = tr(c.hooks_activos ? 'Conectado con hooks: ve todo en vivo' : 'Hooks instalados: esperando actividad de Claude Code');
    $('pfHow').textContent = '';
  } else {
    $('pfLive').textContent = tr('Leyendo tus sesiones de Claude Code');
    $('pfHow').textContent = tr('Sin hooks, el taller lee solo los registros locales (~/.claude/projects): ve pedidos, herramientas, errores y fin de turno. Para ver también cuándo pide permiso, conectalo en 1 clic: agrega los hooks a ~/.claude/settings.json (guarda una copia antes).');
  }
}
async function connectHooks(on) {
  try {
    const r = await fetch(on ? '/connect' : '/disconnect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    const c = await r.json(); if (c.error) throw new Error(c.error);
    showConn(c); logHist(on ? 'Conectó los hooks de Claude Code' : 'Sacó los hooks de Claude Code');
  } catch (e) { $('pfLive').textContent = tr('No se pudo: ' + (e.message || 'sin servidor')); }
}
$('pfConnect').onclick = () => connectHooks(true);
$('pfDisconnect').onclick = () => connectHooks(false);
async function loadAuto() {
  try {
    const r = await fetch('/config', { cache: 'no-store' }); if (!r.ok) throw 0;
    const c = await r.json(); showConn(c);
    $('pfAutoSrv').checked = !!c.auto_servidor; $('pfAutoWin').checked = !!c.auto_ventana; $('pfAutoWin').disabled = !c.auto_servidor;
    $('pfAuto').style.opacity = 1; $('pfAutoNote').textContent = '';
    if (c.app) {
      // versión app (sin Python): se abre con Windows, y la ventanita es siempre la app
      const f = $('pfAutoSrv').closest('.fld').querySelector('span');
      f.innerHTML = `${tr('Abrir con Windows')}<small>${tr('Se abre solo al prender la compu')}</small>`;
      $('pfAutoWin').closest('.fld').style.display = 'none';
    }
  } catch (e) {
    showConn(null);
    $('pfAuto').style.opacity = 0.45; $('pfAutoSrv').disabled = $('pfAutoWin').disabled = true;
    $('pfAutoNote').textContent = tr('Para cambiar esto hace falta el servidor del taller (o editá config.json).');
  }
}
async function saveAuto() {
  try {
    await fetch('/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ auto_servidor: $('pfAutoSrv').checked, auto_ventana: $('pfAutoWin').checked }) });
  } catch (e) { /* sin servidor */ }
  loadAuto();
}
$('pfAutoSrv').onchange = saveAuto; $('pfAutoWin').onchange = saveAuto;

// abrir / cerrar el menú
function openMenu(tab) {
  document.body.classList.add('menu-open'); syncMenu(); loadAuto();
  if (tab) showTab(tab);
}
function closeMenu() { document.body.classList.remove('menu-open'); }
function showTab(t) {
  menuEl.querySelectorAll('section').forEach(s => s.classList.toggle('on', s.dataset.tab === t));
  menuEl.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  $('dbgToggle').classList.toggle('on', t === 'debug');
}
menuEl.querySelectorAll('#tabs button').forEach(b => b.onclick = () => showTab(b.dataset.tab));

$('menuClose').onclick = closeMenu; $('scrim').onclick = closeMenu;
$('dbgToggle').onclick = () => showTab(menuEl.querySelector('section[data-tab="debug"]').classList.contains('on') ? 'gato' : 'debug');
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeMenu();
  if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) { e.preventDefault(); openMenu('debug'); }
});
// botón chiquito sobre la escena (para la vista compacta, donde no hay barra)
{
  const g = document.createElement('button'); g.id = 'gear'; g.title = 'Ajustes';
  g.innerHTML = '<svg viewBox="0 0 20 20" class="ico"><path d="M3 5.5h9M15 5.5h2M3 10h3M9 10h8M3 14.5h7M13 14.5h4"/><circle cx="13.5" cy="5.5" r="1.6"/><circle cx="7.5" cy="10" r="1.6"/><circle cx="11.5" cy="14.5" r="1.6"/></svg>';
  g.onclick = e => { e.stopPropagation(); openMenu(); };
  document.getElementById('stage').appendChild(g);
}

/* ============ Simular / Debug (oculto por defecto) ============ */
$('btnSiesta').onclick = () => setMode('dormir', 'Zzz…');
$('btnBostezo').onclick = () => setMode('bostezo');
$('btnFestejo').onclick = () => festejo('¡PR mergeado!');
$('btnTestMal').onclick = () => { setMode('banco', 'Corriendo los tests'); setTimeout(() => reacciones.testsFallan(), 1500); };
$('btnTestBien').onclick = () => { setMode('banco', 'Corriendo los tests'); setTimeout(() => reacciones.testsPasan(), 1500); };
$('btnImagen').onclick = () => { imgStart('un gato astronauta'); setTimeout(() => imgDone(true), 6500); };
$('btnUff').onclick = () => { setMode('codigo', 'Leyendo un archivo enorme'); setTimeout(() => reacciones.archivoGrande(2400), 900); };
$('btnDeploy').onclick = () => { if (!OBJ.cohete.fly) OBJ.cohete.fly = 0.001; setMode('banco', 'Publicando'); };
$('btnCommit').onclick = () => { setMode('git', 'git commit'); gitBox.start(); setTimeout(() => { gitBox.sellar(); reacciones.commit(); }, 2500); setTimeout(() => gitBox.enviar(false), 4800); };
$('btnSkill').onclick = () => { OBJ.libros.pop = 2.2; sfx('page'); setMode('skill', 'Aprendiendo una skill'); };
$('btnMemoria').onclick = () => { OBJ.cajon.open = 2.4; sfx('drawer'); setMode('codigo', 'Guardando un recuerdo'); };
$('dbgCafe').oninput = e => { cat.coffee = e.target.value / 100; };
function syncDebug() {
  if (!menuEl.querySelector('section[data-tab="debug"]').classList.contains('on')) return;
  if (document.activeElement !== $('dbgCafe')) $('dbgCafe').value = Math.round(cat.coffee * 100);
}

applyPerfil(); syncMenu();
if (!localStorage.getItem('taller.privacidad')) {
  const n = document.createElement('div'); n.id = 'privToast';
  n.innerHTML = `<svg viewBox="0 0 20 20" class="ico"><rect x="4" y="9" width="12" height="8" rx="2"/><path d="M7 9V6.5a3 3 0 0 1 6 0V9"/></svg>
    <div><b>El gato no lee tus conversaciones.</b> Solo ve las acciones de Claude Code (qué herramienta usa y si salió bien) y todo queda en tu computadora.</div>
    <button class="link" id="privMore">Más info</button><button id="privOk">Entendido</button>`;
  translateDom(n); document.getElementById('stage').appendChild(n);
  const done = () => { localStorage.setItem('taller.privacidad', '1'); n.remove(); };
  n.querySelector('#privOk').onclick = done;
  n.querySelector('#privMore').onclick = () => { done(); openMenu('conexion'); document.getElementById('pfPriv').open = true; };
}

/* ============ Tooltips de los objetos nuevos ============ */
live.addEventListener('mousemove', e => {
  const [x, y, r] = toCanvas(e);
  const o = Object.entries(OBJ).find(([k, q]) => !objHidden(k) && Math.hypot(q.x - x, q.y - 10 - y) < 16)?.[1];
  if (o && !hitCat(x, y)) {
    tip.innerHTML = `<b>${o.name}</b>${o.plugin ? '<br>' + PSTATE[pState(o.plugin)] : ''}`;
    tip.style.opacity = 1; tip.style.left = Math.min(e.clientX - r.left + 14, r.width - 200) + 'px'; tip.style.top = (e.clientY - r.top + 14) + 'px';
    live.style.cursor = 'pointer';
  }
});

/* ============ Ganchos para el núcleo ============ */
let uiTick = 0;
window.EXTRA = {
  sfx, reacciones,
  update(dt) {
    eachCat(() => lifeUpdate(dt));
    if (ACT2 && T - ACT2.seen > STALE && ['espera', 'dormir'].includes(CAT2.mode)) byeActor2();
    // los objetos con plugin activo se animan solos
    if (pState('deploy') === 'activo' && !OBJ.cohete.fly && Math.random() < dt * 0.06) OBJ.cohete.fly = 0.001;
    if (pState('npm') === 'activo' && !OBJ.paquete.drop && Math.random() < dt * 0.12) OBJ.paquete.drop = 0.001;
    if (pState('calendar') === 'activo' && OBJ.calendario.flip <= 0 && Math.random() < dt * 0.5) OBJ.calendario.flip = 0.8;
    if (pState('pagos') === 'activo' && OBJ.caja.ring <= 0 && Math.random() < dt * 0.4) OBJ.caja.ring = 1;
    if (pState('drive') === 'activo' && OBJ.archivo.open <= 0 && Math.random() < dt * 0.3) OBJ.archivo.open = 2;
    if (pState('web') === 'activo') OBJ.antena.on = Math.max(OBJ.antena.on, 0.5);
    uiTick += dt;
    if (uiTick > 0.5) {
      uiTick = 0;
      const st = document.getElementById('status'), mini = document.getElementById('mini');
      if (mini && st) { const on = document.getElementById('nowDot').classList.contains('on'); const h = `<span class="ndot${on ? ' on' : ''}"></span>${st.innerHTML}`; if (mini.innerHTML !== h) mini.innerHTML = h; }
      refreshExtrasUI();
    }
  },
  drawUnder(dt) { drawObjects(dt); },
  drawOver() {
    for (const p of particles) {
      if (p.k !== 'nota') continue;
      const age = 1 - p.life / p.max;
      p.y -= 16 / 60; p.x += Math.sin(T * 3 + p.seed) * 0.4;
      ctx.fillStyle = `rgba(255,226,154,${1 - age})`; ctx.font = '600 14px "Segoe UI",sans-serif';
      ctx.fillText(p.seed > 3 ? '♪' : '♫', p.x, p.y);
    }
    drawLight();
  },
};
lastAct = T;
connect();
refreshExtrasUI();

/* ============ App de escritorio (ventana transparente) y ventana de ajustes ============ */
const QS = new URLSearchParams(location.search);
const DESK = !!window.gatoApp && QS.has('escritorio');
const SETTINGS_ONLY = QS.has('menu');
// los ajustes cambiados en otra ventana (por ejemplo la de Ajustes) se aplican acá al toque
window.addEventListener('storage', e => {
  if (e.key === 'taller.perfil' && e.newValue) { perfil = Object.assign({}, PERFIL_DEF, JSON.parse(e.newValue)); applyPerfil(); }
  if (e.key === 'taller.sonido') { soundOn = e.newValue === '1' && !SETTINGS_ONLY; refreshExtrasUI(); }
  if (e.key === 'taller.volumen') setVolume(+e.newValue / 100);
  if (e.key === 'taller.luz') lightMode = e.newValue;
});
if (SETTINGS_ONLY) {
  // la ventana de ajustes no hace ruido: el que suena es el gato del escritorio
  const realSfx = sfx; sfx = () => {}; window.EXTRA.sfx = () => {}; void realSfx;
  document.body.classList.add('ajustes');
  document.querySelector('#menu header b').textContent = tr('Ajustes');
  document.getElementById('privToast')?.remove();
  document.getElementById('menuClose').onclick = () => window.close();
  document.addEventListener('keydown', e => { if (e.key === 'Escape') window.close(); });
  setTimeout(() => openMenu(), 50);
}
if (DESK) {
  document.body.classList.add('compacto', 'escritorio');
  document.getElementById('privToast')?.remove();
  const stageEl = document.getElementById('stage');
  document.getElementById('gear').onclick = e => { e.stopPropagation(); gatoApp.settings(); };
  const grip = document.createElement('div'); grip.id = 'grip'; grip.title = 'Arrastrá para agrandar o achicar';
  stageEl.appendChild(grip);
  // máscara de la habitación: donde es transparente, el mouse pasa a la ventana de atrás
  let alpha = null, ignoring = false;
  const mimg = new Image();
  mimg.onload = () => {
    const c = document.createElement('canvas'); c.width = 336; c.height = 189;
    const g = c.getContext('2d'); g.drawImage(mimg, 0, 0, 336, 189);
    alpha = g.getImageData(0, 0, 336, 189).data;
  };
  mimg.src = 'assets/taller-recorte.webp';
  const solid = (cx, cy) => {
    const el = document.elementFromPoint(cx, cy);
    if (el && (el.id === 'grip' || el.closest('#gear,#grip,.nvToast'))) return true;
    if (!alpha) return true;
    const r = live.getBoundingClientRect();
    const x = Math.floor((cx - r.left) / r.width * 336), y = Math.floor((cy - r.top) / r.height * 189);
    if (x < 0 || y < 0 || x >= 336 || y >= 189) return false;
    const [wx, wy] = [(cx - r.left) / r.width * W, (cy - r.top) / r.height * H];
    if (hitCat(wx, wy)) return true;
    return alpha[(y * 336 + x) * 4 + 3] > 40;
  };
  let press = null, dragged = false;
  window.addEventListener('mousemove', e => {
    if (press) {
      const dx = e.screenX - press.x, dy = e.screenY - press.y;
      if (press.kind === 'resize') gatoApp.resizeMove(dx);
      else if (dragged || Math.hypot(dx, dy) > 4) { dragged = true; gatoApp.dragMove(dx, dy); }
      return;
    }
    const s = solid(e.clientX, e.clientY);
    if (s === ignoring) { ignoring = !s; gatoApp.ignore(ignoring); }
  });
  window.addEventListener('mousedown', e => {
    if (e.button !== 0 || e.target.closest('#gear')) return;
    dragged = false;
    if (e.target.id === 'grip') { press = { kind: 'resize', x: e.screenX, y: e.screenY }; gatoApp.resizeStart(); e.preventDefault(); return; }
    press = { kind: 'drag', x: e.screenX, y: e.screenY }; gatoApp.dragStart();
  });
  window.addEventListener('mouseup', () => {
    if (!press) return;
    if (press.kind === 'resize') gatoApp.resizeEnd(); else gatoApp.dragEnd();
    press = null;
  });
  // si arrastró, que no cuente como clic (caricia o ir a una estación)
  live.addEventListener('click', e => { if (dragged) { e.stopImmediatePropagation(); dragged = false; } }, true);
  window.addEventListener('contextmenu', e => { e.preventDefault(); gatoApp.menu(); });
  window.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); gatoApp.zoom(e.deltaY < 0 ? 1.08 : 1 / 1.08); } }, { passive: false });
}
