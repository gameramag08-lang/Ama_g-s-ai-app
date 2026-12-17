const {app, BrowserWindow, session, shell} = require('electron');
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

  // Allow Firebase / Google Sign-In popups in-app; open external docs in default browser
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
    if (url.startsWith('https://')) {
      shell.openExternal(url).catch(() => {});
    }
    return {action: 'deny'};
  });

  const targetUrl = process.env.AMA_G_APP_URL || DEFAULT_APP_URL;

  win.webContents.on('did-fail-load', (_event, errorCode, _errorDesc, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    const retryPage = `
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>AMA_G AI — Connection Needed</title>
          <style>
            body { margin: 0; font-family: system-ui, sans-serif; background: #050507; color: #f4f4f5; display: flex; align-items: center; justify-content: center; height: 100vh; }
            .card { max-width: 420px; padding: 32px; border-radius: 20px; background: #0d0f14; border: 1px solid #27272a; text-align: center; }
            h1 { font-size: 20px; margin: 0 0 10px; }
            p { font-size: 14px; color: #a1a1aa; line-height: 1.5; margin: 0 0 22px; }
            button { cursor: pointer; border: 0; border-radius: 12px; padding: 12px 22px; font-weight: 600; background: linear-gradient(135deg, #f4f4f5, #a1a1aa); color: #09090b; }
          </style>
        </head>
        <body>
          <div class="card">
            <h1>Connect to Load AMA_G AI</h1>
            <p>Unable to reach ${validatedURL || targetUrl}. Please check your internet connection and try again.</p>
            <button onclick="window.location.href='${targetUrl}'">Retry Connection</button>
          </div>
        </body>
      </html>`;
    win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(retryPage)}`);
  });

  win.loadURL(targetUrl);
}

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    const allowed = ['media', 'clipboard-read', 'clipboard-sanitized-write'];
    callback(allowed.includes(permission));
  });
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
