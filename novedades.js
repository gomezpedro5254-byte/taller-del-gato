/* Novedades de la versión 1.2: aviso de versión nueva, primera vez guiada, avisos de Windows, modo streamer (OBS),
   segundo gato personalizable, Gemini CLI, decoración navideña, clips para compartir y más vida en el taller.
   Va después de extras.js, ambiente.js y limites.js: usa sus funciones y las envuelve sin cambiarlas. */
'use strict';
const TALLER_VERSION = '1.2.0';
const REPO = 'gomezpedro5254-byte/taller-del-gato';
const NV = { cfg: null };
const nvSave = () => localStorage.setItem('taller.novedades', JSON.stringify(NV.pref));
NV.pref = Object.assign({ versiones: true, avisos: true, deco: 'auto', ofrecioConectar: false, gato2: null }, JSON.parse(localStorage.getItem('taller.novedades') || '{}'));
const OBS = new URLSearchParams(location.search).has('obs');

/* textos en inglés de todo lo nuevo (van primero: los usa el menú) */
Object.assign(EN, {
  'Hay una versión nueva del taller': 'A new version of the workshop is out', 'tenés la': 'you have', 'Descargar': 'Download', 'Después': 'Later',
  '¿Lo conecto con Claude Code?': 'Connect it to Claude Code?', 'Así el gato ve todo en vivo, también cuando Claude te pide permiso. Agrega unos hooks a ~/.claude/settings.json y guarda una copia antes.': 'So the cat sees everything live, even when Claude asks for permission. It adds a few hooks to ~/.claude/settings.json and saves a backup first.',
  'Conectar': 'Connect', 'Ahora no': 'Not now', '¡Listo!': 'Done!', 'Ya está conectado. Abrí una charla de Claude Code y mirá al gato.': 'It’s connected. Open a Claude Code chat and watch the cat.', 'Ok': 'OK',
  'No se pudo conectar: ': 'Couldn’t connect: ', 'Claude necesita tu OK': 'Claude needs your OK', 'Gemini necesita tu OK': 'Gemini needs your OK', 'Te está pidiendo permiso para seguir.': 'It’s asking for permission to continue.',
  'Claude terminó': 'Claude is done', 'Gemini terminó': 'Gemini is done', 'Grabando un clip': 'Recording a clip', 'de': 'of', 'segundos…': 'seconds…', '¡Clip guardado!': 'Clip saved!',
  'Quedó en tu carpeta de Videos.': 'It’s in your Videos folder.', 'Quedó en tus Descargas.': 'It’s in your Downloads.', 'Segundo gato': 'Second cat', 'Aparece cuando abrís otra charla': 'Shows up when you open another chat',
  'Decoración': 'Decorations', 'Según la fecha': 'By date', 'Siempre': 'Always', 'Nunca': 'Never', 'Luces de Navidad y arbolito en diciembre': 'Christmas lights and tree in December',
  'Avisos en pantalla': 'On-screen alerts', 'Cuando pide permiso o termina un turno largo y no estás mirando': 'When it asks for permission or finishes a long turn and you’re not looking',
  'Conectar Gemini CLI': 'Connect Gemini CLI', 'Desconectar': 'Disconnect', 'Para streamers (OBS)': 'For streamers (OBS)',
  'En OBS agregá una «Fuente de navegador» con esta dirección, de 1344 × 756. Se ve solo el taller, con fondo transparente. Sumale &sonido para que también se escuche.': 'In OBS add a “Browser source” with this address, 1344 × 756. It shows just the workshop with a transparent background. Add &sonido to hear it too.',
  'Copiar': 'Copy', '¡Copiado!': 'Copied!', 'Avisarme de versiones nuevas': 'Tell me about new versions', 'Le pregunta a GitHub cuál es la última, dos veces por día como mucho': 'Asks GitHub for the latest one, at most twice a day',
  'Versión': 'Version', 'No encontré Gemini CLI en esta compu.': 'Gemini CLI isn’t on this computer.', 'Conectado: cuando uses Gemini CLI aparece un gato de ojos violeta.': 'Connected: when you use Gemini CLI, a violet-eyed cat shows up.',
  'Agrega hooks a ~/.gemini/settings.json (guarda una copia antes) para que el gato también muestre lo que hace Gemini CLI.': 'Adds hooks to ~/.gemini/settings.json (saves a backup first) so the cat also shows what Gemini CLI is doing.',
  'Grabar un clip': 'Record a clip', '6 segundos del taller para compartir': '6 seconds of the workshop to share', 'Conectó Gemini CLI': 'Connected Gemini CLI', 'Sacó los hooks de Gemini CLI': 'Removed the Gemini CLI hooks',
  'Gato 2': 'Cat 2', 'Un gato de Gemini': 'A Gemini cat', 'El segundo gato': 'The second cat', '¿mate?': 'coffee?', '¿todo bien?': 'all good?', '¿y esto?': 'what’s this?', 'a ver…': 'let’s see…', 'miau': 'meow',
});
EN_RX.push([/^Trabajó (\d+) minutos\. Te toca\.$/, 'Worked for $1 minutes. Your turn.'], [/^Trabajó (\d+) segundos\. Te toca\.$/, 'Worked for $1 seconds. Your turn.']);

/* ---------- carteles (toasts) ---------- */
function toast(html, botones, opts = {}) {
  if (OBS || SETTINGS_ONLY) return null;
  document.querySelectorAll('.nvToast').forEach(t => { if (t.dataset.k === opts.k) t.remove(); });
  const n = document.createElement('div'); n.className = 'nvToast'; n.dataset.k = opts.k || '';
  n.innerHTML = `<div class="tx">${html}</div>`;
  for (const [txt, fn, cls] of botones) {
    const b = document.createElement('button'); b.textContent = tr(txt); if (cls) b.className = cls;
    b.onclick = e => { e.stopPropagation(); if (fn) fn(); n.remove(); };
    n.appendChild(b);
  }
  document.getElementById('stage').appendChild(n);
  if (opts.ttl) setTimeout(() => n.remove(), opts.ttl);
  return n;
}

/* ---------- 1. aviso de versión nueva (le pregunta a GitHub cuál es la última, como mucho dos veces por día) ---------- */
const verNum = v => String(v || '').replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
const verMayor = (a, b) => { const x = verNum(a), y = verNum(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
async function buscarVersion(forzar) {
  if (!NV.pref.versiones || OBS || SETTINGS_ONLY) return;
  let c = JSON.parse(localStorage.getItem('taller.ultimaVersion') || 'null');
  if (forzar || !c || Date.now() - c.t > 12 * 3600e3) {
    try {
      const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      c = { t: Date.now(), tag: String(d.tag_name || ''), url: String(d.html_url || '') };
      localStorage.setItem('taller.ultimaVersion', JSON.stringify(c));
    } catch (e) { return; }   // sin internet: no pasa nada
  }
  if (!c || !verMayor(c.tag, TALLER_VERSION) || NV.pref.ignorada === c.tag) return;
  if (!c.url.startsWith(`https://github.com/${REPO}/`)) c.url = `https://github.com/${REPO}/releases/latest`;
  toast(`<b>${tr('Hay una versión nueva del taller')}</b> (${c.tag.replace(/[<>&"]/g, '')}) · ${tr('tenés la')} v${TALLER_VERSION}`,
    [['Descargar', () => window.open(c.url, '_blank')], ['Después', () => { NV.pref.ignorada = c.tag; nvSave(); }, 'link']], { k: 'ver' });
}

/* ---------- 2. primera vez: ofrecer conectarlo con Claude Code ---------- */
async function leerConfig() {
  try { const r = await fetch('/config', { cache: 'no-store' }); if (r.ok) NV.cfg = await r.json(); } catch (e) { NV.cfg = null; }
  return NV.cfg;
}
async function ofrecerConexion() {
  if (NV.pref.ofrecioConectar || OBS || SETTINGS_ONLY) return;
  if (document.getElementById('privToast')) { setTimeout(ofrecerConexion, 1500); return; }   // primero el aviso de privacidad
  const c = await leerConfig(); if (!c || c.hooks) return;
  toast(`<b>${tr('¿Lo conecto con Claude Code?')}</b> ${tr('Así el gato ve todo en vivo, también cuando Claude te pide permiso. Agrega unos hooks a ~/.claude/settings.json y guarda una copia antes.')}`,
    [['Conectar', async () => {
      NV.pref.ofrecioConectar = true; nvSave();
      try {
        const r = await fetch('/connect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        const d = await r.json(); if (d.error) throw new Error(d.error);
        toast(`<b>${tr('¡Listo!')}</b> ${tr('Ya está conectado. Abrí una charla de Claude Code y mirá al gato.')}`, [['Ok', null]], { k: 'con', ttl: 9000 });
        logHist('Conectó los hooks de Claude Code');
      } catch (e) { toast(tr('No se pudo conectar: ') + String(e.message || e).replace(/</g, '&lt;'), [['Ok', null]], { k: 'con' }); }
    }], ['Ahora no', () => { NV.pref.ofrecioConectar = true; nvSave(); }, 'link']], { k: 'con' });
}

/* ---------- 3. avisos de Windows: cuando Claude te pide permiso o termina un turno largo y no estás mirando ---------- */
const turnoDesde = {};
function avisar(titulo, cuerpo, clave) {
  if (!NV.pref.avisos || OBS || SETTINGS_ONLY || !('Notification' in window)) return;
  if (document.hasFocus()) return;   // si estás mirando el taller, no hace falta
  // si están abiertas la app y una pestaña del navegador, avisa una sola
  const k = clave + '|' + Math.floor(Date.now() / 4000);
  if (localStorage.getItem('taller.ultimoAviso') === k) return;
  localStorage.setItem('taller.ultimoAviso', k);
  const go = () => { try { new Notification(titulo, { body: cuerpo, icon: 'assets/gato/pregunta.png', silent: true, tag: 'taller-' + clave }); } catch (e) { /* nada */ } };
  if (Notification.permission === 'granted') go();
  else if (Notification.permission !== 'denied') Notification.requestPermission().then(p => { if (p === 'granted') go(); });
}
const quien = ev => (String(ev.session || '').startsWith('gm-') ? 'Gemini' : 'Claude');

/* ---------- 4. Gemini CLI: los gatos de Gemini llevan collar azul y ojos violeta ---------- */
const GEM_PAL = { eye: '#b48cff', collar: '#3f8fd1', led: '#9fd0ff' };
function marcarGemini(ev) {
  if (!String(ev.session || '').startsWith('gm-')) return;
  const a = actorFor(ev.session); const c = a && a.cat; if (!c || c.gemini) return;
  c.gemini = true; c.palPrev = Object.assign({}, c.pal); Object.assign(c.pal, GEM_PAL);
  popWord(c.x, c.y - 150, 'Gemini', '#cbb6ff', 14);
}

/* el hook de cada evento: avisos, Gemini y turnos */
const _hookNv = handleHook;
handleHook = function (ev) {
  if (ev && ev.cli === 'gemini') marcarGemini(ev);
  else if (ev && ev.session && ev.hook !== 'Chat' && !['claude.ai', 'claude-app'].includes(ev.session) && !String(ev.session).startsWith('gm-')) {
    const a = actorFor(ev.session);   // una charla de Claude que reusa un gato de Gemini: vuelve a sus colores
    if (a && a.cat.gemini && a.cat.palPrev) { Object.assign(a.cat.pal, a.cat.palPrev); a.cat.gemini = false; }
  }
  _hookNv(ev);
  if (!ev || !ev.hook) return;
  const s = ev.session || '-';
  if (ev.hook === 'UserPromptSubmit') turnoDesde[s] = Date.now();
  if (ev.hook === 'Notification' && (ev.ntype === 'permission_prompt' || /permission|permiso/i.test(ev.message || ''))) {
    avisar(tr(`${quien(ev)} necesita tu OK`), tr('Te está pidiendo permiso para seguir.'), 'permiso-' + s);
  }
  if (ev.hook === 'Stop' && turnoDesde[s]) {
    const seg = (Date.now() - turnoDesde[s]) / 1000; delete turnoDesde[s];
    if (seg > 60) avisar(tr(`${quien(ev)} terminó`), tr(`Trabajó ${seg >= 120 ? Math.round(seg / 60) + ' minutos' : Math.round(seg) + ' segundos'}. Te toca.`), 'fin-' + s);
  }
};

/* ---------- 5. modo streamer: ?obs muestra solo el taller, con fondo transparente ---------- */
if (OBS) {
  document.documentElement.classList.add('obs'); document.body.classList.add('obs', 'compacto');
  document.getElementById('privToast')?.remove();
  if (!new URLSearchParams(location.search).has('sonido')) { soundOn = false; }
}

/* ---------- 6. el segundo gato también se personaliza ---------- */
const G2_DEF = () => ({ nombre: tr('Gato 2'), pelaje: 'canela', ojos: perfil.ojos === '#f2c14e' ? '#6fd3f2' : '#f2c14e', collar: '#3f8fd1' });
const perfil2 = () => Object.assign(G2_DEF(), NV.pref.gato2 || {});
function aplicarGato2(c) {
  if (!c) return;
  const p = perfil2(), f = FUR[p.pelaje] || FUR.canela;
  Object.assign(c.pal, { body: f.body, shade: f.shade, high: f.high, inner: f.inner, eye: p.ojos, collar: p.collar });
  if (c.gemini) { c.palPrev = Object.assign({}, c.pal); Object.assign(c.pal, GEM_PAL); }
  c.nombre = p.nombre;
}
const _newActor2 = newActor2;
newActor2 = function () { const a = _newActor2(); aplicarGato2(a.cat); return a; };

// al pasar el mouse por el segundo gato muestra su nombre (o que es de Gemini)
live.addEventListener('mousemove', e => {
  const c2 = typeof CAT2 !== 'undefined' ? CAT2 : null;
  const [x, y, r] = toCanvas(e);
  for (const c of [CAT1, c2]) {
    if (!c || (c === CAT1 && !c.gemini) || c.alpha === 0) continue;
    const s = c.drawScale || 1;
    if (Math.hypot(x - c.x, (y - (c.y - 70 * s)) * 0.8) >= 48 * s) continue;
    const nom = c.gemini ? 'Gemini CLI' : (c.nombre || perfil2().nombre);
    tip.innerHTML = `<b>${String(nom).replace(/</g, '&lt;')}</b><br>${tr(c.gemini ? 'Un gato de Gemini' : 'El segundo gato')}`;
    tip.style.opacity = 1; tip.style.left = Math.min(e.clientX - r.left + 14, r.width - 200) + 'px'; tip.style.top = (e.clientY - r.top + 14) + 'px';
    return;
  }
});

/* ---------- 7. decoración de temporada: guirnalda de luces del 1 de diciembre al 6 de enero ---------- */
const decoOn = () => {
  if (NV.pref.deco === 'nunca') return false;
  if (NV.pref.deco === 'siempre') return true;
  const d = new Date(), m = d.getMonth(), dia = d.getDate();
  return (m === 11) || (m === 0 && dia <= 6);
};
const GUIRNALDA = [];
{
  // las luces cuelgan del borde de arriba de las paredes: se calcula con la silueta del cuarto
  const im = new Image();
  im.onload = () => {
    const w = 336, h = 189, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d'); g.drawImage(im, 0, 0, w, h); const a = g.getImageData(0, 0, w, h).data;
    const top = x => { for (let y = 0; y < h; y++) if (a[(y * w + x) * 4 + 3] > 120) return y; return -1; };
    const cols = ['#ff5a4a', '#ffd35a', '#5ad17a', '#5aaaff', '#ff8ad8'];
    let i = 0;
    for (let x = 18; x < w - 18; x += 4) {
      const y = top(x); if (y < 0) continue;
      const X = x * 4, Y = y * 4 + 14, sag = Math.sin((x % 24) / 24 * Math.PI) * 7;   // cae un poquito entre los clavitos
      GUIRNALDA.push({ x: X, y: Y + sag, col: cols[i % cols.length], ph: Math.random() * 6, i: i++ });
    }
  };
  im.src = 'assets/taller-recorte.webp';
}
function dibujarGuirnalda() {
  if (!decoOn() || !GUIRNALDA.length) return;
  const h = typeof hourNow === 'function' ? hourNow() : 12, noche = h < 7 || h > 19 ? 1 : 0.55;
  ctx.save();
  ctx.strokeStyle = 'rgba(40,52,38,.8)'; ctx.lineWidth = 1.2; ctx.beginPath();
  GUIRNALDA.forEach((p, k) => { const prev = GUIRNALDA[k - 1]; if (!prev || Math.abs(prev.x - p.x) > 30) ctx.moveTo(p.x, p.y - 2); else ctx.lineTo(p.x, p.y - 2); });
  ctx.stroke();
  for (const p of GUIRNALDA) {
    const on = 0.55 + 0.45 * Math.sin(T * 2.2 + p.ph + Math.floor(T / 2 + p.i % 3) * 0.7);
    ctx.globalCompositeOperation = 'lighter';
    const r = 12 * noche;
    const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    gr.addColorStop(0, p.col + 'cc'); gr.addColorStop(1, p.col + '00');
    ctx.globalAlpha = Math.min(1, on * noche * 1.05); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.6 + on * 0.4;
    ctx.fillStyle = p.col; ctx.beginPath(); ctx.ellipse(p.x, p.y + 1, 1.7, 2.4, 0, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// arbolito de Navidad en el rincón del fondo, entre el escritorio y la estantería (dibujo hecho con Gemini)
const ARBOL = ['a', 'b'].map(k => { const im = new Image(); im.src = `assets/navidad/arbol-${k}.png`; return im; });
const ARBOL_POS = { x: 597, y: 378, h: 128 };
function dibujarArbol() {
  if (!decoOn() || !ARBOL[0].complete || !ARBOL[0].naturalWidth) return;
  const { x, y, h } = ARBOL_POS, w = h * ARBOL[0].naturalWidth / ARBOL[0].naturalHeight;
  const hr = typeof hourNow === 'function' ? hourNow() : 12, noche = hr < 7 || hr > 19 ? 1 : 0.5;
  ctx.save();
  // sombrita en el piso
  ctx.fillStyle = 'rgba(40,28,18,.28)'; ctx.beginPath(); ctx.ellipse(x + 4, y - 2, w * 0.36, 7, 0, 0, 7); ctx.fill();
  // las luces cambian de a poco entre los dos dibujos
  const f = 0.5 + 0.5 * Math.sin(T * 1.6);
  ctx.drawImage(ARBOL[0], x - w / 2, y - h, w, h);
  ctx.globalAlpha = f; ctx.drawImage(ARBOL[1], x - w / 2, y - h, w, h);
  // resplandor cálido de las luces
  ctx.globalAlpha = (0.25 + 0.15 * Math.sin(T * 2.3)) * noche; ctx.globalCompositeOperation = 'lighter';
  const gr = ctx.createRadialGradient(x, y - h * 0.55, 0, x, y - h * 0.55, h * 0.6);
  gr.addColorStop(0, 'rgba(255,200,110,.55)'); gr.addColorStop(1, 'rgba(255,200,110,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y - h * 0.55, h * 0.6, 0, 7); ctx.fill();
  ctx.restore();
}

/* ---------- 8. clip para compartir: graba 6 segundos del taller ---------- */
let grabando = false;
async function grabarClip(seg = 6) {
  if (grabando || OBS || SETTINGS_ONLY) return;
  grabando = true;
  const OW = 1280, OH = 720;
  const cv = document.createElement('canvas'); cv.width = OW; cv.height = OH; const g = cv.getContext('2d');
  const tmp = document.createElement('canvas'); tmp.width = OW; tmp.height = OH; const tg = tmp.getContext('2d');
  const mask = new Image(); mask.src = 'assets/taller-recorte.webp'; await mask.decode().catch(() => {});
  const bgc = document.getElementById('bg');
  const lay = (src, op) => {
    tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, OW, OH); tg.drawImage(src, 0, 0, OW, OH);
    tg.globalCompositeOperation = 'destination-in'; tg.drawImage(mask, 0, 0, OW, OH);
    g.globalCompositeOperation = op; g.drawImage(tmp, 0, 0); g.globalCompositeOperation = 'source-over';
  };
  let vivo = true;
  const pintar = () => {
    g.fillStyle = '#1d1a17'; g.fillRect(0, 0, OW, OH);
    g.drawImage(bgc, 0, 0, OW, OH); g.drawImage(live, 0, 0, OW, OH);
    if (typeof shadeCv !== 'undefined') { lay(shadeCv, 'multiply'); lay(glowCv, 'screen'); }
    g.font = '600 20px "Segoe UI", sans-serif'; g.fillStyle = 'rgba(255,240,220,.55)'; g.textAlign = 'right';
    g.fillText(tr('Taller del gato') + ' · github.com/' + REPO, OW - 22, OH - 20);
    if (vivo) requestAnimationFrame(pintar);
  };
  pintar();
  const stream = cv.captureStream(30);
  let tap = null;
  if (soundOn && typeof MASTER !== 'undefined' && MASTER) { tap = MASTER.context.createMediaStreamDestination(); MASTER.connect(tap); tap.stream.getAudioTracks().forEach(t => stream.addTrack(t)); }
  const tipos = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=h264,opus', 'video/webm'];
  const mime = tipos.find(t => MediaRecorder.isTypeSupported(t)) || '';
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8e6 });
  const partes = []; rec.ondataavailable = e => e.data.size && partes.push(e.data);
  const fin = new Promise(r => { rec.onstop = r; });
  const aviso = toast(`<b>● ${tr('Grabando un clip')}</b> ${tr('de')} ${seg} ${tr('segundos…')}`, [], { k: 'clip' });
  rec.start(250);
  await new Promise(r => setTimeout(r, seg * 1000));
  rec.stop(); await fin; vivo = false; if (tap) { try { MASTER.disconnect(tap); } catch (e) { /* nada */ } }
  aviso?.remove();
  const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm';
  const blob = new Blob(partes, { type: mime.split(';')[0] || 'video/webm' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  const d = new Date(), f = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
  a.download = `taller-del-gato_${f}.${ext}`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast(`<b>${tr('¡Clip guardado!')}</b> ${tr(DESK ? 'Quedó en tu carpeta de Videos.' : 'Quedó en tus Descargas.')}`, [['Ok', null]], { k: 'clip', ttl: 7000 });
  grabando = false;
}
if (window.gatoApp && window.gatoApp.onClip) window.gatoApp.onClip(() => grabarClip());

/* ---------- 9. más vida: paseos, charlas entre gatos y polvo en la luz ---------- */
// cuando no tiene trabajo, antes de ponerse a leer, a veces va a mirar algo del taller
const PASEOS = ['plan', 'banco', 'cafe', 'skill'];
function paseo(dt) {
  const c = cat;
  if (c.paseo) {
    c.paseo.t += dt;
    const llego = Math.hypot(c.x - c.paseo.spot[0], c.y - c.paseo.spot[1]) < 30;
    if (llego && !c.paseo.dijo) {
      c.paseo.dijo = true;
      if (c.paseo.amigo) { popWord(c.x, c.y - 150, ['♥', '¿mate?', 'miau', '¿todo bien?'][(Math.random() * 4) | 0], '#ffc2d6', 15); sfx('pop'); }
      else if (Math.random() < 0.6) popWord(c.x, c.y - 150, ['mmm…', '¿y esto?', 'a ver…', '♪'][(Math.random() * 4) | 0], '#ffe9c2', 13);
    }
    if (c.paseo.t > c.paseo.d || c.mode !== 'espera') {
      c.spots = c.paseo.spots0; c.faces = c.paseo.faces0; c.paseo = null;
    }
    return;
  }
  if (c.mode !== 'espera' || subs.length || c.sipping || c.paseoDe === lastAct) return;
  if (c.act && c.act.n === 'estudiar') return;
  const ocioso = T - lastAct;
  if (ocioso < 8 || ocioso > napAfter - 20 || Math.random() > dt * 0.35) return;
  c.paseoDe = lastAct;
  if (Math.random() < 0.35) return;   // a veces se queda donde está
  const otro = c === CAT1 ? CAT2 : CAT1;
  let spot, face, amigo = false;
  if (otro && otro.mode === 'espera' && !otro.paseo && Math.random() < 0.6) {
    // se acerca al otro gato a charlar un rato
    const lado = c.x < otro.x ? -1 : 1;
    spot = [otro.x + lado * 78, otro.y + 14]; face = [otro.x - spot[0], otro.y - spot[1]]; amigo = true;
  } else {
    const k = PASEOS[(Math.random() * PASEOS.length) | 0];
    if (otro && otro.station === k) return;
    spot = spotOf(c, k); face = (c.faces && c.faces[k]) || STATIONS[k].face;
  }
  c.paseo = { t: 0, d: 7 + Math.random() * 5, spot, amigo, spots0: c.spots, faces0: c.faces };
  c.spots = Object.assign({}, c.spots || {}, { espera: spot });
  c.faces = Object.assign({}, c.faces || {}, { espera: face });
}
const _lifeNv = lifeUpdate;
lifeUpdate = function (dt) { _lifeNv(dt); paseo(dt); };

// polvito que flota en la luz (más visible de día, cerca de las lámparas)
const POLVO = Array.from({ length: 34 }, () => ({ x: 260 + Math.random() * 860, y: 160 + Math.random() * 420, ph: Math.random() * 6, s: 0.6 + Math.random() * 1.1, v: 3 + Math.random() * 5 }));
function dibujarPolvo(dt) {
  const h = typeof hourNow === 'function' ? hourNow() : 12, dia = h > 7 && h < 19 ? 1 : 0.35;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const p of POLVO) {
    p.y -= p.v * dt * 0.35; p.x += Math.sin(T * 0.4 + p.ph) * dt * 4;
    if (p.y < 150) { p.y = 580; p.x = 260 + Math.random() * 860; }
    const a = (0.1 + 0.12 * Math.sin(T * 0.9 + p.ph * 3)) * dia;
    if (a <= 0.01) continue;
    ctx.fillStyle = `rgba(255,236,200,${a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, 7); ctx.fill();
  }
  ctx.restore();
}

/* ---------- enganche con el dibujo ---------- */
{
  const under0 = EXTRA.drawUnder, over0 = EXTRA.drawOver;
  let tPrev = performance.now();
  EXTRA.drawUnder = function (dt) { under0.call(this, dt); dibujarGuirnalda(); dibujarArbol(); };
  EXTRA.drawOver = function () {
    const now = performance.now(), dt = Math.min(0.1, (now - tPrev) / 1000); tPrev = now;
    dibujarPolvo(dt); over0.call(this);
  };
}

/* ---------- ajustes nuevos en el menú ---------- */
{
  const esc = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]);
  const g2 = perfil2();
  const det = document.createElement('details'); det.className = 'mas'; det.id = 'pfGato2';
  det.innerHTML = `<summary>${tr('Segundo gato')}</summary>
    ${fld(tr('Nombre'), `<input type="text" id="g2Nombre" maxlength="24" value="${esc(g2.nombre)}">`, tr('Aparece cuando abrís otra charla'))}
    ${fld(tr('Pelaje'), `<select id="g2Pelaje">${Object.entries(FUR).map(([k, v]) => `<option value="${k}">${tr(v.label)}</option>`).join('')}</select>`)}
    ${fld(tr('Ojos'), `<div class="sw" id="g2Ojos">${Object.entries(EYES).map(([c, n]) => `<button title="${tr(n)}" data-c="${c}" style="background:${c}"></button>`).join('')}</div>`)}
    ${fld(tr('Collar'), `<div class="sw" id="g2Collar">${Object.entries(COLLAR_COLS).map(([c, n]) => `<button title="${tr(n)}" data-c="${c}" style="background:${c}"></button>`).join('')}</div>`)}`;
  sec('gato').insertBefore(det, sec('gato').querySelector('details.mas'));
  const sync2 = () => {
    const p = perfil2(); $('g2Pelaje').value = p.pelaje;
    $('g2Ojos').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.c === p.ojos));
    $('g2Collar').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.c === p.collar));
  };
  const set2 = (k, v) => { NV.pref.gato2 = Object.assign(perfil2(), { [k]: v }); nvSave(); aplicarGato2(CAT2); sync2(); };
  $('g2Nombre').oninput = e => set2('nombre', e.target.value.trim() || tr('Gato 2'));
  $('g2Pelaje').onchange = e => set2('pelaje', e.target.value);
  $('g2Ojos').onclick = e => { if (e.target.dataset.c) set2('ojos', e.target.dataset.c); };
  $('g2Collar').onclick = e => { if (e.target.dataset.c) set2('collar', e.target.dataset.c); };
  sync2();

  // Taller: decoración
  const deco = document.createElement('div');
  deco.innerHTML = fld(tr('Decoración'), `<select id="nvDeco"><option value="auto">${tr('Según la fecha')}</option><option value="siempre">${tr('Siempre')}</option><option value="nunca">${tr('Nunca')}</option></select>`, tr('Luces de Navidad y arbolito en diciembre'));
  sec('taller').insertBefore(deco.firstElementChild, sec('taller').querySelector('details.mas'));
  $('nvDeco').value = NV.pref.deco; $('nvDeco').onchange = e => { NV.pref.deco = e.target.value; nvSave(); };

  // Sonido: avisos de Windows
  const av = document.createElement('div');
  av.innerHTML = fld(tr('Avisos en pantalla'), tg('nvAvisos'), tr('Cuando pide permiso o termina un turno largo y no estás mirando'));
  sec('sonido').insertBefore(av.firstElementChild, sec('sonido').querySelector('details.mas'));
  $('nvAvisos').checked = NV.pref.avisos;
  $('nvAvisos').onchange = e => { NV.pref.avisos = e.target.checked; nvSave(); if (e.target.checked && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission(); };

  // General: Gemini CLI, OBS, versiones
  const gen = document.createElement('div');
  gen.innerHTML = `
    <details class="mas" id="nvGemini"><summary>Gemini CLI</summary>
      <p class="note" id="nvGemNote"></p>
      <div class="row" style="margin:6px 0"><button id="nvGemOn">${tr('Conectar Gemini CLI')}</button><button id="nvGemOff" class="link" style="margin-left:auto">${tr('Desconectar')}</button></div>
    </details>
    <details class="mas"><summary>${tr('Para streamers (OBS)')}</summary>
      <p class="note">${tr('En OBS agregá una «Fuente de navegador» con esta dirección, de 1344 × 756. Se ve solo el taller, con fondo transparente. Sumale &sonido para que también se escuche.')}</p>
      <div class="row" style="margin:6px 0"><input type="text" id="nvObsUrl" readonly style="flex:1"><button id="nvObsCopy">${tr('Copiar')}</button></div>
    </details>
    ${fld(tr('Avisarme de versiones nuevas'), tg('nvVer'), tr('Le pregunta a GitHub cuál es la última, dos veces por día como mucho'))}
    <p class="note">${tr('Versión')} ${TALLER_VERSION} · <a href="https://github.com/${REPO}" target="_blank" rel="noopener">GitHub</a></p>`;
  const masGen = sec('conexion').querySelector('details.mas:last-of-type');
  while (gen.firstElementChild) sec('conexion').insertBefore(gen.firstElementChild, masGen);
  $('nvObsUrl').value = `${location.origin}/?obs`;
  $('nvObsCopy').onclick = () => { navigator.clipboard.writeText($('nvObsUrl').value).then(() => { $('nvObsCopy').textContent = tr('¡Copiado!'); setTimeout(() => { $('nvObsCopy').textContent = tr('Copiar'); }, 1500); }); };
  $('nvVer').checked = NV.pref.versiones;
  $('nvVer').onchange = e => { NV.pref.versiones = e.target.checked; nvSave(); if (e.target.checked) buscarVersion(true); };
  const syncGem = c => {
    const hay = c && c.gemini_cli;
    $('nvGemini').style.display = c ? '' : 'none';
    $('nvGemNote').textContent = !c ? '' : !hay ? tr('No encontré Gemini CLI en esta compu.') : c.gemini ? tr('Conectado: cuando uses Gemini CLI aparece un gato de ojos violeta.') : tr('Agrega hooks a ~/.gemini/settings.json (guarda una copia antes) para que el gato también muestre lo que hace Gemini CLI.');
    $('nvGemOn').style.display = hay && !c.gemini ? '' : 'none';
    $('nvGemOff').style.display = hay && c.gemini ? '' : 'none';
  };
  const gemPost = async ruta => {
    try {
      const r = await fetch(ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const d = await r.json(); if (d.error) throw new Error(d.error);
      NV.cfg = d; syncGem(d); logHist(ruta.includes('dis') ? 'Sacó los hooks de Gemini CLI' : 'Conectó Gemini CLI');
    } catch (e) { $('nvGemNote').textContent = tr('No se pudo: ') + (e.message || e); }
  };
  $('nvGemOn').onclick = () => gemPost('/connect-gemini');
  $('nvGemOff').onclick = () => gemPost('/disconnect-gemini');
  const open0 = openMenu;
  openMenu = function (tab) { open0(tab); leerConfig().then(syncGem); };
  syncGem(null);

  // botón para grabar un clip (en la app de escritorio también está en el clic derecho)
  if (!SETTINGS_ONLY) {
    const b = document.createElement('button'); b.className = 'big'; b.id = 'btnClip';
    b.innerHTML = `<svg viewBox="0 0 20 20" class="ico"><rect x="2.5" y="5" width="11" height="10" rx="2"/><path d="M13.5 9l4-2.5v7l-4-2.5z"/></svg><span><b>${tr('Grabar un clip')}</b><small>${tr('6 segundos del taller para compartir')}</small></span>`;
    b.onclick = () => { closeMenu(); setTimeout(() => grabarClip(), 300); };
    const fila = document.createElement('div'); fila.className = 'quick'; fila.id = 'quickClip'; fila.style.paddingTop = '0'; fila.appendChild(b);
    menuEl.querySelector('.quick').after(fila);
  }
}

/* ---------- textos en inglés de todo lo nuevo ---------- */

/* ---------- arranque ---------- */
setTimeout(() => { buscarVersion(false); ofrecerConexion(); }, 4000);
window.TALLER_VERSION = TALLER_VERSION;
window.grabarClip = grabarClip;
