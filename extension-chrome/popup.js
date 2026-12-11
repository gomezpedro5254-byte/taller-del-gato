// Ventanita de la extensión: si el taller responde, el último % leído y el puerto.
const $ = id => document.getElementById(id);
const hora = s => new Date(s * 1000).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });

async function pintar() {
  const d = await chrome.storage.local.get(['puerto', 'ok', 'ultimoOk', 'cuota']);
  const puerto = Number(d.puerto) || 8791;
  $('puerto').value = puerto;
  let vivo = false;
  try { vivo = (await fetch(`http://127.0.0.1:${puerto}/config`, { cache: 'no-store' })).ok; } catch (e) { /* cerrado */ }
  $('dot').className = 'punto ' + (vivo ? 'ok' : 'mal');
  $('estado').textContent = vivo ? 'Conectado con el taller' : 'El taller no responde: abrilo';
  const c = d.cuota || {}, filas = [];
  for (const [k, nom] of [['five', '5 horas'], ['week', 'Semanal']]) {
    const w = c[k]; if (!w) continue;
    filas.push(`<div class="fila"><span style="width:58px">${nom}</span><span class="bar"><i style="width:${Math.min(100, w.pct)}%;background:${w.pct >= 90 ? '#e8705a' : w.pct >= 75 ? '#e8b04a' : '#7fd36a'}"></i></span><b>${Math.round(w.pct)} %</b></div>` +
      (w.reset ? `<small style="margin-left:66px">se renueva ${hora(w.reset)}</small>` : ''));
  }
  $('limites').innerHTML = filas.join('') || '<small>Todavía no leyó el % de tus límites: abrí una pestaña de claude.ai.</small>';
}
$('puerto').onchange = async e => { await chrome.storage.local.set({ puerto: Number(e.target.value) || 8791 }); pintar(); };
pintar();
