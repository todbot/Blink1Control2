'use strict';

// Runs a copy of the app with its own settings, and controls its GUI.
// See test-remote-control.md for how this works.

const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const appDir = path.join(__dirname, '..', 'app');
const TIMEOUT_MILLIS = 10000;

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// call func until it returns something truthy
async function waitFor(what, func) {
    const end = Date.now() + TIMEOUT_MILLIS;
    while (Date.now() < end) {
        const val = await func();
        if (val) { return val; }
        await sleep(50);
    }
    throw new Error('timed out waiting for ' + what);
}

// testFile: what file dialogs pick
async function startApp(testFile) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b1c2-gui-'));
    const configFile = path.join(dir, 'blink1control2-config.json');
    const config = JSON.parse(fs.readFileSync(path.join(appDir, 'blink1control2-config-defaults.json')));
    config.startup.startMinimized = true;   // window stays hidden
    config.startup.hideDockIcon = true;
    config.eventServices.iftttService.enabled = false;
    config.eventRules = [{ type: 'ifttt', name: 'unplugged', enabled: false, actionType: 'play-pattern',
        patternId: 'policecar', blink1Id: 'CCCC3333' }];
    fs.writeFileSync(configFile, JSON.stringify(config, null, 2));

    const args = [
        '--remote-debugging-port=0',    // 0 = any free port
        '--user-data-dir=' + dir,
        '--use-mock-keychain', '--password-store=basic', // don't use real keychain
        '-r', path.join(__dirname, 'gui-main.js'),
        appDir,
    ];
    if (process.platform === 'linux') { args.unshift('--no-sandbox'); }
    const env = { ...process.env, NODE_ENV: 'production', GUI_TEST_FILE: testFile };
    delete env.ELECTRON_RUN_AS_NODE; // VSCode sets this
    const child = spawn(require('electron'), args, { env });
    const exited = new Promise(r => child.on('exit', r));
    const killChild = () => child.kill('SIGKILL');
    process.on('exit', killChild);

    const errors = [];  // uncaught errors in GUI or main process
    let output = '';
    for (const stream of [child.stdout, child.stderr]) {
        stream.on('data', (data) => {
            output += data;
            if (/UNCAUGHT/.test(data)) { errors.push('main process: ' + data); }
        });
    }

    let ws;
    const stop = async () => {
        if (ws) { ws.close(); }
        child.kill();
        await Promise.race([exited, sleep(5000)]);
        killChild();
        process.off('exit', killChild);
        fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
    };

    try {
        const port = await waitFor('app to start', () => (output.match(/DevTools listening on ws:\/\/[^:]+:(\d+)/) || [])[1]);
        const page = await waitFor('app window', async () => {
            const pages = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
            return pages.find(p => p.url.includes('index-')); // main window, not About
        });
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
    } catch (e) {
        await stop();
        throw new Error(e.message + '\n' + output);
    }

    let lastId = 0;
    const pending = {};
    ws.onmessage = (msg) => {
        const d = JSON.parse(msg.data);
        if (d.id) { pending[d.id](d); delete pending[d.id]; }
        else if (d.method === 'Runtime.exceptionThrown') {
            const details = d.params.exceptionDetails;
            errors.push('GUI: ' + ((details.exception && details.exception.description) || details.text));
        }
    };
    const send = (method, params) => new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('timed out: ' + method)), TIMEOUT_MILLIS);
        pending[++lastId] = (d) => {
            clearTimeout(timer);
            d.error ? reject(new Error(method + ': ' + d.error.message)) : resolve(d.result);
        };
        ws.send(JSON.stringify({ id: lastId, method, params }));
    });

    // run JS in the app's window, get its result
    const js = async (expression) => {
        const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
        if (r.exceptionDetails) { throw new Error(r.exceptionDetails.exception.description + '\nin: ' + expression); }
        return r.result.value;
    };

    // In the following, 'el' is a string of JS that finds an element

    // wait until it's there, not moving, and not covered by something. Returns its center
    const position = async (el) => {
        let last = '';
        return waitFor(el, async () => {
            const pos = await js(`(() => {
                const e = ${el};
                if (!e) { return null; }
                e.scrollIntoView({ block: 'nearest' });
                const r = e.getBoundingClientRect();
                const x = r.x + r.width / 2, y = r.y + r.height / 2;
                const top = document.elementFromPoint(x, y);
                return (top && (e.contains(top) || top.contains(e))) ? { x, y } : null;
            })()`);
            const settled = pos && JSON.stringify(pos) === last;
            last = JSON.stringify(pos);
            return settled && pos;
        });
    };
    const mouse = async (el, clicks) => {
        const pos = await position(el);
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...pos });
        for (let clickCount = 1; clickCount <= clicks; clickCount++) {
            await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount, ...pos });
            await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount, ...pos });
        }
    };

    await send('Runtime.enable');
    await send('Emulation.setFocusEmulationEnabled', { enabled: true }); // so keys work when window is hidden

    const app = {
        errors, js, stop,
        config: () => JSON.parse(fs.readFileSync(configFile)),
        output: () => output,

        waitFor: (what, expression) => waitFor(what, () => js(expression)),
        hover: (el) => mouse(el, 0),
        click: (el) => mouse(el, 1),
        doubleClick: (el) => mouse(el, 2),
        // replace what's in a text box
        fill: async (el, text) => {
            await mouse(el, 1);
            await js(`${el}.select()`);
            await send('Input.insertText', { text: String(text) });
        },
        // native dropdowns can't be clicked, so do what picking an option does
        select: async (el, value) => {
            await js(`(() => { const e = ${el};
                Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(e, ${JSON.stringify(value)});
                e.dispatchEvent(new Event('change', { bubbles: true })); })()`);
        },
        key: async (key) => {
            const windowsVirtualKeyCode = { Backspace: 8, Tab: 9, Escape: 27, Delete: 46 }[key];
            await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code: key, windowsVirtualKeyCode });
            await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode });
        },
        screenshot: async (file) => {
            const r = await send('Page.captureScreenshot', { format: 'png' });
            fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
        },
    };
    return app;
}

module.exports = { startApp, waitFor };
