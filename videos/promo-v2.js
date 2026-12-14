/* Video promocional v2 (horizontal, 1920×1080, ~34 s): pantalla dividida.
   Izquierda: la terminal de Claude Code escribiendo lo que hace. Derecha: el taller, con el gato haciéndolo en vivo.
   Textos grandes, gancho al empezar, cierre con el link y música de fondo hecha con el audio del navegador.
   Cómo se usa: servir el proyecto con grabar.py (guarda el POST /video), abrir la página y cargar este script. */
(async () => {
  const OUT_W = 1920, OUT_H = 1080, FPS = 30;
  const L = (es, en) => (LANG === 'en' ? en : es);
  const rec = document.createElement('canvas'); rec.width = OUT_W; rec.height = OUT_H;
  const g = rec.getContext('2d');
  const room = document.createElement('canvas'); room.width = OUT_W; room.height = OUT_H;   // el taller compuesto entero
  const rg = room.getContext('2d');
  const tmp = document.createElement('canvas'); tmp.width = OUT_W; tmp.height = OUT_H;
  const tg = tmp.getContext('2d');
  const mask = new Image(); mask.src = 'assets/taller-recorte.webp'; await mask.decode();
  const bg = document.getElementById('bg'), lv = document.getElementById('live');
  const FONT = '"Segoe UI", system-ui, sans-serif', MONO = '"Cascadia Mono", Consolas, monospace';
  const ACC = '#e9a55c';

  // ---- sonido: todo lo que va a los parlantes también va a la grabación
  let dest = null;
  const conn0 = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (n, ...r) {
    const out = conn0.call(this, n, ...r);
    if (n instanceof AudioDestinationNode) { if (!dest) dest = n.context.createMediaStreamDestination(); conn0.call(this, dest); }
    return out;
  };
  setSound(true); sfx('pop');
  if (!dest && typeof MASTER !== 'undefined' && MASTER) { dest = MASTER.context.createMediaStreamDestination(); conn0.call(MASTER, dest); }

  // ---- música: base lo-fi tranquila (acordes, bajo, golpe suave y platillo), pasa por la salida general del taller
  const ac = MASTER.context;
  const music = ac.createGain(); music.gain.value = 0;
  const tone = ac.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 2400;
  music.connect(tone); tone.connect(MASTER);
  const BPM = 84, BEAT = 60 / BPM, BAR = BEAT * 4;
  const CH = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]];   // Fmaj7 Em7 Dm7 Cmaj7
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const noise = ac.createBuffer(1, ac.sampleRate * 0.2, ac.sampleRate);
  { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  function note(f, t, dur, type, vol, cut = 1800) {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), fl = ac.createBiquadFilter(), gn = ac.createGain();
    o.type = o2.type = type; o.frequency.value = f; o2.frequency.value = f * 1.004;
    fl.type = 'lowpass'; fl.frequency.value = cut;
    gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(vol, t + 0.04); gn.gain.exponentialRampToValueAtTime(vol * 0.5, t + dur * 0.5);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fl); o2.connect(fl); fl.connect(gn); gn.connect(music);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
  function kick(t) {
    const o = ac.createOscillator(), gn = ac.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    gn.gain.setValueAtTime(0.5, t); gn.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(gn); gn.connect(music); o.start(t); o.stop(t + 0.32);
  }
  function hat(t, v) {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), gn = ac.createGain();
    s.buffer = noise; fl.type = 'highpass'; fl.frequency.value = 7000;
    gn.gain.setValueAtTime(v, t); gn.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    s.connect(fl); fl.connect(gn); gn.connect(music); s.start(t); s.stop(t + 0.08);
  }
  let nextBar = ac.currentTime + 0.1, barN = 0, musicOn = true;
  function schedule() {
    while (musicOn && nextBar < ac.currentTime + 0.6) {
      const ch = CH[barN % 4], t = nextBar;
      ch.forEach((m, i) => note(hz(m), t + i * 0.012, BAR * 0.98, 'triangle', 0.05));            // acorde
      note(hz(ch[3] + 12), t + BEAT * 2.5, BEAT * 1.2, 'sine', 0.03, 3000);                       // campanita
      note(hz(ch[0] - 12), t, BEAT * 1.8, 'sine', 0.16, 400); note(hz(ch[0] - 12), t + BEAT * 2, BEAT * 1.6, 'sine', 0.13, 400);   // bajo
      kick(t); kick(t + BEAT * 2.5);
      for (let k = 0; k < 8; k++) hat(t + k * BEAT / 2 + (k % 2 ? 0.03 : 0), k % 2 ? 0.035 : 0.06);
      nextBar += BAR; barN++;
    }
  }
  const musicTimer = setInterval(schedule, 120); schedule();
  const fadeMusic = (to, s) => { music.gain.cancelScheduledValues(ac.currentTime); music.gain.setValueAtTime(music.gain.value, ac.currentTime); music.gain.linearRampToValueAtTime(to, ac.currentTime + s); };
  const toneTo = (f, s) => { tone.frequency.cancelScheduledValues(ac.currentTime); tone.frequency.setValueAtTime(tone.frequency.value, ac.currentTime); tone.frequency.linearRampToValueAtTime(f, ac.currentTime + s); };

  // ---- luz: hora de mentira para el video
  const LUZ = { h: 10, to: 10 };
  window.hourNow = () => LUZ.h;

  // ---- terminales
  const TERM = [
    { title: L('Charla 1', 'Chat 1') + '  ·  ~/my-app', lines: [], show: 1, y: 0 },
    { title: L('Charla 2', 'Chat 2') + '  ·  ~/landing-page', lines: [], show: 0, y: 0 },
  ];
  const COL = { prompt: '#f4ede4', tool: '#f4ede4', ok: '#7fd18b', err: '#ff7a6b', dim: '#a59a8d', warn: '#ffc35c', mcp: '#b9a2ff', skill: '#78c8ff' };
  const tline = (k, text, kind, speed = 90) => TERM[k].lines.push({ text, kind, speed, n: 0 });
  let spin = [null, null];   // texto del "trabajando…" de cada terminal

  function drawTerm(k, x, y, w, h, a) {
    if (a <= 0.01) return;
    const t = TERM[k];
    g.save(); g.globalAlpha = a;
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 40; g.shadowOffsetY = 14;
    g.fillStyle = '#17181c'; g.beginPath(); g.roundRect(x, y, w, h, 18); g.fill();
    g.shadowColor = 'transparent';
    g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 2; g.stroke();
    // barra de arriba
    g.save(); g.beginPath(); g.roundRect(x, y, w, 56, [18, 18, 0, 0]); g.clip(); g.fillStyle = '#212227'; g.fillRect(x, y, w, 56); g.restore();
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(x + 30 + i * 26, y + 28, 8, 0, 7); g.fill(); });
    g.fillStyle = '#c9c2b8'; g.font = `600 22px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.fillText(t.title, x + 120, y + 29);
    // gatito del chat (a qué gato le corresponde)
    // carita de gato con el pelaje y los ojos del gato que le toca (el emoji salía violeta en Windows)
    { const c = k === 0 ? CAT1 : (typeof CAT2 !== 'undefined' && CAT2) || CAT1, cx = x + w - 40, cy = y + 30;
      g.fillStyle = c.pal.body; g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(cx - 17, cy - 4); g.lineTo(cx - 15, cy - 21); g.lineTo(cx - 5, cy - 12); g.lineTo(cx + 5, cy - 12); g.lineTo(cx + 15, cy - 21); g.lineTo(cx + 17, cy - 4);
      g.quadraticCurveTo(cx + 18, cy + 15, cx, cy + 15); g.quadraticCurveTo(cx - 18, cy + 15, cx - 17, cy - 4); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = c.pal.eye; [-7, 7].forEach(dx => { g.beginPath(); g.ellipse(cx + dx, cy + 1, 3.6, 4.2, 0, 0, 7); g.fill(); });
      g.fillStyle = '#111'; [-7, 7].forEach(dx => { g.beginPath(); g.ellipse(cx + dx, cy + 1, 1.2, 3.4, 0, 0, 7); g.fill(); }); }
    // líneas (las últimas que entran)
    g.save(); g.beginPath(); g.rect(x, y + 56, w, h - 56); g.clip();
    g.font = `500 25px ${MONO}`;
    const LH = 38, maxL = Math.floor((h - 90 - (spin[k] ? LH : 0)) / LH);
    const vis = t.lines.slice(-maxL);
    let ly = y + 56 + 34;
    for (const ln of vis) {
      const s = ln.text.slice(0, Math.floor(ln.n));
      let xx = x + 28;
      if (ln.kind === 'prompt') { g.fillStyle = ACC; g.fillText('>', xx, ly); xx += 28; g.fillStyle = COL.prompt; g.font = `600 25px ${MONO}`; g.fillText(s, xx, ly); g.font = `500 25px ${MONO}`; }
      else if (ln.kind === 'tool' || ln.kind === 'mcp' || ln.kind === 'skill') {
        g.fillStyle = ln.kind === 'tool' ? COL.ok : COL[ln.kind]; g.fillText('●', xx, ly); xx += 30;
        const p = s.indexOf('(');
        g.fillStyle = COL.tool; g.font = `700 25px ${MONO}`;
        const head = p < 0 ? s : s.slice(0, p); g.fillText(head, xx, ly); xx += g.measureText(head).width;
        g.font = `500 25px ${MONO}`; g.fillStyle = COL.dim; if (p >= 0) g.fillText(s.slice(p), xx, ly);
      } else {
        g.fillStyle = COL.dim; g.fillText('⎿', xx + 4, ly); xx += 40;
        g.fillStyle = COL[ln.kind] || COL.dim; g.fillText(s, xx, ly);
      }
      ly += LH;
    }
    if (spin[k]) {
      const st = '✢✳✶✻✽'[Math.floor(performance.now() / 140) % 5];
      g.fillStyle = ACC; g.fillText(st, x + 28, ly); g.fillStyle = '#e8c9a0'; g.fillText(spin[k], x + 62, ly);
    }
    g.restore();
    // cursor parpadeando en la última línea mientras escribe
    g.restore();
  }

  // ---- textos grandes
  let caption = '', capT = 0, hook = null, hookT = 0;
  const say = t => { caption = t; capT = 0; };
  function drawCaption(text, a) {
    if (!text || a <= 0) return;
    g.save(); g.globalAlpha = a;
    g.font = `800 56px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const cx = 1305, y = 985 + (1 - a) * 16;
    const w = g.measureText(text).width + 80;
    g.fillStyle = 'rgba(15,12,10,.9)'; g.beginPath(); g.roundRect(cx - w / 2, y - 48, w, 96, 48); g.fill();
    g.save(); g.clip(); g.fillStyle = ACC; g.fillRect(cx - w / 2, y - 48, 12, 96); g.restore();
    g.fillStyle = '#fff6ea'; g.fillText(text, cx, y + 2);
    g.restore();
  }
  function wrapCenter(text, y, size, weight, col, maxW = 1600) {
    g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = col;
    const words = text.split(' '), rows = []; let row = '';
    for (const w of words) { const t = row ? row + ' ' + w : w; if (g.measureText(t).width > maxW && row) { rows.push(row); row = w; } else row = t; }
    rows.push(row);
    rows.forEach((r, i) => g.fillText(r, OUT_W / 2, y + (i - (rows.length - 1) / 2) * size * 1.12));
    return rows.length;
  }
  function drawHook(h, a) {
    if (!h || a <= 0) return;
    g.save(); g.globalAlpha = a;
    g.fillStyle = 'rgba(16,13,11,.94)'; g.fillRect(0, 0, OUT_W, OUT_H);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const up = (1 - Math.min(1, hookT * 3)) * 30;
    if (h.kicker) { g.font = `700 30px ${FONT}`; g.fillStyle = ACC; g.fillText(h.kicker.toUpperCase().split('').join(' '), OUT_W / 2, h.ky || 330); }
    wrapCenter(h.t1, (h.y1 || 500) + up, h.s1 || 104, 800, '#fff3e2');
    if (h.t2) wrapCenter(h.t2, (h.y2 || 680) + up * 1.5, h.s2 || 52, 500, '#d9c6ad');
    if (h.url) {
      g.font = `600 38px ${MONO}`; const w = g.measureText(h.url).width + 80;
      g.fillStyle = 'rgba(233,165,92,.14)'; g.beginPath(); g.roundRect(OUT_W / 2 - w / 2, 770, w, 84, 42); g.fill();
      g.strokeStyle = ACC; g.lineWidth = 2; g.stroke(); g.fillStyle = '#ffd9ac'; g.fillText(h.url, OUT_W / 2, 813);
    }
    if (h.t3) { g.font = `500 34px ${FONT}`; g.fillStyle = '#a89a88'; g.fillText(h.t3, OUT_W / 2, 920); }
    g.restore();
  }

  // ---- composición
  function lay(src, op) {
    tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, OUT_W, OUT_H);
    tg.drawImage(src, 0, 0, OUT_W, OUT_H);
    tg.globalCompositeOperation = 'destination-in'; tg.drawImage(mask, 0, 0, OUT_W, OUT_H);
    rg.globalCompositeOperation = op; rg.drawImage(tmp, 0, 0); rg.globalCompositeOperation = 'source-over';
  }
  const CROP = [50, 22, 1820, 1030];            // el cuarto dentro del lienzo de 1920×1080
  const RX = 690, RW = 1210, RH = RW * CROP[3] / CROP[2], RY = 135;
  let running = true, last = performance.now();
  function paint(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now; capT += dt; hookT += dt;
    LUZ.h += (LUZ.to - LUZ.h) * Math.min(1, dt * 1.6);
    for (const t of TERM) { for (const ln of t.lines) ln.n = Math.min(ln.text.length, ln.n + ln.speed * dt); t.y += ((t.show ? 1 : 0) - t.y) * Math.min(1, dt * 6); }
    // fondo con un poco de luz cálida
    const grd = g.createRadialGradient(1300, 420, 100, 1100, 540, 1300);
    grd.addColorStop(0, '#2a221b'); grd.addColorStop(1, '#100d0b');
    g.fillStyle = grd; g.fillRect(0, 0, OUT_W, OUT_H);
    // taller
    rg.clearRect(0, 0, OUT_W, OUT_H);
    rg.drawImage(bg, 0, 0, OUT_W, OUT_H); rg.drawImage(lv, 0, 0, OUT_W, OUT_H);
    lay(shadeCv, 'multiply'); lay(glowCv, 'screen');
    g.drawImage(room, CROP[0], CROP[1], CROP[2], CROP[3], RX, RY, RW, RH);
    // terminales: la segunda entra desde abajo cuando llega otra charla
    const b = TERM[1].y, TX = 50, TW = 640, TY = 70, TH = 900;
    const hA = TH - b * (TH * 0.42 + 20);
    drawTerm(0, TX, TY, TW, hA, 1);
    drawTerm(1, TX, TY + hA + 20 + (1 - b) * 120, TW, TH * 0.42, b);
    drawCaption(caption, Math.min(1, capT * 5));
    drawHook(hook, hook ? (hook.out ? Math.max(0, 1 - hookT * 3) : Math.min(1, hookT * 4)) : 0);
    if (running) requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);

  // ---- grabar
  const stream = rec.captureStream(FPS);
  if (dest) dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
  const chunks = [];
  const MIME = ['video/webm;codecs=h264,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus'].find(m => MediaRecorder.isTypeSupported(m));
  window.PROMO_MIME = MIME;
  const mr = new MediaRecorder(stream, { mimeType: MIME, videoBitsPerSecond: 16e6 });
  mr.ondataavailable = e => e.data.size && chunks.push(e.data);
  const hecho = new Promise(r => { mr.onstop = r; });

  // ---- guion
  const H = ev => handleHook(ev), wait = s => new Promise(r => setTimeout(r, s * 1000));
  const A = 'promo-a', B = 'promo-b';
  const showHook = h => { hook = h; hookT = 0; };
  const hideHook = async () => { hook.out = true; hookT = 0; await wait(0.35); hook = null; };
  setMode('dormir', 'Zzz…');
  await wait(0.6);
  mr.start(250); fadeMusic(0.55, 1.5);

  showHook({ kicker: L('Para quienes usan Claude Code', 'For Claude Code users'), t1: L('¿Qué está haciendo Claude mientras esperás?', 'Ever wondered what Claude Code is doing while you wait?'), y1: 520 });
  await wait(2.4); await hideHook();
  showHook({ t1: L('Ahora un gato te lo muestra.', 'Now a cat shows you.'), t2: L('En vivo.', 'Live.'), y1: 500, y2: 620, s2: 64 });
  await wait(1.5); await hideHook();

  // tarea 1
  H({ hook: 'UserPromptSubmit', session: A }); tline(0, L('arreglá el test del login que falla', 'fix the failing login test'), 'prompt', 40);
  say(L('Le pedís algo a Claude Code…', 'You ask Claude Code for something…')); spin[0] = L('Pensando…', 'Thinking…');
  await wait(1.2);
  H({ hook: 'PreToolUse', session: A, tool: 'Read', detail: 'src/login.ts' }); tline(0, 'Read(src/login.ts)', 'tool'); spin[0] = L('Leyendo…', 'Reading…');
  say(L('…y el gato lo hace con él.', '…and the cat does it too.'));
  await wait(1.3);
  H({ hook: 'PostToolUse', session: A, tool: 'Read', detail: 'src/login.ts' }); tline(0, L('Leyó 142 líneas', 'Read 142 lines'), 'dim');
  H({ hook: 'PreToolUse', session: A, tool: 'Bash', detail: 'npm test', cmd: 'npm test' }); tline(0, 'Bash(npm test)', 'tool'); spin[0] = L('Corriendo tests…', 'Running tests…');
  say(L('Corre los tests…', 'Runs the tests…'));
  await wait(1.7);
  H({ hook: 'PostToolUse', session: A, tool: 'Bash', detail: 'npm test', cmd: 'npm test', error: true }); tline(0, L('2 tests fallaron', '2 tests failed'), 'err');
  say(L('…fallan.', '…they fail.'));
  await wait(0.9);
  H({ hook: 'PreToolUse', session: A, tool: 'Edit', detail: 'src/login.ts' }); tline(0, 'Edit(src/login.ts)', 'tool'); spin[0] = L('Editando…', 'Editing…');
  say(L('Los arregla…', 'Fixes the code…'));
  await wait(1.0);
  H({ hook: 'PostToolUse', session: A, tool: 'Edit', detail: 'src/login.ts' }); tline(0, L('+6 −2 líneas', '+6 −2 lines'), 'dim');
  H({ hook: 'PreToolUse', session: A, tool: 'Bash', detail: 'npm test', cmd: 'npm test' }); tline(0, 'Bash(npm test)', 'tool'); spin[0] = L('Corriendo tests…', 'Running tests…');
  await wait(1.0);
  H({ hook: 'PostToolUse', session: A, tool: 'Bash', detail: 'npm test', cmd: 'npm test' }); tline(0, L('24 pasaron', '24 passed'), 'ok');
  say(L('…y ahora pasan.', '…and now they pass.'));
  await wait(1.0);
  H({ hook: 'PreToolUse', session: A, tool: 'Skill', detail: 'pdf' }); tline(0, 'Skill(pdf)', 'skill'); spin[0] = L('Aprendiendo…', 'Learning…');
  say(L('Aprende skills,', 'Learns skills,'));
  await wait(1.8);
  H({ hook: 'PostToolUse', session: A, tool: 'Skill', detail: 'pdf' });
  H({ hook: 'PreToolUse', session: A, tool: 'mcp__supabase__execute_sql', detail: 'select * from orders' }); tline(0, 'supabase · execute_sql (MCP)', 'mcp'); spin[0] = L('Consultando…', 'Querying…');
  say(L('usa tus plugins y conectores (MCP)…', 'uses your plugins and connectors (MCP)…'));
  await wait(0.5);
  H({ hook: 'PreToolUse', session: A, tool: 'WebSearch', detail: 'docs' });
  await wait(1.0);
  H({ hook: 'PostToolUse', session: A, tool: 'mcp__supabase__execute_sql', detail: 'select * from orders' }); tline(0, L('38 filas', '38 rows'), 'dim');
  H({ hook: 'PostToolUse', session: A, tool: 'WebSearch', detail: 'docs' });

  // segunda charla
  TERM[1].show = 1;
  H({ hook: 'UserPromptSubmit', session: B }); tline(1, L('commiteá los cambios', 'commit the changes'), 'prompt', 40); spin[1] = L('Pensando…', 'Thinking…');
  say(L('¿Otra charla a la vez? Llega otro gato.', 'A second chat? A second cat.'));
  await wait(1.0);
  H({ hook: 'PreToolUse', session: B, tool: 'Bash', detail: 'git commit -m "fix login"', cmd: 'git commit -m "fix login"' }); tline(1, 'Bash(git commit -m "fix login")', 'tool'); spin[1] = 'Committing…';
  await wait(1.0);
  H({ hook: 'PostToolUse', session: B, tool: 'Bash', detail: 'git commit', cmd: 'git commit -m "fix login"' }); tline(1, '[main 4f2a9c1] fix login', 'ok'); spin[1] = null;
  H({ hook: 'PreToolUse', session: A, tool: 'Bash', detail: 'gh pr merge 42', cmd: 'gh pr merge 42' }); tline(0, 'Bash(gh pr merge 42)', 'tool'); spin[0] = 'Merging…';
  say(L('Commit, merge…', 'Commit, merge…'));
  await wait(1.1);
  H({ hook: 'PostToolUse', session: A, tool: 'Bash', detail: 'gh pr merge 42', cmd: 'gh pr merge 42' }); tline(0, L('PR #42 mergeado', 'Merged PR #42'), 'ok');
  await wait(0.5);
  H({ hook: 'PreToolUse', session: A, tool: 'Bash', detail: 'vercel deploy --prod', cmd: 'vercel deploy --prod' }); tline(0, 'Bash(vercel deploy --prod)', 'tool'); spin[0] = 'Deploying…';
  say(L('…y deploy.', '…and deploy.'));
  await wait(0.5);
  H({ hook: 'PostToolUse', session: A, tool: 'Bash', detail: 'vercel deploy --prod', cmd: 'vercel deploy --prod' });
  await wait(3.4); tline(0, L('Online en my-app.vercel.app', 'Live at my-app.vercel.app'), 'ok'); spin[0] = null;
  await wait(0.8);
  H({ hook: 'Stop', session: B }); H({ hook: 'Stop', session: A });
  await wait(0.6);

  // límite
  LUZ.to = 23; toneTo(700, 1.2); fadeMusic(0.35, 1.2);
  handleHook({ hook: 'Limite', tipo: 'five_hour', resetsAt: Date.now() / 1000 + 3.4, session: A });
  tline(0, L('Límite de uso alcanzado · vuelve a las 9:40', 'Usage limit reached · resets 9:40 AM'), 'warn');
  say(L('¿Llegaste al límite? Duermen hasta que se renueva…', 'Hit your limit? They nap until it resets…'));
  await wait(3.4);
  LUZ.to = 8.5; toneTo(2400, 0.8); fadeMusic(0.55, 0.8);
  tline(0, L('Límite renovado: a trabajar', 'Limit reset · back to work'), 'ok');
  say(L('…y el despertador los levanta.', '…and the alarm wakes them up.'));
  await wait(2.4);
  say('');

  // cierre
  showHook({ kicker: L('Gratis · código abierto', 'Free · open source'), ky: 300, t1: L('Taller del gato', 'The cat\'s workshop'), y1: 450, s1: 130,
    t2: L('Mirá a Claude Code trabajar, en vivo, con un gato.', 'Watch Claude Code work, live, with a cat.'), y2: 610, s2: 50,
    url: 'github.com/gomezpedro5254-byte/taller-del-gato', t3: L('Windows · sin instalar nada · todo queda en tu compu', 'Windows · no install · everything stays on your computer') });
  await wait(1.6); fadeMusic(0, 2.2);
  await wait(2.4);
  mr.stop(); await hecho; running = false; musicOn = false; clearInterval(musicTimer);
  const blob = new Blob(chunks, { type: 'video/webm' });
  const r = await fetch('/video', { method: 'POST', body: blob });
  window.PROMO_LISTO = r.ok ? blob.size : -1;
})();
