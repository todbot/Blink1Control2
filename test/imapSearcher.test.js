'use strict';

// Tests for app/server/imapSearcher.js, using a pretend mail server

const { describe, it, before, beforeEach, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const net = require('net');

const played = [];  // 'play' or 'stop'

// stubs, since the real ones need Electron
function stub(file, exports) {
    require.cache[require.resolve(file)] = { loaded: true, exports: exports };
}
stub('../app/server/patternsService', {
    playPatternFrom: function() { played.push('play'); },
    stopPatternFrom: function() { played.push('stop'); },
});
stub('../app/secrets', { decrypt: function() { return 'password'; } });

const Eventer = require('../app/eventer');
const ImapSearcher = require('../app/server/imapSearcher');

// ─── Pretend mail server ──────────────────────────────────────────────────────

let emails;         // [{ uid, seen, subject, from }]
let uidValidity;
const sockets = new Set();

// tell app about a change
const send = (line) => sockets.forEach((s) => s.write(line + '\r\n'));

const server = net.createServer(function(socket) {
    let buffer = '';
    let idleTag;
    const reply = (line) => socket.write(line + '\r\n');

    const handle = function(line) {
        if (line === 'DONE') { return reply(idleTag + ' OK'); }
        const [tag, cmd] = line.split(' ');
        if (cmd === 'IDLE') {
            idleTag = tag;
            return reply('+ idling');
        }
        if (cmd === 'CAPABILITY') { reply('* CAPABILITY IMAP4rev1 IDLE'); }
        if (cmd === 'LIST') { reply('* LIST () "/" INBOX'); }
        if (cmd === 'SELECT') {
            reply('* ' + emails.length + ' EXISTS');
            reply('* OK [UIDVALIDITY ' + uidValidity + ']');
            reply('* OK [UIDNEXT ' + (emails.length + 1) + ']');
        }
        if (/SEARCH/.test(line)) {
            const [, startUid] = line.match(/(\d+):\*/);
            const [, subject] = line.match(/ SUBJECT "(.*?)"/) || [];
            const [, from] = line.match(/ FROM "(.*?)"/) || [];
            const found = emails.filter((e) => e.uid >= startUid && !(e.seen && / UNSEEN/.test(line)) &&
                (!subject || e.subject.includes(subject)) && (!from || e.from.includes(from)));
            reply('* SEARCH ' + found.map((e) => e.uid).join(' '));
        }
        reply(tag + ' OK');
    };

    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => {});
    socket.on('data', function(data) {
        const lines = (buffer + data).split('\r\n');
        buffer = lines.pop();
        lines.forEach(handle);
    });
    reply('* OK [CAPABILITY IMAP4rev1 IDLE] hi');
});

function newEmails(count, subject = 'hi', from = 'me@example.com') {
    for (let i = 0; i < count; i++) { emails.push({ uid: emails.length + 1, seen: false, subject, from }); }
    send('* ' + emails.length + ' EXISTS');
}

function readEmails(list = emails) {
    list.forEach(function(e) {
        e.seen = true;
        send('* ' + e.uid + ' FETCH (UID ' + e.uid + ' FLAGS (\\Seen))');
    });
}

function disconnect() {
    sockets.forEach((s) => s.destroy());
    sockets.clear();
    Eventer.clearStatuses();
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

let searcher;

// wait for app to find this many emails
async function found(count) {
    const text = count + (count === 1 ? ' msg matches' : ' msgs match');
    const last = () => (Eventer.getStatuses(1)[0] || {}).text;
    const end = Date.now() + 5000;
    while (last() !== text) {
        if (Date.now() > end) { throw new Error('wanted "' + text + '" but got "' + last() + '"'); }
        await new Promise((r) => setTimeout(r, 10));
    }
}

async function startRule(rule) {
    searcher = new ImapSearcher({ name: 'test', host: '127.0.0.1', port: server.address().port, useSSL: false,
        username: 'user', passwordHash: 'x', triggerType: 'unread', triggerVal: '2', triggerOff: true,
        patternId: 'policecar', ...rule });
    searcher.start();
    await found(0);
}

before(async function() {
    ImapSearcher.retrySecs = 0.1;
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
});
beforeEach(function() {
    emails = [];
    newEmails(1);
    readEmails();
    newEmails(1);
    uidValidity = 1;
    played.length = 0;
    Eventer.clearStatuses();
});
afterEach(function() {
    searcher.stop();
    disconnect();
});
after(function() { server.close(); });

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('unread email count', function() {
    it('plays pattern once there are enough', async function() {
        await startRule({ triggerVal: '3' });
        for (const n of [1, 2]) {
            newEmails(1);
            await found(n);
            assert.deepEqual(played, []);
        }
        newEmails(1);
        await found(3);
        assert.deepEqual(played, ['play']);
    });
    it('plays again for each new email', async function() {
        await startRule();
        newEmails(2);
        await found(2);
        newEmails(1);
        await found(3);
        assert.deepEqual(played, ['play', 'play']);
    });
    it('does not play again when some are read', async function() {
        await startRule();
        newEmails(3);
        await found(3);
        readEmails(emails.slice(0, -2));
        await found(2);
        assert.deepEqual(played, ['play']);
    });
    it('turns off when read, then plays again', async function() {
        await startRule();
        newEmails(2);
        await found(2);
        readEmails();
        await found(0);
        assert.deepEqual(played, ['play', 'stop']);
        newEmails(2);
        await found(2);
        assert.deepEqual(played, ['play', 'stop', 'play']);
    });
    it('does not turn off if not set to', async function() {
        await startRule({ triggerOff: false });
        newEmails(2);
        await found(2);
        readEmails();
        await found(0);
        assert.deepEqual(played, ['play']);
    });
});

const textRules = [
    { name: 'subject', rule: { triggerType: 'subject', triggerVal: 'server down' }, match: ['the server down again'] },
    { name: 'sender', rule: { triggerType: 'sender', triggerVal: 'boss at' }, match: ['hi', 'my boss at work'] },
];
textRules.forEach(function({ name, rule, match }) {
    describe(name + ' contains', function() {
        it('plays pattern if it matches', async function() {
            await startRule(rule);
            newEmails(1);
            newEmails(1, ...match);
            await found(1);
            assert.deepEqual(played, ['play']);
        });
        it('plays again for each new match', async function() {
            await startRule(rule);
            newEmails(1, ...match);
            await found(1);
            newEmails(1, ...match);
            await found(2);
            assert.deepEqual(played, ['play', 'play']);
        });
        it('turns off when read, then plays again', async function() {
            await startRule(rule);
            newEmails(1, ...match);
            await found(1);
            readEmails();
            await found(0);
            assert.deepEqual(played, ['play', 'stop']);
            newEmails(1, ...match);
            await found(1);
            assert.deepEqual(played, ['play', 'stop', 'play']);
        });
    });
});

describe('connection drops', function() {
    it('emails that arrive while disconnected count', async function() {
        await startRule();
        disconnect();
        newEmails(2);
        await found(2);
        assert.deepEqual(played, ['play']);
    });
    it('adds to emails from before', async function() {
        await startRule();
        newEmails(1);
        await found(1);
        disconnect();
        newEmails(1);
        await found(2);
        assert.deepEqual(played, ['play']);
    });
    it('does not play again for the same emails', async function() {
        await startRule();
        newEmails(2);
        await found(2);
        disconnect();
        await found(2);
        assert.deepEqual(played, ['play']);
    });
    it('turns off if read while disconnected', async function() {
        await startRule();
        newEmails(2);
        await found(2);
        disconnect();
        readEmails();
        await found(0);
        assert.deepEqual(played, ['play', 'stop']);
    });
    it('turns off if read after reconnecting', async function() {
        await startRule();
        newEmails(2);
        await found(2);
        disconnect();
        await found(2);
        readEmails();
        await found(0);
        assert.deepEqual(played, ['play', 'stop']);
    });
    it('plays again if those were read and more arrived while disconnected', async function() {
        await startRule();
        newEmails(2);
        await found(2);
        disconnect();
        readEmails();
        newEmails(2);
        await found(2);
        assert.deepEqual(played, ['play', 'play']);
    });
    it('starts over if server renumbered the emails', async function() {
        await startRule();
        disconnect();
        uidValidity++;
        newEmails(2);
        await found(0);
        assert.deepEqual(played, []);
        newEmails(2);
        await found(2);
        assert.deepEqual(played, ['play']);
    });
});
