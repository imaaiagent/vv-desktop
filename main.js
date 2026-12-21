// vv desktop — puts your vv agent on your desktop in a transparent, always-on-top window.
// The character page itself is served by vvagents.xyz (/desktop/app), so it updates with the site.
const { app, BrowserWindow, Tray, Menu, ipcMain, screen, shell, safeStorage, nativeImage, Notification, session } = require('electron');
const path = require('path');
const fs = require('fs');

const BASE = (process.env.VV_URL || 'https://vvagents.xyz').replace(/\/+$/, '');
const ORIGIN = new URL(BASE).origin;
const APP_URL = BASE + '/desktop/app';

const SIZES = { s: { w: 260, h: 430, label: 'Small' }, m: { w: 340, h: 560, label: 'Medium' }, l: { w: 440, h: 720, label: 'Large' } };

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
app.setAppUserModelId('xyz.vvagents.desktop');

// ── settings (userData/settings.json) ──
const SETTINGS_FILE = () => path.join(app.getPath('userData'), 'settings.json');
let settings = { size: 'm', agentId: null, muted: false, onTop: true, x: null, y: null, token: null };
function loadSettings() {
  try { settings = { ...settings, ...JSON.parse(fs.readFileSync(SETTINGS_FILE(), 'utf8')) }; } catch (e) {}
  if (!SIZES[settings.size]) settings.size = 'm';
}
let saveTimer = null;
function saveSettings() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { fs.mkdirSync(path.dirname(SETTINGS_FILE()), { recursive: true }); fs.writeFileSync(SETTINGS_FILE(), JSON.stringify(settings, null, 2)); } catch (e) { console.error('settings', e); }
  }, 300);
}
function readToken() {
  if (!settings.token) return null;
  try {
    if (settings.token.startsWith('enc:')) return safeStorage.decryptString(Buffer.from(settings.token.slice(4), 'base64'));
    if (settings.token.startsWith('raw:')) return settings.token.slice(4);
  } catch (e) {}
  return null;
}
function writeToken(t) {
  if (!t) settings.token = null;
  else if (safeStorage.isEncryptionAvailable()) settings.token = 'enc:' + safeStorage.encryptString(t).toString('base64');
  else settings.token = 'raw:' + t;
  saveSettings();
}

// ── window ──
let win = null, tray = null, quitting = false;
let state = { signedIn: false, agents: [], agentId: null, muted: false };

function defaultPosition(size) {
  const wa = screen.getPrimaryDisplay().workArea;
  return { x: wa.x + wa.width - size.w - 24, y: wa.y + wa.height - size.h };
}
function onScreen(x, y, w, h) {
  return screen.getAllDisplays().some(d => {
    const a = d.workArea;
    return x + w * 0.5 > a.x && x + w * 0.5 < a.x + a.width && y + h * 0.3 > a.y && y + h * 0.3 < a.y + a.height;
  });
}
function clampToScreen() {
  if (!win) return;
  const b = win.getBounds();
  if (onScreen(b.x, b.y, b.width, b.height)) return;
  const p = defaultPosition({ w: b.width, h: b.height });
  win.setPosition(p.x, p.y);
  settings.x = p.x; settings.y = p.y; saveSettings();
}

function createWindow() {
  const size = SIZES[settings.size];
  let { x, y } = settings;
  if (x == null || y == null || !onScreen(x, y, size.w, size.h)) ({ x, y } = defaultPosition(size));

  win = new BrowserWindow({
    x, y, width: size.w, height: size.h,
    transparent: true, frame: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false,
    hasShadow: false, skipTaskbar: true, alwaysOnTop: settings.onTop, show: false,
    backgroundColor: '#00000000', title: 'vv',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, sandbox: true, nodeIntegration: false,
      backgroundThrottling: false, spellcheck: false,
    },
  });
  if (settings.onTop) win.setAlwaysOnTop(true, 'floating');
  win.setIgnoreMouseEvents(true, { forward: true });

  win.loadURL(APP_URL);
  win.once('ready-to-show', () => win.showInactive());

  // Stay on vvagents.xyz; anything else opens in the normal browser.
  win.webContents.on('will-navigate', (e, url) => {
    if (!sameOrigin(url)) { e.preventDefault(); openExternal(url); }
  });
  win.webContents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' }; });
  win.webContents.on('did-fail-load', (e, code, desc, url, isMain) => {
    if (isMain && code !== -3) win.loadFile(path.join(__dirname, 'offline.html'));
  });
  win.webContents.on('render-process-gone', () => { if (!quitting) setTimeout(() => win && win.loadURL(APP_URL), 1500); });
  win.on('closed', () => { win = null; });
  win.on('close', e => { if (!quitting) { e.preventDefault(); win.hide(); } });
}

function sameOrigin(url) { try { return new URL(url).origin === ORIGIN; } catch (e) { return false; } }
function openExternal(url) {
  try { const u = new URL(url); if (u.protocol === 'https:' || (u.protocol === 'http:' && sameOrigin(url))) shell.openExternal(u.href); } catch (e) {}
}

// Feed the global cursor to the page so her eyes can follow it.
let lastCursor = '';
setInterval(() => {
  if (!win || !win.isVisible()) return;
  const p = screen.getCursorScreenPoint(), b = win.getBounds();
  const key = (p.x - b.x) + ',' + (p.y - b.y);
  if (key === lastCursor) return;
  lastCursor = key;
  win.webContents.send('vv:cursor', { x: p.x - b.x, y: p.y - b.y });
}, 50);

// ── dragging the character ──
let dragTimer = null;
function dragStart() {
  if (!win) return;
  const p = screen.getCursorScreenPoint(), b = win.getBounds();
  const off = { x: p.x - b.x, y: p.y - b.y };
  clearInterval(dragTimer);
  dragTimer = setInterval(() => {
    if (!win) return clearInterval(dragTimer);
    const c = screen.getCursorScreenPoint();
    win.setPosition(Math.round(c.x - off.x), Math.round(c.y - off.y));
  }, 12);
}
function dragEnd() {
  clearInterval(dragTimer); dragTimer = null;
  if (!win) return;
  clampToScreen();
  const b = win.getBounds();
  settings.x = b.x; settings.y = b.y; saveSettings();
}

function setSize(key) {
  if (!SIZES[key] || !win) return;
  const old = win.getBounds(), s = SIZES[key];
  // keep her feet where they were
  const x = Math.round(old.x + old.width / 2 - s.w / 2), y = old.y + old.height - s.h;
  win.setBounds({ x, y, width: s.w, height: s.h });
  settings.size = key; settings.x = x; settings.y = y; saveSettings();
  clampToScreen();
  send('resized');
  buildMenus();
}

function send(action, extra) { if (win) win.webContents.send('vv:menu', { action, ...extra }); }
function showWindow() { if (!win) createWindow(); else { win.showInactive(); clampToScreen(); } buildMenus(); }
function toggleWindow() { if (win && win.isVisible()) win.hide(); else showWindow(); buildMenus(); }

// ── tray + right-click menu ──
function menuTemplate() {
  const current = state.agents.find(a => String(a.id) === String(state.agentId));
  const visible = !!(win && win.isVisible());
  const t = [
    { label: current ? current.name : 'vv', enabled: false },
    { type: 'separator' },
  ];
  if (state.signedIn && current) t.push({ label: 'Talk to ' + current.name, click: () => { showWindow(); send('talk'); } });
  if (state.signedIn && state.agents.length) {
    t.push({ label: 'Agent', submenu: [
      ...state.agents.map(a => ({ label: a.name, type: 'radio', checked: String(a.id) === String(state.agentId), click: () => { showWindow(); send('agent', { id: a.id }); } })),
      { type: 'separator' },
      { label: 'Refresh list', click: () => send('refresh') },
    ] });
  }
  t.push(
    { label: 'Size', submenu: Object.entries(SIZES).map(([k, s]) => ({ label: s.label, type: 'radio', checked: settings.size === k, click: () => setSize(k) })) },
    { label: 'Voice', type: 'checkbox', checked: !state.muted, click: () => send('mute') },
    { label: 'Always on top', type: 'checkbox', checked: settings.onTop, click: (i) => { settings.onTop = i.checked; saveSettings(); if (win) win.setAlwaysOnTop(settings.onTop, 'floating'); } },
  );
  if (process.platform === 'win32' || process.platform === 'darwin') {
    t.push({ label: 'Start with Windows', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: (i) => app.setLoginItemSettings({ openAtLogin: i.checked }) });
  }
  t.push({ type: 'separator' });
  t.push({ label: visible ? 'Hide' : 'Show', click: toggleWindow });
  if (state.signedIn && current) t.push({ label: 'Clear conversation', click: () => send('clear') });
  t.push({ label: 'Open vvagents.xyz', click: () => openExternal(BASE + '/') });
  if (updateAvailable) t.push({ label: 'Update available: get the new version', click: () => openExternal(BASE + '/desktop') });
  if (state.signedIn) t.push({ label: 'Sign out', click: () => send('signout') });
  t.push({ type: 'separator' }, { label: 'vv ' + app.getVersion(), enabled: false }, { label: 'Quit vv', click: () => { quitting = true; app.quit(); } });
  return t;
}
function buildMenus() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate(menuTemplate()));
  const current = state.agents.find(a => String(a.id) === String(state.agentId));
  tray.setToolTip(current ? 'vv · ' + current.name : 'vv');
}
function createTray() {
  const img = nativeImage.createFromPath(path.join(__dirname, 'build', process.platform === 'win32' ? 'tray.png' : 'tray.png'));
  tray = new Tray(img.isEmpty() ? nativeImage.createEmpty() : img);
  tray.on('click', toggleWindow);
  buildMenus();
}

// ── IPC from the page (only from our own origin) ──
function fromUs(e) { try { return sameOrigin(e.senderFrame.url) || e.senderFrame.url.startsWith('file:'); } catch (err) { return false; } }
function strictlyUs(e) { try { return sameOrigin(e.senderFrame.url); } catch (err) { return false; } }
ipcMain.on('vv:origin', e => { e.returnValue = ORIGIN; });
ipcMain.handle('vv:getToken', e => strictlyUs(e) ? readToken() : null);
ipcMain.handle('vv:setToken', (e, t) => { if (strictlyUs(e) && typeof t === 'string' && t.startsWith('vvd.') && t.length < 1000) writeToken(t); });
ipcMain.handle('vv:clearToken', e => { if (strictlyUs(e)) { writeToken(null); settings.agentId = null; saveSettings(); } });
ipcMain.handle('vv:getSettings', e => strictlyUs(e) ? { size: settings.size, agentId: settings.agentId, muted: settings.muted } : {});
ipcMain.handle('vv:setSetting', (e, k, v) => {
  if (!strictlyUs(e)) return;
  if (k === 'agentId' && (v === null || /^[A-Za-z0-9-]{1,64}$/.test(String(v)))) settings.agentId = v;
  if (k === 'muted') settings.muted = !!v;
  saveSettings();
});
ipcMain.on('vv:ignore', (e, ignore) => { if (fromUs(e) && win) win.setIgnoreMouseEvents(!!ignore, { forward: true }); });
ipcMain.on('vv:dragStart', e => { if (strictlyUs(e)) dragStart(); });
ipcMain.on('vv:dragEnd', e => { if (strictlyUs(e)) dragEnd(); });
ipcMain.on('vv:openExternal', (e, url) => { if (fromUs(e) && typeof url === 'string') openExternal(url); });
ipcMain.on('vv:focus', e => { if (strictlyUs(e) && win) win.focus(); });
ipcMain.on('vv:showMenu', e => { if (strictlyUs(e) && win) Menu.buildFromTemplate(menuTemplate()).popup({ window: win }); });
ipcMain.on('vv:state', (e, s) => {
  if (!strictlyUs(e) || !s || typeof s !== 'object') return;
  if ('signedIn' in s) state.signedIn = !!s.signedIn;
  if (Array.isArray(s.agents)) state.agents = s.agents.slice(0, 50).map(a => ({ id: String(a.id).slice(0, 64), name: String(a.name || 'Agent').slice(0, 40) }));
  if ('agentId' in s) state.agentId = s.agentId == null ? null : String(s.agentId);
  if ('muted' in s) state.muted = !!s.muted;
  buildMenus();
});
ipcMain.on('vv:retry', e => { if (fromUs(e) && win) win.loadURL(APP_URL); });
ipcMain.on('vv:quit', e => { if (fromUs(e)) { quitting = true; app.quit(); } });

// ── update check: compare with the version the site advertises ──
let updateAvailable = false;
async function checkUpdate() {
  try {
    const r = await fetch(BASE + '/config'); const cfg = await r.json();
    const latest = cfg?.desktop?.version;
    if (latest && newer(latest, app.getVersion())) {
      updateAvailable = true; buildMenus();
      if (Notification.isSupported()) {
        const n = new Notification({ title: 'vv update available', body: 'Version ' + latest + ' is ready. Click to download.' });
        n.on('click', () => openExternal(BASE + '/desktop')); n.show();
      }
    }
  } catch (e) {}
}
function newer(a, b) {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) > (pb[i] || 0)) return true; if ((pa[i] || 0) < (pb[i] || 0)) return false; }
  return false;
}

app.on('second-instance', () => { showWindow(); });
app.on('window-all-closed', e => { /* keep running in the tray */ });
app.on('before-quit', () => { quitting = true; });
app.whenReady().then(() => {
  loadSettings();
  // The page never needs the microphone, camera, clipboard, location or anything else: deny every permission.
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  createWindow();
  createTray();
  screen.on('display-removed', clampToScreen);
  screen.on('display-metrics-changed', clampToScreen);
  setTimeout(checkUpdate, 8000);
});
