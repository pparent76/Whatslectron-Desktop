const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, powerMonitor } = require('electron');
const path = require('path');
const { shell } = require('electron');

const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

let mainWindow = null;
let tray = null;
let isQuitting = false;

let reloadAttempts = 0;
const MAX_RELOAD_ATTEMPTS = 10;

function scheduleReload(delay = 3000) {
  reloadAttempts++;

  setTimeout(() => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.reload();
    }
  }, delay);
}


const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  // Une autre instance est déjà lancée → on quitte
  app.quit();
}

// Active explicitement les événements tactiles
app.commandLine.appendSwitch('touch-events', 'enabled');
app.commandLine.appendSwitch('enable-touch-events');
app.setAppUserModelId('pparent.whatslectron-desktop');
app.setName('whatslectron-desktop');

function createWindow() {
  mainWindow = new BrowserWindow({
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: false,
      nodeIntegration: false,
      sandbox: false,
      notifications: true,
      zoomFactor: 1.36
    },
    icon: path.join(__dirname, 'icons/512x512.png')
  });

  mainWindow.setTitle('WhatsApp'); // titre visible
  mainWindow.loadURL('https://web.whatsapp.com');
  mainWindow.webContents.setUserAgent(USER_AGENT);

  // Chargement en arrière-plan
  mainWindow.once('ready-to-show', () => {
    mainWindow.hide();
  });

  // Empêche la fermeture réelle
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
  
  mainWindow.webContents.on(
  'did-fail-load',
  (event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame) return;
    scheduleReload();
  }
  );
  
  mainWindow.on('focus', () => {
    tray.setImage(path.join(__dirname, 'icons/128x128.png'));
  });
  
  
  
mainWindow.webContents.setWindowOpenHandler(({ url }) => {
  if (!url) {
    return { action: 'deny' };
  }

  try {
    const parsedUrl = new URL(url);

    // Vérifie si c'est un sous-domaine de whatsapp.com
    const isWhatsAppDomain =
      parsedUrl.hostname === 'whatsapp.com' ||
      parsedUrl.hostname.endsWith('.whatsapp.com');

    if (isWhatsAppDomain) {

      // Nouvelle fenêtre avec la MÊME session
      const childWindow = new BrowserWindow({
        width: 1000,
        height: 800,
        webPreferences: {
          session: mainWindow.webContents.session, // partage cookies
          contextIsolation: true,
          nodeIntegration: false
        }
      });
      childWindow.webContents.setUserAgent(USER_AGENT);
      childWindow.loadURL(url);
      childWindow.webContents.setUserAgent(USER_AGENT);
      childWindow.show();
      childWindow.maximize();

      return { action: 'deny' };
    }

    // Sinon → ouvrir en externe
    shell.openExternal(url);

  } catch (err) {
    console.error('URL invalide:', url);
  }

  return { action: 'deny' };
});
  



}

function createTray() {
  tray = new Tray(path.join(__dirname, 'icons/128x128.png'));
  tray.setToolTip('WhatsApp Web');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Ouvrir',
      click: () => {
        mainWindow.show();
        mainWindow.maximize();
        mainWindow.focus();
        tray.setImage(path.join(__dirname, 'icons/128x128.png'));
      }
    },
    {
      label: 'Quitter',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setContextMenu(contextMenu);

  tray.on('click', () => {
          tray.setImage(path.join(__dirname, 'icons/128x128.png'));
    if (mainWindow.isVisible()) {
      if ( mainWindow.isFocused() )
      {
      mainWindow.hide();
      }
      else
      {
      mainWindow.hide();
      mainWindow.show();
      mainWindow.focus();
      mainWindow.maximize();
      }
    } else {
      
      mainWindow.show();
      mainWindow.maximize();
      mainWindow.focus();
    }
  });
}

app.whenReady().then(() => {
  createWindow();
  createTray();
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', (event) => {
  event.preventDefault();
});

app.on('second-instance', (event, commandLine, workingDirectory) => {
    // Si l'utilisateur tente de relancer l'app,
    // on remet la fenêtre existante au premier plan
    if (mainWindow) {
      mainWindow.show();
      mainWindow.restore();
      mainWindow.maximize();
      mainWindow.focus();
    }
  });
  
ipcMain.on('notification-received', (event, data) => {
   if (!mainWindow.isFocused()) {
      tray.setImage(path.join(__dirname, 'icons/128x128-dot.png'));
   }
});

powerMonitor.on("resume", () => {
    console.log("PC sorti de veille");
    mainWindow.webContents.reload(); 
});
