// Bridge between the vv page and the desktop app. Only exposed to vvagents.xyz
// (and the bundled offline page), never to any other site.
const { contextBridge, ipcRenderer } = require('electron');

const ORIGIN = ipcRenderer.sendSync('vv:origin');

if (location.protocol === 'file:') {
  contextBridge.exposeInMainWorld('vvOffline', {
    retry: () => ipcRenderer.send('vv:retry'),
    quit: () => ipcRenderer.send('vv:quit'),
    ignore: (on) => ipcRenderer.send('vv:ignore', !!on),
  });
} else if (location.origin === ORIGIN) {
  contextBridge.exposeInMainWorld('vvDesktop', {
    getToken: () => ipcRenderer.invoke('vv:getToken'),
    setToken: (t) => ipcRenderer.invoke('vv:setToken', String(t)),
    clearToken: () => ipcRenderer.invoke('vv:clearToken'),
    getSettings: () => ipcRenderer.invoke('vv:getSettings'),
    setSetting: (k, v) => ipcRenderer.invoke('vv:setSetting', String(k), v),
    setIgnoreMouse: (on) => ipcRenderer.send('vv:ignore', !!on),
    dragStart: () => ipcRenderer.send('vv:dragStart'),
    dragEnd: () => ipcRenderer.send('vv:dragEnd'),
    openExternal: (url) => ipcRenderer.send('vv:openExternal', String(url)),
    focus: () => ipcRenderer.send('vv:focus'),
    showMenu: () => ipcRenderer.send('vv:showMenu'),
    updateState: (s) => ipcRenderer.send('vv:state', s),
    quit: () => ipcRenderer.send('vv:quit'),
    onCursor: (f) => { ipcRenderer.on('vv:cursor', (_e, p) => f(p)); },
    onMenu: (f) => { ipcRenderer.on('vv:menu', (_e, m) => f(m)); },
  });
}
