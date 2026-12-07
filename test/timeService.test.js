'use strict';

// Tests for app/server/timeService.js, using a pretend clock

const { describe, it, beforeEach, after, mock } = require('node:test');
const assert = require('node:assert/strict');

const played = [];

// stub, since the real one loads node-hid, which is built for Electron
require.cache[require.resolve('../app/server/patternsService')] = {
    loaded: true,
    exports: { playPatternFrom: function() { played.push(new Date().toString().slice(0, 24)); } },
};
const TimeService = require('../app/server/timeService');

const time = (str) => new Date(str).getTime();

// the times a rule goes off, while app runs from start to end
function runApp(rule, start, end) {
    TimeService.rules = [{ type: 'time', name: 'test', enabled: true, patternId: 'policecar', ...rule }];
    TimeService.lastCheck = undefined;
    for (let t = time(start); t <= time(end); t += 1000) { checkAt(t); }
    return played;
}

function checkAt(t) {
    mock.timers.setTime(t);
    TimeService.checkTime();
}

mock.timers.enable({ apis: ['Date'], now: time('2026-12-07T00:00:00') });
beforeEach(function() { played.length = 0; });
after(function() { mock.timers.reset(); });

describe('hourly and daily alarms', function() {
    it('hourly', function() {
        assert.deepEqual(runApp({ alarmType: 'hourly', alarmMinutes: 30 }, '2026-12-07T01:00:00', '2026-12-07T03:00:00'),
            ['Mon Dec 07 2026 01:30:00', 'Mon Dec 07 2026 02:30:00']);
    });

    it('hourly, on the hour', function() {
        assert.deepEqual(runApp({ alarmType: 'hourly', alarmMinutes: 0 }, '2026-12-07T01:30:00', '2026-12-07T03:30:00'),
            ['Mon Dec 07 2026 02:00:00', 'Mon Dec 07 2026 03:00:00']);
    });

    [['am', 5, '05'], ['pm', 5, '17'], ['am', 12, '00'], ['pm', 12, '12']].forEach(function([mode, hours, expected]) {
        it('daily at ' + hours + ':00 ' + mode, function() {
            assert.deepEqual(runApp({ alarmType: 'daily', alarmHours: hours, alarmMinutes: 0, alarmTimeMode: mode },
                '2026-12-06T23:50:00', '2026-12-08T23:50:00'),
                ['Mon Dec 07 2026 ' + expected + ':00:00', 'Tue Dec 08 2026 ' + expected + ':00:00']);
        });
    });

    it('goes off a little late if app was busy', function() {
        runApp({ alarmType: 'hourly', alarmMinutes: 30 }, '2026-12-07T01:00:00', '2026-12-07T01:29:59');
        for (const t of ['01:30:07', '01:30:08', '01:30:59', '01:31:00']) { checkAt(time('2026-12-07T' + t)); }
        assert.deepEqual(played, ['Mon Dec 07 2026 01:30:07']);
    });

    it('not if computer was asleep', function() {
        runApp({ alarmType: 'hourly', alarmMinutes: 30 }, '2026-12-07T01:00:00', '2026-12-07T01:10:00');
        for (const t of ['01:31:00', '01:31:01', '02:00:00']) { checkAt(time('2026-12-07T' + t)); }
        assert.deepEqual(played, []);
    });

    it('not if app started after it', function() {
        assert.deepEqual(runApp({ alarmType: 'hourly', alarmMinutes: 30 }, '2026-12-07T01:30:07', '2026-12-07T02:00:00'), []);
    });

    it('not if disabled', function() {
        assert.deepEqual(runApp({ alarmType: 'hourly', alarmMinutes: 30, enabled: false },
            '2026-12-07T01:00:00', '2026-12-07T03:00:00'), []);
    });
});

describe('elapsed time alarms', function() {
    ['00:05:10', '09:30:10', '12:30:10', '14:30:10', '23:59:10'].forEach(function(t) {
        ['am', 'pm'].forEach(function(mode) { // could be set from when it was a daily alarm
            it('goes off just once, at ' + t + ' with ' + mode, function() {
                assert.deepEqual(runApp({ alarmType: 'countdown', alarmMinutes: 10, alarmTimeMode: mode, alarmAt: time('2026-12-07T' + t) },
                    '2026-12-07T00:00:00', '2026-12-09T00:00:00'), ['Mon Dec 07 2026 ' + t]);
            });
        });
    });

    it('not if disabled', function() {
        assert.deepEqual(runApp({ alarmType: 'countdown', enabled: false, alarmAt: time('2026-12-07T01:30:00') },
            '2026-12-07T01:00:00', '2026-12-07T02:00:00'), []);
    });

    it('not if app was not running', function() {
        const rule = { alarmType: 'countdown', alarmAt: time('2026-12-07T01:30:00') };
        runApp(rule, '2026-12-07T01:00:00', '2026-12-07T01:10:00');
        assert.deepEqual(runApp(rule, '2026-12-07T02:00:00', '2026-12-07T03:00:00'), []);
    });

    it('goes off when computer wakes up, if it was asleep', function() {
        runApp({ alarmType: 'countdown', alarmAt: time('2026-12-07T01:30:00') }, '2026-12-07T01:00:00', '2026-12-07T01:10:00');
        for (const t of ['02:00:00', '02:00:01']) { checkAt(time('2026-12-07T' + t)); }
        assert.deepEqual(played, ['Mon Dec 07 2026 02:00:00']);
    });

    it('old ones do not go off every day', function() {
        assert.deepEqual(runApp({ alarmType: 'countdown', alarmHours: 9, alarmMinutes: 30, alarmTimeMode: 'am' },
            '2026-12-07T00:00:00', '2026-12-08T23:59:59'), []);
    });
});
