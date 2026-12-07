'use strict';

// Unit tests for patternsService.
// No HTTP, no blink(1) hardware required.
// blink1Service.fadeToColor() is called during pattern playback but is a
// safe no-op when no device is connected.

const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const PatternsService = require('../lib/patternsService');

// Shared no-op emitter — replaced per-describe where events are checked.
const noopEmitter = { emit: function() {} };

// ─── initialize() ────────────────────────────────────────────────────────────

describe('initialize()', function() {
    before(function() {
        PatternsService.init({ emitter: noopEmitter });
        PatternsService.initialize({}, []);
    });

    it('populates system patterns', function() {
        assert.ok(PatternsService.getAllPatterns().length > 0);
    });

    it('system patterns include "red flash"', function() {
        const rf = PatternsService.getAllPatterns().find(function(p) { return p.name === 'red flash'; });
        assert.ok(rf, 'red flash missing');
        assert.ok(Array.isArray(rf.colors) && rf.colors.length > 0);
        assert.equal(rf.system, true);
        assert.equal(rf.locked, true);
    });

    it('system patterns include "policecar"', function() {
        const pc = PatternsService.getAllPatterns().find(function(p) { return p.name === 'policecar'; });
        assert.ok(pc, 'policecar missing');
    });

    it('pre-loads user patterns passed in', function() {
        PatternsService.initialize({}, [{
            name: 'preloaded',
            pattern: '2,#ff0000,0.3,0,#000000,0.3,0',
            playing: false,
        }]);
        const found = PatternsService.getAllPatterns().find(function(p) { return p.name === 'preloaded'; });
        assert.ok(found, 'preloaded pattern missing');
        assert.ok(Array.isArray(found.colors));
    });

    it('second initialize() replaces previous user patterns', function() {
        PatternsService.initialize({}, [{ name: 'first', pattern: '1,#ff0000,0.1,0', playing: false }]);
        PatternsService.initialize({}, [{ name: 'second', pattern: '1,#00ff00,0.1,0', playing: false }]);
        const all = PatternsService.getAllPatterns();
        assert.ok(!all.find(function(p) { return p.name === 'first'; }), 'first still present after re-init');
        assert.ok(all.find(function(p) { return p.name === 'second'; }), 'second not present');
    });
});

// ─── savePattern() / deletePattern() ─────────────────────────────────────────

describe('savePattern() / deletePattern()', function() {
    before(function() {
        PatternsService.init({ emitter: noopEmitter });
        PatternsService.initialize({}, []);
    });

    it('savePattern() adds a new user pattern', function() {
        PatternsService.savePattern({
            name: 'unit-save', repeats: 1, playing: false,
            colors: [{ rgb: '#ff0000', time: 0.2, ledn: 0 }],
        });
        assert.ok(PatternsService.getAllPatterns().find(function(p) { return p.name === 'unit-save'; }));
    });

    it('savePattern() assigns an id if none given', function() {
        PatternsService.savePattern({
            name: 'no-id', repeats: 1, playing: false,
            colors: [{ rgb: '#0000ff', time: 0.2, ledn: 0 }],
        });
        const p = PatternsService.getAllPatterns().find(function(p) { return p.name === 'no-id'; });
        assert.ok(p && typeof p.id === 'string' && p.id.length > 0);
    });

    it('savePattern() assigns an id not used by another pattern', function() {
        const make = function(name) {
            return { name: name, repeats: 1, playing: false, colors: [{ rgb: '#0000ff', time: 0.2, ledn: 0 }] };
        };
        ['same name', 'same name', 'same name', 'policecar'].forEach(function(name) {
            PatternsService.savePattern(make(name));
        });
        const ids = PatternsService.getAllPatterns().map(function(p) { return p.id; });
        assert.equal(new Set(ids).size, ids.length, 'duplicate ids: ' + ids);
        assert.ok(ids.includes('samename'), 'first one should not be changed');
    });

    it('savePattern() updates existing pattern by id', function() {
        const p = PatternsService.getAllPatterns().find(function(p) { return p.name === 'unit-save'; });
        p.repeats = 5;
        PatternsService.savePattern(p);
        const updated = PatternsService.getAllPatterns().find(function(q) { return q.id === p.id; });
        assert.equal(updated.repeats, 5);
    });

    it('deletePattern() removes a user pattern', function() {
        const p = PatternsService.getAllPatterns().find(function(p) { return p.name === 'unit-save'; });
        PatternsService.deletePattern(p.id);
        assert.ok(!PatternsService.getAllPatterns().find(function(q) { return q.name === 'unit-save'; }));
    });

    it('deletePattern() with unknown id is a no-op', function() {
        const before = PatternsService.getAllPatterns().length;
        PatternsService.deletePattern('does-not-exist');
        assert.equal(PatternsService.getAllPatterns().length, before);
    });

    it('system patterns cannot be removed via deletePattern()', function() {
        const sysBefore = PatternsService.getAllPatterns().filter(function(p) { return p.system; }).length;
        const rf = PatternsService.getAllPatterns().find(function(p) { return p.name === 'red flash'; });
        PatternsService.deletePattern(rf.id); // silently ignored for system patterns
        const sysAfter = PatternsService.getAllPatterns().filter(function(p) { return p.system; }).length;
        assert.equal(sysAfter, sysBefore);
    });
});

// ─── patternsChanged event ────────────────────────────────────────────────────

describe('patternsChanged event', function() {
    before(function() {
        PatternsService.init({ emitter: noopEmitter });
        PatternsService.initialize({}, []);
    });

    it('fires on savePattern()', function() {
        let fired = false;
        PatternsService.init({ emitter: { emit: function(e) { if (e === 'patternsChanged') { fired = true; } } } });
        PatternsService.savePattern({ name: 'evt-save', repeats: 1, playing: false, colors: [{ rgb: '#ff0000', time: 0.1, ledn: 0 }] });
        assert.ok(fired, 'patternsChanged not emitted on savePattern');
    });

    it('fires on deletePattern()', function() {
        PatternsService.init({ emitter: noopEmitter });
        PatternsService.savePattern({ name: 'evt-del', repeats: 1, playing: false, colors: [{ rgb: '#00ff00', time: 0.1, ledn: 0 }] });
        const p = PatternsService.getAllPatterns().find(function(p) { return p.name === 'evt-del'; });

        let fired = false;
        PatternsService.init({ emitter: { emit: function(e) { if (e === 'patternsChanged') { fired = true; } } } });
        PatternsService.deletePattern(p.id);
        assert.ok(fired, 'patternsChanged not emitted on deletePattern');
    });

    it('payload is an array of pattern objects', function() {
        let payload = null;
        PatternsService.init({ emitter: { emit: function(e, data) { if (e === 'patternsChanged') { payload = data; } } } });
        PatternsService.savePattern({ name: 'evt-payload', repeats: 1, playing: false, colors: [{ rgb: '#0000ff', time: 0.1, ledn: 0 }] });
        assert.ok(Array.isArray(payload), 'patternsChanged payload not an array');
        assert.ok(payload.every(function(p) { return typeof p.name === 'string'; }));
    });
});

// ─── playPatternFrom() ────────────────────────────────────────────────────────

describe('playPatternFrom()', function() {
    before(function() {
        PatternsService.init({ emitter: noopEmitter });
        PatternsService.initialize({}, []);
    });

    it('plays a named system pattern by name', function() {
        const result = PatternsService.playPatternFrom('test', 'red flash');
        assert.ok(result, 'expected truthy result');
    });

    it('plays a named system pattern by id', function() {
        const id = PatternsService.getIdForName('red flash');
        const result = PatternsService.playPatternFrom('test', id);
        assert.ok(result);
    });

    it('#hexcolor meta-pattern plays without a pre-defined pattern', function() {
        assert.ok(PatternsService.playPatternFrom('test', '#ff0000'));
    });

    it('~off meta-pattern returns "~off"', function() {
        assert.equal(PatternsService.playPatternFrom('test', '~off'), '~off');
    });

    it('~blink: meta-pattern plays without a pre-defined pattern', function() {
        assert.ok(PatternsService.playPatternFrom('test', '~blink:#ff0000-3-0.1'));
    });

    it('~blink: meta-pattern without a time defaults to 0.3 secs', function() {
        PatternsService.playPatternFrom('test', '~blink:#ff0000-3');
        const patt = PatternsService.getPatternById('~blink:#ff0000-3');
        assert.equal(patt.repeats, 3);
        assert.deepEqual(patt.colors.map(function(c) { return c.time; }), [0.3, 0.3]);
    });

    it('~pattern-stop: meta-pattern stops by name or id', function() {
        PatternsService.savePattern({
            name: 'New Name', id: 'oldname', repeats: 0, playing: false,
            colors: [{ rgb: '#ff0000', time: 0.1, ledn: 0 }, { rgb: '#000000', time: 0.1, ledn: 0 }],
        });
        try {
            ['New Name', 'oldname'].forEach(function(which) {
                PatternsService.playPatternFrom('test', 'New Name');
                assert.ok(PatternsService.getPatternById('oldname').playing);
                assert.equal(PatternsService.playPatternFrom('test', '~pattern-stop:' + which), 'oldname');
                assert.ok(!PatternsService.getPatternById('oldname').playing, 'not stopped by ' + which);
            });
        } finally {
            PatternsService.stopAllPatterns();
            PatternsService.deletePattern('oldname');
        }
    });

    it('~pattern: meta-pattern plays an inline pattern string', function() {
        const result = PatternsService.playPatternFrom('test', '~pattern:inline:2,#ff0000,0.1,0,#000000,0.1,0');
        assert.ok(result);
    });

    it('~pattern: with no colors returns false', function() {
        assert.equal(PatternsService.playPatternFrom('test', '~pattern:nocolors:3'), false);
    });

    it('unknown pattern name returns false', function() {
        assert.equal(PatternsService.playPatternFrom('test', 'doesnotexist'), false);
    });

    it('malformed ~unknown: prefix returns false', function() {
        assert.equal(PatternsService.playPatternFrom('test', '~unknownmeta'), false);
    });
});

// ─── stopAllPatterns() ────────────────────────────────────────────────────────

describe('stopAllPatterns()', function() {
    before(function() {
        PatternsService.init({ emitter: noopEmitter });
        PatternsService.initialize({}, []);
    });

    it('clears playingPatternId after stopping', function() {
        PatternsService.playPatternFrom('test', '#ff0000');
        PatternsService.stopAllPatterns();
        assert.equal(PatternsService.getPlayingPatternId(), undefined);
    });

    it('is safe to call when nothing is playing', function() {
        assert.doesNotThrow(function() { PatternsService.stopAllPatterns(); });
    });
});

// ─── formatPatternForOutput() ─────────────────────────────────────────────────

describe('formatPatternForOutput()', function() {
    it('generates a repeats-prefixed pattern string', function() {
        const patt = {
            name: 'fmt', id: 'fmt', repeats: 2, playing: false, locked: false,
            colors: [{ rgb: '#ff0000', time: 0.3, ledn: 0 }, { rgb: '#000000', time: 0.3, ledn: 0 }],
        };
        const out = PatternsService.formatPatternForOutput(patt);
        assert.ok(out.pattern.startsWith('2,'), 'should start with repeat count');
        assert.ok(out.pattern.includes('#ff0000'));
        assert.ok(out.pattern.includes('#000000'));
    });

    it('handles more than 9 repeats', function() {
        const patt = PatternsService.newPatternFromString('many', '20,#ff0000,0.3,0');
        assert.equal(PatternsService.formatPatternForOutput(patt).pattern, '20,#ff0000,0.3,0');
    });

    it('returns null for null input', function() {
        assert.equal(PatternsService.formatPatternForOutput(null), null);
    });
});

// ─── Lookups ─────────────────────────────────────────────────────────────────

describe('getIdForName() / getNameForId()', function() {
    before(function() {
        PatternsService.init({ emitter: noopEmitter });
        PatternsService.initialize({}, []);
    });

    it('getIdForName returns a non-empty string for a known pattern', function() {
        const id = PatternsService.getIdForName('red flash');
        assert.ok(id && id.length > 0);
    });

    it('getIdForName returns empty string for unknown name', function() {
        assert.equal(PatternsService.getIdForName('doesnotexist'), '');
    });

    it('getIdForName passes ~ names through unchanged', function() {
        assert.equal(PatternsService.getIdForName('~off'), '~off');
    });

    it('getNameForId round-trips with getIdForName', function() {
        const id = PatternsService.getIdForName('red flash');
        assert.equal(PatternsService.getNameForId(id), 'red flash');
    });

    it('getNameForId returns empty string for unknown id', function() {
        assert.equal(PatternsService.getNameForId('doesnotexist'), '');
    });
});

// ─── newPatternFromString() parsing ──────────────────────────────────────────

describe('newPatternFromString() parsing', function() {
    before(function() {
        PatternsService.init({ emitter: noopEmitter });
        PatternsService.initialize({}, []);
    });

    const parse = function(str) {
        return PatternsService.newPatternFromString('t', str).colors;
    };

    it('parses steps without ledn', function() {
        assert.deepEqual(parse('3,#00ff00,1.5,#000000,0.5'), [
            { rgb: '#00ff00', time: 1.5, ledn: 0 },
            { rgb: '#000000', time: 0.5, ledn: 0 },
        ]);
    });

    it('parses steps that all have ledn', function() {
        assert.deepEqual(parse('3,#00ff00,1.5,1,#000000,0.5,0'), [
            { rgb: '#00ff00', time: 1.5, ledn: 1 },
            { rgb: '#000000', time: 0.5, ledn: 0 },
        ]);
    });

    it('parses steps where only some have ledn', function() {
        assert.deepEqual(parse('3,#00ff00,1.5,1,#000000,0.5'), [
            { rgb: '#00ff00', time: 1.5, ledn: 1 },
            { rgb: '#000000', time: 0.5, ledn: 0 },
        ]);
    });

    it('parses steps where only some have ledn (no-ledn first)', function() {
        assert.deepEqual(parse('2,#ff0000,0.3,#0000ff,0.3,2,#000000,0.1'), [
            { rgb: '#ff0000', time: 0.3, ledn: 0 },
            { rgb: '#0000ff', time: 0.3, ledn: 2 },
            { rgb: '#000000', time: 0.1, ledn: 0 },
        ]);
    });

    it('defaults time to 0.1 when a step has no time', function() {
        assert.deepEqual(parse('1,#ff0000,#00ff00,0.5'), [
            { rgb: '#ff0000', time: 0.1, ledn: 0 },
            { rgb: '#00ff00', time: 0.5, ledn: 0 },
        ]);
    });

    it('reads repeats', function() {
        assert.equal(PatternsService.newPatternFromString('t', '4,#00ff00,1.5').repeats, 4);
    });
});

// ─── importPatterns() ────────────────────────────────────────────────────────

describe('importPatterns()', function() {
    const red  = '3,#ff0000,0.3,0';
    const blue = '3,#0000ff,0.3,0';
    const importPatts = function(have, patts) {
        PatternsService.init({ emitter: noopEmitter });
        PatternsService.initialize({}, have);
        return PatternsService.importPatterns(patts);
    };
    // user's patterns, as they're saved
    const userPatts = function() {
        return PatternsService.getAllPatterns().filter(function(p) { return !p.system; }).map(function(p) {
            const out = PatternsService.formatPatternForOutput(p);
            return [out.name, out.id, out.pattern];
        });
    };

    it('adds patterns, keeping ids and order', function() {
        const counts = importPatts([], [
            { name: 'one', id: 'id1', pattern: red },
            { name: 'two', id: 'id2', pattern: '20,#00ff00,0.1,1,#000000,0.5,2' },
        ]);
        assert.deepEqual(counts, { added: 2, skipped: 0, invalid: 0 });
        assert.deepEqual(userPatts(), [['one', 'id1', red], ['two', 'id2', '20,#00ff00,0.1,1,#000000,0.5,2']]);
    });

    it('makes an id if there is none', function() {
        importPatts([], [{ name: 'My One', pattern: red }, { name: '日本', pattern: red }]);
        assert.deepEqual(userPatts(), [['My One', 'myone', red], ['日本', 'pattern', red]]);
    });

    it('imported patterns can be played', function() {
        importPatts([], [{ name: 'one', id: 'id1', pattern: red }]);
        assert.equal(PatternsService.playPatternFrom('test', 'id1'), 'id1');
        PatternsService.stopAllPatterns();
    });

    it('skips patterns already there', function() {
        const have = [{ name: 'one', id: 'id1', pattern: red }];
        assert.deepEqual(importPatts(have, [
            { name: 'one', id: 'id1', pattern: '3, #ff0000, 0.3' }, // same thing, written differently
        ]), { added: 0, skipped: 1, invalid: 0 });
        assert.deepEqual(userPatts(), [['one', 'id1', red]]);
    });

    it('skips repeats in the same file', function() {
        const one = { name: 'one', id: 'id1', pattern: red };
        assert.deepEqual(importPatts([], [one, one]), { added: 1, skipped: 1, invalid: 0 });
    });

    it('never replaces a pattern with same id', function() {
        importPatts([{ name: 'mine', id: 'pattern1', pattern: red }], [{ name: 'theirs', id: 'pattern1', pattern: blue }]);
        assert.deepEqual(userPatts(), [['theirs', 'theirs', blue], ['mine', 'pattern1', red]]);
    });

    it('never replaces a pattern with same name', function() {
        const patts = [{ name: 'one', id: 'one', pattern: blue }];
        importPatts([{ name: 'one', id: 'one', pattern: red }], patts);
        const expected = [['one (imported)', 'oneimported', blue], ['one', 'one', red]];
        assert.deepEqual(userPatts(), expected);
        // and doing it again doesn't add more
        assert.deepEqual(PatternsService.importPatterns(patts), { added: 0, skipped: 1, invalid: 0 });
        assert.deepEqual(userPatts(), expected);
    });

    it('never replaces a built-in pattern', function() {
        importPatts([], [{ name: 'policecar', id: 'policecar', pattern: blue }]);
        assert.deepEqual(userPatts(), [['policecar (imported)', 'policecarimported', blue]]);
    });

    it('does not take over playing by id', function() {
        importPatts([{ name: 'mine', id: 'abc', pattern: red }], [{ name: 'abc', id: 'x', pattern: blue }]);
        assert.equal(PatternsService.playPatternFrom('test', 'abc'), 'abc');
        PatternsService.stopAllPatterns();
    });

    it('leaves out invalid patterns', function() {
        const bad = [null, 'hi', 5, [], {}, { name: 'x' }, { pattern: red }, { name: '', pattern: red },
            { name: 5, pattern: red }, { name: 'x', pattern: '' }, { name: 'x', pattern: 5 }, { name: 'x', pattern: '3' },
            { name: 'x', pattern: 'hello' }, { name: 'x', pattern: '3,hello' }, { name: 'x', pattern: '-1,#ff0000,1,0' },
            { name: 'x', pattern: 'x,#ff0000,1,0' }, { name: '~off', pattern: red }, { name: '#ff0000', pattern: red }];
        assert.deepEqual(importPatts([], bad.concat({ name: 'good', id: {}, pattern: red })),
            { added: 1, skipped: 0, invalid: bad.length });
        assert.deepEqual(userPatts(), [['good', 'good', red]]);
    });
});

// ─── Change listeners ─────────────────────────────────────────────────────────

describe('addChangeListener() / removeChangeListener()', function() {
    before(function() {
        PatternsService.init({ emitter: noopEmitter });
        PatternsService.initialize({}, []);
    });

    it('listener is called on notifyChange()', function() {
        let called = false;
        PatternsService.addChangeListener(function() { called = true; }, 'cl-test');
        PatternsService.notifyChange();
        PatternsService.removeChangeListener('cl-test');
        assert.ok(called);
    });

    it('listener is not called after removeChangeListener()', function() {
        let count = 0;
        PatternsService.addChangeListener(function() { count++; }, 'cl-count');
        PatternsService.notifyChange();
        PatternsService.removeChangeListener('cl-count');
        PatternsService.notifyChange();
        assert.equal(count, 1);
    });
});
