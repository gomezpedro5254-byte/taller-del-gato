# Taller del gato · The cat's workshop

A cozy, illustrated isometric workshop where a black cat in a rolling chair shows, live, what Claude Code is doing. It codes at the PC, plans at the whiteboard, runs tests at the workbench (they smoke when they fail), commits and merges on the right monitor, launches a rocket from the floor when you deploy, sends mini cats out as subagents, sips coffee (the mug is your context window) and naps when there's nothing to do.

*[Español más abajo](#español)*

## Features

- **Live from Claude Code:** reads your local session logs out of the box; with hooks it also sees permission prompts.
- **Two chats, two cats:** a second cat shows up when another session is working.
- **Plan limits:** when you're running low (80 % and 90 %) the cat warns you. If you hit the limit, the cats fall asleep and an alarm clock shows the exact time it resets; at that time it rings and they get back to work.
- **Wall calendar:** hover it to see your week, the % of your 5-hour and weekly limits, and the estimated cost if you use the API.
- **31 achievements**, some of them secret.
- **The regular Claude chat (optional):** a Chrome/Edge extension so the cat also follows claude.ai.
- **Desktop app:** a transparent, always-on-top window with just the room floating over your desktop.
- **Gemini CLI too:** Settings › General › Gemini CLI connects it. Gemini's cat has violet eyes.
- **Alerts:** a Windows notification when Claude asks for permission or finishes a long turn while you're looking elsewhere.
- **Record a clip:** 6 seconds of the workshop as an MP4, ready to share (menu, or right-click in the desktop app).
- **For streamers:** add `http://127.0.0.1:8791/?obs` as a Browser source in OBS (1344 × 756). Transparent background, just the room.
- **Make the cats yours:** name, fur, eyes and collar for both cats. Christmas lights in December.
- English and Spanish.

## Download (Windows)

Grab `Taller del gato.zip` from [Releases](../../releases), unzip it and open `Taller del gato.exe`. It doesn't need Python or an install. The `LEEME - README.txt` file inside explains everything, including the Windows SmartScreen warning.

## Run from source

```powershell
cd app; npm install; npm start
```

Or in the browser: `python server.py` and open http://127.0.0.1:8791.

To build the shareable package: `cd app; npm run compartir`.

## Connect to Claude Code

Settings › Connection › **Connect in 1 click** adds hooks and a status line to `~/.claude/settings.json` (a backup is saved first). The status line is where the % of your limits comes from. **Disconnect** puts the file back the way it was.

## Chrome extension

Open `chrome://extensions`, turn on Developer mode, click **Load unpacked** and pick the `extension-chrome` folder.

## Privacy

The cat does not read your conversations. It only sees Claude Code's actions (which tool, the file name or a shortened command, success or failure, permission prompts, context size). The extension only sends whether Claude is thinking, writing or done, plus your limit %. Everything stays on your computer: a local server on 127.0.0.1, nothing is sent to the internet. The only thing it asks the internet is GitHub's latest version number, at most twice a day, and you can turn that off in Settings › General.

## License

Code under the [MIT license](LICENSE). The illustrations were made with AI image tools.

---

## Español

Un taller isométrico ilustrado donde un gato negro en silla con ruedas muestra en vivo lo que hace Claude Code.

**Qué hace**
- Programa en la PC, planea en la pizarra y corre los tests en el banco (si fallan, sale humo).
- Hace los commits y merges en el monitor de la derecha y, cuando hacés un deploy, despega un cohete desde el piso.
- Si hay otra charla trabajando al mismo tiempo, aparece un segundo gato.
- Te avisa cuando te queda poco del límite. Si llegás al tope, los gatos se duermen hasta que el despertador suena a la hora en que se renueva.
- Tiene 31 logros.
- También funciona con Gemini CLI (Ajustes › General › Gemini CLI): el gato de Gemini tiene ojos violeta.
- Te avisa con una notificación de Windows cuando Claude te pide permiso o termina un turno largo y no estás mirando.
- Graba clips de 6 segundos en MP4 para compartir.
- Modo streamer para OBS: `http://127.0.0.1:8791/?obs`, con fondo transparente.
- Los dos gatos se personalizan (nombre, pelaje, ojos y collar). En diciembre, luces de Navidad.

**Descarga:** bajá el zip de [Releases](../../releases), descomprimilo y abrí `Taller del gato.exe`. Todos los pasos están en `LEEME - README.txt`, adentro del zip.

**Privacidad:** el gato no lee tus conversaciones y todo queda en tu compu. Lo único que consulta afuera es el número de la última versión en GitHub, dos veces por día como mucho (se apaga en Ajustes › General).

**Licencia:** el código es MIT.
