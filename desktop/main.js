const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  globalShortcut,
  session,
  nativeImage,
} = require("electron");
const path = require("path");

// Point this to your live Vercel URL (or https:///ultron-murex-omega.vercel.app for local dev)
const ULTRON_URL = process.env.ULTRON_URL || "https://ultron-murex-omega.vercel.app";

let mainWindow = null;
let tray = null;
let isQuitting = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 480,
    height: 820,
    minWidth: 380,
    minHeight: 640,
    backgroundColor: "#030408",
    title: "ULTRON — Neural OS",
    icon: path.join(__dirname, "../public/icon-512.png"),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false, // Keep wake-word listener active in background
    },
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadURL(ULTRON_URL);

  // Minimize to tray instead of quitting so Ultron stays running in background
  mainWindow.on("close", (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  const iconPath = path.join(__dirname, "../public/icon-192.png");
  const trayIcon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  tray = new Tray(trayIcon);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: "Open ULTRON",
      click: () => {
        mainWindow?.show();
        mainWindow?.focus();
      },
    },
    {
      label: "Hide to Background",
      click: () => mainWindow?.hide(),
    },
    { type: "separator" },
    {
      label: "Quit ULTRON",
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setToolTip("ULTRON — Always On (Ctrl+Shift+U)");
  tray.setContextMenu(contextMenu);
  tray.on("click", () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

app.whenReady().then(() => {
  // Auto-grant microphone permission for Ultron voice & wake-word
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    if (permission === "media" || permission === "microphone") {
      callback(true);
    } else {
      callback(false);
    }
  });

  createWindow();
  createTray();

  // Global hotkey to summon/hide ULTRON from anywhere on desktop
  globalShortcut.register("CommandOrControl+Shift+U", () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible() && mainWindow.isFocused()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });
});

app.on("before-quit", () => {
  isQuitting = true;
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
});
