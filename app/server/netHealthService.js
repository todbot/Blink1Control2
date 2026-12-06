/**
 * Network Health Service
 *
 * Periodically checks if a host or site is up, plays a pattern when it
 * goes down and (optionally) another when it comes back.
 *
 * Check types:
 * - ping: system 'ping' command
 * - tcp:  connect to host:port
 * - http: GET an http:// or https:// URL, up if status < 400
 */

'use strict';

var execFile = require('child_process').execFile;
var net = require('net');
var needle = require('needle');
var electron = require('electron');

var conf = require('../configuration');
var log = require('../logger');
var Eventer = require('../eventer');

var PatternsService = require('./patternsService');

// wifi takes a few secs to reconnect after wake
var RESUME_GRACE_MILLIS = 15000;

var resumeHooked = false;
var lastResume = 0;

var NetHealthService = {
    config: {},
    rules: [],
    ruleTimers: [],
    runningPings: [],
    lastUp: {},      // rule.name -> true/false, undefined before first check
    inFlight: {},
    generation: 0,
    offlineNotified: false,

    start: function() {
        var self = this;
        log.msg("NetHealthService.start");
        self.config = conf.readSettings('eventServices:netHealthService');
        if( !self.config ) {
            self.config = {
                type: 'nethealth',
                service: 'netHealthService',
                enabled: true,
            };
            conf.saveSettings('eventServices:netHealthService', self.config);
        }
        if( !self.config.enabled ) {
            log.msg("NetHealthService: disabled");
            return;
        }
        if( !resumeHooked ) {
            resumeHooked = true;
            electron.powerMonitor.on('resume', function() { lastResume = Date.now(); });
        }
        var allrules = conf.readSettings('eventRules') || [];
        self.rules = allrules.filter( function(r) { return r.type === 'nethealth' && r.enabled; } );
        self.rules.map( function(rule) {
            if( !rule.target ) {
                log.error("NetHealthService.start: bad conf ", rule);
                return;
            }
            var secs = Math.max(1, Number(rule.intervalSecs) || 60);
            self.runRule(rule);
            self.ruleTimers.push( setInterval( self.runRule.bind(self, rule), secs * 1000) );
        });
    },

    stop: function() {
        var self = this;
        log.msg("NetHealthService.stop");
        self.ruleTimers.map( function(timer) { clearInterval(timer); } );
        self.ruleTimers = [];
        self.runningPings.map( function(child) { try { child.kill(); } catch(e) {} } );
        self.runningPings = [];
        // else a looping down pattern is orphaned: after reload nothing knows it was down
        self.rules.map( function(rule) {
            if( self.lastUp[rule.name] === false ) { self.stopDown(rule); }
        });
        self.rules = [];
        self.lastUp = {};
        self.inFlight = {};
        self.offlineNotified = false;
        self.generation++;
    },

    reloadConfig: function() {
        this.stop();
        this.start();
    },

    isOffline: function() {
        return !electron.net.isOnline() || (Date.now() - lastResume < RESUME_GRACE_MILLIS);
    },

    // calls callback(error, info) once; error is null if up
    checkRule: function(rule, callback) {
        var self = this;
        var timeoutSecs = Math.max(1, Number(rule.timeoutSecs) || 5);
        var target = (rule.target || '').trim();
        var startMillis = Date.now();
        var done = false;
        var finish = function(err, info) {
            if( done ) { return; }
            done = true;
            callback(err, err ? null : (info || 'up ' + (Date.now() - startMillis) + 'ms'));
        };
        if( !target ) { return finish('no target'); }

        if( rule.checkType === 'ping' ) {
            if( target.startsWith('-') || /\s/.test(target) ) { return finish('bad host: ' + target); }
            var args;
            if( process.platform === 'win32' ) { args = ['-n', '1', '-w', String(timeoutSecs * 1000), target]; }
            else if( process.platform === 'darwin' ) { args = ['-c', '1', '-t', String(timeoutSecs), target]; }
            else { args = ['-c', '1', '-W', String(timeoutSecs), target]; }
            var child = execFile('ping', args, { timeout: (timeoutSecs + 2) * 1000, windowsHide: true },
                function(err, stdout) {
                    self.runningPings = self.runningPings.filter( function(c) { return c !== child; } );
                    // win ping exits 0 on "Destination host unreachable", so look for "TTL=54" or
                    // "time<1ms" (IPv6 has no TTL). No words, since output is localized
                    if( err ) { finish(err.code === 'ENOENT' ? 'ping command not found' : 'no reply'); }
                    else if( process.platform === 'win32' && !/[<=]\d/.test(stdout) ) { finish('no reply'); }
                    else { finish(null); }
                });
            self.runningPings.push(child);
        }
        else if( rule.checkType === 'tcp' ) {
            var idx = target.lastIndexOf(':');
            var host = target.substring(0, idx).replace(/^\[|\]$/g, '');
            var port = parseInt(target.substring(idx + 1));
            if( idx < 1 || !(port > 0 && port < 65536) ) { return finish('bad host:port: ' + target); }
            var sock = net.connect({ host: host, port: port });
            sock.setTimeout(timeoutSecs * 1000);
            sock.on('connect', function() { sock.destroy(); finish(null); });
            sock.on('timeout', function() { sock.destroy(); finish('timeout'); });
            sock.on('error', function(err) { sock.destroy(); finish(err.code || err.message); });
        }
        else if( rule.checkType === 'http' ) {
            needle.get(target, {
                follow_max: 5, parse: false, decode: false, rejectUnauthorized: true,
                open_timeout: timeoutSecs * 1000, response_timeout: timeoutSecs * 1000,
                read_timeout: timeoutSecs * 1000,
            }, function(err, response) {
                if( err ) { finish(err.code || err.message); }
                else if( response.statusCode >= 400 ) { finish('HTTP ' + response.statusCode); }
                else { finish(null, 'HTTP ' + response.statusCode + ' ' + (Date.now() - startMillis) + 'ms'); }
            });
        }
        else {
            finish('unknown check type: ' + rule.checkType);
        }
    },

    testRule: function(rule, callback) {
        this.checkRule(rule, callback);
    },

    // stopPattern() would fade to the pattern's last color even if not playing
    stopDown: function(rule) {
        if( rule.patternId && PatternsService.getPatternById(rule.patternId).playing ) {
            PatternsService.stopPatternFrom(rule.name, rule.patternId, rule.blink1Id);
        }
    },

    addStatus: function(type, rule, text) {
        Eventer.addStatus({ type: type, source: 'nethealth', id: rule.name, text: text });
    },

    runRule: function(rule) {
        var self = this;
        if( self.isOffline() ) {
            if( !self.offlineNotified ) {
                self.offlineNotified = true;
                self.rules.map( function(r) { self.addStatus('info', r, 'offline, skipped'); } );
            }
            return;
        }
        self.offlineNotified = false;
        if( self.inFlight[rule.name] ) { return; }
        self.inFlight[rule.name] = true;
        var gen = self.generation;

        self.checkRule(rule, function(err, info) {
            if( gen !== self.generation ) { return; } // finished after stop()
            self.inFlight[rule.name] = false;
            var wasUp = self.lastUp[rule.name];
            var isUp = !err;
            self.lastUp[rule.name] = isUp;
            log.msg("NetHealthService.runRule:", rule.name, isUp, err || info);

            if( !isUp && wasUp !== false ) {
                PatternsService.playPatternFrom(rule.name, rule.patternId, rule.blink1Id);
                self.addStatus('trigger', rule, 'down: ' + err);
            }
            else if( isUp && wasUp === false ) {
                self.stopDown(rule);
                if( rule.upPatternId ) {
                    PatternsService.playPatternFrom(rule.name, rule.upPatternId, rule.blink1Id);
                }
                self.addStatus('trigger', rule, 'up: ' + info);
            }
            else {
                self.addStatus('info', rule, isUp ? info : 'down: ' + err);
            }
        });
    },
};

module.exports = NetHealthService;
