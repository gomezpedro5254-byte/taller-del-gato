// Corre en claude.ai. Mira, sin leer el texto de tus mensajes ni de las respuestas:
// - cuándo mandás un mensaje, cuándo Claude está escribiendo o buscando en la web, y cuándo termina;
// - si aparece el aviso de que llegaste al límite (y a qué hora vuelve);
// - el % usado de tus límites (5 horas y semanal), con la misma consulta que la página de uso de claude.ai.
// Solo manda estados cortos al taller de tu compu.
(() => {
  const enviar = datos => { try { chrome.runtime.sendMessage({ tipo: 'enviar', datos }); } catch (e) { /* extensión recargada */ } };

  /* ---------- qué está haciendo el chat ---------- */
  let ruta = location.pathname, usuarios = null, escribiendo = false, finTimer = 0, busco = false;
  const cuentaUsuario = () => document.querySelectorAll('[data-testid="user-message"]').length;
  const bloqueActivo = () => document.querySelector('[data-is-streaming="true"]');
  function mirar() {
    if (location.pathname !== ruta) { ruta = location.pathname; usuarios = cuentaUsuario(); return; }   // cambió de charla
    const n = cuentaUsuario();
    if (usuarios === null) usuarios = n;
    if (n > usuarios) { usuarios = n; busco = false; enviar({ estado: 'pensando' }); }
    else if (n < usuarios) usuarios = n;
    const b = bloqueActivo();
    if (b) {
      clearTimeout(finTimer); finTimer = 0;
      if (!escribiendo) { escribiendo = true; enviar({ estado: 'escribiendo' }); }
      // el cartelito "Searching the web" / "Buscando en la web" aparece al principio del bloque
      if (!busco && /search(ing|ed)? the web|web search|buscando en la web|busc(ó|o) en la web/i.test((b.innerText || '').slice(0, 400))) { busco = true; enviar({ estado: 'buscando' }); }
    } else if (escribiendo && !finTimer) {
      // espera un toque: entre herramientas el bloque deja de "escribir" un momento
      finTimer = setTimeout(() => { finTimer = 0; if (!bloqueActivo()) { escribiendo = false; enviar({ estado: 'listo' }); } }, 1800);
    }
  }
  setInterval(mirar, 700);

  /* ---------- el aviso de límite ---------- */
  let ultimoAviso = '';
  const AVISO = /(you(?:'|’)ve|you have) (hit|reached) your (usage |5-hour |weekly )?limit|usage limit reached|out of (free )?messages|alcanzaste (el|tu) límite|llegaste (al|a tu) límite/i;
  const VUELVE = /(?:resets?|until|hasta las?|se renueva(?: a las)?|se restablece(?: a las)?)\s*(?:at\s*)?(\d{1,2})(?::(\d{2}))?\s*([ap])?\.?\s?m?\.?/i;
  function horaReset(txt) {
    const m = txt.match(VUELVE); if (!m) return 0;
    let h = Number(m[1]); const min = Number(m[2] || 0), ap = (m[3] || '').toLowerCase();
    if (ap === 'p' && h < 12) h += 12; if (ap === 'a' && h === 12) h = 0;
    const d = new Date(); d.setHours(h, min, 0, 0);
    if (d.getTime() < Date.now() - 60000) d.setDate(d.getDate() + 1);
    return d.getTime() / 1000;
  }
  function mirarAviso() {
    // solo la zona de abajo (donde está la caja de texto y los avisos), no la conversación
    const zona = document.querySelector('fieldset') || document.querySelector('[contenteditable="true"]');
    const caja = zona ? (zona.closest('div[class*="sticky"]') || zona.parentElement?.parentElement?.parentElement || zona) : null;
    const txt = ((caja && caja.innerText) || '').slice(0, 2000);
    const m = txt.match(AVISO);
    if (!m) { ultimoAviso = ''; return; }
    const linea = txt.slice(Math.max(0, m.index - 40), m.index + 160);
    if (linea === ultimoAviso) return;
    ultimoAviso = linea;
    enviar({ estado: 'limite', resetsAt: horaReset(linea) });
  }
  setInterval(mirarAviso, 4000);

  /* ---------- % usado de los límites ---------- */
  const cookie = n => (document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)')) || [])[1];
  async function leerUso() {
    try {
      let org = cookie('lastActiveOrg');
      if (!org) {
        const orgs = await fetch('/api/organizations', { credentials: 'include' }).then(r => r.ok ? r.json() : []);
        org = Array.isArray(orgs) && orgs[0] && orgs[0].uuid;
      }
      if (!org) return;
      const u = await fetch(`/api/organizations/${org}/usage`, { credentials: 'include' }).then(r => r.ok ? r.json() : null);
      if (!u) return;
      const out = {};
      for (const [k, n] of [['five_hour', 'five'], ['seven_day', 'week']]) {
        const w = u[k];
        if (w && typeof w.utilization === 'number') out[n] = { pct: Math.round(w.utilization * 10) / 10, reset: w.resets_at ? Date.parse(w.resets_at) / 1000 : null };
      }
      if (out.five || out.week) enviar(out);
    } catch (e) { /* claude.ai cambió algo: se ignora */ }
  }
  leerUso();
  setInterval(() => { if (document.visibilityState === 'visible') leerUso(); }, 3 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') leerUso(); });
  // después de cada respuesta, el % cambia: se vuelve a leer
  let antes = false;
  setInterval(() => { const ahora = escribiendo; if (antes && !ahora) setTimeout(leerUso, 2500); antes = ahora; }, 1000);
})();
