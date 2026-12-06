'use strict';

// Tests for app/server/scriptService.js, using real scripts:
// .sh on Mac/Linux, .bat on Windows

const { describe, it, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const fs = require('fs');
const os = require('os');
const path = require('path');

const isWin = process.platform === 'win32';
const played = [];

// stub, since the real one loads node-hid, which is built for Electron
require.cache[require.resolve('../app/server/patternsService')] = {
    loaded: true,
    exports: { playPatternFrom: function(source, pattid) { played.push(pattid); return pattid; } },
};
const Eventer = require('../app/eventer');
const ScriptService = require('../app/server/scriptService');

let dir;

before(function() {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b1c2-test-'));
    ScriptService.config = { maxStringLength: 200 };
});

after(function() {
    ScriptService.stop();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
});

function makeScript(name, lines) {
    const file = path.join(dir, name + (isWin ? '.bat' : '.sh'));
    const text = isWin ? ['@echo off'].concat(lines).join('\r\n') : ['#!/bin/sh'].concat(lines).join('\n');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text + (isWin ? '\r\n' : '\n'), { mode: 0o755 });
    return file;
}

// what the Test button does
function testScript(file) {
    return new Promise(function(resolve) {
        ScriptService.testRule({ type: 'script', path: file }, function(error, output) {
            resolve({ error: error, output: output });
        });
    });
}

// ─── Script paths ─────────────────────────────────────────────────────────────

describe('script paths', function() {
    const names = ['plain', 'my scripts/in a dir', 'with space', "tod's", 'a & b (1)', 'café 日本', '$HOME'].concat(
        isWin ? ['100%done% car^et!'] : ['say "hi"', 'back`tick`; x', 'back\\slash']);

    names.forEach(function(name) {
        it('runs: ' + name, async function() {
            const { error, output } = await testScript(makeScript(name, ['echo hello']));
            assert.equal(error, null);
            assert.equal(output.trim(), 'hello');
        });
    });

    it('runs a command with args', async function() {
        const file = makeScript('args', [isWin ? 'echo got %1 %2' : 'echo got $1 $2']);
        const { error, output } = await testScript('"' + file + '" one two');
        assert.equal(error, null);
        assert.equal(output.trim(), 'got one two');
    });
});

// ─── PowerShell scripts ───────────────────────────────────────────────────────

describe('PowerShell scripts', { skip: !isWin && 'Windows only' }, function() {
    function makePs1(name, lines) {
        const file = path.join(dir, name);
        fs.writeFileSync(file, lines.join('\r\n') + '\r\n');
        return file;
    }

    ['plain.ps1', 'upper.PS1', 'with space.ps1', "tod's.ps1", 'a & b (1) [2].ps1', '$HOME `x`.ps1', 'café 日本.ps1'].forEach(function(name) {
        it('runs: ' + name, async function() {
            const { error, output } = await testScript(makePs1(name, ['Write-Output "hello"']));
            assert.equal(error, null);
            assert.equal(output.trim(), 'hello');
        });
    });

    it('gives exit code', async function() {
        const { error } = await testScript(makePs1('exit.ps1', ['exit 4']));
        assert.match(error, /exit code 4/);
    });

    it('thrown error is an error', async function() {
        const { error } = await testScript(makePs1('throw.ps1', ['throw "oops"']));
        assert.match(error, /exit code 1/);
        assert.match(error, /oops/);
    });
});

// ─── Test button ──────────────────────────────────────────────────────────────

describe('testRule()', function() {
    const exit = function(n) { return (isWin ? 'exit /b ' : 'exit ') + n; };

    it('failing script gives exit code, stderr, and output', async function() {
        const { error, output } = await testScript(makeScript('fail', ['echo some output', 'echo oops>&2', exit(3)]));
        assert.match(error, /exit code 3/);
        assert.match(error, /stderr: oops/);
        assert.match(error, /some output/);
        assert.equal(output, null);
    });

    it('failing script that prints nothing is still an error', async function() {
        const { error } = await testScript(makeScript('failquiet', [exit(1)]));
        assert.match(error, /exit code 1/);
    });

    it('stderr without a failure is not an error', async function() {
        const { error, output } = await testScript(makeScript('warn', ['echo careful>&2', 'echo hello']));
        assert.equal(error, null);
        assert.match(output, /stderr: careful/);
        assert.match(output, /hello/);
    });

    it('unknown command in script is an error', async function() {
        const { error } = await testScript(makeScript('nocmd', ['nosuchcommand']));
        assert.match(error, /nosuchcommand/);
    });

    it('missing script is an error', async function() {
        const { error } = await testScript(path.join(dir, 'no such', 'script.sh'));
        assert.match(error, /exit code/);
    });

    it('killed script gives the signal', { skip: isWin && 'no signals on Windows' }, async function() {
        const { error } = await testScript(makeScript('killed', ['kill -9 $$']));
        assert.match(error, /SIGKILL/);
    });

    it('script with no output is not an error', async function() {
        assert.deepEqual(await testScript(makeScript('quiet', [])), { error: null, output: '' });
    });
});

// ─── Running and stopping rules ───────────────────────────────────────────────

describe('runRule() / stop()', function() {
    // a program that keeps running and says what its pid is.
    // Quits by itself so failed tests don't leave it around
    const LINGER_MILLIS = 10000;
    let lingerCmd, pidFile;

    beforeEach(function() {
        played.length = 0;
        Eventer.clearStatuses();
        const lingerFile = path.join(dir, 'linger.js');
        pidFile = path.join(dir, 'linger.pid');
        fs.rmSync(pidFile, { force: true });
        fs.writeFileSync(lingerFile, 'require("fs").writeFileSync(process.argv[2], process.pid + "\\n");' +
            'setTimeout(function() {}, ' + LINGER_MILLIS + ');');
        lingerCmd = '"' + process.execPath + '" "' + lingerFile + '" "' + pidFile + '"';
    });

    async function waitFor(what, func) {
        const end = Date.now() + 5000;
        while( Date.now() < end ) {
            const val = func();
            if( val ) { return val; }
            await new Promise(function(r) { setTimeout(r, 50); });
        }
        assert.fail('timed out waiting for ' + what);
    }

    function lingerPid() {
        const text = fs.existsSync(pidFile) ? fs.readFileSync(pidFile, 'utf8') : '';
        return text.endsWith('\n') ? Number(text) : 0;
    }

    function isDead(pid) {
        try { process.kill(pid, 0); return false; } catch(e) { return true; }
    }

    function runScript(file) {
        ScriptService.runRule({ type: 'script', name: 'test rule', path: file, actionType: 'parse-color' });
        return ScriptService.runningScripts[ScriptService.runningScripts.length - 1];
    }

    async function runThenStop(file) {
        const child = runScript(file);
        const closed = once(child, 'close');
        const pid = await waitFor('program to start', lingerPid);
        assert.ok(!isDead(pid));
        ScriptService.stop();
        return { pid: pid, closed: closed };
    }

    it('plays color that script prints', async function() {
        const child = runScript(makeScript('green', ['echo "#00ff00"']));
        await once(child, 'close');
        assert.deepEqual(played, ['#00ff00']);
        assert.deepEqual(Eventer.getStatuses().map(function(s) { return s.type; }), ['trigger']);
        assert.equal(ScriptService.runningScripts.length, 0);
    });

    it('stop() kills program started by script', async function() {
        const { pid } = await runThenStop(makeScript('child', [lingerCmd, 'echo done']));
        await waitFor('program to be killed', function() { return isDead(pid); });
        assert.equal(ScriptService.runningScripts.length, 0);
    });

    it('stop() kills program started by script run by script', async function() {
        const inner = makeScript('inner', [lingerCmd, 'echo done']);
        const { pid } = await runThenStop(makeScript('outer', [(isWin ? 'call ' : '') + '"' + inner + '"', 'echo done']));
        await waitFor('program to be killed', function() { return isDead(pid); });
    });

    it('stop() kills program started by PowerShell script', { skip: !isWin && 'Windows only' }, async function() {
        const file = path.join(dir, 'linger.ps1');
        fs.writeFileSync(file, '& ' + lingerCmd + '\r\n');
        const { pid } = await runThenStop(file);
        await waitFor('program to be killed', function() { return isDead(pid); });
    });

    it('stopped script does not trigger what it already printed', async function() {
        const { closed } = await runThenStop(makeScript('red', ['echo "#ff0000"', lingerCmd, 'echo done']));
        await closed;
        assert.deepEqual(played, []);
        assert.deepEqual(Eventer.getStatuses(), []);
    });

    it('scripts run after a stop()', async function() {
        ScriptService.stop();
        const child = runScript(makeScript('blue', ['echo "#0000ff"']));
        await once(child, 'close');
        assert.deepEqual(played, ['#0000ff']);
    });
});
