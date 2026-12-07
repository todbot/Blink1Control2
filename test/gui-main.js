'use strict';

// Loaded into the app's main process by gui-app.js, before the app itself.
// Keeps the tests from bothering whoever is using the computer.

const { app, dialog, globalShortcut, shell } = require('electron');
const Module = require('module');

// Print errors so gui-app.js sees them, instead of Electron's error popups
process.on('uncaughtException', (err) => console.error('UNCAUGHT', err.stack));
process.on('unhandledRejection', (err) => console.error('UNCAUGHT', (err && err.stack) || err));
dialog.showErrorBox = (title, text) => console.error('UNCAUGHT', title, text);

// file dialogs pick this file right away
dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [process.env.GUI_TEST_FILE] });
dialog.showSaveDialog = async () => ({ canceled: false, filePath: process.env.GUI_TEST_FILE });

// pretend blink(1)s, so real ones don't light up
class FakeBlink1 {
    static devices() { return ['aaaa1111', 'bbbb2222']; }
    fadeToRGB() {}
    close() {}
}
const load = Module._load;
Module._load = function(request) {
    return (request === 'node-blink1') ? FakeBlink1 : load.apply(this, arguments);
};

// don't change the computer's settings, take over its shortcut keys, or open its browser
app.setLoginItemSettings = () => {};
globalShortcut.register = () => true;
shell.openExternal = async (url) => console.log('OPENED', url);

// Windows is very slow at clicking on hidden windows, so show it but make it invisible
if (process.platform === 'win32') {
    app.on('browser-window-created', (event, win) => {
        win.setOpacity(0);
        win.setSkipTaskbar(true);
        win.showInactive();
    });
}

// Linux gets stuck clicking on hidden windows without this
if (process.platform === 'linux') { app.commandLine.appendSwitch('disable-frame-rate-limit'); }

// no Dock icon or stealing focus
if (process.platform === 'darwin') { app.setActivationPolicy('accessory'); }
