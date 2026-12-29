'use strict';

// fiveDevices.test.js — more blink(1)s than the 4 state slots made at startup,
// and args that node-blink1 would throw on. Uses pretend devices.

const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');

const sent = [];
class FakeBlink1 {
    static devices() { return ['aaaa0001', 'aaaa0002', 'aaaa0003', 'aaaa0004', 'aaaa0005']; }
    fadeToRGB(millis, r, g, b, ledn) {
        if (typeof millis !== 'number' || millis < 0) { throw new Error('bad fadeMillis'); }
        if (typeof ledn !== 'number' || ledn < 0 || ledn > 2) { throw new Error('bad index'); }
        sent.push({ millis: millis, ledn: ledn });
    }
    close() {}
}
require.cache[require.resolve('node-blink1')] = { loaded: true, exports: FakeBlink1 };

const Blink1Service = require('../lib/blink1Service');

before(async function() {
    Blink1Service.init({ emitter: { emit: function() {} } });
    Blink1Service.start({});
    await new Promise(function(r) { setTimeout(r, 600); }); // for devices to be opened
    assert.equal(Blink1Service.isConnected(), 5);
});

describe('five devices', function() {
    it('each keeps its own color', function() {
        Blink1Service.getAllSerials().forEach(function(serial, i) {
            Blink1Service.fadeToColor(100, '#00000' + i, 0, serial);
        });
        Blink1Service.getAllSerials().forEach(function(serial, i) {
            assert.equal(Blink1Service.getCurrentColor(serial).toHexString(), '#00000' + i);
        });
    });
});

describe('fadeToColor() with bad args', function() {
    it('does not drop the device', function() {
        sent.length = 0;
        Blink1Service.fadeToColor(-100,  '#ff0000', 0, 'AAAA0001');
        Blink1Service.fadeToColor('abc', '#ff0000', 0, 'AAAA0001');
        Blink1Service.fadeToColor(100,   '#ff0000', 5, 'AAAA0001');
        assert.equal(Blink1Service.isConnected(), 5);
        assert.deepEqual(sent, [
            { millis: 0, ledn: 0 }, { millis: 0, ledn: 0 }, { millis: 50, ledn: 2 },
        ]);
    });
});

describe('toyStart()', function() {
    it('replaces a running toy', function() {
        Blink1Service.toyStart('party');
        var first = Blink1Service.toy.timer;
        Blink1Service.toyStart('strobe');
        assert.equal(first._destroyed, true);
        Blink1Service.toyStop();
    });
});
