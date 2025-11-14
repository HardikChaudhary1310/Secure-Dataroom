const { app, BrowserWindow } = require('electron');
const path = require('path');

app.whenReady().then(() => {
    const win = new BrowserWindow({
        width: 1400,
        height: 900,
        webPreferences: { contextIsolation: true },
    });

    win.loadURL('http://localhost:3000');
    win.setContentProtection(true);

    win.removeMenu();
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});
