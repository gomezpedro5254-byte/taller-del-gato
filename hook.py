"""Hook de Claude Code para el taller del gato.

Claude Code le pasa por stdin un JSON con lo que está pasando (herramienta, subagente,
pedido, permiso...). Este script arma un resumen chico y se lo manda al servidor local.
Nunca bloquea ni hace fallar a Claude Code: si el taller no está abierto, no pasa nada.
"""
import json
import os
import subprocess
import sys
import time
import urllib.request

PORT = os.environ.get("TALLER_PORT", "8791")
HERE = os.path.dirname(os.path.abspath(__file__))
CONFIG = os.path.join(HERE, "config.json")
KEYS = ("description", "file_path", "notebook_path", "path", "pattern", "query",
        "url", "skill", "command", "subagent_type")


def summary(tool_input):
    if not isinstance(tool_input, dict):
        return ""
    for key in KEYS:
        value = tool_input.get(key)
        if isinstance(value, str) and value.strip():
            if key in ("file_path", "notebook_path", "path"):
                return os.path.basename(value.rstrip("/\\")) or value
            return " ".join(value.split())[:90]
    return ""


def failed(response):
    if isinstance(response, dict):
        if response.get("is_error") or response.get("interrupted"):
            return True
        code = response.get("exitCode", response.get("exit_code"))
        if isinstance(code, int) and code != 0:
            return True
    return False


def lines_read(response):
    """Cuántas líneas tiene el archivo que se leyó (para que el gato diga "¡uff!")."""
    if isinstance(response, dict):
        f = response.get("file")
        if isinstance(f, dict):
            for key in ("totalLines", "numLines"):
                if isinstance(f.get(key), int):
                    return f[key]
            if isinstance(f.get("content"), str):
                return f["content"].count("\n") + 1
    if isinstance(response, str):
        return response.count("\n") + 1
    return 0


def server_up():
    try:
        urllib.request.urlopen(f"http://127.0.0.1:{PORT}/history", timeout=0.3).close()
        return True
    except OSError:
        return False


def autostart():
    """Al arrancar una sesión: si el taller no está abierto, lo levanta (según config.json)."""
    cfg = {"auto_servidor": True, "auto_ventana": True}
    try:
        with open(CONFIG, encoding="utf-8") as fh:
            cfg.update(json.load(fh))
    except (OSError, ValueError):
        pass
    if not cfg.get("auto_servidor") or server_up():
        return
    exe = sys.executable
    pyw = os.path.join(os.path.dirname(exe), "pythonw.exe")
    if os.name == "nt" and os.path.exists(pyw):
        exe = pyw
    flags = 0
    if os.name == "nt":
        flags = subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.CREATE_NO_WINDOW
    subprocess.Popen([exe, os.path.join(HERE, "server.py")], cwd=HERE, creationflags=flags,
                     stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                     close_fds=True)
    for _ in range(12):
        time.sleep(0.12)
        if server_up():
            break
    exe = os.path.join(HERE, "dist", "Taller del gato-win32-x64", "Taller del gato.exe")
    desk = os.path.join(HERE, "app", "node_modules", "electron", "dist", "electron.exe")
    if cfg.get("auto_ventana") and os.name == "nt" and (os.path.exists(exe) or os.path.exists(desk)):
        # la app de escritorio: solo la habitación, transparente y siempre arriba
        cmd = [exe] if os.path.exists(exe) else [desk, os.path.join(HERE, "app")]
        subprocess.Popen(cmd, cwd=os.path.dirname(cmd[0]), creationflags=flags,
                         stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, close_fds=True)
    elif cfg.get("auto_ventana") and os.name == "nt":
        url = f"http://127.0.0.1:{PORT}/?compacto=1"
        subprocess.Popen(f'start "" msedge --app={url} --window-size=760,470', shell=True,
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def main():
    try:
        data = json.load(sys.stdin)
    except ValueError:
        return
    hook = data.get("hook_event_name", "")
    event = {
        "hook": hook,
        "tool": data.get("tool_name") or "",
        "id": data.get("tool_use_id") or "",
        "session": (data.get("session_id") or "")[:8],
        "detail": summary(data.get("tool_input")),
        "transcript_path": data.get("transcript_path") or "",
    }
    tool_input = data.get("tool_input")
    if isinstance(tool_input, dict) and isinstance(tool_input.get("command"), str):
        event["cmd"] = " ".join(tool_input["command"].split())[:160]
    if hook in ("PostToolUse", "PostToolUseFailure"):
        event["error"] = hook == "PostToolUseFailure" or failed(data.get("tool_response"))
        if event["tool"] == "Read":
            event["lines"] = lines_read(data.get("tool_response"))
    if hook == "Notification":
        event["message"] = (data.get("message") or "")[:120]
        event["ntype"] = data.get("notification_type") or ""
    if hook == "SessionStart":
        try:
            autostart()
        except Exception:
            pass
    body = json.dumps(event).encode("utf-8")
    req = urllib.request.Request(f"http://127.0.0.1:{PORT}/event", data=body,
                                 headers={"Content-Type": "application/json"})
    try:
        urllib.request.urlopen(req, timeout=0.4).close()
    except OSError:
        pass


if __name__ == "__main__":
    try:
        main()
    except Exception:
        pass
    sys.exit(0)
