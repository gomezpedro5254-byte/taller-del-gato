// Taller del gato en el escritorio: una ventana sin marco y transparente, siempre arriba,
// que muestra solo la habitación. Se mueve arrastrándola y se agranda desde la esquina
// o con Ctrl + ruedita. Clic derecho: menú. Donde no hay habitación, los clics pasan de largo.
const { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage, screen, shell, session } = require('electron');
const path = require('path');
const fs = require('fs');
// Windows a veces da por "tapada" una ventana chica arriba de todo y deja de dibujarla
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
const http = require('http');
// TALLER_DATA: otra carpeta de datos (para probar una segunda copia sin chocar con la abierta)
if (process.env.TALLER_DATA) app.setPath('userData', process.env.TALLER_DATA);

const PORT = process.env.TALLER_PORT || '8791';
// la escena: empaquetada adentro de la app (web/), o la carpeta del proyecto mientras se desarrolla
const ROOT = app.isPackaged ? path.join(__dirname, 'web') : path.join(__dirname, '..');
const tallerServer = require('./server');
const URL = `http://127.0.0.1:${PORT}/`;
const RATIO = 1344 / 756;
const statePath = () => path.join(app.getPath('userData'), 'ventana.json');

let win = null, settingsWin = null, tray = null, drag = null;
let state = { w: 520, x: null, y: null, top: true };
try { state = Object.assign(state, JSON.parse(fs.readFileSync(statePath(), 'utf8'))); } catch (e) { /* primera vez */ }
const save = () => { try { fs.writeFileSync(statePath(), JSON.stringify(state)); } catch (e) { /* nada */ } };

// nombre de la app para los avisos de Windows (sin esto, los avisos no aparecen)
if (process.platform === 'win32') app.setAppUserModelId('Taller del gato');
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { win.showInactive(); win.moveTop(); } });

function serverUp() {
  return new Promise(res => {
    const r = http.get(URL + 'history', x => { x.resume(); res(true); });
    r.on('error', () => res(false)); r.setTimeout(400, () => { r.destroy(); res(false); });
  });
}
async function ensureServer() {
  if (await serverUp()) return;   // ya hay un taller corriendo (por ejemplo el de Python): se usa ése
  await tallerServer.start({
    port: Number(PORT), root: ROOT,
    getAuto: () => app.getLoginItemSettings().openAtLogin,
    setAuto: on => app.setLoginItemSettings({ openAtLogin: on }),
  });
}

function sizeFor(w) {
  const wa = screen.getPrimaryDisplay().workAreaSize;
  w = Math.round(Math.max(300, Math.min(w, wa.width)));
  return [w, Math.round(w / RATIO)];
}

function createWindow() {
  const wa = screen.getPrimaryDisplay().workArea;
  const [w, h] = sizeFor(state.w);
  win = new BrowserWindow({
    width: w, height: h,
    x: state.x ?? wa.x + wa.width - w - 24, y: state.y ?? wa.y + wa.height - h - 24,
    frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false,
    resizable: false, maximizable: false, fullscreenable: false, skipTaskbar: false,
    alwaysOnTop: state.top, title: 'Taller del gato', icon: path.join(__dirname, 'icono.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  win.setAlwaysOnTop(state.top, 'floating');
  win.loadURL(URL + '?escritorio=1');
  if (process.env.TALLER_DEBUG) {
    win.webContents.on('console-message', (e, level, msg, line, src) => console.log('[page]', level, msg, src + ':' + line));
    win.webContents.on('did-finish-load', () => console.log('[win] cargó', JSON.stringify(win.getBounds()), 'visible', win.isVisible()));
    win.webContents.on('did-fail-load', (e, code, desc, url) => console.log('[win] falló', code, desc, url));
  }
  win.on('moved', () => { const [x, y] = win.getPosition(); state.x = x; state.y = y; save(); });
  win.on('closed', () => { win = null; });
  // los enlaces externos se abren en el navegador
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
}

function openSettings() {
  if (settingsWin) { settingsWin.focus(); return; }
  const wa = screen.getDisplayMatching(win ? win.getBounds() : { x: 0, y: 0, width: 1, height: 1 }).workArea;
  const W = 360, H = 520;
  let x = wa.x + wa.width - W - 24, y = wa.y + wa.height - H - 24;
  if (win) { const b = win.getBounds(); x = Math.max(wa.x + 8, Math.min(b.x + b.width - W, wa.x + wa.width - W - 8)); y = Math.max(wa.y + 8, b.y - H - 10); }
  settingsWin = new BrowserWindow({ width: W, height: H, x, y, frame: false, resizable: false, maximizable: false, minimizable: false, skipTaskbar: true,
    alwaysOnTop: true, title: 'Ajustes del taller', icon: path.join(__dirname, 'icono.png'), backgroundColor: '#231f1b', roundedCorners: true });
  settingsWin.loadURL(URL + '?menu=1');
  settingsWin.on('closed', () => { settingsWin = null; });
}

function menuTemplate() {
  return [
    { label: 'Ajustes…', click: openSettings },
    { label: 'Grabar un clip (6 s)', click: () => { if (win) win.webContents.send('clip'); } },
    { type: 'separator' },
    { label: 'Siempre arriba', type: 'checkbox', checked: state.top, click: i => { state.top = i.checked; win.setAlwaysOnTop(state.top, 'floating'); save(); } },
    { label: 'Tamaño', submenu: [['Chico', 380], ['Mediano', 560], ['Grande', 820]].map(([l, w]) => ({ label: l, click: () => resizeTo(w) })) },
    { label: 'Volver a la esquina', click: () => { const wa = screen.getPrimaryDisplay().workArea, [w, h] = win.getSize(); win.setPosition(wa.x + wa.width - w - 24, wa.y + wa.height - h - 24); } },
    { label: 'Ocultar / mostrar', click: () => (win.isVisible() ? win.hide() : win.showInactive()) },
    { type: 'separator' },
    { label: 'Cerrar el taller', click: () => app.quit() },
  ];
}
function resizeTo(w) {
  const [cx, cy] = win.getPosition(), [ow, oh] = win.getSize(), [nw, nh] = sizeFor(w);
  // crece/achica dejando fija la esquina de abajo a la derecha (donde suele estar)
  win.setBounds({ x: cx + ow - nw, y: cy + oh - nh, width: nw, height: nh });
  state.w = nw; const [x, y] = win.getPosition(); state.x = x; state.y = y; save();
}

ipcMain.on('drag-start', () => { if (win) drag = win.getPosition(); });
ipcMain.on('drag-move', (e, dx, dy) => { if (win && drag) win.setPosition(Math.round(drag[0] + dx), Math.round(drag[1] + dy)); });
ipcMain.on('drag-end', () => { drag = null; if (win) { const [x, y] = win.getPosition(); state.x = x; state.y = y; save(); } });
ipcMain.on('resize-start', () => { if (win) drag = win.getBounds(); });
ipcMain.on('resize-move', (e, dx) => {
  if (!win || !drag) return;
  const [nw, nh] = sizeFor(drag.width + dx);
  win.setBounds({ x: drag.x, y: drag.y, width: nw, height: nh }); state.w = nw;
});
ipcMain.on('resize-end', () => { drag = null; save(); });
ipcMain.on('zoom', (e, k) => { if (win) resizeTo(win.getSize()[0] * k); });
ipcMain.on('ignore', (e, on) => { if (win) win.setIgnoreMouseEvents(on, { forward: true }); });
ipcMain.on('menu', () => { if (win) Menu.buildFromTemplate(menuTemplate()).popup({ window: win }); });
ipcMain.on('settings', openSettings);

app.whenReady().then(async () => {
  await ensureServer();
  // los clips van a Videos y los resúmenes del día a Imágenes, y se muestra el archivo
  session.defaultSession.on('will-download', (e, item) => {
    const name = item.getFilename();
    if (!/^taller-del-gato_.*\.(mp4|webm|png)$/.test(name)) return;
    item.setSavePath(path.join(app.getPath(name.endsWith('.png') ? 'pictures' : 'videos'), name));
    item.once('done', (ev, st) => { if (st === 'completed') shell.showItemInFolder(item.getSavePath()); });
  });
  createWindow();
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'icono.png')).resize({ width: 16, height: 16 }));
  tray.setToolTip('Taller del gato');
  tray.setContextMenu(Menu.buildFromTemplate(menuTemplate()));
  tray.on('click', () => { if (win) (win.isVisible() ? win.hide() : win.showInactive()); });
});
app.on('window-all-closed', () => app.quit());
