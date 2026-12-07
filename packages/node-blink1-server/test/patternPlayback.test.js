'use strict';

// patternPlayback.test.js — runtime playback behaviour of PatternsService.
//
// Covers:
//   - play / stop state flags
//   - serialize-mode queue: second play queues the first; stopping current
//     resumes the queued one (regression for the inverted filter bug)
//   - three-pattern LIFO stack ordering in serialize mode
//   - patterns that interrupt, replace, or stop others
//   - initialize() does not mutate the caller's input objects (regression for
//     the nconf circular-Timeout crash)
//
// No HTTP server or blink(1) hardware required.
// Patterns use 99 repeats and long step times so they never finish naturally
// during a synchronous test — termination is always explicit.

const { describe, it, before, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const Blink1Service = require('../lib/blink1Service');
const PatternsService = require('../lib/patternsService');

const noopEmitter = { emit: function() {} };

// Two long-running user patterns reused across most describe blocks.
const LONG_PATTERNS = [
    { name: 'alpha', id: 'alpha', pattern: '99,#ff0000,0.5,0,#000000,0.5,0', playing: false },
    { name: 'beta',  id: 'beta',  pattern: '99,#0000ff,0.5,0,#000000,0.5,0', playing: false },
];

// Reset the singleton to a known clean state.
function resetService(conf) {
    PatternsService.init({ emitter: noopEmitter });
    PatternsService.stopAllPatterns();
    PatternsService.initialize(
        conf || {},
        LONG_PATTERNS.map(function(p) { return Object.assign({}, p); })
    );
}

// ─── play / stop state ────────────────────────────────────────────────────────

describe('play and stop state', function() {
    var alpha, beta;

    before(function() {
        resetService();
        alpha = PatternsService.getAllPatterns().find(function(p) { return p.name === 'alpha'; });
        beta  = PatternsService.getAllPatterns().find(function(p) { return p.name === 'beta'; });
    });
    afterEach(function() { PatternsService.stopAllPatterns(); });

    it('pattern.playing is true after playPatternFrom()', function() {
        PatternsService.playPatternFrom('test', alpha.id);
        assert.equal(alpha.playing, true);
    });

    it('getPlayingPatternId() returns the active id', function() {
        PatternsService.playPatternFrom('test', alpha.id);
        assert.equal(PatternsService.getPlayingPatternId(), alpha.id);
    });

    it('getPlayingPatternName() returns the active name', function() {
        PatternsService.playPatternFrom('test', alpha.id);
        assert.equal(PatternsService.getPlayingPatternName(), 'alpha');
    });

    it('pattern.playing is false after stopPattern()', function() {
        PatternsService.playPatternFrom('test', alpha.id);
        PatternsService.stopPattern(alpha.id);
        assert.equal(alpha.playing, false);
    });

    it('getPlayingPatternId() is undefined after stopPattern()', function() {
        PatternsService.playPatternFrom('test', alpha.id);
        PatternsService.stopPattern(alpha.id);
        assert.equal(PatternsService.getPlayingPatternId(), undefined);
    });

    it('playPatternFrom() resets playpos and playcount on each new play', function() {
        PatternsService.playPatternFrom('test', alpha.id);
        PatternsService.stopPattern(alpha.id);
        // Second play should restart from the beginning without errors.
        assert.doesNotThrow(function() { PatternsService.playPatternFrom('test', alpha.id); });
        assert.equal(alpha.playing, true);
    });

    it('stopping a non-playing pattern is a safe no-op', function() {
        assert.doesNotThrow(function() { PatternsService.stopPattern(beta.id); });
    });
});

// ─── serialize mode: two-pattern queue ───────────────────────────────────────

describe('serialize mode: two-pattern queue', function() {
    var alpha, beta;

    before(function() {
        resetService({ playingSerialize: true });
        alpha = PatternsService.getAllPatterns().find(function(p) { return p.name === 'alpha'; });
        beta  = PatternsService.getAllPatterns().find(function(p) { return p.name === 'beta'; });
    });
    afterEach(function() { PatternsService.stopAllPatterns(); });

    it('starting a second pattern switches the active pattern', function() {
        PatternsService.playPatternFrom('test', alpha.id);
        PatternsService.playPatternFrom('test', beta.id);
        assert.equal(PatternsService.getPlayingPatternName(), 'beta');
    });

    it('stopping the active pattern resumes the queued one', function() {
        // Regression: the queue filter was inverted — it removed every pattern
        // *except* the one being stopped, leaving the queue empty so the
        // previously-queued pattern never resumed.
        PatternsService.playPatternFrom('test', alpha.id);
        PatternsService.playPatternFrom('test', beta.id);
        assert.equal(PatternsService.getPlayingPatternName(), 'beta');

        PatternsService.stopPattern(beta.id);
        assert.equal(
            PatternsService.getPlayingPatternName(), 'alpha',
            'alpha should resume after beta is stopped'
        );
    });

    it('stopAllPatterns() clears the queue — queued pattern does not resume', function() {
        PatternsService.playPatternFrom('test', alpha.id);
        PatternsService.playPatternFrom('test', beta.id);
        PatternsService.stopAllPatterns();
        assert.equal(PatternsService.getPlayingPatternId(), undefined);
    });

    it('replaying the same pattern while it is already active is handled gracefully', function() {
        PatternsService.playPatternFrom('test', alpha.id);
        assert.doesNotThrow(function() { PatternsService.playPatternFrom('test', alpha.id); });
        assert.equal(PatternsService.getPlayingPatternName(), 'alpha');
    });
});

// ─── serialize mode: three-pattern LIFO stack ────────────────────────────────

describe('serialize mode: three-pattern LIFO stack', function() {
    var alpha, beta, gamma;

    before(function() {
        resetService({ playingSerialize: true });
        // Add a third pattern for this block only.
        PatternsService.savePattern({
            name: 'gamma', repeats: 99, playing: false,
            colors: [
                { rgb: '#00ff00', time: 0.5, ledn: 0 },
                { rgb: '#000000', time: 0.5, ledn: 0 },
            ],
        });
        alpha = PatternsService.getAllPatterns().find(function(p) { return p.name === 'alpha'; });
        beta  = PatternsService.getAllPatterns().find(function(p) { return p.name === 'beta'; });
        gamma = PatternsService.getAllPatterns().find(function(p) { return p.name === 'gamma'; });
    });
    afterEach(function() { PatternsService.stopAllPatterns(); });

    it('queue is LIFO: stopping top resumes most-recently queued pattern', function() {
        PatternsService.playPatternFrom('test', alpha.id); // alpha active; queue: []
        PatternsService.playPatternFrom('test', beta.id);  // beta active;  queue: [alpha]
        PatternsService.playPatternFrom('test', gamma.id); // gamma active; queue: [alpha, beta]

        assert.equal(PatternsService.getPlayingPatternName(), 'gamma');

        PatternsService.stopPattern(gamma.id);
        assert.equal(
            PatternsService.getPlayingPatternName(), 'beta',
            'beta should resume after gamma is stopped'
        );

        PatternsService.stopPattern(beta.id);
        assert.equal(
            PatternsService.getPlayingPatternName(), 'alpha',
            'alpha should resume after beta is stopped'
        );
    });
});

// ─── initialize() does not mutate input objects ───────────────────────────────

describe('initialize() does not mutate the caller\'s input objects', function() {
    afterEach(function() { PatternsService.stopAllPatterns(); });

    it('colors and repeats are not written back to the original object', function() {
        PatternsService.init({ emitter: noopEmitter });
        PatternsService.stopAllPatterns();

        var original = [{ name: 'ref', pattern: '2,#ff0000,0.1,0,#000000,0.1,0', playing: false }];
        PatternsService.initialize({}, original);

        assert.ok(!('colors'  in original[0]), 'colors leaked into caller\'s object');
        assert.ok(!('repeats' in original[0]), 'repeats leaked into caller\'s object');
    });

    it('timer from playback does not leak back into the caller\'s object', function() {
        // Regression: initialize() used to mutate the nconf-owned objects in
        // place, so pattern.timer from playback was written directly into
        // nconf's store, causing JSON.stringify to throw on the next config
        // save (circular Timeout reference).
        PatternsService.init({ emitter: noopEmitter });
        PatternsService.stopAllPatterns();

        var original = [{ name: 'mut', pattern: '99,#ff0000,0.5,0,#000000,0.5,0', playing: false }];
        PatternsService.initialize({}, original);

        var p = PatternsService.getAllPatterns().find(function(p) { return p.name === 'mut'; });
        PatternsService.playPatternFrom('test', p.name); // look up by name — no id in initialize() input

        assert.ok(!('timer' in original[0]),
            'timer must not appear on the caller-supplied pattern object');
    });
});

// ─── patterns that interrupt others ──────────────────────────────────────────

[false, true].forEach(function(serialize) {
    describe('interrupting a pattern, serialize ' + (serialize ? 'on' : 'off'), function() {
        // lots of short repeats, but they do end, in case a test fails to stop one
        const RED   = '200,#ff0000,0.02,0';
        const GREEN = '200,#00ff00,0.02,0';

        const find   = function(name) { return PatternsService.getAllPatterns().find(function(p) { return p.name === name; }); };
        const wait   = function(ms) { return new Promise(function(r) { setTimeout(r, ms); }); };
        const rgb    = function() { return Blink1Service.getCurrentColor().toHexString(); };
        // is it actually moving, not just marked as playing?
        const isMoving = async function(patt) {
            const count = patt.playcount;
            await wait(150);
            return patt.playcount > count;
        };

        beforeEach(function() {
            PatternsService.stopAllPatterns();
            PatternsService.init({ emitter: noopEmitter });
            PatternsService.initialize({ playingSerialize: serialize }, [
                { name: 'loop',  id: 'loop',  pattern: RED },
                { name: 'short', id: 'short', pattern: '3,#0000ff,0.02,0,#000000,0.02,0' },
            ]);
        });
        afterEach(function() { PatternsService.stopAllPatterns(); });

        ['nosuchpattern', '~nope', '~pattern:a:b:1,#ff0000', '~pattern:nocolors:3', '~pattern-stop:groovy', '~pattern-stop:nosuchpattern'].forEach(function(bad) {
            it('"' + bad + '" leaves it playing', async function() {
                PatternsService.playPatternFrom('rule1', 'loop');
                PatternsService.playPatternFrom('rule1', bad);
                assert.ok(await isMoving(find('loop')));
            });
        });

        ['rule1', 'rule2'].forEach(function(source) {
            it('~pattern-stop: from ' + source + ' stops one started by rule1', async function() {
                PatternsService.playPatternFrom('rule1', 'loop');
                PatternsService.playPatternFrom(source, '~pattern-stop:loop');
                assert.ok(!await isMoving(find('loop')));
                assert.equal(PatternsService.getPlayingPatternId(), undefined);
            });

            it('~pattern from ' + source + ' replaces one with same name started by rule1', async function() {
                PatternsService.playPatternFrom('rule1', '~pattern:x:' + RED);
                const old = find('x');
                PatternsService.playPatternFrom(source, '~pattern:x:' + GREEN);
                assert.notEqual(find('x'), old);
                assert.ok(await isMoving(find('x')));
                assert.equal(rgb(), '#00ff00');
                assert.ok(!await isMoving(old), 'old one should have stopped');
            });

            it('old ~pattern does not come back after one from ' + source + ' ends', async function() {
                PatternsService.playPatternFrom('rule1', '~pattern:x:' + RED);
                const old = find('x');
                PatternsService.playPatternFrom(source, '~pattern:x:2,#00ff00,0.02,0');
                await wait(150);
                assert.equal(rgb(), '#00ff00');
                assert.equal(find('x'), undefined);
                assert.ok(!await isMoving(old));
                assert.equal(PatternsService.getPlayingPatternId(), undefined);
            });

            it('playing it again from ' + source + ' does not make it loop forever', async function() {
                PatternsService.playPatternFrom('rule1', 'short');
                await wait(30);
                PatternsService.playPatternFrom(source, 'short');
                await wait(300);
                assert.ok(!await isMoving(find('short')));
                assert.equal(PatternsService.getPlayingPatternId(), undefined);
            });
        });

        // ways a playing pattern could be lost track of, then never stop
        const changes = {
            'deleting': () => PatternsService.deletePattern('loop'),
            'replacing': () => PatternsService.savePattern(PatternsService.newPatternFromString('loop', GREEN)),
            'locking': () => {  // like the GUI does
                const copy = PatternsService._getState().allPatterns.find(p => p.id === 'loop');
                PatternsService.savePattern(Object.assign(copy, { locked: true }));
            },
        };
        Object.keys(changes).forEach(function(what) {
            it(what + ' a pattern stops it', async function() {
                PatternsService.playPatternFrom('rule1', 'loop');
                const old = find('loop');
                assert.ok(await isMoving(old));
                changes[what]();
                assert.ok(!await isMoving(old));
                assert.equal(PatternsService.getPlayingPatternId(), undefined);
                assert.ok(!find('loop') || !find('loop').playing);
            });

            it(what + ' a pattern that is not playing leaves others alone', async function() {
                PatternsService.playPatternFrom('rule1', 'short');
                const color = rgb();
                changes[what]();
                assert.equal(rgb(), color);
                assert.equal(PatternsService.getPlayingPatternId(), 'short');
            });

            it(what + ' a pattern that was interrupted keeps it from resuming', { skip: !serialize && 'only if serialize on' }, async function() {
                PatternsService.playPatternFrom('rule1', 'loop');
                const old = find('loop');
                PatternsService.playPatternFrom('rule2', 'short');
                changes[what]();
                assert.equal(PatternsService.getPlayingPatternId(), 'short');
                await wait(300);
                assert.ok(!await isMoving(old));
                assert.equal(PatternsService.getPlayingPatternId(), undefined);
            });

            it(what + ' a pattern resumes the one it interrupted', { skip: !serialize && 'only if serialize on' }, async function() {
                PatternsService.playPatternFrom('rule1', '~pattern:x:' + RED);
                PatternsService.playPatternFrom('rule2', 'loop');
                changes[what]();
                assert.equal(PatternsService.getPlayingPatternId(), 'x');
                assert.ok(await isMoving(find('x')));
            });
        });

        it('bad ~pattern does not stop a good one with same name', async function() {
            PatternsService.playPatternFrom('rule1', '~pattern:x:' + RED);
            assert.equal(PatternsService.playPatternFrom('rule1', '~pattern:x:3'), false);
            assert.ok(find('x') && await isMoving(find('x')));
        });

        it('replacing a paused ~pattern keeps the old one from resuming', { skip: !serialize && 'only paused if serialize on' }, async function() {
            PatternsService.playPatternFrom('rule1', '~pattern:x:' + RED);
            const old = find('x');
            PatternsService.playPatternFrom('rule1', 'loop');
            PatternsService.playPatternFrom('rule2', '~pattern:x:2,#00ff00,0.02,0');
            await wait(150);
            assert.ok(await isMoving(find('loop')), 'loop should resume');
            PatternsService.playPatternFrom('rule1', '~pattern-stop:loop');
            assert.ok(!await isMoving(old));
        });

        it('it resumes after', { skip: !serialize && 'only if serialize on' }, async function() {
            PatternsService.playPatternFrom('rule1', 'loop');
            PatternsService.playPatternFrom('rule2', 'short');
            assert.equal(PatternsService.getPlayingPatternName(), 'short');
            await wait(300);
            assert.equal(PatternsService.getPlayingPatternName(), 'loop');
            assert.ok(await isMoving(find('loop')));
        });
    });
});
