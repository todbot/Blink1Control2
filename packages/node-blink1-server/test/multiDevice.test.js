'use strict';

// multiDevice.test.js — things that need more than one blink(1) to test.
// Uses pretend ones, so no hardware required.

const { describe, it, before, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

class FakeBlink1 {
    static devices() { return ['aaaa1111', 'bbbb2222']; }
    fadeToRGB() {}
    close() {}
}
require.cache[require.resolve('node-blink1')] = { loaded: true, exports: FakeBlink1 };

const Blink1Service = require('../lib/blink1Service');
const PatternsService = require('../lib/patternsService');

const noopEmitter = { emit: function() {} };

before(async function() {
    Blink1Service.init({ emitter: noopEmitter });
    PatternsService.init({ emitter: noopEmitter });
    Blink1Service.start({});
    PatternsService.initialize({}, []);
    await new Promise(function(r) { setTimeout(r, 600); }); // for devices to be opened
    assert.equal(Blink1Service.isConnected(), 2);
});

const color = function(id) { return Blink1Service.getCurrentColor(id).toHexString(); };
const colors = function() { return { A: color('AAAA1111'), B: color('BBBB2222') }; };

describe('reloadConfig()', function() {
    it('reconnects right away', function() {
        Blink1Service.reloadConfig();
        assert.equal(Blink1Service.isConnected(), 2);
        assert.match(Blink1Service.getIftttKey(), /BBBB2222$/);
    });
});

describe('~off', function() {
    beforeEach(function() {
        Blink1Service.conf.blink1ToUse = undefined;
        Blink1Service.fadeToColor(100, '#ff0000', 0, 'AAAA1111');
        Blink1Service.fadeToColor(100, '#0000ff', 0, 'BBBB2222');
        assert.deepEqual(colors(), { A: '#ff0000', B: '#0000ff' });
    });

    it('turns off all devices', function() {
        assert.equal(PatternsService.playPatternFrom('test', '~off'), '~off');
        assert.deepEqual(colors(), { A: '#000000', B: '#000000' });
    });

    it("turns off all devices for a rule's \"-use default-\" ('0')", function() {
        PatternsService.playPatternFrom('test', '~off', '0');
        assert.deepEqual(colors(), { A: '#000000', B: '#000000' });
    });

    it('turns off all devices even if there is a preferred one', function() {
        Blink1Service.conf.blink1ToUse = 'AAAA1111';
        PatternsService.playPatternFrom('test', '~off', '0');
        assert.deepEqual(colors(), { A: '#000000', B: '#000000' });
    });

    it('turns off just one device if specified', function() {
        PatternsService.playPatternFrom('test', '~off', 'AAAA1111');
        assert.deepEqual(colors(), { A: '#000000', B: '#0000ff' });
    });
});

describe("device id '0'", function() {
    it('means preferred device', function() {
        ['AAAA1111', 'BBBB2222'].forEach(function(id) {
            Blink1Service.conf.blink1ToUse = id;
            assert.equal(Blink1Service.idToBlink1Index('0'), Blink1Service.getAllSerials().indexOf(id));
        });
        Blink1Service.conf.blink1ToUse = undefined;
    });
});
