"""Servidor local del taller del gato.

- Sirve la página (index.html y assets).
- Recibe eventos de los hooks de Claude Code en POST /event.
- Los reenvía en vivo a la página por Server-Sent Events en GET /events.
- Si los hooks no están instalados, lee solo las sesiones de ~/.claude/projects en vivo.
- Instala o saca los hooks en ~/.claude/settings.json cuando lo pedís desde la página.
- Solo escucha en 127.0.0.1: nada sale de tu computadora.
"""
import glob
import json
import os
import queue
import shutil
import sys
import threading
import time
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = int(os.environ.get("TALLER_PORT", "8791"))
sys.path.insert(0, ROOT)
import hook as hookmod  # noqa: E402  (reusa el resumen de herramientas)

CLAUDE_DIR = os.path.join(os.path.expanduser("~"), ".claude")
SETTINGS = os.path.join(CLAUDE_DIR, "settings.json")
PROJECTS = os.path.join(CLAUDE_DIR, "projects")
CONFIG = os.path.join(ROOT, "config.json")
HOOK_PATH = os.path.join(ROOT, "hook.py").replace("\\", "/")
HOOK_EVENTS = ("SessionStart", "UserPromptSubmit", "PreToolUse", "PostToolUse",
               "Notification", "PreCompact", "Stop")
last_hook = 0.0
# barra de estado de Claude Code: le pasa al taller el % usado del límite de 5 horas y del semanal
STATUS_CMD = (f'curl -s -m 1 --connect-timeout 0.3 -H "Content-Type: application/json" '
              f'--data-binary @- http://127.0.0.1:{PORT}/estado || exit 0')
cuota = {}   # {"five": {"pct", "reset"}, "week": {...}, "ts"}: lo último que mandó la barra de estado

clients = []
history = []
lock = threading.Lock()


def context_tokens(path):
    """Lee el final de la transcripción y devuelve el tamaño del contexto del último mensaje."""
    try:
        with open(path, "rb") as f:
            f.seek(0, 2)
            size = f.tell()
            f.seek(max(0, size - 600_000))
            data = f.read().decode("utf-8", "ignore")
    except OSError:
        return None
    for line in reversed(data.splitlines()):
        if '"usage"' not in line:
            continue
        try:
            obj = json.loads(line)
        except ValueError:
            continue
        msg = obj.get("message") if isinstance(obj, dict) else None
        usage = msg.get("usage") if isinstance(msg, dict) else None
        if isinstance(usage, dict):
            return (usage.get("input_tokens", 0) + usage.get("cache_read_input_tokens", 0)
                    + usage.get("cache_creation_input_tokens", 0) + usage.get("output_tokens", 0))
    return None


def broadcast(event):
    with lock:
        history.append(event)
        del history[:-300]
        for q in list(clients):
            q.put(event)


# ---------------- configuración y hooks ----------------
def read_json(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def write_json(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    os.replace(tmp, path)


def is_ours(entry):
    """¿Esta entrada de hooks es la del taller? (compara la ruta de hook.py, sin importar barras ni mayúsculas)"""
    target = HOOK_PATH.lower()
    return any(target in str(h.get("command", "")).replace("\\", "/").lower()
               for h in (entry.get("hooks") or []) if isinstance(h, dict))


def hooks_installed():
    hooks = read_json(SETTINGS, {}).get("hooks") or {}
    return all(any(is_ours(e) for e in hooks.get(ev) or [] if isinstance(e, dict))
               for ev in ("UserPromptSubmit", "PreToolUse", "PostToolUse", "Stop"))


def install_hooks():
    """Agrega los hooks del taller a ~/.claude/settings.json sin tocar nada más (hace copia antes)."""
    os.makedirs(CLAUDE_DIR, exist_ok=True)
    data = read_json(SETTINGS, None)
    if data is None:
        if os.path.exists(SETTINGS):
            raise ValueError("settings.json no se puede leer: no lo toco")
        data = {}
    else:
        shutil.copyfile(SETTINGS, SETTINGS + ".antes-del-taller")
    hooks = data.setdefault("hooks", {})
    cmd = f'"{sys.executable}" "{HOOK_PATH}"'
    for ev in HOOK_EVENTS:
        lst = hooks.setdefault(ev, [])
        if any(isinstance(e, dict) and is_ours(e) for e in lst):
            continue
        entry = {"hooks": [{"type": "command", "command": cmd, "timeout": 3}]}
        if ev in ("PreToolUse", "PostToolUse"):
            entry = {"matcher": "", **entry}
        lst.append(entry)
    if not data.get("statusLine"):   # si ya tenés una barra de estado propia, no se toca
        data["statusLine"] = {"type": "command", "command": STATUS_CMD, "padding": 0}
    write_json(SETTINGS, data)


def remove_hooks():
    data = read_json(SETTINGS, None)
    if not data or not isinstance(data.get("hooks"), dict):
        return
    shutil.copyfile(SETTINGS, SETTINGS + ".antes-del-taller")
    for ev in list(data["hooks"]):
        lst = [e for e in data["hooks"][ev] if not (isinstance(e, dict) and is_ours(e))]
        if lst:
            data["hooks"][ev] = lst
        else:
            del data["hooks"][ev]
    if not data["hooks"]:
        del data["hooks"]
    if f"127.0.0.1:{PORT}/estado" in str((data.get("statusLine") or {}).get("command", "")):
        del data["statusLine"]
    write_json(SETTINGS, data)


# ---------------- uso por día y topes de límite ----------------
# ---------- Gemini CLI: sus hooks se traducen a los de Claude Code ----------
GEMINI_DIR = os.path.join(os.path.expanduser("~"), ".gemini")
GEMINI_SETTINGS = os.path.join(GEMINI_DIR, "settings.json")
GEM_EVENTS = {"SessionStart": "SessionStart", "BeforeAgent": "UserPromptSubmit", "BeforeTool": "PreToolUse",
              "AfterTool": "PostToolUse", "Notification": "Notification", "PreCompress": "PreCompact", "AfterAgent": "Stop"}
GEM_TOOL = {"run_shell_command": "Bash", "read_file": "Read", "read_many_files": "Read", "write_file": "Write",
            "replace": "Edit", "glob": "Glob", "grep_search": "Grep", "search_file_content": "Grep", "list_directory": "Glob",
            "google_web_search": "WebSearch", "web_fetch": "WebFetch", "activate_skill": "Skill", "write_todos": "TodoWrite",
            "ask_user": "AskUserQuestion"}
# curl.exe: en PowerShell "curl" es otra cosa. La respuesta del taller es "{}", que es lo que Gemini espera leer.
GEMINI_CMD = (f'{"curl.exe" if os.name == "nt" else "curl"} -s -m 2 --connect-timeout 0.3 '
              f'-H "Content-Type: application/json" --data-binary @- http://127.0.0.1:{PORT}/gemini')


def gemini_ours(entry):
    return any(f"127.0.0.1:{PORT}/gemini" in str(h.get("command", ""))
               for h in (entry.get("hooks") or []) if isinstance(h, dict))


def gemini_installed():
    hooks = read_json(GEMINI_SETTINGS, {}).get("hooks") or {}
    return all(any(isinstance(e, dict) and gemini_ours(e) for e in hooks.get(ev) or []) for ev in GEM_EVENTS)


def install_gemini():
    if not os.path.isdir(GEMINI_DIR):
        raise ValueError("No encontré Gemini CLI en esta compu (~/.gemini)")
    data = read_json(GEMINI_SETTINGS, None)
    if data is None:
        if os.path.exists(GEMINI_SETTINGS):
            raise ValueError("settings.json de Gemini no se puede leer: no lo toco")
        data = {}
    else:
        shutil.copyfile(GEMINI_SETTINGS, GEMINI_SETTINGS + ".antes-del-taller")
    hooks = data.setdefault("hooks", {})
    for ev in GEM_EVENTS:
        lst = hooks.setdefault(ev, [])
        if any(isinstance(e, dict) and gemini_ours(e) for e in lst):
            continue
        entry = {"hooks": [{"name": "taller-del-gato", "type": "command", "command": GEMINI_CMD, "timeout": 3000}]}
        if ev in ("BeforeTool", "AfterTool"):
            entry = {"matcher": "*", **entry}
        lst.append(entry)
    write_json(GEMINI_SETTINGS, data)


def remove_gemini():
    data = read_json(GEMINI_SETTINGS, None)
    if not isinstance(data, dict) or not isinstance(data.get("hooks"), dict):
        return
    shutil.copyfile(GEMINI_SETTINGS, GEMINI_SETTINGS + ".antes-del-taller")
    for ev in list(data["hooks"]):
        lst = [e for e in data["hooks"][ev] or [] if not (isinstance(e, dict) and gemini_ours(e))]
        if lst:
            data["hooks"][ev] = lst
        else:
            del data["hooks"][ev]
    if not data["hooks"]:
        del data["hooks"]
    write_json(GEMINI_SETTINGS, data)


def from_gemini(d):
    hook = GEM_EVENTS.get(d.get("hook_event_name"))
    if not hook:
        return None
    name = str(d.get("tool_name") or "")
    tool = GEM_TOOL.get(name) or ("mcp__" + name[4:] if name.startswith("mcp_") else name)
    inp = d.get("tool_input")
    ev = {"hook": hook, "tool": tool, "session": "gm-" + str(d.get("session_id") or "")[:8],
          "detail": hookmod.summary(inp), "cli": "gemini"}
    if isinstance(inp, dict) and isinstance(inp.get("command"), str):
        ev["cmd"] = " ".join(inp["command"].split())[:160]
    if hook == "PostToolUse":
        resp = d.get("tool_response")
        ev["error"] = bool(isinstance(resp, dict) and resp.get("error"))
    if hook == "Notification":
        ev["ntype"] = "permission_prompt" if d.get("notification_type") == "ToolPermission" else ""
        ev["message"] = ""
    return ev


def limit_info(obj):
    """Si la línea es el aviso de "llegaste al tope", devuelve tipo y hora de renovación."""
    if not isinstance(obj, dict) or not (obj.get("apiError") == "usage_limit_reached" or obj.get("error") == "rate_limit"):
        return None
    q = obj.get("quotaLimits") or ((obj.get("apiErrorParams") or {}).get("rate_limit_info")) or {}
    reset = q.get("resetsAt")
    if not isinstance(reset, (int, float)):
        return None
    return {"tipo": str(q.get("rateLimitType") or "five_hour"), "resetsAt": reset}


class Uso:
    """Suma, por día, cuánto trabajó Claude Code (mensajes, tokens, minutos activos) y anota los topes.
    Lee solo las líneas con "usage" de ~/.claude/projects, y después solo lo nuevo de cada archivo."""

    def __init__(self):
        self.off, self.seen, self.days, self.limits = {}, set(), {}, []
        self.lock = threading.Lock()

    def day(self, d):
        return self.days.setdefault(d, {"msgs": 0, "out": 0, "tot": 0, "slots": set(), "models": {}})

    def scan(self):
        with self.lock:
            for path in glob.glob(os.path.join(PROJECTS, "**", "*.jsonl"), recursive=True):
                try:
                    size = os.path.getsize(path)
                except OSError:
                    continue
                off = self.off.get(path, 0)
                if size <= off:
                    continue
                with open(path, "rb") as f:
                    f.seek(off)
                    chunk = f.read()
                cut = chunk.rfind(b"\n") + 1
                self.off[path] = off + cut
                for raw in chunk[:cut].splitlines():
                    if b'"usage"' in raw or b"rate_limit" in raw:
                        self.line(raw)
            cutoff = time.strftime("%Y-%m-%d", time.localtime(time.time() - 60 * 86400))
            for d in [d for d in self.days if d < cutoff]:
                del self.days[d]

    def line(self, raw):
        try:
            o = json.loads(raw)
        except ValueError:
            return
        if not isinstance(o, dict) or o.get("type") != "assistant":
            return
        try:
            t = datetime.fromisoformat(str(o.get("timestamp", "")).replace("Z", "+00:00")).astimezone()
        except ValueError:
            return
        lim = limit_info(o)
        if lim:
            lim["at"] = t.timestamp()
            if not any(x["resetsAt"] == lim["resetsAt"] and x["tipo"] == lim["tipo"] for x in self.limits):
                self.limits.append(lim)
                self.limits = self.limits[-50:]
            return
        m = o.get("message") or {}
        u = m.get("usage")
        if not isinstance(u, dict) or m.get("model") == "<synthetic>":
            return
        key = (m.get("id"), o.get("requestId"))
        if key in self.seen:   # el mismo mensaje se anota varias veces mientras se escribe
            return
        self.seen.add(key)
        g = [u.get(k, 0) or 0 for k in ("input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens", "output_tokens")]
        d = self.day(t.strftime("%Y-%m-%d"))
        d["msgs"] += 1
        d["out"] += g[3]
        d["tot"] += g[0] + g[1] + g[3]
        d["slots"].add(t.hour * 12 + t.minute // 5)
        mm = d["models"].setdefault(str(m.get("model") or "?"), [0, 0, 0, 0])
        for i in range(4):
            mm[i] += g[i]

    def resumen(self):
        self.scan()
        with self.lock:
            days = [{"d": k, "msgs": v["msgs"], "out": v["out"], "tot": v["tot"], "min": len(v["slots"]) * 5,
                     "models": v["models"]} for k, v in sorted(self.days.items())]
            return {"days": days, "limits": self.limits[-20:], "cuota": cuota, "now": time.time()}


uso = Uso()


# ---------------- el chat de la app de escritorio de Claude ----------------
# Las charlas del chat quedan en los servidores; lo único que la app anota en tu compu es cuando
# el chat usa tu computadora (comandos, archivos). Se lee solo eso, de su registro main.log.
import re as _re
APP_LOGS = [os.path.join(os.environ.get("LOCALAPPDATA", ""), "Claude", "logs", "main.log"),
            os.path.join(os.path.expanduser("~"), "Library", "Logs", "Claude", "main.log")]
RX_COMPU = _re.compile(r"\[remote-tools-device\] keep-awake held|claims=remote_tools")
RX_ARCHIVOS = _re.compile(r"\[remote-file\] committed (\d+) files")
RX_SERVIDA = _re.compile(r"\[remote-tools-device\] served (device_\w+)")


class AppLog(threading.Thread):
    daemon = True

    def __init__(self):
        super().__init__()
        self.path = next((p for p in APP_LOGS if p and os.path.exists(p)), None)
        self.off = os.path.getsize(self.path) if self.path else 0   # lo viejo no se repite
        self.ultimo = 0.0

    def emitir(self, estado, **extra):
        broadcast({"hook": "Chat", "estado": estado, "session": "claude-app", "ts": time.time(), **extra})

    def run(self):
        while True:
            try:
                self.leer()
            except Exception:
                pass
            time.sleep(1)

    def leer(self):
        if not self.path:
            self.path = next((p for p in APP_LOGS if p and os.path.exists(p)), None)
            return
        size = os.path.getsize(self.path)
        if size < self.off:   # la app empezó un registro nuevo
            self.off = 0
        if size == self.off:
            return
        with open(self.path, "rb") as f:
            f.seek(self.off)
            chunk = f.read(min(size - self.off, 2_000_000))
        cut = chunk.rfind(b"\n") + 1
        self.off += cut
        for raw in chunk[:cut].decode("utf-8", "replace").splitlines():
            if RX_COMPU.search(raw):
                if time.time() - self.ultimo > 3:   # las dos líneas del mismo arranque cuentan una vez
                    self.emitir("compu")
                self.ultimo = time.time()
                continue
            m = RX_ARCHIVOS.search(raw)
            if m:
                self.emitir("archivos", n=int(m.group(1)))
                continue
            m = RX_SERVIDA.search(raw)
            if m and m.group(1) != "device_info":
                self.emitir("herramienta", tool=m.group(1))


# ---------------- lector de sesiones (sin hooks) ----------------
class Watcher(threading.Thread):
    """Mira las transcripciones de ~/.claude/projects y arma eventos parecidos a los de los hooks.
    Solo emite si no llegaron eventos de hooks hace rato (así no se duplican)."""
    daemon = True

    def __init__(self):
        super().__init__()
        self.offsets, self.tools, self.quiet = {}, {}, {}

    def emit(self, ev):
        if time.time() - last_hook < 25:
            return
        ev["ts"] = time.time()
        ev["source"] = "log"
        broadcast(ev)

    def run(self):
        while True:
            try:
                self.scan()
            except Exception:
                pass
            time.sleep(0.8)

    def scan(self):
        now = time.time()
        for path in glob.glob(os.path.join(PROJECTS, "*", "*.jsonl")):
            try:
                st = os.stat(path)
            except OSError:
                continue
            if path not in self.offsets:
                self.offsets[path] = st.st_size  # lo viejo no se repite
                continue
            if now - st.st_mtime > 900 and st.st_size == self.offsets[path]:
                continue
            if st.st_size > self.offsets[path]:
                with open(path, "rb") as f:
                    f.seek(self.offsets[path])
                    chunk = f.read(2_000_000)
                cut = chunk.rfind(b"\n") + 1
                self.offsets[path] += cut
                for raw in chunk[:cut].splitlines():
                    self.line(path, raw)
            q = self.quiet.get(path)
            if q and now - q > 7:  # habló y quedó quieto: terminó el turno
                self.quiet.pop(path, None)
                self.emit({"hook": "Stop", "session": os.path.basename(path)[:8], "ctx": hookmod_ctx(path)})

    def line(self, path, raw):
        try:
            obj = json.loads(raw)
        except ValueError:
            return
        if not isinstance(obj, dict) or obj.get("isSidechain") or obj.get("isMeta"):
            return
        session = os.path.basename(path)[:8]
        msg = obj.get("message") or {}
        content = msg.get("content")
        kind = obj.get("type")
        if kind == "user":
            if isinstance(content, str) and content.strip() and not content.lstrip().startswith("<"):
                self.quiet.pop(path, None)
                self.emit({"hook": "UserPromptSubmit", "session": session})
            elif isinstance(content, list):
                for c in content:
                    if not isinstance(c, dict):
                        continue
                    if c.get("type") == "tool_result":
                        tool, detail, cmd = self.tools.pop(c.get("tool_use_id"), ("", "", ""))
                        ev = {"hook": "PostToolUse", "tool": tool, "id": c.get("tool_use_id") or "",
                              "session": session, "error": bool(c.get("is_error")), "detail": detail}
                        if cmd:
                            ev["cmd"] = cmd
                        if tool == "Read":
                            ev["lines"] = hookmod.lines_read(obj.get("toolUseResult"))
                        self.emit(ev)
                    elif c.get("type") == "text" and not str(c.get("text", "")).lstrip().startswith("<"):
                        self.quiet.pop(path, None)
                        self.emit({"hook": "UserPromptSubmit", "session": session})
        elif kind == "assistant" and limit_info(obj):
            ev = dict(limit_info(obj), hook="Limite", session=session, ts=time.time(), source="log")
            broadcast(ev)
        elif kind == "assistant" and isinstance(content, list):
            usage = msg.get("usage") or {}
            ctx = sum(usage.get(k, 0) or 0 for k in ("input_tokens", "cache_read_input_tokens",
                                                       "cache_creation_input_tokens", "output_tokens"))
            for c in content:
                if not isinstance(c, dict):
                    continue
                if c.get("type") == "tool_use":
                    self.quiet.pop(path, None)
                    name, inp = c.get("name") or "", c.get("input") or {}
                    ev = {"hook": "PreToolUse", "tool": name, "id": c.get("id") or "", "session": session,
                          "detail": hookmod.summary(inp)}
                    if isinstance(inp, dict) and isinstance(inp.get("command"), str):
                        ev["cmd"] = " ".join(inp["command"].split())[:160]
                    if ctx:
                        ev["ctx"] = ctx
                    self.tools[c.get("id")] = (name, ev["detail"], ev.get("cmd", ""))
                    if len(self.tools) > 500:
                        self.tools.pop(next(iter(self.tools)))
                    self.emit(ev)
                elif c.get("type") == "text":
                    self.quiet[path] = time.time()


def hookmod_ctx(path):
    return context_tokens(path)


def same_origin(handler):
    origin = handler.headers.get("Origin")
    return origin in (None, f"http://127.0.0.1:{PORT}", f"http://localhost:{PORT}")


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_json(self, obj, code=200):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(body)

    def config_state(self):
        cfg = {"auto_servidor": True, "auto_ventana": True}
        cfg.update(read_json(CONFIG, {}))
        cfg["hooks"] = hooks_installed()
        cfg["barra"] = f"127.0.0.1:{PORT}/estado" in str((read_json(SETTINGS, {}).get("statusLine") or {}).get("command", ""))
        cfg["hooks_activos"] = time.time() - last_hook < 120
        cfg["gemini_cli"] = os.path.isdir(GEMINI_DIR)
        cfg["gemini"] = gemini_installed()
        return cfg

    def estado(self):
        """La barra de estado de Claude Code manda su JSON: se toma solo el % de los límites.
        Responde la línea que se ve en la barra."""
        length = int(self.headers.get("Content-Length", 0) or 0)
        try:
            data = json.loads(self.rfile.read(min(length, 200_000)) or b"{}")
        except ValueError:
            data = {}
        rl = data.get("rate_limits") if isinstance(data, dict) else None
        nuevo = {}
        for k, nombre in (("five_hour", "five"), ("seven_day", "week")):
            w = (rl or {}).get(k) or {}
            if isinstance(w.get("used_percentage"), (int, float)):
                nuevo[nombre] = {"pct": round(float(w["used_percentage"]), 1), "reset": w.get("resets_at")}
        partes = []
        if nuevo:
            viejo = {k: cuota.get(k) for k in ("five", "week")}
            cuota.update(nuevo)
            cuota["ts"] = time.time()
            if {k: cuota.get(k) for k in ("five", "week")} != viejo:
                broadcast({"hook": "Cuota", **{k: cuota[k] for k in ("five", "week") if k in cuota}, "ts": time.time()})
            if "five" in nuevo:
                partes.append(f"5h {nuevo['five']['pct']:.0f}%")
            if "week" in nuevo:
                partes.append(f"7d {nuevo['week']['pct']:.0f}%")
        body = (("🐱 " + " · ".join(partes)) if partes else "🐱").encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.end_headers()
        self.wfile.write(body)

    def chat(self):
        """La extensión de Chrome cuenta qué pasa en claude.ai (el chat normal) y el % de los límites."""
        origin = self.headers.get("Origin") or ""
        if origin and not origin.startswith("chrome-extension://"):
            self.send_error(403)
            return
        length = int(self.headers.get("Content-Length", 0) or 0)
        try:
            data = json.loads(self.rfile.read(min(length, 20_000)) or b"{}")
        except ValueError:
            data = {}
        self.send_response(204)
        self.end_headers()
        if not isinstance(data, dict):
            return
        nuevo = {k: data[k] for k in ("five", "week") if isinstance(data.get(k), dict)
                 and isinstance(data[k].get("pct"), (int, float))}
        if nuevo:
            cuota.update(nuevo)
            cuota["ts"] = time.time()
            broadcast({"hook": "Cuota", **nuevo, "ts": time.time(), "source": "chat"})
        estado = data.get("estado")
        if estado in ("pensando", "escribiendo", "buscando", "listo", "limite"):
            ev = {"hook": "Chat", "estado": estado, "session": "claude.ai", "ts": time.time()}
            if isinstance(data.get("resetsAt"), (int, float)):
                ev["resetsAt"] = data["resetsAt"]
            broadcast(ev)

    def gemini(self):
        """Un hook de Gemini CLI: se contesta "{}" (lo que Gemini espera) y se pasa a la página como si fuera de Claude Code."""
        length = int(self.headers.get("Content-Length", 0) or 0)
        raw = self.rfile.read(min(length, 2_000_000))
        body = b"{}"
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
        try:
            d = json.loads(raw.decode("utf-8-sig"))
        except ValueError:
            return
        ev = from_gemini(d) if isinstance(d, dict) else None
        if ev:
            ev["ts"] = time.time()
            broadcast(ev)

    def do_POST(self):
        if self.path == "/estado":
            self.estado()
            return
        if self.path == "/chat":
            self.chat()
            return
        if self.path == "/gemini":
            self.gemini()
            return
        if self.path in ("/config", "/connect", "/disconnect", "/connect-gemini", "/disconnect-gemini"):
            # solo desde la propia página (JSON + mismo origen: otra web no puede tocar esto)
            if not same_origin(self) or "application/json" not in (self.headers.get("Content-Type") or ""):
                self.send_error(403)
                return
            length = int(self.headers.get("Content-Length", 0) or 0)
            raw = self.rfile.read(min(length, 10_000))
            try:
                if self.path == "/config":
                    body = json.loads(raw or b"{}")
                    cfg = read_json(CONFIG, {})
                    for k in ("auto_servidor", "auto_ventana"):
                        if isinstance(body.get(k), bool):
                            cfg[k] = body[k]
                    write_json(CONFIG, cfg)
                elif self.path == "/connect":
                    install_hooks()
                elif self.path == "/connect-gemini":
                    install_gemini()
                elif self.path == "/disconnect-gemini":
                    remove_gemini()
                else:
                    remove_hooks()
            except (OSError, ValueError) as e:
                self.send_json({"error": str(e)}, 500)
                return
            self.send_json(self.config_state())
            return
        if self.path != "/event":
            self.send_error(404)
            return
        global last_hook
        last_hook = time.time()
        length = int(self.headers.get("Content-Length", 0) or 0)
        raw = self.rfile.read(min(length, 200_000))
        self.send_response(204)
        self.end_headers()
        try:
            event = json.loads(raw)
        except ValueError:
            return
        if not isinstance(event, dict):
            return
        transcript = event.pop("transcript_path", None)
        if transcript and event.get("hook") in ("PostToolUse", "Stop", "UserPromptSubmit", "SessionStart"):
            tokens = context_tokens(transcript)
            if tokens:
                event["ctx"] = tokens
        event["ts"] = time.time()
        broadcast(event)

    def do_GET(self):
        if self.path.startswith("/events"):
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()
            q = queue.Queue()
            with lock:
                clients.append(q)
            try:
                self.wfile.write(b"retry: 2000\n\n")
                self.wfile.flush()
                while True:
                    try:
                        event = q.get(timeout=15)
                        self.wfile.write(("data: " + json.dumps(event) + "\n\n").encode("utf-8"))
                    except queue.Empty:
                        self.wfile.write(b": ping\n\n")
                    self.wfile.flush()
            except (OSError, ValueError):
                pass
            finally:
                with lock:
                    if q in clients:
                        clients.remove(q)
            return
        if self.path.startswith("/config"):
            self.send_json(self.config_state())
            return
        if self.path.startswith("/uso"):
            self.send_json(uso.resumen())
            return
        if self.path.startswith("/history"):
            with lock:
                body = json.dumps(history[-60:]).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()


class Server(ThreadingHTTPServer):
    daemon_threads = True


if __name__ == "__main__":
    print(f"Taller del gato en http://127.0.0.1:{PORT}")
    Watcher().start()
    AppLog().start()
    Server(("127.0.0.1", PORT), Handler).serve_forever()
