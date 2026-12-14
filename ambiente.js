'use strict';
/* Vida del taller (se carga después de extras.js):
   - la habitación: lámparas que se prenden, plantas que se mueven (y se sacuden cuando pasa el gato),
     polvito flotando en la luz, vapor del café y la impresora 3D imprimiendo.
   - momentos: ojeras después de una hora de trabajo, gran festejo al terminar un turno largo,
     y logros que aparecen como trofeos en un estante.
   - transiciones: las poses del gato pasan de una a otra sin saltos. */

/* ================= Sonidos nuevos ================= */
// silla que se acomoda al llegar, interruptor de lámpara, y fanfarria de marimba para logros y festejos
SFX.creak = () => { const p = panX(); grain({ dur: 0.16, vol: 0.006, f: 520, q: 9, sweep: 380, wet: 0.5, pan: p }); grain({ t: 0.09, dur: 0.12, vol: 0.004, f: 760, q: 10, sweep: -200, wet: 0.5, pan: p }); body({ f: 110, dur: 0.07, vol: 0.012, pan: p }); };
SFX.lamp = () => { grain({ dur: 0.012, vol: 0.01, f: 3200, q: 2, wet: 0.2 }); grain({ t: 0.035, dur: 0.02, vol: 0.006, f: 1800, q: 2, wet: 0.3 }); };
SFX.logro = () => { [523, 659, 784, 1047].forEach((f, i) => mallet({ t: i * 0.09, f, vol: 0.026, dur: 0.9 })); };
SFX.fanfarria = () => { [392, 523, 659, 784, 659, 1047].forEach((f, i) => mallet({ t: i * 0.11, f, vol: 0.03, dur: i === 5 ? 1.6 : 0.6 })); };
Object.assign(SFX_GAP, { creak: 0.8, lamp: 0.2, logro: 1, fanfarria: 2 });
['logro', 'fanfarria'].forEach(n => AVISOS.add(n));

/* ================= La habitación ================= */
const AMB = {
  lamps: [
    // lámpara del escritorio y del banco: foco, punto que ilumina y qué estación la prende
    { bulb: [296, 334], spot: [322, 392], rx: 56, ry: 20, st: 'codigo', on: 0, was: 0 },
    { bulb: [1101, 318], spot: [1078, 384], rx: 60, ry: 20, st: 'banco', on: 0, was: 0 },
  ],
  plants: [
    { box: [246, 486, 336, 584], pivot: [290, 586], ph: 0.0 },
    { box: [556, 626, 668, 708], pivot: [612, 708], ph: 1.7 },
    { box: [410, 132, 452, 166], pivot: [430, 166], ph: 3.1 },
  ],
  motes: [],
  print: { h: 0, t: 0 },
};
for (let i = 0; i < 46; i++) AMB.motes.push({ x: 240 + Math.random() * 920, y: 140 + Math.random() * 400, s: 0.5 + Math.random() * 1.1, ph: Math.random() * 9, v: 0.4 + Math.random() * 0.8 });

// recorte de cada planta (con bordes suaves) para poder moverla
function plantSprite(p) {
  if (p.cv || !img.complete || !img.naturalWidth) return p.cv;
  const [x0, y0, x1, y1] = p.box, w = x1 - x0, h = y1 - y0, k = 2;
  const cv = document.createElement('canvas'); cv.width = w * k; cv.height = h * k; const g = cv.getContext('2d');
  const sx = img.naturalWidth / W;
  g.drawImage(img, x0 * sx, y0 * sx, w * sx, h * sx, 0, 0, w * k, h * k);
  g.globalCompositeOperation = 'destination-in';
  const rg = g.createRadialGradient(w * k / 2, h * k * 0.45, Math.min(w, h) * k * 0.25, w * k / 2, h * k * 0.5, Math.max(w, h) * k * 0.62);
  rg.addColorStop(0, '#000'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.fillRect(0, 0, w * k, h * k);
  p.cv = cv; return cv;
}

function ambUpdate(dt) {
  const working = !['espera', 'dormir', 'listo', 'permiso'].includes(CAT1.mode);
  for (const L of AMB.lamps) {
    const want = (act[L.st] + (L.st === 'codigo' ? act.git : 0)) > 0.35 ? 1 : 0;
    if (want && !L.was) { L.flick = 0.35; if (window.EXTRA) EXTRA.sfx('lamp'); }
    L.was = want;
    L.on = lerp(L.on, want, 1 - Math.exp(-dt * (want ? 6 : 1.5)));
    if (L.flick > 0) L.flick -= dt;
  }
  // las plantas se sacuden cuando pasa el gato rodando cerca
  for (const p of AMB.plants) {
    p.v = p.v || 0; p.a = p.a || 0;
    for (const c of [...allCats(), ...subs]) {
      const d = Math.hypot(c.x - p.pivot[0], c.y - p.pivot[1]), sp = Math.hypot(c.vx || 0, c.vy || 0);
      if (d < 90 && sp > 30) p.v += (c.vx || 0) * dt * 0.0016 * (1 - d / 90);
    }
    p.v += (-p.a * 26 - p.v * 3.2) * dt; p.a += p.v * dt;
  }
  // impresora 3D: imprime mientras se usa el banco o el plugin de impresión está activo
  const printing = act.banco > 0.4 || (PLUGINS.find(q => q.id === '3d') || {}).state === 'activo';
  if (printing) { AMB.print.h = Math.min(1, AMB.print.h + dt / 40); if (AMB.print.h >= 1) { AMB.print.done = (AMB.print.done || 0) + dt; if (AMB.print.done > 4) { AMB.print.h = 0; AMB.print.done = 0; popWord(966, 300, tr('¡impreso!'), '#ffe0a0', 12); } } }
  AMB.print.on = printing;
  // vapor del café del escritorio (siempre un hilito) y de la cafetera cuando la usa
  emitSteam(341, 384, 0.7, dt, 0.55);
  if (act.cafe > 0.3 || CAT1.mode === 'cafe') emitSteam(812, 562, 2.2, dt, 0.8);
  void working;
}

// monitores: se duermen cuando no hay nada que hacer (protector con un gatito que rebota) y se despiertan con un destello
const SCREENS = [{ q: [[311, 300], [377, 283], [311, 357]], c: [344, 322] }, { q: [[386, 280], [456, 274], [386, 330]], c: [421, 302] }];
AMB.scr = { sleep: 0, flash: 0 };
function drawScreens(dt) {
  // se apagan solo si ningún gato está trabajando en la PC (antes miraba solo al gato 1)
  const enPC = c => c && c.mode !== 'dormir' && (c.station === 'codigo' || c.station === 'git');
  const idle = !enPC(CAT1) && !enPC(typeof CAT2 !== 'undefined' ? CAT2 : null) &&
    (CAT1.mode === 'dormir' || ((CAT1.idleSec || 0) > 120 && act.codigo < 0.2 && act.git < 0.2));
  const S = AMB.scr, was = S.sleep > 0.5;
  S.sleep = lerp(S.sleep, idle ? 1 : 0, 1 - Math.exp(-dt * (idle ? 0.8 : 5)));
  if (was && S.sleep <= 0.5) S.flash = 1;
  S.flash = Math.max(0, S.flash - dt * 2.5);
  const lit = 1 - S.sleep;
  for (const [i, sc] of SCREENS.entries()) {
    if (S.sleep > 0.02) {
      ctx.globalAlpha = S.sleep;
      quad(...sc.q, () => {
        ctx.fillStyle = '#12161b'; ctx.fillRect(0, 0, 100, 100);
        const bx = 50 + Math.sin(T * 0.37 + i * 2) * 34, by = 50 + Math.sin(T * 0.53 + i) * 30;   // gatito protector de pantalla
        ctx.fillStyle = 'rgba(184,238,78,.55)'; ctx.beginPath(); ctx.ellipse(bx, by, 7, 6, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.moveTo(bx - 6, by - 2); ctx.lineTo(bx - 4, by - 10); ctx.lineTo(bx - 1, by - 5); ctx.lineTo(bx + 1, by - 5); ctx.lineTo(bx + 4, by - 10); ctx.lineTo(bx + 6, by - 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
    // brillo real: la pantalla prendida tira luz sobre el escritorio y la pared; titila apenas
    const a = lit * (0.16 + 0.1 * act.codigo) * (0.97 + 0.03 * Math.sin(T * 13 + i)) + S.flash * 0.35;
    glow(sc.c[0], sc.c[1] + 40, 70, a, i ? '220,235,255' : '160,210,255');
  }
}
function ambDrawUnder() {
  drawScreens(1 / 60);
  // plantas (con un vaivén suave)
  for (const p of AMB.plants) {
    const cv = plantSprite(p); if (!cv) continue;
    const [x0, y0, x1, y1] = p.box, ang = Math.sin(T * 0.9 + p.ph) * 0.012 + Math.sin(T * 2.3 + p.ph * 2) * 0.004 + p.a;
    ctx.save(); ctx.translate(p.pivot[0], p.pivot[1]); ctx.rotate(ang); ctx.translate(-p.pivot[0], -p.pivot[1]);
    ctx.drawImage(cv, x0, y0, x1 - x0, y1 - y0); ctx.restore();
  }
  // impresora 3D: la pieza crece capa por capa y la boquilla va y viene
  if (AMB.print.h > 0.01 || AMB.print.on) {
    const h = AMB.print.h * 9, x = 966, y = 323;
    ctx.save();
    ctx.fillStyle = '#e8873a'; ctx.strokeStyle = '#5a2c12'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.ellipse(x, y, 6, 2.4, 0, 0, Math.PI); ctx.lineTo(x - 6, y - h); ctx.ellipse(x, y - h, 6, 2.4, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f5a560'; ctx.beginPath(); ctx.ellipse(x, y - h, 6, 2.4, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(90,44,18,.35)'; for (let i = 1.5; i < h; i += 1.5) { ctx.beginPath(); ctx.ellipse(x, y - i, 6, 2.4, 0, 0.1, Math.PI - 0.1); ctx.stroke(); }
    if (AMB.print.on && AMB.print.h < 1) { const nx = x + Math.sin(T * 7) * 5; glow(nx, y - h - 1, 4, 0.8, '255,150,70'); }
    ctx.restore();
  }
  // lámparas: cono de luz cálida sobre la mesa
  for (const L of AMB.lamps) {
    let a = L.on; if (a < 0.01) continue;
    if (L.flick > 0) a *= (Math.sin(L.flick * 70) > 0 ? 1 : 0.3);
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    const [bx, by] = L.bulb, [sx, sy] = L.spot;
    const cg = ctx.createLinearGradient(bx, by, sx, sy);
    cg.addColorStop(0, `rgba(255,214,150,${0.34 * a})`); cg.addColorStop(1, `rgba(255,214,150,${0.05 * a})`);
    ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(bx - 4, by); ctx.lineTo(sx - L.rx, sy); ctx.ellipse(sx, sy, L.rx, L.ry, 0, Math.PI, 0, true); ctx.lineTo(bx + 4, by); ctx.closePath(); ctx.fill();
    const pg = ctx.createRadialGradient(sx, sy, 2, sx, sy, L.rx);
    pg.addColorStop(0, `rgba(255,220,160,${0.3 * a})`); pg.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = pg; ctx.save(); ctx.translate(sx, sy); ctx.scale(1, L.ry / L.rx); ctx.beginPath(); ctx.arc(0, 0, L.rx, 0, 7); ctx.fill(); ctx.restore();
    ctx.restore();
    glow(bx, by, 16, 0.9 * a, '255,236,190');
  }
  // de noche, las pantallas le iluminan la cara al gato
  if (typeof darkness !== 'undefined' && darkness > 0.3 && act.codigo > 0.3) softLight(gl, CAT1.x - 10, CAT1.y - 100, 60, 0.45 * act.codigo * darkness, '150,200,255');
}

function ambDrawOver() {
  // polvito flotando: se ve más cerca de las luces
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (const m of AMB.motes) {
    const x = m.x + Math.sin(T * 0.21 * m.v + m.ph) * 22, y = m.y + Math.sin(T * 0.13 * m.v + m.ph * 1.3) * 16 - ((T * 2 * m.v) % 30);
    let lit = 0.18;
    for (const L of AMB.lamps) lit += L.on * Math.max(0, 1 - Math.hypot(x - L.spot[0], y - L.spot[1] + 30) / 110) * 0.8;
    const tw = 0.5 + 0.5 * Math.sin(T * 1.7 + m.ph * 3);
    ctx.fillStyle = `rgba(255,236,200,${Math.min(0.6, lit * tw * 0.7)})`;
    ctx.beginPath(); ctx.arc(x, y, m.s, 0, 7); ctx.fill();
  }
  ctx.restore();
}

/* ================= Momentos ================= */
const WORKING = ['codigo', 'plan', 'banco', 'git', 'skill', 'pensando', 'cafe', 'permiso', 'error'];
// Logros: grupos, niveles, algunos secretos. meta: [contador, objetivo] para mostrar el progreso.
const LOGRO_GRUPOS = [['inicio', 'Primeros pasos'], ['oficio', 'Oficio'], ['equipo', 'Equipo'], ['constancia', 'Constancia'], ['limites', 'Límites']];
const LOGRO_DEF = [
  { g: 'inicio', id: 'bienvenida', n: 'Bienvenido al taller', d: 'Abriste el taller por primera vez.', ico: 'taza', meta: ['abrir', 1] },
  { g: 'inicio', id: 'commit1', n: 'Primer commit', d: 'Claude guardó su primer cambio con git.', ico: 'copa', meta: ['commit', 1] },
  { g: 'inicio', id: 'push1', n: 'Primer push', d: 'Mandó cambios al repositorio remoto.', ico: 'medalla', meta: ['push', 1] },
  { g: 'inicio', id: 'pr1', n: 'Primer pull request', d: 'Abrió un pull request.', ico: 'medalla', meta: ['pr', 1] },
  { g: 'inicio', id: 'deploy1', n: 'Primer deploy', d: 'Despegó el cohete: algo salió a producción.', ico: 'cohete', meta: ['deploy', 1] },
  { g: 'inicio', id: 'skill1', n: 'Primera skill aprendida', d: 'Leyó una skill y la aprendió.', ico: 'libro', meta: ['skill', 1] },
  { g: 'oficio', id: 'commit10', n: '10 commits', d: 'Diez cambios guardados.', ico: 'copa', meta: ['commit', 10] },
  { g: 'oficio', id: 'commit100', n: '100 commits', d: 'Cien cambios guardados: esto ya es un oficio.', ico: 'oro', meta: ['commit', 100] },
  { g: 'oficio', id: 'commit1000', n: 'Leyenda del commit', d: 'Mil commits.', ico: 'oro', meta: ['commit', 1000] },
  { g: 'oficio', id: 'tests1', n: 'Tests en verde', d: 'Los tests pasaron por primera vez.', ico: 'medalla', meta: ['tests', 1] },
  { g: 'oficio', id: 'tests25', n: 'Todo verde', d: 'Los tests pasaron 25 veces.', ico: 'estrella', meta: ['tests', 25] },
  { g: 'oficio', id: 'rojoVerde', n: 'Del rojo al verde', d: 'Los tests fallaron y, en el mismo turno, terminaron pasando.', ico: 'estrella', meta: ['rojoVerde', 1] },
  { g: 'oficio', id: 'zen', n: 'Cero drama', d: 'Un turno de más de 5 minutos sin un solo error.', ico: 'estrella', meta: ['zen', 1] },
  { g: 'oficio', id: 'fenix', n: 'Ave fénix', d: 'Tres errores en un mismo turno, y aun así lo terminó.', ico: 'fuego', meta: ['fenix', 1], secreto: true },
  { g: 'oficio', id: 'maraton', n: 'Maratón', d: 'Un turno de más de 10 minutos seguidos.', ico: 'oro', meta: ['maraton', 1] },
  { g: 'oficio', id: 'hora', n: 'Una hora seguida', d: 'Una hora de trabajo sin parar (se le notan las ojeras).', ico: 'taza', meta: ['hora', 1] },
  { g: 'equipo', id: 'equipo', n: 'Trabajo en equipo', d: 'Tres mini gatos ayudando a la vez.', ico: 'medalla', meta: ['equipo', 1] },
  { g: 'equipo', id: 'subs50', n: 'Jefe de cuadrilla', d: 'Lanzó 50 subagentes.', ico: 'oro', meta: ['subagente', 50] },
  { g: 'equipo', id: 'dosFrentes', n: 'Dos frentes', d: 'Dos charlas de Claude Code trabajando al mismo tiempo.', ico: 'medalla', meta: ['dosFrentes', 1] },
  { g: 'constancia', id: 'racha3', n: 'Tres al hilo', d: 'Tres días seguidos usando Claude Code.', ico: 'fuego', meta: ['racha', 3] },
  { g: 'constancia', id: 'racha7', n: 'Semana completa', d: 'Siete días seguidos.', ico: 'fuego', meta: ['racha', 7] },
  { g: 'constancia', id: 'racha30', n: 'Hábito de acero', d: 'Treinta días seguidos.', ico: 'oro', meta: ['racha', 30] },
  { g: 'constancia', id: 'finde', n: 'Ni el finde', d: 'Trabajaste el sábado y el domingo del mismo fin de semana.', ico: 'luna', meta: ['finde', 1] },
  { g: 'constancia', id: 'madrugador', n: 'Madrugador', d: 'Trabajando entre las 5 y las 7 de la mañana.', ico: 'taza', meta: ['madrugador', 1], secreto: true },
  { g: 'constancia', id: 'noche', n: 'Búho', d: 'Trabajando de madrugada, entre la 1 y las 5.', ico: 'luna', meta: ['noche', 1], secreto: true },
  { g: 'limites', id: 'tope', n: 'Hasta la última gota', d: 'Llegaste al límite de 5 horas.', ico: 'reloj', meta: ['tope', 1] },
  { g: 'limites', id: 'topeSemana', n: 'Semana a fondo', d: 'Llegaste al límite semanal.', ico: 'reloj', meta: ['topeSemana', 1] },
  { g: 'limites', id: 'siesta', n: 'Siesta reparadora', d: 'Sonó el despertador y el gato volvió a trabajar.', ico: 'reloj', meta: ['siesta', 1] },
  { g: 'limites', id: 'alFilo', n: 'Al filo', d: 'Usaste el 95 % del límite de 5 horas sin pasarte.', ico: 'estrella', meta: ['alFilo', 1] },
  { g: 'limites', id: 'administrador', n: 'Buen administrador', d: 'Cinco días de trabajo en una semana sin llegar nunca al tope.', ico: 'oro', meta: ['administrador', 1] },
  { g: 'limites', id: 'puntual', n: 'Puntual', d: 'Volviste a trabajar a menos de 10 minutos de que se renovara el límite.', ico: 'reloj', meta: ['puntual', 1], secreto: true },
];
for (const L of LOGRO_DEF) L.test = st => (st[L.meta[0]] || 0) >= L.meta[1];
const LOGROS = Object.assign({ stats: {}, got: {} }, JSON.parse(localStorage.getItem('taller.logros') || '{}'));
const SHELF = { a: [548, 292], b: [624, 269], show: 0 };
let festejosEnCola = 0;   // si se ganan varios juntos, se festejan de a uno
function logroMax(key, v) { if ((LOGROS.stats[key] || 0) < v) logroStat(key, v - (LOGROS.stats[key] || 0)); }
function logroUna(key) { if (!(LOGROS.stats[key] >= 1)) logroStat(key); }
function logroStat(key, n = 1) {
  LOGROS.stats[key] = (LOGROS.stats[key] || 0) + n;
  for (const L of LOGRO_DEF) if (!LOGROS.got[L.id] && L.test(LOGROS.stats)) {
    LOGROS.got[L.id] = Date.now();
    const slot = shelfSlots().find(s => s.id === L.id);
    const espera = 1200 + festejosEnCola++ * 1900;
    setTimeout(() => { festejosEnCola = Math.max(0, festejosEnCola - 1); }, espera);
    if (window.pintarLogros) setTimeout(pintarLogros, 50);
    setTimeout(() => {
      const [x, y] = slot ? slot.pos : SHELF.a;
      popStars(x, y - 10, 18, '255,220,120', 30); popWord(x, y - 26, '🏆 ' + tr(L.n), '#ffe7a8', 13);
      if (window.EXTRA) EXTRA.sfx('logro');
      if (typeof logHist === 'function') logHist(tr('Nuevo logro: ') + tr(L.n));
    }, espera);
  }
  localStorage.setItem('taller.logros', JSON.stringify(LOGROS));
}
function shelfSlots() {
  const got = LOGRO_DEF.filter(L => LOGROS.got[L.id]).sort((p, q) => LOGROS.got[p.id] - LOGROS.got[q.id]).slice(-5);
  return got.map((L, i) => { const u = (i + 0.7) / 5.4; return { ...L, pos: [lerp(SHELF.a[0], SHELF.b[0], u), lerp(SHELF.a[1], SHELF.b[1], u)] }; });
}
function drawTrophy(ico, x, y, born) {
  const age = (Date.now() - born) / 1000, pop = age < 1.6 ? 1 + Math.sin(Math.min(1, age / 0.5) * Math.PI) * 0.4 : 1;
  ctx.save(); ctx.translate(x, y); ctx.scale(pop, pop);
  const gold = ico === 'oro' ? '#f4c542' : '#e0a83a', dark = '#7a4a12';
  if (ico === 'copa' || ico === 'oro') {
    RR(-4, -3, 8, 3, 1, '#6b4a2a', 0.8);
    poly([[-1.2, -3], [1.2, -3], [1, -6], [-1, -6]], gold, 0.6);
    ctx.beginPath(); ctx.moveTo(-5, -13); ctx.quadraticCurveTo(-5, -6, 0, -6); ctx.quadraticCurveTo(5, -6, 5, -13); ctx.closePath();
    ctx.fillStyle = gold; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 0.7; ctx.stroke();
    ctx.beginPath(); ctx.arc(-5.5, -11, 2, Math.PI * 0.5, Math.PI * 1.5); ctx.arc(5.5, -11, 2, Math.PI * 1.5, Math.PI * 0.5); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(-3, -12, 1, 4);
  } else if (ico === 'medalla') {
    poly([[-3, -16], [0, -9], [3, -16]], '#3f7fd0', 0.6);
    E(0, -6, 4, 4, gold, 0.7); E(0, -6, 2, 2, '#ffe39a', 0);
  } else if (ico === 'cohete') {
    poly([[0, -15], [3, -9], [3, -3], [-3, -3], [-3, -9]], '#e8e4da', 0.7); E(0, -9, 1.3, 1.3, '#5aa9c7', 0.4);
    poly([[-3, -5], [-5, -1], [-3, -3]], '#d14a3a', 0.5); poly([[3, -5], [5, -1], [3, -3]], '#d14a3a', 0.5);
  } else if (ico === 'libro') {
    poly([[-5, -2], [5, -4], [5, -12], [-5, -10]], '#c8902a', 0.7); poly([[-4, -3], [4, -5], [4, -11], [-4, -9]], '#f1e6c8', 0);
  } else if (ico === 'taza') {
    RR(-3.5, -9, 7, 8, 1.5, '#f1e6c8', 0.7); ctx.beginPath(); ctx.arc(4, -5, 2, -1.2, 1.2); ctx.strokeStyle = dark; ctx.stroke();
  } else if (ico === 'estrella') {
    const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.6 : 6; pts.push([Math.cos(a) * r, -8 + Math.sin(a) * r]); }
    poly(pts, '#f4c542', 0.7);
  } else if (ico === 'fuego') {
    ctx.beginPath(); ctx.moveTo(0, -2); ctx.quadraticCurveTo(-6, -4, -3, -10); ctx.quadraticCurveTo(-2, -7, 0, -15); ctx.quadraticCurveTo(2, -9, 4, -11); ctx.quadraticCurveTo(6, -4, 0, -2);
    ctx.fillStyle = '#f08a3a'; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -3); ctx.quadraticCurveTo(-3, -5, 0, -10); ctx.quadraticCurveTo(3, -5, 0, -3); ctx.fillStyle = '#ffd36a'; ctx.fill();
  } else if (ico === 'reloj') {
    E(0, -7, 5, 5, '#d1493b', 0.7); E(0, -7, 3.6, 3.6, '#fbf3e2', 0);
    ctx.strokeStyle = '#3a2a22'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(0, -9.6); ctx.moveTo(0, -7); ctx.lineTo(1.8, -7); ctx.stroke();
    E(-3.6, -11.5, 1.6, 1.4, gold, 0.4); E(3.6, -11.5, 1.6, 1.4, gold, 0.4);
  } else if (ico === 'luna') {
    ctx.beginPath(); ctx.arc(0, -8, 5, 0.6, 5.7); ctx.arc(2, -9, 4, 5.4, 0.9, true); ctx.closePath(); ctx.fillStyle = '#f4dc7a'; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 0.6; ctx.stroke();
  }
  ctx.restore();
}
function drawShelf(dt) {
  const slots = shelfSlots();
  SHELF.show = lerp(SHELF.show, slots.length ? 1 : 0, 1 - Math.exp(-dt * 3));
  if (SHELF.show < 0.01) return;
  const [ax, ay] = SHELF.a, [bx, by] = SHELF.b, drop = (1 - SHELF.show) * -8;
  ctx.save(); ctx.globalAlpha = SHELF.show; ctx.translate(0, drop);
  // estante de madera con dos ménsulas
  poly([[ax, ay], [bx, by], [bx + 5, by + 2], [ax + 5, ay + 2]], '#b98a55', 0.9);
  poly([[ax, ay], [bx, by], [bx, by + 3], [ax, ay + 3]], '#8a5e34', 0.9);
  for (const u of [0.15, 0.85]) { const x = lerp(ax, bx, u), y = lerp(ay, by, u); poly([[x, y + 3], [x + 1.5, y + 3], [x + 1.5, y + 9], [x, y + 9]], '#5c4a3a', 0.5); }
  ctx.fillStyle = 'rgba(60,40,20,.18)'; ctx.beginPath(); ctx.moveTo(ax, ay + 4); ctx.lineTo(bx, by + 4); ctx.lineTo(bx, by + 10); ctx.lineTo(ax, ay + 10); ctx.fill();
  for (const s of slots) drawTrophy(s.ico, s.pos[0], s.pos[1] + 0.5, LOGROS.got[s.id]);
  ctx.restore();
}

// ---- seguimiento de cada gato: turnos, cansancio, festejos
function track(c, dt) {
  const sp = Math.hypot(c.vx || 0, c.vy || 0);
  if ((c.arrSp || 0) > 60 && sp < 12 && c === CAT1 && window.EXTRA) EXTRA.sfx('creak');
  c.arrSp = sp > 12 ? Math.max(c.arrSp || 0, sp) : (sp < 12 ? 0 : c.arrSp);
  const working = WORKING.includes(c.mode);
  if (c.mode === 'error' && c.lastMode !== 'error') c.turnErr = (c.turnErr || 0) + 1;
  c.lastMode = c.mode;
  if (working) {
    if (!c.turnStart) { c.turnStart = T; c.turnErr = c.mode === 'error' ? 1 : 0; }
    c.workSec = (c.workSec || 0) + dt; c.idleSec = 0;
  } else {
    c.idleSec = (c.idleSec || 0) + dt;
    if (c.mode === 'dormir') c.workSec = Math.max(0, (c.workSec || 0) - dt * 30);
    else if (c.idleSec > 300) c.workSec = Math.max(0, (c.workSec || 0) - dt * 6);
  }
  if (c.mode === 'listo' && c.turnStart) {
    const dur = T - c.turnStart; c.turnStart = 0;
    if (c === CAT1 || c === CAT2) { if (dur > 300 && !c.turnErr) logroUna('zen'); if ((c.turnErr || 0) >= 3) logroUna('fenix'); }
    c.turnErr = 0;
    if (dur > 600) granFestejo(c, dur); else if (dur > 240) { popStars(c.x, c.y - 120, 24, '255,230,150', 70); }
  }
  if (['espera', 'dormir'].includes(c.mode)) c.turnStart = 0;
  // ojeras después de una hora de trabajo (se van con una siesta)
  const tired = clamp(((c.workSec || 0) - 3600) / 900, 0, 1);
  if (tired > 0 && !c.tiredSaid) { c.tiredSaid = true; if (c === CAT1) { logroStat('hora'); if (typeof logHist === 'function') logHist(tr('Lleva más de una hora trabajando: ya se le notan las ojeras')); } }
  if (tired === 0) c.tiredSaid = false;
  c.tired = tired;
  c.droop = tired * (0.28 + 0.12 * Math.sin(T * 0.7));
  if (tired > 0.5 && working && Math.random() < dt / 70) { const [hx, hy] = catHead(c); popWord(hx, hy - 4, tr('uaaah…'), '#e8e0ff', 13); }
  if (working && c === CAT1) {
    const h = new Date().getHours();
    if (h >= 1 && h < 5) logroUna('noche');
    if (h >= 5 && h < 7) logroUna('madrugador');
  }
}
function granFestejo(c, dur) {
  if (c === CAT1) logroStat('maraton');
  const cols = ['#ffb347', '#7fd36a', '#5aa9c7', '#f29e8e', '#b9a6e8', '#ffe29a', '#ff6f91'];
  const shots = [[c.x, c.y - 150], [360, 140], [700, 90], [1040, 140]];
  shots.forEach(([x, y], k) => setTimeout(() => {
    for (let i = 0; i < 60; i++) particles.push({ k: 'confeti', x: x + (Math.random() - 0.5) * 30, y, vx: (Math.random() - 0.5) * 380, vy: -Math.random() * 240 - 40, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 16, col: cols[i % cols.length], life: 3.2, max: 3.2 });
    popStars(x, y, 14, '255,230,150', 40);
    if (window.EXTRA) EXTRA.sfx('pop');
  }, k * 260));
  if (window.EXTRA) EXTRA.sfx('fanfarria');
  const [hx, hy] = catHead(c);
  setTimeout(() => popWord(hx, hy - 12, tr('¡¡LO LOGRAMOS!!'), '#ffe7a8', 20), 300);
  if (typeof logHist === 'function') logHist(tr('Gran festejo: terminó un turno de ') + Math.round(dur / 60) + ' min');
}

// ---- dibujo encima: ojeras
function drawTired(c) {
  if (!c.tired || !c.eyeWorld || c.mode === 'dormir') return;
  const s = c.drawScale || 1;
  for (const [ex, ey] of c.eyeWorld) {
    ctx.beginPath(); ctx.ellipse(ex, ey + 5.2 * s, 4.6 * s, 1.8 * s, 0, 0.15, Math.PI - 0.15);
    ctx.strokeStyle = `rgba(110,70,140,${0.75 * c.tired})`; ctx.lineWidth = 1.5 * s; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(ex, ey + 6.6 * s, 3.6 * s, 1.3 * s, 0, 0.3, Math.PI - 0.3);
    ctx.strokeStyle = `rgba(80,50,110,${0.45 * c.tired})`; ctx.lineWidth = 1 * s; ctx.stroke();
  }
}

// ---- contadores para los logros: se enganchan a lo que ya pasa en el taller
{
  const r = reacciones;
  const c0 = r.commit; r.commit = function () { logroStat('commit'); return c0.apply(this, arguments); };
  const t0 = r.testsPasan; r.testsPasan = function () { logroStat('tests'); return t0.apply(this, arguments); };
  const e0 = gitBox.enviar; gitBox.enviar = function (pr) { logroStat(pr ? 'pr' : 'push'); return e0.apply(this, arguments); };
  const pw = popWord; popWord = function (x, y, text) { if (text === '¡aprendido!') logroStat('skill'); return pw.apply(this, arguments); };
  const f0 = r.testsFallan; r.testsFallan = function () { cat.failT = T; return f0.apply(this, arguments); };
  const t1 = r.testsPasan; r.testsPasan = function () { if (cat.turnStart && cat.failT >= cat.turnStart) logroUna('rojoVerde'); return t1.apply(this, arguments); };
  const sp0 = spawnSub; spawnSub = function () { logroStat('subagente'); return sp0.apply(this, arguments); };
  let fly = 0;
  AMB.deployWatch = () => {
    const f = OBJ.cohete && OBJ.cohete.fly > 0; if (f && !fly) logroStat('deploy'); fly = f;
    if (subs.length >= 3) logroUna('equipo');
    if (CAT2) logroUna('dosFrentes');
  };
  setTimeout(() => logroStat('abrir'), 2500);
}

/* ================= Enganche con el taller ================= */
{
  const u0 = EXTRA.update, du0 = EXTRA.drawUnder, do0 = EXTRA.drawOver;
  EXTRA.update = function (dt) { u0.call(this, dt); ambUpdate(dt); allCats().forEach(c => track(c, dt)); AMB.deployWatch(); };
  EXTRA.drawUnder = function (dt) { ambDrawUnder(); drawShelf(dt); du0.call(this, dt); };
  EXTRA.drawOver = function (dt) { allCats().forEach(drawTired); ambDrawOver(); do0.call(this, dt); };
  EXTRA.gitBoxDraw = () => gitBox.draw();
  EXTRA.logros = { stats: LOGROS.stats, got: LOGROS.got, def: LOGRO_DEF, sumar: logroStat, max: logroMax, una: logroUna };
  EXTRA.cansar = (min = 70) => { CAT1.workSec = min * 60; };
  EXTRA.granFestejo = () => granFestejo(CAT1, 900);
}
// tooltip del estante: cuántos tiene y los últimos; clic: la pestaña con todos
const ICO_TXT = { copa: '🏆', oro: '🥇', medalla: '🏅', cohete: '🚀', libro: '📘', taza: '☕', luna: '🌙', estrella: '⭐', fuego: '🔥', reloj: '⏰' };
const sobreEstante = (x, y) => SHELF.show >= 0.5 && x >= SHELF.a[0] - 4 && x <= SHELF.b[0] + 6 && y >= SHELF.b[1] - 26 &&
  y <= lerp(SHELF.a[1], SHELF.b[1], (x - SHELF.a[0]) / (SHELF.b[0] - SHELF.a[0])) + 6;
live.addEventListener('mousemove', e => {
  const [x, y, r] = toCanvas(e);
  if (!sobreEstante(x, y)) return;
  const got = LOGRO_DEF.filter(L => LOGROS.got[L.id]).sort((p, q) => LOGROS.got[q.id] - LOGROS.got[p.id]);
  tip.innerHTML = `<b>${tr('Logros')}</b> (${got.length}/${LOGRO_DEF.length})<br>` + got.slice(0, 5).map(L => `${ICO_TXT[L.ico] || '🏆'} ${tr(L.n)}`).join('<br>') +
    `<br><span style="opacity:.6">${tr('Clic para ver todos')}</span>`;
  tip.style.opacity = 1; tip.style.left = Math.min(e.clientX - r.left + 14, r.width - 220) + 'px'; tip.style.top = (e.clientY - r.top + 14) + 'px';
  live.style.cursor = 'pointer';
});
live.addEventListener('click', e => {
  const [x, y] = toCanvas(e);
  if (!sobreEstante(x, y)) return;
  e.stopPropagation();
  if (document.body.classList.contains('escritorio') && window.gatoApp) { localStorage.setItem('taller.abrirTab', 'logros:' + Date.now()); gatoApp.settings(); }
  else openMenu('logros');
}, true);

// pestaña "Logros" en el menú: todos, con su progreso; los secretos se ven recién al ganarlos
{
  const nav = document.querySelector('#tabs'), box = document.querySelector('#menu .tabs');
  if (nav && box) {
    const b = document.createElement('button'); b.dataset.tab = 'logros'; b.textContent = tr('Logros'); b.onclick = () => showTab('logros');
    nav.insertBefore(b, nav.querySelector('[data-tab="historial"]'));
    const sec = document.createElement('section'); sec.dataset.tab = 'logros'; box.insertBefore(sec, box.querySelector('[data-tab="historial"]'));
    const st = document.createElement('style');
    st.textContent = `#tabs{gap:1px;padding-left:8px;padding-right:8px}#tabs button{padding:6px 7px}#menu .lg-h{display:flex;justify-content:space-between;align-items:baseline;margin:6px 0 2px}#menu .lg-h b{color:#ffdca6}
#menu .lg-g{margin:14px 0 6px;font-size:11px;letter-spacing:.6px;text-transform:uppercase;color:var(--mute)}
#menu .lg{display:flex;gap:10px;align-items:flex-start;padding:7px 8px;border-radius:10px;margin:3px 0;background:#2a241e}
#menu .lg .i{font-size:18px;line-height:22px;width:24px;text-align:center}#menu .lg.no .i{filter:grayscale(1);opacity:.35}
#menu .lg b{display:block;font-weight:600;color:#ffe2b0;font-size:13px}#menu .lg.no b{color:#bdb3a6}
#menu .lg small{display:block;color:var(--mute);font-size:11.5px;line-height:1.35}
#menu .lg .bar{height:4px;border-radius:2px;background:#3a3129;margin-top:5px;overflow:hidden}#menu .lg .bar i{display:block;height:100%;background:#e0a83a}
#menu .lg .f{margin-left:auto;font-size:10.5px;color:var(--mute);white-space:nowrap;padding-top:2px}`;
    document.head.appendChild(st);
    window.pintarLogros = () => {
      const loc = LANG === 'en' ? 'en-US' : 'es-AR', n = LOGRO_DEF.filter(L => LOGROS.got[L.id]).length;
      let h = `<div class="lg-h"><b>${tr('Tus logros')}</b><span>${n} ${tr('de')} ${LOGRO_DEF.length}</span></div>`;
      for (const [g, nom] of LOGRO_GRUPOS) {
        h += `<div class="lg-g">${tr(nom)}</div>`;
        for (const L of LOGRO_DEF.filter(L => L.g === g)) {
          const got = LOGROS.got[L.id], oculto = L.secreto && !got;
          const [k, meta] = L.meta, v = Math.min(meta, LOGROS.stats[k] || 0);
          const barra = !got && !oculto && meta > 1 ? `<div class="bar"><i style="width:${v / meta * 100}%"></i></div><small>${v} / ${meta}</small>` : '';
          const fecha = got ? `<span class="f">${new Date(got).toLocaleDateString(loc, { day: 'numeric', month: 'short' })}</span>` : '';
          h += `<div class="lg ${got ? '' : 'no'}"><span class="i">${oculto ? '❔' : ICO_TXT[L.ico] || '🏆'}</span><span style="flex:1"><b>${oculto ? tr('Secreto') : tr(L.n)}</b><small>${oculto ? tr('Seguí trabajando para descubrirlo.') : tr(L.d)}</small>${barra}</span>${fecha}</div>`;
        }
      }
      sec.innerHTML = h;
    };
    pintarLogros();
    b.addEventListener('click', pintarLogros);
    // la ventanita de Ajustes (versión app): abrir directo en Logros cuando lo piden desde el estante
    const ir = v => { if (v && v.startsWith('logros')) { pintarLogros(); showTab('logros'); } };
    if (document.body.classList.contains('ajustes')) setTimeout(() => { ir(localStorage.getItem('taller.abrirTab')); localStorage.removeItem('taller.abrirTab'); }, 120);
    addEventListener('storage', e => {
      if (e.key === 'taller.logros' && e.newValue) { Object.assign(LOGROS, JSON.parse(e.newValue)); pintarLogros(); }
      if (e.key === 'taller.abrirTab' && document.body.classList.contains('ajustes')) ir(e.newValue);
    });
  }
}
