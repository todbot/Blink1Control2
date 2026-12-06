#!/usr/bin/env node
// Sends test messages to an MQTT broker for a Blink1Control2 MQTT rule.
// Usage: node docs/manual-tests/mqtt-send.js [color|pattern|json] [topic]
// Pick the mode that matches the rule's "Parse output as" setting.
// Broker can be changed with MQTT_URL, MQTT_USER, MQTT_PASS env vars.

'use strict';

var path = require('path');
var mqtt = require(path.join(__dirname, '../../app/node_modules/mqtt'));

var url = process.env.MQTT_URL || 'mqtt://public.cloud.shiftr.io';
var username = process.env.MQTT_USER || 'public';
var password = process.env.MQTT_PASS || 'public';
var delayMillis = 3000;

// [message, expected result]
var tests = {
    color: [
        ['#ff0000', 'red'],
        ['#0f0', 'green'],
        ['blue', 'blue'],
        ['the light is #ff00ff today', 'magenta'],
        ['color: orange ', 'orange'],
        ['notacolor', 'no change'],
    ],
    pattern: [
        ['pattern: ~blink:#ff0000-3-0.3', 'blinks red 3x'],
        ['pattern:"~blink:cyan-5-0.2"', 'blinks cyan 5x'],
        ['pattern:"red demo"', 'plays "red demo", if it exists'],
        ['pattern: ~off', 'off'],
        ['hello', 'no change'],
    ],
    json: [
        ['{"color":"#00ffff"}', 'cyan'],
        ['{"color":"purple"}', 'purple'],
        ['{"pattern":"~blink:yellow-3-0.3"}', 'blinks yellow 3x'],
        ['{"pattern":"~off"}', 'off'],
        ['{"foo":1}', 'no change'],
        ['not json', 'no change'],
    ],
};

function defaultTopic() {
    var d = new Date();
    return 'todbot/testblink1-' + d.getDate() + d.toLocaleString('en-US', {month: 'short'});
}

var mode = process.argv[2] || 'color';
var topic = process.argv[3] || defaultTopic();
var msgs = tests[mode];
if( !msgs ) {
    console.log('usage: node mqtt-send.js [' + Object.keys(tests).join('|') + '] [topic]');
    process.exit(1);
}

console.log('broker:', url, ' topic:', topic, ' mode:', mode);

var echoed = 0;
var client = mqtt.connect(url, {username: username, password: password, connectTimeout: 8000});

client.on('error', function(err) {
    console.log('error:', err.message);
    process.exit(1);
});

// subscribe to our own topic so we know the broker passed the messages along
client.on('message', function() { echoed++; });

client.on('connect', function() {
    client.subscribe(topic, function(err) {
        if( err ) { console.log('subscribe error:', err.message); process.exit(1); }
        sendNext(0);
    });
});

function sendNext(i) {
    if( i >= msgs.length ) {
        setTimeout(function() {
            console.log('broker echoed ' + echoed + '/' + msgs.length + ' messages');
            client.end();
            process.exitCode = (echoed === msgs.length) ? 0 : 1;
        }, 1000);
        return;
    }
    var m = msgs[i];
    console.log('  send: ' + JSON.stringify(m[0]) + '  -> expect: ' + m[1]);
    client.publish(topic, m[0]);
    setTimeout(function() { sendNext(i + 1); }, delayMillis);
}
