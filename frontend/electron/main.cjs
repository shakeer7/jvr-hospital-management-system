const { app, BrowserWindow, Menu, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const { spawn } = require('child_process');

let mainWindow = null;
let backendProcess = null;
let isQuitting = false;

// Path to persistent user configuration
const userDataPath = app.getPath('userData');
const configFilePath = path.join(userDataPath, 'jvr_desktop_config.json');
const databaseDir = path.join(userDataPath, 'hospital_data');

if (!fs.existsSync(databaseDir)) {
  fs.mkdirSync(databaseDir, { recursive: true });
}

// Load or initialize desktop configuration
function loadConfig() {
  const defaultConfig = {
    mode: 'standalone', // 'standalone' (starts local backend) or 'client' (connects to LAN server)
    standalonePort: 8000,
    serverUrl: 'http://127.0.0.1:8000',
    clientServerUrl: 'http://192.168.1.100:8000'
  };

  try {
    if (fs.existsSync(configFilePath)) {
      const data = fs.readFileSync(configFilePath, 'utf8');
      return { ...defaultConfig, ...JSON.parse(data) };
    }
  } catch (err) {
    console.error('Failed to read config, using defaults', err);
  }
  return defaultConfig;
}

function saveConfig(config) {
  try {
    fs.writeFileSync(configFilePath, JSON.stringify(config, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to save config', err);
  }
}

let currentConfig = loadConfig();

// Check if backend port is responding
function checkBackendHealth(url, timeoutMs = 2000) {
  return new Promise((resolve) => {
    try {
      const healthUrl = `${url.replace(/\/+$/, '')}/api/health`;
      const req = http.get(healthUrl, { timeout: timeoutMs }, (res) => {
        if (res.statusCode === 200) {
          resolve(true);
        } else {
          resolve(false);
        }
      });
      req.on('error', () => resolve(false));
      req.on('timeout', () => {
        req.destroy();
        resolve(false);
      });
    } catch {
      resolve(false);
    }
  });
}

// Poll until backend is healthy
async function waitForBackend(url, maxAttempts = 40) {
  for (let i = 0; i < maxAttempts; i++) {
    const isHealthy = await checkBackendHealth(url);
    if (isHealthy) return true;
    await new Promise((r) => setTimeout(r, 600));
  }
  return false;
}

// Start packaged or local Python backend
function startStandaloneBackend(port) {
  const isPackaged = app.isPackaged;
  let backendExecutablePath;

  if (isPackaged) {
    // Production packaged executable in resources
    backendExecutablePath = path.join(process.resourcesPath, 'jvr-backend.exe');
  } else {
    // Development mode
    backendExecutablePath = path.join(__dirname, '..', '..', 'backend', 'dist', 'jvr-backend.exe');
  }

  const env = {
    ...process.env,
    PORT: String(port),
    HOST: '0.0.0.0', // Listen on all network interfaces for LAN sharing
    JVR_DATA_DIR: databaseDir,
  };

  if (fs.existsSync(backendExecutablePath)) {
    console.log(`Launching JVR Hospital backend binary: ${backendExecutablePath}`);
    backendProcess = spawn(backendExecutablePath, [], {
      env,
      stdio: 'pipe',
      detached: false
    });

    backendProcess.stdout?.on('data', (d) => console.log(`[Backend] ${d}`));
    backendProcess.stderr?.on('data', (d) => console.error(`[Backend ERR] ${d}`));
    backendProcess.on('exit', (code) => console.log(`Backend exited with code: ${code}`));
  } else {
    console.log('No standalone binary found; attempting python run_server.py fallback');
    backendProcess = spawn('python', ['backend/run_server.py'], {
      cwd: path.join(__dirname, '..', '..'),
      env,
      stdio: 'pipe'
    });
  }
}

// Resolve the path to the bundled React index.html
function getFrontendIndexPath() {
  if (app.isPackaged) {
    // In packaged app: resources/frontend_dist/index.html
    return path.join(process.resourcesPath, 'frontend_dist', 'index.html');
  } else {
    // Development: ../dist/index.html (relative to electron/)
    return path.join(__dirname, '..', 'dist', 'index.html');
  }
}

// Create the main window
async function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 850,
    minWidth: 1024,
    minHeight: 700,
    title: 'JVR Hospital Management System',
    icon: path.join(__dirname, '..', 'public', 'favicon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  setupAppMenu();

  const isStandalone = currentConfig.mode === 'standalone';
  const port = currentConfig.standalonePort || 8000;
  const backendUrl = `http://127.0.0.1:${port}`;

  if (isStandalone) {
    // Show a loading splash while backend starts
    const alreadyRunning = await checkBackendHealth(backendUrl, 1000);
    if (!alreadyRunning) {
      mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
        <html>
          <body style="font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; background: #042f2e; color: white; margin: 0;">
            <div style="font-size: 2rem; font-weight: 800; color: #14b8a6; margin-bottom: 0.5rem;">JVR HOSPITAL</div>
            <div style="font-size: 1rem; color: #99f6e4; margin-bottom: 1.5rem;">Hospital Management System</div>
            <div style="font-size: 0.9rem; color: #ccfbf1;">Initializing Hospital Database &amp; Starting Local Backend Services...</div>
            <div style="margin-top: 1.5rem; width: 40px; height: 40px; border: 4px solid #14b8a6; border-top-color: transparent; border-radius: 50%; animation: spin 1s linear infinite;"></div>
            <style>@keyframes spin { 100% { transform: rotate(360deg); } }</style>
          </body>
        </html>
      `)}`);

      startStandaloneBackend(port);
      const ready = await waitForBackend(backendUrl, 40);
      if (!ready) {
        dialog.showErrorBox(
          'Backend Launch Timeout',
          `Could not connect to JVR Hospital backend at ${backendUrl}.\n\nPlease ensure port ${port} is not blocked by firewall.`
        );
      }
    }

    // ✅ KEY FIX: Load React UI directly from disk (file://), NOT from http://127.0.0.1:8000
    // This bypasses the backend entirely for the UI — backend only serves /api/* endpoints.
    const indexPath = getFrontendIndexPath();
    if (fs.existsSync(indexPath)) {
      console.log(`Loading frontend from disk: ${indexPath}`);
      mainWindow.loadFile(indexPath);
    } else {
      // Fallback: try loading from backend (legacy behavior)
      console.warn(`Frontend index.html not found at: ${indexPath}, falling back to backend URL`);
      mainWindow.loadURL(`${backendUrl}/`);
    }
  } else {
    // Client mode: connect to central LAN server
    // In client mode, we load the URL from the LAN server (which serves React)
    const clientUrl = currentConfig.clientServerUrl || 'http://192.168.1.100:8000';
    console.log(`Client mode: connecting to ${clientUrl}`);
    mainWindow.loadURL(clientUrl);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function setupAppMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Print Page / Slip',
          accelerator: 'CmdOrCtrl+P',
          click: () => {
            if (mainWindow) mainWindow.webContents.print();
          }
        },
        { type: 'separator' },
        {
          label: 'Exit',
          accelerator: 'CmdOrCtrl+Q',
          click: () => {
            app.quit();
          }
        }
      ]
    },
    {
      label: 'Hospital Server',
      submenu: [
        {
          label: 'Server Connection Settings',
          click: () => {
            promptServerSettings();
          }
        },
        {
          label: 'Open Central Hospital Database Folder',
          click: () => {
            shell.openPath(databaseDir);
          }
        },
        { type: 'separator' },
        {
          label: 'Reload Application',
          accelerator: 'F5',
          click: () => {
            if (mainWindow) mainWindow.reload();
          }
        }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About JVR Hospital HMS',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'JVR Hospital Management System',
              message: 'JVR Hospital Management System v1.0.0',
              detail: 'Enterprise On-Premise Hospital Information System.\nData directory: ' + databaseDir
            });
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

function promptServerSettings() {
  const options = ['Standalone Mode (Run local server on this PC)', 'Client Mode (Connect to LAN Server IP)', 'Cancel'];
  dialog.showMessageBox(mainWindow, {
    type: 'question',
    buttons: options,
    defaultId: currentConfig.mode === 'standalone' ? 0 : 1,
    title: 'Hospital Server Connection Settings',
    message: 'Configure how this workstation connects to JVR Hospital',
    detail: `Current Mode: ${currentConfig.mode.toUpperCase()}\nLocal DB Path: ${databaseDir}\n\nSelect a mode:`
  }).then((res) => {
    if (res.response === 0) {
      currentConfig.mode = 'standalone';
      saveConfig(currentConfig);
      dialog.showMessageBox(mainWindow, {
        type: 'info',
        message: 'Standalone mode selected. The application will restart and launch local server.',
        buttons: ['OK']
      }).then(() => {
        app.relaunch();
        app.exit(0);
      });
    } else if (res.response === 1) {
      dialog.showMessageBoxSync(mainWindow, {
        type: 'info',
        title: 'LAN Client Mode',
        message: 'LAN Client Mode Active',
        detail: `Connecting to: ${currentConfig.clientServerUrl}\nTo modify this URL, edit:\n${configFilePath}`
      });
      currentConfig.mode = 'client';
      saveConfig(currentConfig);
    }
  });
}

// IPC Handlers
ipcMain.handle('get-desktop-config', () => currentConfig);
ipcMain.handle('save-desktop-config', (event, config) => {
  currentConfig = { ...currentConfig, ...config };
  saveConfig(currentConfig);
  return true;
});

// Clean up child process upon exit
app.on('before-quit', () => {
  isQuitting = true;
  if (backendProcess) {
    try {
      console.log('Terminating background backend process...');
      backendProcess.kill('SIGINT');
      if (process.platform === 'win32') {
        spawn('taskkill', ['/pid', backendProcess.pid, '/f', '/t']);
      }
    } catch (e) {
      console.error('Failed to kill backend process', e);
    }
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.whenReady().then(createMainWindow);
