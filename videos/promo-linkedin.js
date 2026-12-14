/* Video promocional (horizontal, 1920×1080, ~28 s) grabado directo del taller.
   Cómo se usa: servir el proyecto con grabar.py (guarda el POST /video), abrir la página con ?promo
   y cargar este script. Arma la escena con eventos simulados, la graba con MediaRecorder (imagen y sonido)
   y manda el .webm al servidor. */
(async () => {
  const OUT_W = 1920, OUT_H = 1080, FPS = 30;
  const L = (es, en) => (LANG === 'en' ? en : es);   // el idioma sale del taller (Ajustes → Idioma)
  const rec = document.createElement('canvas'); rec.width = OUT_W; rec.height = OUT_H;
  const g = rec.getContext('2d');
  const tmp = document.createElement('canvas'); tmp.width = OUT_W; tmp.height = OUT_H;
  const tg = tmp.getContext('2d');
  const mask = new Image(); mask.src = 'assets/taller-recorte.webp'; await mask.decode();
  const bg = document.getElementById('bg'), lv = document.getElementById('live');
  const sc = OUT_W / W;

  // ---- sonido: todo lo que va a los parlantes también va a la grabación
  const AD = window.AudioContext || window.webkitAudioContext;
  let dest = null;
  const conn0 = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (n, ...r) {
    const out = conn0.call(this, n, ...r);
    if (n instanceof AudioDestinationNode) { if (!dest) dest = n.context.createMediaStreamDestination(); conn0.call(this, dest); }
    return out;
  };
  setSound(true); sfx('pop');   // crea el audio y lo engancha
  // si el audio ya existía de antes, se toma directo de la salida general del taller
  if (!dest && typeof MASTER !== 'undefined' && MASTER) { dest = MASTER.context.createMediaStreamDestination(); conn0.call(MASTER, dest); }

  // ---- luz: hora de mentira para el video (de día, de noche mientras duermen, amanecer al despertar)
  const LUZ = { h: 10, to: 10 };
  window.hourNow = () => LUZ.h;

  // ---- textos
  let caption = '', capT = 0, card = null, cardT = 0;
  const say = t => { caption = t; capT = 0; };
  function pill(text, a) {
    if (!text || a <= 0) return;
    g.save(); g.globalAlpha = a; g.font = '600 42px "Segoe UI", sans-serif';
    const w = g.measureText(text).width + 64, x = (OUT_W - w) / 2, y = OUT_H - 118;
    g.fillStyle = 'rgba(24,20,17,.82)'; g.beginPath(); g.roundRect(x, y, w, 76, 38); g.fill();
    g.strokeStyle = 'rgba(255,220,170,.18)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#f3e7d6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, OUT_W / 2, y + 39);
    g.restore();
  }
  function drawCard(c, a) {
    g.save(); g.globalAlpha = a;
    g.fillStyle = c.full ? 'rgba(20,17,14,.86)' : 'rgba(20,17,14,.55)'; g.fillRect(0, 0, OUT_W, OUT_H);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffe6c2'; g.font = '800 120px "Segoe UI", sans-serif'; g.fillText(c.t1, OUT_W / 2, OUT_H / 2 - 70);
    g.fillStyle = '#e8d6bd'; g.font = '500 50px "Segoe UI", sans-serif'; g.fillText(c.t2, OUT_W / 2, OUT_H / 2 + 50);
    if (c.t3) { g.fillStyle = '#c9a982'; g.font = '500 36px "Segoe UI", sans-serif'; g.fillText(c.t3, OUT_W / 2, OUT_H / 2 + 130); }
    g.restore();
  }

  // ---- composición de cada cuadro: fondo, gatos y la luz del cuarto (con las mismas mezclas que en la página)
  function lay(src, op) {
    tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, OUT_W, OUT_H);
    tg.drawImage(src, 0, 0, OUT_W, OUT_H);
    tg.globalCompositeOperation = 'destination-in'; tg.drawImage(mask, 0, 0, OUT_W, OUT_H);
    g.globalCompositeOperation = op; g.drawImage(tmp, 0, 0); g.globalCompositeOperation = 'source-over';
  }
  let running = true, last = performance.now();
  function paint(now) {
    const dt = (now - last) / 1000; last = now; capT += dt; cardT += dt;
    LUZ.h += (LUZ.to - LUZ.h) * Math.min(1, dt * 1.6);
    g.fillStyle = '#1d1a17'; g.fillRect(0, 0, OUT_W, OUT_H);
    g.drawImage(bg, 0, 0, OUT_W, OUT_H);
    g.drawImage(lv, 0, 0, OUT_W, OUT_H);
    lay(shadeCv, 'multiply'); lay(glowCv, 'screen');
    pill(caption, Math.min(1, capT * 4));
    if (card) drawCard(card, card.out ? Math.max(0, 1 - cardT * 2.5) : Math.min(1, cardT * 2.5));
    if (running) requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);

  // ---- grabar
  const stream = rec.captureStream(FPS);
  if (dest) dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
  const chunks = [];
  // VP9 en 1080p puede no dar abasto y repetir cuadros: primero H.264 (suele ir por la placa de video), después VP8
  const MIME = ['video/webm;codecs=h264,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus'].find(m => MediaRecorder.isTypeSupported(m));
  window.PROMO_MIME = MIME;
  const mr = new MediaRecorder(stream, { mimeType: MIME, videoBitsPerSecond: 16e6 });
  mr.ondataavailable = e => e.data.size && chunks.push(e.data);
  const hecho = new Promise(r => { mr.onstop = r; });

  // ---- guion
  const H = ev => handleHook(ev), wait = s => new Promise(r => setTimeout(r, s * 1000));
  const A = 'promo-a', B = 'promo-b';
  setMode('dormir', 'Zzz…');
  await wait(0.6);
  mr.start(250);
  card = { t1: L('Taller del gato', 'The cat\'s workshop'), t2: L('Claude Code, en vivo, con un gato', 'Claude Code, live, with a cat') }; cardT = 0;
  await wait(1.9); card.out = true; cardT = 0;
  await wait(0.4); card = null;
  H({ hook: 'UserPromptSubmit', session: A }); say(L('Le pedís algo a Claude Code…', 'You ask Claude Code for something…'));
  await wait(1.1);
  H({ hook: 'PreToolUse', session: A, tool: 'Read', detail: 'src/app.ts' }); say(L('…y el gato lo hace en vivo: lee el código,', '…and the cat does it, live: reads the code,'));
  await wait(1.3);
  H({ hook: 'PostToolUse', session: A, tool: 'Read', detail: 'src/app.ts' });
  H({ hook: 'PreToolUse', session: A, tool: 'Bash', detail: 'npm test', cmd: 'npm test' }); say(L('corre los tests…', 'runs the tests…'));
  await wait(1.7);
  H({ hook: 'PostToolUse', session: A, tool: 'Bash', detail: 'npm test', cmd: 'npm test', error: true }); say(L('…¡fallan!', '…they fail!'));
  await wait(0.9);
  H({ hook: 'PreToolUse', session: A, tool: 'Edit', detail: 'src/app.ts' }); say(L('los arregla,', 'fixes them,'));
  await wait(1.0);
  H({ hook: 'PostToolUse', session: A, tool: 'Edit', detail: 'src/app.ts' });
  H({ hook: 'PreToolUse', session: A, tool: 'Bash', detail: 'npm test', cmd: 'npm test' });
  await wait(1.0);
  H({ hook: 'PostToolUse', session: A, tool: 'Bash', detail: 'npm test', cmd: 'npm test' }); say(L('y ahora pasan.', 'and now they pass.'));
  await wait(0.9);
  H({ hook: 'PreToolUse', session: A, tool: 'Skill', detail: 'pdf' }); say(L('Aprende skills,', 'Learns skills,'));
  await wait(1.8);
  H({ hook: 'PostToolUse', session: A, tool: 'Skill', detail: 'pdf' });
  H({ hook: 'PreToolUse', session: A, tool: 'mcp__supabase__execute_sql', detail: 'select * from pedidos' }); say(L('usa tus plugins y conectores (MCP)…', 'uses your plugins and connectors (MCP)…'));
  await wait(0.5);
  H({ hook: 'PreToolUse', session: A, tool: 'WebSearch', detail: 'docs' });
  await wait(1.0);
  H({ hook: 'PostToolUse', session: A, tool: 'mcp__supabase__execute_sql', detail: 'select * from pedidos' });
  H({ hook: 'PostToolUse', session: A, tool: 'WebSearch', detail: 'docs' });
  H({ hook: 'UserPromptSubmit', session: B }); say(L('¿Otra charla a la vez? Llega otro gato.', 'Another chat at the same time? Here comes another cat.'));
  await wait(0.8);
  H({ hook: 'PreToolUse', session: B, tool: 'Bash', detail: 'git commit -m "arreglo"', cmd: 'git commit -m "arreglo"' });
  await wait(1.0);
  H({ hook: 'PostToolUse', session: B, tool: 'Bash', detail: 'git commit', cmd: 'git commit -m "arreglo"' }); say(L('Commit, merge…', 'Commit, merge…'));
  H({ hook: 'PreToolUse', session: A, tool: 'Bash', detail: 'gh pr merge 42', cmd: 'gh pr merge 42' });
  await wait(1.1);
  H({ hook: 'PostToolUse', session: A, tool: 'Bash', detail: 'gh pr merge 42', cmd: 'gh pr merge 42' });
  await wait(0.6);
  H({ hook: 'PreToolUse', session: A, tool: 'Bash', detail: 'vercel deploy --prod', cmd: 'vercel deploy --prod' }); say(L('…y deploy.', '…and deploy.'));
  await wait(0.5);
  H({ hook: 'PostToolUse', session: A, tool: 'Bash', detail: 'vercel deploy --prod', cmd: 'vercel deploy --prod' });
  await wait(4.1);
  H({ hook: 'Stop', session: B }); H({ hook: 'Stop', session: A });
  await wait(0.8);
  LUZ.to = 23;
  handleHook({ hook: 'Limite', tipo: 'five_hour', resetsAt: Date.now() / 1000 + 3.4, session: A }); say(L('¿Llegaste al límite? Duermen hasta que se renueva…', 'Hit your limit? They sleep until it resets…'));
  await wait(3.4);
  LUZ.to = 8.5; say(L('…y el despertador los levanta.', '…and the alarm clock wakes them up.'));
  await wait(2.6);
  say('');
  card = { t1: L('Taller del gato', 'The cat\'s workshop'), t2: L('Mirá lo que hace Claude mientras trabaja', 'Watch what Claude does while it works'), t3: L('Gratis · todo queda en tu compu', 'Free · open source · everything stays on your computer'), full: true }; cardT = 0;
  await wait(2.7);
  mr.stop(); await hecho; running = false;
  const blob = new Blob(chunks, { type: 'video/webm' });
  const r = await fetch('/video', { method: 'POST', body: blob });
  window.PROMO_LISTO = r.ok ? blob.size : -1;
})();
