/* Límites de uso del plan de Claude.
   - Despertador: cuando Claude Code llega al tope, los gatos se duermen y aparece un despertador con la hora
     exacta en que se renueva el límite. A esa hora suena y se despiertan.
   - Aviso cuando queda poco: con el % que manda la barra de estado de Claude Code (es el de toda la cuenta,
     así que incluye lo que gastás en el chat normal).
   - Calendario de la pared: la semana de trabajo, el % de cada límite y cuándo se renueva.
   - Tu plan (Ajustes): Pro, Max, Team o API; con API no hay límites, se muestra el costo estimado.
   Los datos salen del servidor local: /uso (uso por día y topes) y los eventos Limite y Cuota. */

const LIM = {
  activo: null,          // { tipo, resetsAt } mientras se está esperando que se renueve
  alpha: 0, ring: 0, wake: 0, pos: [764, 596],
  uso: null, cuota: {},  // cuota: { five: {pct, reset}, week: {pct, reset} }
  avisado: JSON.parse(localStorage.getItem('taller.avisos-limite') || '{}'),
  plan: localStorage.getItem('taller.plan') || 'auto',
};
const ahora = () => Date.now() / 1000;
const nombreLimite = tipo => tr(/seven|week/.test(tipo || '') ? 'límite semanal' : 'límite de 5 horas');
function horaDe(ts) {
  const d = new Date(ts * 1000), loc = LANG === 'en' ? 'en-US' : 'es-AR';
  const hoy = new Date().toDateString() === d.toDateString();
  const hm = d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit', hour12: LANG === 'en' });
  return hoy ? hm : d.toLocaleDateString(loc, { weekday: 'short' }) + ' ' + hm;
}
function falta(ts) {
  const s = Math.max(0, ts - ahora()), h = Math.floor(s / 3600), m = Math.ceil((s % 3600) / 60);
  return h >= 24 ? `${Math.floor(h / 24)} d ${h % 24} h` : h ? `${h} h ${m} min` : `${m} min`;
}
// ¿muestra cosas de límites? Con API (pago por uso) no hay límites de 5 horas ni semanales
const conLimites = () => LIM.plan !== 'api';

/* ---------- sonidos ---------- */
SFX.alarma = () => { for (let i = 0; i < 12; i++) mallet({ t: i * 0.11, f: i % 2 ? 1568 : 1319, vol: 0.018, dur: 0.22 }); };
SFX.pocoLimite = () => { [880, 698].forEach((f, i) => mallet({ t: i * 0.16, f, vol: 0.022, dur: 0.7 })); };
Object.assign(SFX_GAP, { alarma: 3, pocoLimite: 2 });
['alarma', 'pocoLimite'].forEach(n => AVISOS.add(n));

/* ---------- llegó al tope: a dormir hasta que se renueve ---------- */
function detalleTope() {
  const a = LIM.activo;
  return `${tr('Llegó al')} ${nombreLimite(a.tipo)}: ${tr('vuelve a las')} ${horaDe(a.resetsAt)}`;
}
function dormirTodos() {
  for (const a of [ACT1, ACT2]) if (a) withActor(a, () => { if (!['dormir', 'caricia', 'bostezo'].includes(cat.mode)) setMode('dormir', detalleTope()); else cat.detalle = detalleTope(); });
}
function tope(ev, enVivo) {
  if (!conLimites() || !(ev.resetsAt > ahora())) return;
  const nuevo = !LIM.activo || LIM.activo.resetsAt !== ev.resetsAt;
  LIM.activo = { tipo: ev.tipo, resetsAt: ev.resetsAt, at: ahora() };
  dormirTodos();
  if (enVivo && nuevo) {
    const [hx, hy] = catHead(CAT1);
    popWord(hx, hy - 10, tr('sin nafta… zzz'), '#e8e0ff', 15);
    sfx('pocoLimite');
    logHist(`${tr('Llegó al')} ${nombreLimite(ev.tipo)} · ${tr('se renueva a las')} ${horaDe(ev.resetsAt)}`);
    if (window.EXTRA && EXTRA.logros) EXTRA.logros.sumar(/seven|week/.test(ev.tipo) ? 'topeSemana' : 'tope');
  }
}
function despertar() {
  const a = LIM.activo; LIM.activo = null; LIM.ring = 2.6; LIM.wake = Date.now();
  sfx('alarma');
  popStars(LIM.pos[0], LIM.pos[1] - 30, 16, '255,226,150', 50);
  setTimeout(() => {
    for (const ac of [ACT1, ACT2]) if (ac) withActor(ac, () => { if (cat.mode === 'dormir') setMode('bostezo', tr('Se renovó el límite: listo para seguir')); });
    const [hx, hy] = catHead(CAT1);
    popWord(hx, hy - 10, tr('¡a laburar!'), '#fff4dc', 17);
  }, 1300);
  logHist(tr('Se renovó el ') + nombreLimite(a.tipo));
  if (window.EXTRA && EXTRA.logros) EXTRA.logros.sumar('siesta');
}

/* ---------- queda poco: con el % exacto de la barra de estado ---------- */
function cuota(ev) {
  alFilo();   // antes de pisar la ventana anterior, ver si terminó al filo
  for (const k of ['five', 'week']) if (ev[k]) LIM.cuota[k] = ev[k];
  localStorage.setItem('taller.vio-cuota', '1');
  if (!conLimites()) return;
  for (const k of ['five', 'week']) {
    const w = LIM.cuota[k]; if (!w || !(w.reset > ahora())) continue;
    for (const umbral of [90, 80]) {
      const key = `${k}-${w.reset}-${umbral}`;
      if (w.pct < umbral || LIM.avisado[key]) continue;
      LIM.avisado[key] = 1; if (umbral === 90) LIM.avisado[`${k}-${w.reset}-80`] = 1;
      localStorage.setItem('taller.avisos-limite', JSON.stringify(LIM.avisado));
      const nom = nombreLimite(k === 'five' ? 'five_hour' : 'seven_day'), resta = Math.max(0, Math.round(100 - w.pct));
      const [hx, hy] = catHead(CAT1);
      if (umbral === 90) {
        popWord(hx, hy - 12, `${tr('¡queda')} ${resta} %!`, '#ffd59a', 17); sfx('pocoLimite');
        logHist(`${tr('Queda poco del')} ${nom}: ${tr('usaste el')} ${Math.round(w.pct)} % · ${tr('se renueva a las')} ${horaDe(w.reset)}`);
      } else {
        popWord(hx, hy - 12, `${Math.round(w.pct)} %`, '#fff4dc', 14);
        logHist(`${tr('Vas por el')} ${Math.round(w.pct)} % ${tr('del')} ${nom}`);
      }
      break;
    }
  }
}
// queda poco (≥ 90 %) de alguno de los dos límites: el despertador aparece como aviso
function casiTope() {
  if (!conLimites()) return null;
  for (const k of ['five', 'week']) { const w = LIM.cuota[k]; if (w && w.pct >= 90 && w.reset > ahora()) return { k, ...w }; }
  return null;
}

/* ---------- datos guardados: uso por día, topes y último % ---------- */
async function cargarUso() {
  if (!/^https?:/.test(location.protocol)) return;
  try {
    const r = await fetch('/uso', { cache: 'no-store' }); if (!r.ok) return;
    LIM.uso = await r.json();
    if (LIM.uso.cuota) for (const k of ['five', 'week']) if (LIM.uso.cuota[k] && !LIM.cuota[k]) LIM.cuota[k] = LIM.uso.cuota[k];
    const act = (LIM.uso.limits || []).filter(l => l.resetsAt > ahora()).sort((p, q) => q.resetsAt - p.resetsAt)[0];
    if (act && !LIM.activo) tope(act, false);
    logrosDeUso();
  } catch (e) { /* sin servidor */ }
}
cargarUso(); setInterval(cargarUso, 5 * 60 * 1000);

/* ---------- logros que salen del uso por día ---------- */
function logrosDeUso() {
  const lg = window.EXTRA && EXTRA.logros; if (!lg || !LIM.uso) return;
  const activos = new Set(LIM.uso.days.filter(x => x.min > 0).map(x => x.d));
  const topes = new Set((LIM.uso.limits || []).map(l => claveDia(new Date(l.at * 1000))));
  const dia = (base, i) => { const d = new Date(base); d.setDate(d.getDate() + i); return d; };
  // racha: días seguidos hasta hoy (o hasta ayer, si hoy todavía no arrancó)
  const hoy = new Date(); hoy.setHours(12, 0, 0, 0);
  let racha = 0, d = activos.has(claveDia(hoy)) ? hoy : dia(hoy, -1);
  while (activos.has(claveDia(d))) { racha++; d = dia(d, -1); }
  if (racha) lg.max('racha', racha);
  for (const k of activos) {
    const x = new Date(k + 'T12:00:00');
    // sábado y domingo del mismo fin de semana
    if (x.getDay() === 6 && activos.has(claveDia(dia(x, 1)))) lg.una('finde');
    // semana de lunes a domingo, ya terminada o en curso: 5 días de trabajo y ningún tope
    if (x.getDay() === 1) {
      const sem = [...Array(7)].map((_, i) => claveDia(dia(x, i)));
      if (sem.filter(k2 => activos.has(k2)).length >= 5 && !sem.some(k2 => topes.has(k2))) lg.una('administrador');
    }
  }
}
// "Al filo": la ventana de 5 horas terminó con 95 % o más usado y sin llegar al tope
function alFilo() {
  const w = LIM.cuota.five; if (!w || !(w.reset < ahora()) || w.pct < 95 || LIM.filoVisto === w.reset) return;
  LIM.filoVisto = w.reset;
  const tocoTope = ((LIM.uso && LIM.uso.limits) || []).some(l => l.resetsAt === w.reset) || (LIM.activo && LIM.activo.resetsAt === w.reset);
  if (!tocoTope && window.EXTRA && EXTRA.logros) EXTRA.logros.una('alFilo');
}
setInterval(alFilo, 30 * 1000);

/* ---------- eventos del servidor ---------- */
{
  const h0 = handleHook;
  handleHook = function (ev) {
    if (ev.hook === 'Limite') { tope(ev, true); refreshUI(); return; }
    if (ev.hook === 'Cuota') { cuota(ev); return; }
    if (ev.hook === 'Chat') { chatNormal(ev, h0); return; }
    // si vuelve a usar herramientas, el límite ya no lo frena (por ejemplo, se renovó antes o cambió de cuenta)
    if (LIM.activo && /ToolUse/.test(ev.hook) && ahora() - LIM.activo.at > 20) LIM.activo = null;
    h0(ev);
    if (LIM.activo) dormirTodos();
    if (ev.hook === 'UserPromptSubmit' && LIM.wake && Date.now() - LIM.wake < 10 * 60 * 1000) {
      LIM.wake = 0; if (window.EXTRA && EXTRA.logros) EXTRA.logros.sumar('puntual');
    }
  };
}

/* ---------- el chat normal (claude.ai), con la extensión de Chrome ----------
   Usa la sesión "claude.ai": si Claude Code está trabajando, el chat lo representa el segundo gato. */
// chat de la app de escritorio: solo se sabe cuándo usa tu compu; si pasan 25 s sin nada nuevo, terminó
let appFin = 0;
function chatApp(ev, h0) {
  const ses = 'claude-app';
  clearTimeout(appFin);
  appFin = setTimeout(() => h0({ hook: 'Stop', session: ses }), 25000);
  if (ev.estado === 'compu') {
    h0({ hook: 'UserPromptSubmit', session: ses });
    withActor(actorFor(ses), () => { clearTimeout(curActor.writeTimer); setMode('banco', tr('El chat de Claude está usando tu compu')); });
    logHist(tr('El chat de Claude empezó a usar tu compu'));
  } else if (ev.estado === 'archivos') {
    withActor(actorFor(ses), () => {
      clearTimeout(curActor.writeTimer);
      setMode('codigo', ev.n === 1 ? tr('El chat de Claude guardó un archivo en tu compu') : `${tr('El chat de Claude guardó')} ${ev.n} ${tr('archivos en tu compu')}`);
      const [hx, hy] = catHead(cat); popWord(hx, hy - 8, tr('¡guardado!'), '#d8f5c8', 15);
    });
    if (window.EXTRA && EXTRA.sfx) EXTRA.sfx('pop');
    logHist(ev.n === 1 ? tr('El chat guardó un archivo en tu compu') : `${tr('El chat guardó')} ${ev.n} ${tr('archivos en tu compu')}`);
  } else if (ev.estado === 'herramienta') {
    withActor(actorFor(ses), () => { if (cat.mode !== 'banco') setMode('banco', tr('El chat de Claude está usando tu compu')); });
  }
  refreshUI();
}
function chatNormal(ev, h0) {
  if (ev.session === 'claude-app') return chatApp(ev, h0);
  const ses = 'claude.ai';
  if (ev.estado === 'pensando') {
    h0({ hook: 'UserPromptSubmit', session: ses });
    withActor(actorFor(ses), () => { cat.detalle = tr('Leyendo tu mensaje en el chat'); });
  } else if (ev.estado === 'escribiendo') {
    withActor(actorFor(ses), () => { clearTimeout(curActor.writeTimer); setMode('codigo', tr('Respondiendo en el chat de Claude')); });
  } else if (ev.estado === 'buscando') {
    h0({ hook: 'PreToolUse', session: ses, tool: 'WebSearch', detail: tr('desde el chat') });
  } else if (ev.estado === 'listo') {
    h0({ hook: 'Stop', session: ses });
  } else if (ev.estado === 'limite') {
    if (ev.resetsAt > ahora()) tope({ tipo: 'five_hour', resetsAt: ev.resetsAt }, true);
    else { const [hx, hy] = catHead(CAT1); popWord(hx, hy - 10, tr('sin nafta… zzz'), '#e8e0ff', 15); logHist(tr('El chat de Claude avisó que llegaste al límite')); }
  }
  refreshUI();
}

/* ---------- el despertador ---------- */
function drawDespertador(dt) {
  if (LIM.activo && ahora() >= LIM.activo.resetsAt) despertar();
  const aviso = !LIM.activo && casiTope();
  const show = !!LIM.activo || !!aviso || LIM.ring > 0;
  LIM.alpha = lerp(LIM.alpha, show ? 1 : 0, 1 - Math.exp(-dt * 4));
  LIM.ring = Math.max(0, LIM.ring - dt);
  if (LIM.alpha < 0.01) return;
  const reset = LIM.activo ? LIM.activo.resetsAt : aviso ? aviso.reset : ahora();
  const [x, y] = LIM.pos, s = 1.15, t = T;
  // tiembla en el último minuto, y suena fuerte al renovarse
  const near = LIM.activo && reset - ahora() < 60;
  const shake = LIM.ring > 0 ? Math.sin(t * 62) * 0.22 * Math.min(1, LIM.ring) : near ? Math.sin(t * 40) * 0.05 : 0;
  const hop = LIM.ring > 0 ? Math.abs(Math.sin(t * 31)) * 3 : 0;
  ctx.save(); ctx.globalAlpha = LIM.alpha;
  // sombra
  ctx.fillStyle = 'rgba(40,25,15,.22)'; ctx.beginPath(); ctx.ellipse(x, y + 2, 16 * s, 5 * s, 0, 0, 7); ctx.fill();
  ctx.translate(x, y - 17 * s - hop); ctx.rotate(shake); ctx.scale(s, s);
  const out = '#3a2a22', rojo = '#d1493b', oro = '#e0b04a';
  // patitas
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 7, 10); ctx.lineTo(sx * 10, 16); ctx.strokeStyle = out; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.stroke(); }
  // campanas y martillo
  for (const sx of [-1, 1]) {
    ctx.save(); ctx.translate(sx * 8.5, -11); ctx.rotate(sx * 0.6 + (LIM.ring > 0 ? Math.sin(t * 70 + sx) * 0.15 : 0));
    ctx.beginPath(); ctx.arc(0, 0, 5.2, Math.PI, 0); ctx.closePath(); ctx.fillStyle = oro; ctx.fill(); ctx.strokeStyle = out; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(0, -17); ctx.strokeStyle = out; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath(); ctx.arc(LIM.ring > 0 ? Math.sin(t * 70) * 3 : 0, -17.5, 1.8, 0, 7); ctx.fillStyle = out; ctx.fill();
  // cuerpo y esfera
  ctx.beginPath(); ctx.arc(0, 0, 12.5, 0, 7); ctx.fillStyle = rojo; ctx.fill(); ctx.strokeStyle = out; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 9.8, 0, 7); ctx.fillStyle = '#fbf3e2'; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.ellipse(-5, -6, 3.5, 1.6, -0.6, 0, 7); ctx.fill();
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 8.2, Math.sin(a) * 8.2); ctx.lineTo(Math.cos(a) * (i % 3 ? 8.9 : 7.6), Math.sin(a) * (i % 3 ? 8.9 : 7.6)); ctx.strokeStyle = '#7a6a5a'; ctx.lineWidth = i % 3 ? 0.6 : 1; ctx.stroke(); }
  // las agujas marcan la hora en que se renueva
  const d = new Date(reset * 1000), mn = d.getMinutes(), hr = (d.getHours() % 12) + mn / 60;
  const hand = (ang, len, w) => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(ang) * len, -Math.cos(ang) * len); ctx.strokeStyle = out; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke(); };
  hand(hr / 12 * Math.PI * 2, 5, 1.6); hand(mn / 60 * Math.PI * 2, 7.4, 1.1);
  ctx.beginPath(); ctx.arc(0, 0, 1.2, 0, 7); ctx.fillStyle = rojo; ctx.fill();
  ctx.restore();
  // ondas de sonido al sonar
  if (LIM.ring > 0) {
    ctx.save(); ctx.globalAlpha = Math.min(1, LIM.ring); ctx.strokeStyle = '#ffe29a'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) { const r = 22 + ((t * 40 + i * 9) % 26); for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(x, y - 30, r, sx > 0 ? -0.6 : Math.PI - 0.5, sx > 0 ? 0.5 : Math.PI + 0.6); ctx.stroke(); } }
    ctx.restore();
  }
  // cartelito con la hora
  if (LIM.alpha > 0.3 && LIM.ring <= 0 && (LIM.activo || aviso)) {   // al terminar de sonar ya no hay hora que mostrar
    const txt = LIM.activo ? horaDe(reset) : `${Math.round(aviso.pct)} %`;
    ctx.save(); ctx.globalAlpha = LIM.alpha; ctx.font = '700 11px "Segoe UI",sans-serif';
    const w = ctx.measureText(txt).width + 12, by = y - 62 * s;
    RR(x - w / 2, by - 9, w, 16, 7, LIM.activo ? 'rgba(40,32,52,.86)' : 'rgba(120,60,20,.86)', 0);
    ctx.fillStyle = LIM.activo ? '#e8e0ff' : '#ffe2b0'; ctx.textAlign = 'center'; ctx.fillText(txt, x, by + 3);
    ctx.restore();
  }
}
// pasar el mouse por el despertador: qué límite, cuándo vuelve
live.addEventListener('mousemove', e => {
  if (LIM.alpha < 0.5) return;
  const [x, y, r] = toCanvas(e);
  if (Math.abs(x - LIM.pos[0]) > 20 || y < LIM.pos[1] - 80 || y > LIM.pos[1] + 6) return;
  const a = LIM.activo, w = casiTope();
  tip.innerHTML = a ? `<b>${tr('Esperando que se renueve el')} ${nombreLimite(a.tipo)}</b><br>${tr('Vuelve a las')} ${horaDe(a.resetsAt)} (${tr('en')} ${falta(a.resetsAt)})`
    : w ? `<b>${tr('Queda poco del')} ${nombreLimite(w.k === 'five' ? 'five_hour' : 'seven_day')}</b><br>${tr('Usaste el')} ${Math.round(w.pct)} % · ${tr('se renueva a las')} ${horaDe(w.reset)}` : '';
  if (!tip.innerHTML) return;
  tip.style.opacity = 1; tip.style.left = Math.min(e.clientX - r.left + 14, r.width - 240) + 'px'; tip.style.top = (e.clientY - r.top + 14) + 'px';
});

/* ---------- calendario de la pared: la semana ---------- */
const pad2 = n => String(n).padStart(2, '0');
const claveDia = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
function semana() {
  const dias = [], byDay = {};
  for (const x of (LIM.uso && LIM.uso.days) || []) byDay[x.d] = x;
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i);
    const k = claveDia(d), x = byDay[k] || { min: 0, msgs: 0, out: 0, tot: 0, models: {} };
    const topes = ((LIM.uso && LIM.uso.limits) || []).filter(l => claveDia(new Date(l.at * 1000)) === k).length;
    dias.push({ ...x, d: k, fecha: d, topes });
  }
  const mes = ((LIM.uso && LIM.uso.days) || []).slice(-28);
  const max = Math.max(90, ...mes.map(x => x.min));
  return { dias, max };
}
const durTxt = min => min >= 60 ? `${Math.floor(min / 60)} h ${pad2(min % 60)} min` : `${min} min`;
// siete puntitos abajo del número: más fuerte, más trabajo; con borde rojo si ese día llegó al tope
function calSemana() {
  if (!LIM.uso) return;
  const { dias, max } = semana();
  dias.forEach((x, i) => {
    const k = Math.min(1, x.min / max), px = -9 + i * 3;
    ctx.beginPath(); ctx.arc(px, 10.2, 1.15, 0, 7);
    ctx.fillStyle = x.min ? `rgba(192,102,58,${0.3 + 0.7 * k})` : '#e2d8c6'; ctx.fill();
    if (x.topes) { ctx.strokeStyle = '#d1493b'; ctx.lineWidth = 0.6; ctx.stroke(); }
  });
}
const PLAN_TXT = { auto: '', pro: 'Pro', max: 'Max', team: 'Team / Enterprise', api: 'API' };
function barraPct(pct) {
  const c = pct >= 90 ? '#e8705a' : pct >= 75 ? '#e8b04a' : '#7fd36a';
  return `<span style="display:inline-block;width:70px;height:6px;border-radius:3px;background:rgba(255,255,255,.15);vertical-align:middle;margin:0 6px">` +
    `<span style="display:block;height:100%;width:${Math.min(100, pct)}%;border-radius:3px;background:${c}"></span></span>`;
}
function panelSemana() {
  const { dias, max } = semana(), loc = LANG === 'en' ? 'en-US' : 'es-AR';
  const hoy = dias[6], total = dias.reduce((a, x) => a + x.min, 0), topes = dias.reduce((a, x) => a + x.topes, 0);
  const plan = PLAN_TXT[LIM.plan] ? ` <span style="opacity:.6">· ${tr('Plan')} ${PLAN_TXT[LIM.plan]}</span>` : '';
  let h = `<b>${tr('Tu semana con Claude Code')}</b>${plan}`;
  h += `<div style="display:flex;gap:5px;align-items:flex-end;height:46px;margin:8px 0 2px">` + dias.map((x, i) => {
    const hh = x.min ? Math.max(4, Math.round(40 * Math.min(1, x.min / max))) : 2;
    return `<div style="flex:1;text-align:center"><div style="height:${hh}px;border-radius:2px;background:${i === 6 ? '#f0a35e' : '#c0663a'};${x.topes ? 'box-shadow:0 0 0 1.5px #e8705a' : ''}"></div></div>`;
  }).join('') + `</div><div style="display:flex;gap:5px;font-size:10px;opacity:.65">` +
    dias.map(x => `<div style="flex:1;text-align:center">${x.fecha.toLocaleDateString(loc, { weekday: 'narrow' })}</div>`).join('') + `</div>`;
  h += `<div style="margin-top:6px">${tr('Hoy')}: ${durTxt(hoy.min)} · ${hoy.msgs} ${tr('mensajes')}<br>${tr('Últimos 7 días')}: ${durTxt(total)}</div>`;
  if (LIM.plan === 'api') {
    const c = dias.reduce((a, x) => a + costoDia(x.models), 0), ch = costoDia(hoy.models);
    h += `<div style="margin-top:6px">${tr('Costo estimado')}: ${tr('hoy')} US$ ${ch.toFixed(2)} · ${tr('7 días')} US$ ${c.toFixed(2)}</div>`;
  } else {
    const fila = (k, nom) => { const w = LIM.cuota[k]; return w && w.reset > ahora() ? `<div style="display:flex;align-items:center;margin-top:3px"><span style="width:58px">${nom}</span>${barraPct(w.pct)}<b>${Math.round(w.pct)} %</b></div><div style="font-size:10px;opacity:.65;margin-left:58px">${tr('se renueva')} ${horaDe(w.reset)}</div>` : ''; };
    const lims = fila('five', tr('5 horas')) + fila('week', tr('Semanal'));
    h += `<div style="margin-top:6px">${lims || `<span style="opacity:.7">${tr('Para ver el % exacto de tus límites: Ajustes → Conectar (suma la barra de estado de Claude Code).')}</span>`}</div>`;
    if (lims) h += `<div style="opacity:.6;font-size:10px">${tr('Es el % de toda tu cuenta: incluye el chat de Claude.')}</div>`;
    if (topes) h += `<div style="margin-top:4px;color:#f2a08e">${tr('Topes en estos 7 días')}: ${topes}</div>`;
  }
  return h;
}
live.addEventListener('mousemove', e => {
  const o = OBJ.calendario; if (!o || objHidden('calendario')) return;
  const [x, y, r] = toCanvas(e);
  if (Math.abs(x - o.x) > 15 || Math.abs(y - o.y) > 16) return;
  tip.innerHTML = `<div style="width:224px;white-space:normal">${panelSemana()}</div>`;
  tip.style.opacity = 1; tip.style.left = Math.min(e.clientX - r.left + 14, r.width - 262) + 'px'; tip.style.top = (e.clientY - r.top + 14) + 'px';
});
/* ---------- costo estimado con API (pago por uso) ----------
   Precios por millón de tokens: [entrada, lectura de caché, salida]. La escritura de caché se cuenta a 1,25 × la entrada
   (la de 5 minutos, la común). Es una estimación: no incluye búsquedas web ni descuentos. */
const PRECIOS = [
  ['claude-fable-5-2', 8, 0.20, 40], ['claude-mythos-5-2', 8, 0.20, 40],
  ['claude-fable-5-1', 10, 0.25, 50], ['claude-mythos-5-1', 10, 0.25, 50],
  ['claude-fable-5', 10, 1, 50], ['claude-mythos-5', 10, 1, 50],
  ['claude-opus-5-5', 4, 0.20, 20], ['claude-opus-5', 5, 0.50, 25], ['claude-opus-4', 5, 0.50, 25],
  ['claude-sonnet-5-5', 2, 0.10, 10], ['claude-sonnet-5', 2, 0.20, 10], ['claude-sonnet-4', 3, 0.30, 15],
  ['claude-haiku-5-5', 0.10, 0.01, 0.50], ['claude-haiku-4', 1, 0.10, 5],
];
function costoDia(models) {
  let usd = 0;
  for (const [m, g] of Object.entries(models || {})) {
    const p = PRECIOS.find(([id]) => m.startsWith(id)); if (!p) continue;
    const [, ent, lee, sal] = p, [inp, cw, cr, out] = g;
    usd += (inp * ent + cw * ent * 1.25 + cr * lee + out * sal) / 1e6;
  }
  return usd;
}

/* ---------- tu plan, en Ajustes ---------- */
function ponerPlan(v) {
  LIM.plan = v; localStorage.setItem('taller.plan', v);
  if (v === 'api') { LIM.activo = null; }
}
{
  const lang = document.getElementById('pfLang');
  const f = lang && lang.closest('.fld');
  if (f && typeof fld === 'function') {
    f.insertAdjacentHTML('afterend', fld(tr('Tu plan'), `<select id="pfPlan">${Object.entries({ auto: tr('No sé / automático'), pro: 'Pro', max: 'Max', team: 'Team / Enterprise', api: tr('API (pago por uso)') }).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>`, tr('Para los límites y el calendario de la pared')));
    const sel = document.getElementById('pfPlan'); sel.value = LIM.plan;
    sel.onchange = e => ponerPlan(e.target.value);
  }
  // la ventanita de Ajustes es otra página: se avisan por localStorage
  addEventListener('storage', e => { if (e.key === 'taller.plan' && e.newValue) ponerPlan(e.newValue); });
}

/* ---------- enganche con el dibujo ---------- */
{
  const do0 = EXTRA.drawOver;
  EXTRA.drawOver = function (dt) { do0.call(this, dt); drawDespertador(dt); };
  EXTRA.limites = { LIM, tope, despertar, cuota, cargarUso };
}
