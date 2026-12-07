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

// no real blink(1)s, so they don't light up
const load = Module._load;
Module._load = function(request) {
    if (request === 'node-blink1') { return { devices: () => [] }; }
    return load.apply(this, arguments);
};

// don't change the computer's settings, take over its shortcut keys, or open its browser
app.setLoginItemSettings = () => {};
globalShortcut.register = () => true;
shell.openExternal = async () => {};

// no Dock icon or stealing focus
if (process.platform === 'darwin') { app.setActivationPolicy('accessory'); }
