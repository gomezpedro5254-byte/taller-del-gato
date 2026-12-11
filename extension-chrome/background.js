// Pasa al taller (http://127.0.0.1, en tu compu) lo que cuenta la pestaña de claude.ai.
// Nada sale a internet: el único destino es el taller local.
const PUERTO = 8791;

async function puerto() {
  const { puerto } = await chrome.storage.local.get('puerto');
  return Number(puerto) || PUERTO;
}

async function enviar(datos) {
  try {
    const r = await fetch(`http://127.0.0.1:${await puerto()}/chat`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos),
    });
    await chrome.storage.local.set({ ultimoOk: Date.now(), ok: r.ok });
  } catch (e) {
    await chrome.storage.local.set({ ok: false, ultimoError: Date.now() });
  }
  if (datos.five || datos.week) await chrome.storage.local.set({ cuota: { five: datos.five, week: datos.week, ts: Date.now() } });
  if (datos.estado) await chrome.storage.local.set({ ultimoEstado: datos.estado });
}

chrome.runtime.onMessage.addListener((m, sender) => {
  // solo se aceptan mensajes de la propia extensión (el script que corre en claude.ai)
  if (sender.id !== chrome.runtime.id || !m || m.tipo !== 'enviar') return;
  enviar(m.datos);
});
