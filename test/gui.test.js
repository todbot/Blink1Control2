'use strict';

// GUI tests. Runs a copy of the app and clicks on things in it.
// Run with "npm run test:gui". See test-remote-control.md for how this works.

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { startApp, waitFor } = require('./gui-app');

const isWin = process.platform === 'win32';
const failFile = path.join(os.tmpdir(), 'b1c2-gui-failed.png');
let app, dir, scriptFile;

before(async function() {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b1c2-guitest-'));
    scriptFile = path.join(dir, isWin ? 'script.bat' : 'script.sh');
    fs.writeFileSync(scriptFile, isWin ? '@echo off\r\necho hello\r\n' : '#!/bin/sh\necho hello\n', { mode: 0o755 });
    app = await startApp(scriptFile);
    await app.waitFor('GUI', `!!${patternRow('policecar')}`);
    await app.waitFor('blink(1)s', `document.body.innerText.includes('devices connected')`);
});

after(async function() {
    if (app) { await app.stop(); }
    fs.rmSync(dir, { recursive: true, force: true });
});

// a test that also fails if there were any errors in the app
function guiTest(name, func) {
    it(name, async function() {
        app.errors.length = 0;
        try {
            await func();
            assert.deepEqual(app.errors, []);
        } catch (e) {
            await app.screenshot(failFile);
            e.message += '\nscreenshot: ' + failFile + app.errors.map(err => '\n' + err).join('');
            // so it doesn't make the rest fail too
            if (await app.js(`!!${modal}`)) { await app.click(button('Cancel')); await modalClosed(); }
            throw e;
        }
    });
}

// ─── Finding things: these return JS that finds an element, for app.click() etc ───

const str = JSON.stringify;
const withText = (selector, text) => `[...document.querySelectorAll(${str(selector)})].find(e => e.innerText.trim() === ${str(text)})`;
const modal = `document.querySelector('.modal-dialog')`;
const button = (text) => withText('.modal-dialog button', text);
const modalClosed = () => app.waitFor('dialog to close', `!${modal}`);

// a row in Color Patterns. Name is next to the play button, and is a text box when editing
function patternRow(name) {
    return `[...document.querySelectorAll('tr')].find(tr => {
        const play = tr.querySelector('.fa-play, .fa-stop');
        const e = play && play.parentElement.nextElementSibling;
        return e && (e.querySelector('input') || { value: e.innerText }).value === ${str(name)}; })`;
}
const colorSpots = (name) => `[...${patternRow(name)}.querySelectorAll('div')].filter(d => d.style.background.includes('gradient'))`;

async function patternMenu(name, item) {
    await app.click(`${patternRow(name)}.querySelector('.caret')`);
    await app.click(withText('li', item));
}

// a row in Event Sources
const ruleRow = (name) => `[...document.querySelectorAll('tr')].find(tr => tr.cells[0].innerText === ${str(name)})`;

// ─── Filling in dialogs ───

// Fields are found by name, or for radio buttons without one, by value
const field = (name, value) => (name === 'blink1Id') ? `${modal}.querySelector('#formBlink1Serial')` :
    `(${modal}.querySelector('[name="${name}"]:not([type=radio]):not(:disabled)') ||
    ${modal}.querySelector('input[type=radio][value="${value}"]'))`;

async function setField(name, value) {
    const el = field(name, value);
    await app.waitFor('field ' + name, `!!${el}`);
    const kind = await app.js(`${el}.readOnly ? 'file' : (${el}.tagName === 'SELECT') ? 'select' : ${el}.type`);
    if (kind === 'select')     { await app.select(el, value); }
    else if (kind === 'radio') { await app.click(el); }
    else if (kind === 'file')  { await app.click(el); } // file dialog picks scriptFile
    else if (kind === 'checkbox') { if (await app.js(`${el}.checked`) !== value) { await app.click(el); } }
    else                       { await app.fill(el, value); }
    await fieldIs(name, value);
}

function getField(name, value) {
    return app.js(`(() => { const e = ${field(name, value)};
        return !e ? '(missing)' : (e.type === 'radio') ? (e.checked ? ${str(value)} : '(not checked)') :
            (e.type === 'checkbox') ? e.checked : e.value; })()`);
}

async function fieldIs(name, value) {
    let got;
    try { await waitFor(name, async () => String(got = await getField(name, value)) === String(value)); }
    catch (e) { assert.equal(String(got), String(value), 'field ' + name); }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('app', function() {
    guiTest('starts up', async function() {
        const text = await app.js('document.body.innerText');
        for (const s of ['Device', 'Recent Events', 'Color Picker', 'Color Patterns', 'Event Sources', '2 devices connected']) {
            assert.ok(text.includes(s), 'missing "' + s + '"');
        }
    });

    guiTest('tooltips show on hover', async function() {
        await app.hover(withText('button', 'stop all')); // has none
        await app.hover(`${patternRow('policecar')}.querySelector('.fa-play')`);
        await app.waitFor('tooltip', `[...document.body.children].some(e => e.style.display === 'block' && e.innerText === 'click to try pattern')`);
    });

    guiTest('tooltips stay out of the way of pattern options', async function() {
        await app.click(`${patternRow('policecar')}.querySelector('.caret')`);
        await app.hover(withText('li', 'Copy pattern'));
        await new Promise(r => setTimeout(r, 600)); // more than tooltip delay
        const tips = await app.js(`[...document.body.children].filter(e => e.style.pointerEvents === 'none' && e.style.display === 'block').map(e => e.innerText)`);
        await app.click(`[...document.querySelectorAll('div')].find(e => e.style.zIndex === '999')`); // close it
        assert.deepEqual(tips, []);
    });
});

describe('event sources', function() {
    // fields to fill in, and what Test button should say
    const rules = [
        { add: 'Add IFTTT', type: 'ifttt', fields: { name: 'my ifttt', patternId: 'policecar' } },
        { add: 'Add Mail', type: 'mail', test: /Error: /, fields: { name: 'my mail', mailtype: 'IMAP', host: '127.0.0.1', port: 1,
            username: 'me', password: 'secret', triggerType: 'subject', triggerVal: 'hello', patternId: 'policecar', triggerOff: true } },
        { add: 'Add Script', type: 'script', test: /hello/, fields: { name: 'my script', path: () => scriptFile, intervalSecs: 300,
            actionType: 'parse-json', actOnNew: true } },
        { add: 'Add URL', type: 'url', test: /Error: .*ECONNREFUSED/, fields: { name: 'my url', path: 'http://127.0.0.1:1/', intervalSecs: 60,
            actionType: 'parse-pattern' } },
        { add: 'Add File', type: 'file', test: /echo hello/, fields: { name: 'my file', path: () => scriptFile, intervalSecs: 5,
            actionType: 'parse-color' } },
        { add: 'Add MQTT', type: 'mqtt', test: /Error: /, fields: { name: 'my mqtt', topic: 'my/topic', url: 'mqtt://127.0.0.1:1',
            username: 'me', password: 'secret', actionType: 'parse-json' } },
        { add: 'Add Alarm', type: 'time', fields: { name: 'my alarm', alarmType: 'daily', alarmTimeMode: 'pm', patternId: 'policecar' } },
        { add: 'Add Network Health', type: 'nethealth', test: /Down: ECONNREFUSED/, fields: { name: 'my nethealth', checkType: 'tcp',
            target: '127.0.0.1:1', intervalSecs: 30, timeoutSecs: 2, patternId: 'policecar', upPatternId: 'groovy' } },
    ];
    const isOn = `!!${modal}.querySelector('.bootstrap-switch-on')`;
    const saved = (rule) => app.config().eventRules.find(r => r.name === rule.fields.name);
    const openNew = async (add) => {
        await app.click(`[...document.querySelectorAll('button')].find(b => b.innerText.includes('add event source'))`);
        await app.click(withText('li', add));
        await app.waitFor('dialog', `!!${modal}`);
    };

    before(async function() {
        await app.click(`[...document.querySelectorAll('a')].find(a => a.innerText.includes('Event Sources'))`);
    });

    rules.forEach(function(rule) {
        const eachField = async (func) => {
            for (const [name, value] of Object.entries({ ...rule.fields, blink1Id: 'AAAA1111' })) {
                await func(name, (typeof value === 'function') ? value() : value);
            }
        };

        guiTest(rule.type + ': add, reopen, and delete', async function() {
            await openNew(rule.add);
            await eachField(setField);

            if (rule.test) {
                await app.click(`[...${modal}.querySelectorAll('button')].find(b => b.innerText.startsWith('Test'))`);
                await app.waitFor('test result', `!!${modal}.querySelector('pre')`);
                assert.match(await app.js(`${modal}.querySelector('pre').innerText`), rule.test);
            }

            // disable it, so it doesn't run
            assert.ok(await app.js(isOn), 'new rules should be enabled');
            await app.click(`${modal}.querySelector('.bootstrap-switch')`);
            await app.waitFor('disabled', `!(${isOn})`);

            await app.click(button('OK'));
            await modalClosed();
            await app.waitFor('rule in list', `!!${ruleRow(rule.fields.name)}`);
            const config = await waitFor('rule to be saved', () => saved(rule));
            assert.equal(config.type, rule.type);
            assert.equal(config.enabled, false);
            await eachField(function(name, value) {
                if (name === 'password') {
                    assert.ok(config.passwordHash, 'password should be saved encrypted');
                    assert.ok(!JSON.stringify(config).includes(value), 'password should not be saved as is');
                } else {
                    assert.equal(String(config[name]), String(value), 'saved ' + name);
                }
            });

            await app.doubleClick(ruleRow(rule.fields.name));
            await app.waitFor('dialog', `!!${modal}`);
            await eachField(fieldIs);
            assert.ok(!await app.js(isOn), 'should still be disabled');

            // new rules shouldn't start with this one's settings
            await app.click(button('Cancel'));
            await modalClosed();
            await openNew(rule.add);
            assert.notEqual(await getField('name'), rule.fields.name);
            assert.equal(await getField('blink1Id'), '-use default-');
            await app.click(button('Cancel'));
            await modalClosed();

            // saving without changing anything shouldn't change anything
            await app.doubleClick(ruleRow(rule.fields.name));
            await app.waitFor('dialog', `!!${modal}`);
            await app.click(button('OK'));
            await modalClosed();
            await app.doubleClick(ruleRow(rule.fields.name));
            await app.waitFor('dialog', `!!${modal}`);
            await eachField(fieldIs);

            await app.click(button('Delete'));
            await modalClosed();
            await app.waitFor('rule gone from list', `!${ruleRow(rule.fields.name)}`);
            await waitFor('rule to be deleted', () => !saved(rule));
        });
    });

    describe('alarm', function() {
        const row = (type) => `${modal}.querySelector('input[value=${type}]').closest('.form-group')`;
        const num = (type, idx) => `${row(type)}.querySelectorAll('input[type=number]')[${idx}]`;
        const saved = () => app.config().eventRules.find(r => r.name === 'my alarm') || {};
        const reopen = async () => {
            await app.doubleClick(ruleRow('my alarm'));
            await app.waitFor('dialog', `!!${modal}`);
        };
        const ok = async () => {
            await app.click(button('OK'));
            await modalClosed();
        };

        guiTest('on the hour', async function() {
            await openNew('Add Alarm');
            await setField('name', 'my alarm');
            await app.click(`${row('daily')}.querySelector('input[value=daily]')`);
            await app.fill(num('daily', 0), 5);
            await app.fill(num('daily', 1), 0);
            await app.click(`${row('daily')}.querySelector('input[value=pm]')`);
            await ok();
            await waitFor('alarm to be saved', () => saved().alarmMinutes === 0);
            assert.match(await app.js(`${ruleRow('my alarm')}.innerText`), /daily @ 5:00 pm/);

            await reopen();
            assert.equal(await app.js(`Number(${num('daily', 1)}.value)`), 0);
            await setField('patternId', 'policecar');
            await ok();
            await waitFor('alarm to be saved', () => saved().patternId === 'policecar');
            assert.equal(saved().alarmMinutes, 0);
        });

        guiTest('elapsed time', async function() {
            await reopen();
            await app.fill(num('countdown', 0), 10); // without clicking radio button first
            await ok();
            await waitFor('alarm to be saved', () => saved().alarmType === 'countdown');
            const secsLeft = (saved().alarmAt - Date.now()) / 1000;
            assert.ok(secsLeft > 590 && secsLeft <= 600, 'secsLeft: ' + secsLeft);
            assert.match(await app.js(`${ruleRow('my alarm')}.innerText`), /countdown to \d+:\d\d [AP]M/);

            await reopen();
            assert.equal(await app.js(`${num('countdown', 0)}.value`), '10');
            await app.click(button('Delete'));
            await modalClosed();
            await waitFor('alarm to be deleted', () => !saved().name);
        });
    });

    guiTest('Cancel adds nothing', async function() {
        const before = app.config().eventRules;
        await openNew('Add IFTTT');
        await setField('name', 'nope');
        await app.click(button('Cancel'));
        await modalClosed();
        assert.deepEqual(app.config().eventRules, before);
    });
});

describe('color patterns', function() {
    const name = 'groovy (copy)';
    const colors = () => app.js(`${colorSpots(name)}.map(e => e.style.background.match(/rgb\\(([^)]*)\\)/)[1].replace(/ /g, '')).join(' ')`);
    const saved = () => (app.config().patterns.find(p => p.name === name) || {}).pattern;

    guiTest('copy', async function() {
        await patternMenu('groovy', 'Copy pattern');
        await app.waitFor('copied pattern', `!!${patternRow(name)}`);
        assert.equal(await colors(), '255,76,255 99,0,0 0,0,255');
    });

    guiTest('play and stop', async function() {
        await app.click(`${patternRow(name)}.querySelector('.fa-play')`);
        await app.waitFor('pattern to play', `!!${patternRow(name)}.querySelector('.fa-stop')`);
        await app.click(withText('button', 'stop all'));
        await app.waitFor('pattern to stop', `!!${patternRow(name)}.querySelector('.fa-play')`);
    });

    guiTest('Delete key does nothing if not editing', async function() {
        await app.click(`${colorSpots(name)}[1]`);
        await app.key('Delete');
        assert.equal(await colors(), '255,76,255 99,0,0 0,0,255');
    });

    guiTest('Delete key removes selected color spot', async function() {
        await patternMenu(name, 'Edit pattern');
        await app.waitFor('editing', `!!${patternRow(name)}.querySelector('.fa-check')`);
        await app.key('Delete');    // none selected
        assert.equal(await colors(), '255,76,255 99,0,0 0,0,255');

        await app.click(`${colorSpots(name)}[1]`);
        await app.key('Delete');
        await app.waitFor('spot to go away', `${colorSpots(name)}.length === 2`);
        assert.equal(await colors(), '255,76,255 0,0,255');

        await app.key('Delete');    // none selected again
        assert.equal(await colors(), '255,76,255 0,0,255');
        assert.equal(saved(), '3,#ff4cff,1,0,#0000ff,0.1,0');
    });

    guiTest('last color spot can not be removed', async function() {
        await app.click(`${colorSpots(name)}[0]`);
        await app.key('Backspace');
        await app.waitFor('spot to go away', `${colorSpots(name)}.length === 1`);
        await app.click(`${colorSpots(name)}[0]`);
        await app.key('Backspace');
        assert.equal(await colors(), '0,0,255');
    });

    guiTest('add a color spot', async function() {
        await app.click(`${patternRow(name)}.querySelector('.fa-plus')`);
        await app.waitFor('new spot', `${colorSpots(name)}.length === 2`);
        await app.click(`${patternRow(name)}.querySelector('.fa-check')`);
        await app.waitFor('done editing', `!!${patternRow(name)}.querySelector('.caret')`);
        assert.equal(saved(), '3,#0000ff,0.1,0,#0000ff,0.1,0');
    });

    guiTest('rename', async function() {
        const others = app.config().patterns.length - 1;
        const id = app.config().patterns.find(p => p.name === name).id;
        await patternMenu(name, 'Edit pattern');
        await app.fill(`${patternRow(name)}.querySelector('input')`, 'renamed');
        await app.click(`${patternRow('renamed')}.querySelector('.fa-check')`);
        await app.waitFor('done editing', `!!${patternRow('renamed')}.querySelector('.caret')`);
        const renamed = await waitFor('pattern to be saved', () => app.config().patterns.find(p => p.name === 'renamed'));
        assert.equal(renamed.id, id, 'id should stay the same, as rules use it');
        assert.equal(saved(), undefined, 'old one should be gone');
        assert.equal(app.config().patterns.length, others + 1);
        assert.ok(await app.js(`!${patternRow(name)}`));
    });

    guiTest('delete', async function() {
        await patternMenu('renamed', 'Delete pattern');
        await app.waitFor('pattern gone', `!${patternRow('renamed')}`);
        assert.ok(!app.config().patterns.some(p => p.name === 'renamed'));
    });
});

describe('preferences', function() {
    const open = async () => {
        await app.click(`document.querySelector('.fa-gear')`);
        await app.waitFor('dialog', `!!${modal}`);
    };

    guiTest('OK saves changes', async function() {
        await open();
        await setField('enableGamma', false);
        await setField('allowMultiBlink1', false);
        await setField('apiServerPort', 8999);
        await setField('shortcutPrefix', 'Alt');
        await app.click(button('OK'));
        await modalClosed();

        const config = await waitFor('settings to be saved', () => Number(app.config().apiServer.port) === 8999 && app.config());
        assert.equal(config.blink1Service.enableGamma, false);
        assert.equal(config.blink1Service.allowMulti, false);
        assert.equal(config.startup.shortcutPrefix, 'Alt');

        await open();
        await fieldIs('enableGamma', false);
        await fieldIs('allowMultiBlink1', false);
        await fieldIs('apiServerPort', 8999);
        await fieldIs('shortcutPrefix', 'Alt');
        await app.click(button('Cancel'));
        await modalClosed();
    });

    // allowMultiBlink1 is off now
    guiTest('rule can stop using a blink(1) that is unplugged', async function() {
        const openRule = async () => {
            await app.doubleClick(ruleRow('unplugged'));
            await app.waitFor('dialog', `!!${modal}`);
        };
        const saved = () => app.config().eventRules.find(r => r.name === 'unplugged').blink1Id;

        await openRule();
        await fieldIs('blink1Id', 'CCCC3333');
        const isUnplugged = () => app.js(`!!${withText('.modal-dialog small', 'not connected')}`);
        assert.ok(await isUnplugged());
        await app.select(field('blink1Id'), '-use default-');
        await fieldIs('blink1Id', '-use default-');
        assert.ok(!await isUnplugged());
        await app.click(button('OK'));
        await modalClosed();
        await waitFor('rule to be saved', () => saved() === '0');

        await openRule();
        await fieldIs('blink1Id', '(missing)'); // back to normal
        await app.click(button('Cancel'));
        await modalClosed();
    });

    guiTest('Cancel does not save changes', async function() {
        await open();
        await setField('apiServerPort', 7777);
        await app.click(button('Cancel'));
        await modalClosed();
        assert.equal(Number(app.config().apiServer.port), 8999);
        await open();
        await fieldIs('apiServerPort', 8999);
        await app.click(button('Cancel'));
        await modalClosed();
    });

    guiTest('API help link', async function() {
        await open();
        const checked = await getField('apiServerEnable');
        await app.click(withText('.modal-dialog a', 'API help'));
        await waitFor('web page to open', () => /OPENED .*app-url-api\.md/.test(app.output()));
        await fieldIs('apiServerEnable', checked); // link is next to it
        await app.click(button('Cancel'));
        await modalClosed();
    });

    // file dialogs always pick scriptFile, so this replaces it
    guiTest('export and import patterns', async function() {
        const importFile = async (contents, msg) => {
            fs.writeFileSync(scriptFile, contents);
            await app.click(button('Import from file...'));
            await app.waitFor(String(msg), (msg instanceof RegExp) ?
                `[...document.querySelectorAll('.modal-dialog small')].some(e => ${msg}.test(e.innerText))` :
                `!!${withText('.modal-dialog small', msg)}`);
        };
        const before = app.config().patterns.map(({ name, id, pattern }) => ({ name, id, pattern }));
        assert.ok(before.length > 0);

        await open();
        await app.click(button('Export to file...'));
        await app.waitFor('export', `!!${withText('.modal-dialog small', 'Exported: ' + before.length)}`);
        const exported = fs.readFileSync(scriptFile, 'utf8');
        assert.deepEqual(JSON.parse(exported), before);

        await importFile(exported, 'Imported: 0, already have: ' + before.length);
        await importFile('hello', /Could not import: .*JSON/);
        await importFile('{}', 'Could not import: no patterns in that file');
        const added = { name: 'from file', id: 'fromfile1', pattern: '20,#ff0000,0.3,0' };
        await importFile('\uFEFF' + str([added]), 'Imported: 1');
        await importFile(str({ patterns: [added, { name: 'bad' }] }), 'Imported: 0, already have: 1, not valid: 1');
        assert.ok(await app.js(`!!${modal}.querySelector('[name=nonComputerPattern] option[value=fromfile1]')`));
        await app.click(button('OK'));
        await modalClosed();

        await app.waitFor('imported pattern', `!!${patternRow('from file')}`);
        const after = app.config().patterns.map(({ name, id, pattern }) => ({ name, id, pattern }));
        assert.deepEqual(after, [added, ...before]);
    });
});
