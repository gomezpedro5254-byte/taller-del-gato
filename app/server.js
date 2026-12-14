'use strict';
/* Servidor local del taller, dentro de la app (sin Python).
   - Sirve la escena (index.html, extras.js, i18n.js, assets).
   - Recibe los hooks de Claude Code en POST /event (el JSON crudo de Claude, mandado con curl,
     o el resumen que arma hook.py en la versión de desarrollo).
   - Los reenvía en vivo a la página por Server-Sent Events en GET /events.
   - Si no hay hooks, lee solo las sesiones de ~/.claude/projects.
   - Conecta o desconecta los hooks en ~/.claude/settings.json cuando lo pedís desde Ajustes.
   - Solo escucha en 127.0.0.1: nada sale de tu computadora. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const CLAUDE_DIR = path.join(os.homedir(), '.claude');
const SETTINGS = path.join(CLAUDE_DIR, 'settings.json');
const PROJECTS = path.join(CLAUDE_DIR, 'projects');
const HOOK_EVENTS = ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'Notification', 'PreCompact', 'Stop'];
const KEYS = ['description', 'file_path', 'notebook_path', 'path', 'pattern', 'query', 'url', 'skill', 'command', 'subagent_type'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

const now = () => Date.now() / 1000;
const clients = new Set();
const history = [];
let lastHook = 0;
let cuota = {};   // { five: {pct, reset}, week: {...}, ts }: lo último que mandó la barra de estado de Claude Code

/* ---------- topes de límite y uso por día ---------- */
// el aviso de "llegaste al tope": tipo de límite y hora exacta en que se renueva
function limitInfo(o) {
  if (!o || typeof o !== 'object' || !(o.apiError === 'usage_limit_reached' || o.error === 'rate_limit')) return null;
  const q = o.quotaLimits || (o.apiErrorParams && o.apiErrorParams.rate_limit_info) || {};
  if (typeof q.resetsAt !== 'number') return null;
  return { tipo: String(q.rateLimitType || 'five_hour'), resetsAt: q.resetsAt };
}
const pad = n => String(n).padStart(2, '0');
const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// suma, por día, cuánto trabajó Claude Code; lee solo las líneas con "usage" y después solo lo nuevo
const uso = { off: new Map(), seen: new Set(), days: {}, limits: [] };
function usoLine(raw) {
  let o; try { o = JSON.parse(raw); } catch (e) { return; }
  if (!o || o.type !== 'assistant') return;
  const t = new Date(o.timestamp); if (isNaN(t)) return;
  const lim = limitInfo(o);
  if (lim) {
    lim.at = t.getTime() / 1000;
    if (!uso.limits.some(x => x.resetsAt === lim.resetsAt && x.tipo === lim.tipo)) uso.limits = [...uso.limits, lim].slice(-50);
    return;
  }
  const m = o.message || {}, u = m.usage;
  if (!u || typeof u !== 'object' || m.model === '<synthetic>') return;
  const key = `${m.id}|${o.requestId}`;
  if (uso.seen.has(key)) return;   // el mismo mensaje se anota varias veces mientras se escribe
  uso.seen.add(key);
  const g = ['input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens', 'output_tokens'].map(k => u[k] || 0);
  const d = uso.days[dayKey(t)] = uso.days[dayKey(t)] || { msgs: 0, out: 0, tot: 0, slots: new Set(), models: {} };
  d.msgs++; d.out += g[3]; d.tot += g[0] + g[1] + g[3];
  d.slots.add(t.getHours() * 12 + Math.floor(t.getMinutes() / 5));
  const mm = d.models[m.model || '?'] = d.models[m.model || '?'] || [0, 0, 0, 0];
  g.forEach((v, i) => { mm[i] += v; });
}
function jsonlFiles(dir, out = []) {
  let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return out; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) jsonlFiles(p, out); else if (e.name.endsWith('.jsonl')) out.push(p);
  }
  return out;
}
function usoScan() {
  for (const file of jsonlFiles(PROJECTS)) {
    let size; try { size = fs.statSync(file).size; } catch (e) { continue; }
    const off = uso.off.get(file) || 0;
    if (size <= off) continue;
    let buf; try { const fd = fs.openSync(file, 'r'); buf = Buffer.alloc(size - off); fs.readSync(fd, buf, 0, size - off, off); fs.closeSync(fd); } catch (e) { continue; }
    const cut = buf.lastIndexOf(10) + 1;
    uso.off.set(file, off + cut);
    for (const raw of buf.subarray(0, cut).toString('utf8').split('\n')) if (raw.includes('"usage"') || raw.includes('rate_limit')) usoLine(raw);
  }
  const cutoff = dayKey(new Date(Date.now() - 60 * 86400000));
  for (const k of Object.keys(uso.days)) if (k < cutoff) delete uso.days[k];
}
function usoResumen() {
  usoScan();
  const days = Object.keys(uso.days).sort().map(k => { const v = uso.days[k]; return { d: k, msgs: v.msgs, out: v.out, tot: v.tot, min: v.slots.size * 5, models: v.models }; });
  return { days, limits: uso.limits.slice(-20), cuota, now: now() };
}
// la barra de estado manda su JSON: se toma solo el % de los límites; responde la línea que se ve en la barra
function estado(body) {
  let d = {}; try { d = JSON.parse(String(body).replace(/^\uFEFF/, '') || '{}'); } catch (e) { /* nada */ }
  const rl = (d && d.rate_limits) || {}, nuevo = {};
  for (const [k, n] of [['five_hour', 'five'], ['seven_day', 'week']]) {
    const w = rl[k] || {};
    if (typeof w.used_percentage === 'number') nuevo[n] = { pct: Math.round(w.used_percentage * 10) / 10, reset: w.resets_at };
  }
  const partes = [];
  if (Object.keys(nuevo).length) {
    const viejo = JSON.stringify([cuota.five, cuota.week]);
    Object.assign(cuota, nuevo, { ts: now() });
    if (JSON.stringify([cuota.five, cuota.week]) !== viejo) {
      const ev = { hook: 'Cuota', ts: now() }; if (cuota.five) ev.five = cuota.five; if (cuota.week) ev.week = cuota.week; broadcast(ev);
    }
    if (nuevo.five) partes.push(`5h ${Math.round(nuevo.five.pct)}%`);
    if (nuevo.week) partes.push(`7d ${Math.round(nuevo.week.pct)}%`);
  }
  return partes.length ? '🐱 ' + partes.join(' · ') : '🐱';
}

/* ---------- resumen de un hook (lo mismo que hacía hook.py) ---------- */
function summary(inp) {
  if (!inp || typeof inp !== 'object') return '';
  for (const k of KEYS) {
    const v = inp[k];
    if (typeof v === 'string' && v.trim()) {
      if (['file_path', 'notebook_path', 'path'].includes(k)) return path.basename(v.replace(/[\\/]+$/, '')) || v;
      return v.split(/\s+/).join(' ').trim().slice(0, 90);
    }
  }
  return '';
}
function failed(r) {
  if (r && typeof r === 'object') {
    if (r.is_error || r.interrupted) return true;
    const code = r.exitCode ?? r.exit_code;
    if (Number.isInteger(code) && code !== 0) return true;
  }
  return false;
}
function linesRead(r) {
  if (r && typeof r === 'object' && r.file && typeof r.file === 'object') {
    for (const k of ['totalLines', 'numLines']) if (Number.isInteger(r.file[k])) return r.file[k];
    if (typeof r.file.content === 'string') return r.file.content.split('\n').length;
  }
  if (typeof r === 'string') return r.split('\n').length;
  return 0;
}
function fromClaude(d) {
  const hook = d.hook_event_name || '';
  const ev = { hook, tool: d.tool_name || '', id: d.tool_use_id || '', session: String(d.session_id || '').slice(0, 8), detail: summary(d.tool_input) };
  if (d.tool_input && typeof d.tool_input.command === 'string') ev.cmd = d.tool_input.command.split(/\s+/).join(' ').trim().slice(0, 160);
  if (hook === 'PostToolUse' || hook === 'PostToolUseFailure') {
    ev.error = hook === 'PostToolUseFailure' || failed(d.tool_response);
    if (ev.tool === 'Read') ev.lines = linesRead(d.tool_response);
  }
  if (hook === 'Notification') { ev.message = String(d.message || '').slice(0, 120); ev.ntype = d.notification_type || ''; }
  if (d.transcript_path) ev.transcript_path = d.transcript_path;
  return ev;
}

/* ---------- tamaño del contexto: lee el final de la transcripción ---------- */
function contextTokens(file) {
  try {
    const fd = fs.openSync(file, 'r');
    const size = fs.fstatSync(fd).size, len = Math.min(size, 600000);
    const buf = Buffer.alloc(len); fs.readSync(fd, buf, 0, len, size - len); fs.closeSync(fd);
    const lines = buf.toString('utf8').split('\n');
    for (let i = lines.length - 1; i >= 0; i--) {
      if (!lines[i].includes('"usage"')) continue;
      try {
        const u = JSON.parse(lines[i]).message?.usage;
        if (u) return (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.output_tokens || 0);
      } catch (e) { /* línea cortada */ }
    }
  } catch (e) { /* no se pudo leer */ }
  return null;
}

function broadcast(ev) {
  history.push(ev); if (history.length > 300) history.splice(0, history.length - 300);
  const msg = 'data: ' + JSON.stringify(ev) + '\n\n';
  for (const res of clients) res.write(msg);
}

/* ---------- hooks en ~/.claude/settings.json ---------- */
// el hook es solo curl (viene con Windows 10/11): le pasa al taller el JSON que manda Claude Code; si el taller está cerrado, no pasa nada
const hookCmd = port => `curl -s -m 2 --connect-timeout 0.3 -H "Content-Type: application/json" --data-binary @- http://127.0.0.1:${port}/event || exit 0`;
// sin la marca invisible (BOM) que deja PowerShell o el Bloc de notas al principio del archivo
const noBom = t => String(t).replace(/^\uFEFF/, '');
function readJson(p, def) { try { return JSON.parse(noBom(fs.readFileSync(p, 'utf8'))); } catch (e) { return def; } }
function writeJson(p, data) { const tmp = p + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8'); fs.renameSync(tmp, p); }
const statusCmd = port => `curl -s -m 1 --connect-timeout 0.3 -H "Content-Type: application/json" --data-binary @- http://127.0.0.1:${port}/estado || exit 0`;
const statusOurs = (data, port) => String((data.statusLine || {}).command || '').includes(`127.0.0.1:${port}/estado`);
function isOurs(entry, port) {
  return (entry?.hooks || []).some(h => {
    const c = String(h?.command || '').replace(/\\/g, '/').toLowerCase();
    return c.includes(`127.0.0.1:${port}/event`) || /calude gato\/hook\.py|taller[^"]*\/hook\.py/.test(c);
  });
}
function hooksInstalled(port) {
  const hooks = readJson(SETTINGS, {}).hooks || {};
  return ['UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'Stop'].every(ev => (hooks[ev] || []).some(e => isOurs(e, port)));
}
function installHooks(port) {
  fs.mkdirSync(CLAUDE_DIR, { recursive: true });
  let data = readJson(SETTINGS, null);
  if (data === null) {
    if (fs.existsSync(SETTINGS)) throw new Error('settings.json no se puede leer: no lo toco');
    data = {};
  } else fs.copyFileSync(SETTINGS, SETTINGS + '.antes-del-taller');
  const hooks = data.hooks = data.hooks || {};
  for (const ev of HOOK_EVENTS) {
    const list = hooks[ev] = hooks[ev] || [];
    if (list.some(e => isOurs(e, port))) continue;
    const entry = { hooks: [{ type: 'command', command: hookCmd(port), timeout: 3 }] };
    list.push(ev === 'PreToolUse' || ev === 'PostToolUse' ? { matcher: '', ...entry } : entry);
  }
  if (!data.statusLine) data.statusLine = { type: 'command', command: statusCmd(port), padding: 0 };   // si ya tenés una propia, no se toca
  writeJson(SETTINGS, data);
}
function removeHooks(port) {
  const data = readJson(SETTINGS, null);
  if (!data || (typeof data.hooks !== 'object' && !statusOurs(data, port))) return;
  data.hooks = data.hooks || {};
  fs.copyFileSync(SETTINGS, SETTINGS + '.antes-del-taller');
  for (const ev of Object.keys(data.hooks)) {
    const list = (data.hooks[ev] || []).filter(e => !isOurs(e, port));
    if (list.length) data.hooks[ev] = list; else delete data.hooks[ev];
  }
  if (!Object.keys(data.hooks).length) delete data.hooks;
  if (statusOurs(data, port)) delete data.statusLine;
  writeJson(SETTINGS, data);
}

/* ---------- Gemini CLI: sus hooks se traducen a los de Claude Code ---------- */
const GEMINI_DIR = path.join(os.homedir(), '.gemini'), GEMINI_SETTINGS = path.join(GEMINI_DIR, 'settings.json');
const GEM_EVENTS = { SessionStart: 'SessionStart', BeforeAgent: 'UserPromptSubmit', BeforeTool: 'PreToolUse', AfterTool: 'PostToolUse', Notification: 'Notification', PreCompress: 'PreCompact', AfterAgent: 'Stop' };
const GEM_TOOL = { run_shell_command: 'Bash', read_file: 'Read', read_many_files: 'Read', write_file: 'Write', replace: 'Edit', glob: 'Glob', grep_search: 'Grep',
  search_file_content: 'Grep', list_directory: 'Glob', google_web_search: 'WebSearch', web_fetch: 'WebFetch', activate_skill: 'Skill', write_todos: 'TodoWrite', ask_user: 'AskUserQuestion' };
// curl.exe: en PowerShell "curl" es otra cosa. La respuesta del taller es "{}", que es lo que Gemini espera leer.
const geminiCmd = port => `${process.platform === 'win32' ? 'curl.exe' : 'curl'} -s -m 2 --connect-timeout 0.3 -H "Content-Type: application/json" --data-binary @- http://127.0.0.1:${port}/gemini`;
const geminiOurs = (entry, port) => (entry?.hooks || []).some(h => String(h?.command || '').includes(`127.0.0.1:${port}/gemini`));
function fromGemini(d) {
  const hook = GEM_EVENTS[d.hook_event_name]; if (!hook) return null;
  const name = String(d.tool_name || '');
  const tool = GEM_TOOL[name] || (name.startsWith('mcp_') ? 'mcp__' + name.slice(4) : name);
  const ev = { hook, tool, session: 'gm-' + String(d.session_id || '').slice(0, 8), detail: summary(d.tool_input), cli: 'gemini' };
  if (d.tool_input && typeof d.tool_input.command === 'string') ev.cmd = d.tool_input.command.split(/\s+/).join(' ').trim().slice(0, 160);
  if (hook === 'PostToolUse') ev.error = !!(d.tool_response && d.tool_response.error);
  if (hook === 'Notification') { ev.ntype = d.notification_type === 'ToolPermission' ? 'permission_prompt' : ''; ev.message = ''; }
  return ev;
}
const geminiInstalled = port => Object.keys(GEM_EVENTS).every(ev => ((readJson(GEMINI_SETTINGS, {}).hooks || {})[ev] || []).some(e => geminiOurs(e, port)));
function installGemini(port) {
  if (!fs.existsSync(GEMINI_DIR)) throw new Error('No encontré Gemini CLI en esta compu (~/.gemini)');
  let data = readJson(GEMINI_SETTINGS, null);
  if (data === null) { if (fs.existsSync(GEMINI_SETTINGS)) throw new Error('settings.json de Gemini no se puede leer: no lo toco'); data = {}; }
  else fs.copyFileSync(GEMINI_SETTINGS, GEMINI_SETTINGS + '.antes-del-taller');
  const hooks = data.hooks = data.hooks || {};
  for (const ev of Object.keys(GEM_EVENTS)) {
    const list = hooks[ev] = hooks[ev] || [];
    if (list.some(e => geminiOurs(e, port))) continue;
    const entry = { hooks: [{ name: 'taller-del-gato', type: 'command', command: geminiCmd(port), timeout: 3000 }] };
    list.push(ev === 'BeforeTool' || ev === 'AfterTool' ? { matcher: '*', ...entry } : entry);
  }
  writeJson(GEMINI_SETTINGS, data);
}
function removeGemini(port) {
  const data = readJson(GEMINI_SETTINGS, null);
  if (!data || typeof data.hooks !== 'object') return;
  fs.copyFileSync(GEMINI_SETTINGS, GEMINI_SETTINGS + '.antes-del-taller');
  for (const ev of Object.keys(data.hooks)) {
    const list = (data.hooks[ev] || []).filter(e => !geminiOurs(e, port));
    if (list.length) data.hooks[ev] = list; else delete data.hooks[ev];
  }
  if (!Object.keys(data.hooks).length) delete data.hooks;
  writeJson(GEMINI_SETTINGS, data);
}

/* ---------- lector de sesiones (cuando no hay hooks) ---------- */
function startWatcher() {
  const offsets = new Map(), tools = new Map(), quiet = new Map();
  const emit = ev => { if (now() - lastHook < 25) return; ev.ts = now(); ev.source = 'log'; broadcast(ev); };
  function line(file, raw) {
    let o; try { o = JSON.parse(raw); } catch (e) { return; }
    if (!o || typeof o !== 'object' || o.isSidechain || o.isMeta) return;
    const session = path.basename(file).slice(0, 8), msg = o.message || {}, content = msg.content;
    if (o.type === 'user') {
      if (typeof content === 'string' && content.trim() && !content.trimStart().startsWith('<')) { quiet.delete(file); emit({ hook: 'UserPromptSubmit', session }); }
      else if (Array.isArray(content)) for (const c of content) {
        if (!c || typeof c !== 'object') continue;
        if (c.type === 'tool_result') {
          const [tool, detail, cmd] = tools.get(c.tool_use_id) || ['', '', '']; tools.delete(c.tool_use_id);
          const ev = { hook: 'PostToolUse', tool, id: c.tool_use_id || '', session, error: !!c.is_error, detail };
          if (cmd) ev.cmd = cmd;
          if (tool === 'Read') ev.lines = linesRead(o.toolUseResult);
          emit(ev);
        } else if (c.type === 'text' && !String(c.text || '').trimStart().startsWith('<')) { quiet.delete(file); emit({ hook: 'UserPromptSubmit', session }); }
      }
    } else if (o.type === 'assistant' && limitInfo(o)) {
      broadcast({ ...limitInfo(o), hook: 'Limite', session, ts: now(), source: 'log' });
    } else if (o.type === 'assistant' && Array.isArray(content)) {
      const u = msg.usage || {};
      const ctx = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.output_tokens || 0);
      for (const c of content) {
        if (!c || typeof c !== 'object') continue;
        if (c.type === 'tool_use') {
          quiet.delete(file);
          const inp = c.input || {}, ev = { hook: 'PreToolUse', tool: c.name || '', id: c.id || '', session, detail: summary(inp) };
          if (typeof inp.command === 'string') ev.cmd = inp.command.split(/\s+/).join(' ').trim().slice(0, 160);
          if (ctx) ev.ctx = ctx;
          tools.set(c.id, [ev.tool, ev.detail, ev.cmd || '']);
          if (tools.size > 500) tools.delete(tools.keys().next().value);
          emit(ev);
        } else if (c.type === 'text') quiet.set(file, now());
      }
    }
  }
  function scan() {
    let dirs = [];
    try { dirs = fs.readdirSync(PROJECTS, { withFileTypes: true }).filter(d => d.isDirectory()); } catch (e) { return; }
    const t = now();
    for (const d of dirs) {
      let files = [];
      try { files = fs.readdirSync(path.join(PROJECTS, d.name)).filter(f => f.endsWith('.jsonl')); } catch (e) { continue; }
      for (const f of files) {
        const file = path.join(PROJECTS, d.name, f);
        let st; try { st = fs.statSync(file); } catch (e) { continue; }
        if (!offsets.has(file)) { offsets.set(file, st.size); continue; }   // lo viejo no se repite
        const off = offsets.get(file);
        if (t - st.mtimeMs / 1000 > 900 && st.size === off) continue;
        if (st.size > off) {
          const len = Math.min(st.size - off, 2000000), buf = Buffer.alloc(len);
          try { const fd = fs.openSync(file, 'r'); fs.readSync(fd, buf, 0, len, off); fs.closeSync(fd); } catch (e) { continue; }
          const cut = buf.lastIndexOf(10) + 1;
          offsets.set(file, off + cut);
          for (const raw of buf.subarray(0, cut).toString('utf8').split('\n')) if (raw.trim()) line(file, raw);
        }
        const q = quiet.get(file);
        if (q && t - q > 7) { quiet.delete(file); emit({ hook: 'Stop', session: path.basename(file).slice(0, 8), ctx: contextTokens(file) }); }
      }
    }
  }
  setInterval(() => { try { scan(); } catch (e) { /* sigue */ } }, 800);
}

/* ---------- el chat de la app de escritorio de Claude ----------
   Las charlas del chat quedan en los servidores; lo único que la app anota en tu compu es cuando el chat
   usa tu computadora (comandos, archivos). Se lee solo eso, de su registro main.log. */
const APP_LOGS = [path.join(process.env.LOCALAPPDATA || '', 'Claude', 'logs', 'main.log'), path.join(os.homedir(), 'Library', 'Logs', 'Claude', 'main.log')];
function startAppLog() {
  const existe = p => { try { return !!p && fs.statSync(p).isFile(); } catch (e) { return false; } };
  let file = APP_LOGS.find(existe) || null, off = file ? fs.statSync(file).size : 0, ultimo = 0;   // lo viejo no se repite
  const emitir = (estado, extra = {}) => broadcast({ hook: 'Chat', estado, session: 'claude-app', ts: now(), ...extra });
  setInterval(() => {
    try {
      if (!file) { file = APP_LOGS.find(existe) || null; return; }
      const size = fs.statSync(file).size;
      if (size < off) off = 0;   // la app empezó un registro nuevo
      if (size === off) return;
      const len = Math.min(size - off, 2000000), buf = Buffer.alloc(len);
      const fd = fs.openSync(file, 'r'); fs.readSync(fd, buf, 0, len, off); fs.closeSync(fd);
      const cut = buf.lastIndexOf(10) + 1; off += cut;
      for (const raw of buf.subarray(0, cut).toString('utf8').split('\n')) {
        if (/\[remote-tools-device\] keep-awake held|claims=remote_tools/.test(raw)) {
          if (now() - ultimo > 3) emitir('compu');   // las dos líneas del mismo arranque cuentan una vez
          ultimo = now(); continue;
        }
        let m = raw.match(/\[remote-file\] committed (\d+) files/);
        if (m) { emitir('archivos', { n: Number(m[1]) }); continue; }
        m = raw.match(/\[remote-tools-device\] served (device_\w+)/);
        if (m) emitir('herramienta', { tool: m[1] });
      }
    } catch (e) { /* sigue */ }
  }, 1000);
}

/* ---------- servidor HTTP ---------- */
function start({ port = 8791, root, getAuto = () => false, setAuto = () => {} }) {
  const sameOrigin = req => { const o = req.headers.origin; return !o || o === `http://127.0.0.1:${port}` || o === `http://localhost:${port}`; };
  const json = (res, obj, code = 200) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
  const config = () => ({ app: true, auto_servidor: !!getAuto(), auto_ventana: true, hooks: hooksInstalled(port), barra: statusOurs(readJson(SETTINGS, {}), port), hooks_activos: now() - lastHook < 120,
    gemini_cli: fs.existsSync(GEMINI_DIR), gemini: geminiInstalled(port) });
  const readBody = (req, max) => new Promise(resolve => {
    const parts = []; let n = 0;
    req.on('data', c => { n += c.length; if (n <= max) parts.push(c); });
    req.on('end', () => resolve(Buffer.concat(parts).toString('utf8')));
    req.on('error', () => resolve(''));
  });
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    if (req.method === 'POST') {
      if (['/config', '/connect', '/disconnect', '/connect-gemini', '/disconnect-gemini'].includes(url.pathname)) {
        // solo desde la propia página (JSON + mismo origen: otra web no puede tocar esto)
        if (!sameOrigin(req) || !String(req.headers['content-type'] || '').includes('application/json')) { res.writeHead(403); return res.end(); }
        const body = await readBody(req, 10000);
        try {
          if (url.pathname === '/config') { const b = JSON.parse(body || '{}'); if (typeof b.auto_servidor === 'boolean') setAuto(b.auto_servidor); }
          else if (url.pathname === '/connect') installHooks(port);
          else if (url.pathname === '/connect-gemini') installGemini(port);
          else if (url.pathname === '/disconnect-gemini') removeGemini(port);
          else removeHooks(port);
        } catch (e) { return json(res, { error: String(e.message || e) }, 500); }
        return json(res, config());
      }
      if (url.pathname === '/chat') {
        // la extensión de Chrome: qué pasa en claude.ai (el chat normal) y el % de los límites
        const o = req.headers.origin || '';
        if (o && !o.startsWith('chrome-extension://')) { res.writeHead(403); return res.end(); }
        let d = {}; try { d = JSON.parse(String(await readBody(req, 20000)).replace(/^\uFEFF/, '') || '{}'); } catch (e) { /* nada */ }
        res.writeHead(204); res.end();
        if (!d || typeof d !== 'object') return;
        const nuevo = {};
        for (const k of ['five', 'week']) if (d[k] && typeof d[k].pct === 'number') nuevo[k] = d[k];
        if (Object.keys(nuevo).length) { Object.assign(cuota, nuevo, { ts: now() }); broadcast({ hook: 'Cuota', ...nuevo, ts: now(), source: 'chat' }); }
        if (['pensando', 'escribiendo', 'buscando', 'listo', 'limite'].includes(d.estado)) {
          const ev = { hook: 'Chat', estado: d.estado, session: 'claude.ai', ts: now() };
          if (typeof d.resetsAt === 'number') ev.resetsAt = d.resetsAt;
          broadcast(ev);
        }
        return;
      }
      if (url.pathname === '/estado') {
        const txt = estado(await readBody(req, 200000));
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end(txt);
      }
      if (url.pathname === '/gemini') {
        const body = await readBody(req, 2000000);
        res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{}');
        let d; try { d = JSON.parse(noBom(body)); } catch (e) { return; }
        const ev = d && typeof d === 'object' ? fromGemini(d) : null;
        if (ev) { ev.ts = now(); broadcast(ev); }   // no toca lastHook: eso es solo de Claude Code
        return;
      }
      if (url.pathname !== '/event') { res.writeHead(404); return res.end(); }
      lastHook = now();
      const body = await readBody(req, 30000000);
      res.writeHead(204); res.end();
      let ev; try { ev = JSON.parse(noBom(body)); } catch (e) { return; }
      if (!ev || typeof ev !== 'object') return;
      if (ev.hook_event_name) ev = fromClaude(ev);
      const tp = ev.transcript_path; delete ev.transcript_path;
      if (tp && ['PostToolUse', 'Stop', 'UserPromptSubmit', 'SessionStart'].includes(ev.hook)) { const tk = contextTokens(tp); if (tk) ev.ctx = tk; }
      ev.ts = now();
      return broadcast(ev);
    }
    if (url.pathname === '/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      res.write('retry: 2000\n\n'); clients.add(res);
      const ping = setInterval(() => res.write(': ping\n\n'), 15000);
      req.on('close', () => { clearInterval(ping); clients.delete(res); });
      return;
    }
    if (url.pathname === '/config') return json(res, config());
    if (url.pathname === '/history') return json(res, history.slice(-60));
    if (url.pathname === '/uso') return json(res, usoResumen());
    // archivos de la escena
    let rel = decodeURIComponent(url.pathname); if (rel === '/') rel = '/index.html';
    const file = path.normalize(path.join(root, rel));
    if (!file.startsWith(path.normalize(root))) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    });
  });
  return new Promise(resolve => {
    server.once('error', e => resolve({ ok: false, error: e.code }));   // ya hay otro taller en ese puerto: se usa ése
    server.listen(port, '127.0.0.1', () => { startWatcher(); startAppLog(); resolve({ ok: true }); });
  });
}

module.exports = { start, fromClaude, summary, hookCmd };
