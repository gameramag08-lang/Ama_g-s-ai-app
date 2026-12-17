const {app, BrowserWindow, session} = require('electron');
const path = require('path');

const DEFAULT_APP_URL =
  'https://ais-pre-bm5mbxcrdgiygzqyt6bgno-450294612609.europe-west3.run.app';

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 960,
    minHeight: 680,
    title: 'AMA_G AI',
    backgroundColor: '#050507',
    icon: path.join(__dirname, '..', 'public', 'pwa-512x512.png'),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Allow Firebase / Google Sign-In popup windows inside the Windows desktop app
  win.webContents.setWindowOpenHandler(({url}) => {
    if (
      url.startsWith('https://accounts.google.com') ||
      url.includes('firebaseapp.com/__/auth')
    ) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          autoHideMenuBar: true,
          backgroundColor: '#050507',
        },
      };
    }
    return {action: 'deny'};
  });

  const targetUrl = process.env.AMA_G_APP_URL || DEFAULT_APP_URL;
  win.loadURL(targetUrl);
}

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(permission === 'media');
  });
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
