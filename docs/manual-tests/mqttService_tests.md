# MqttService Tests

These use the free public broker at shiftr.io, so no local broker is
needed. Anyone can read or publish to it, so never use real credentials
or topics there.

| Setting | Value |
|---|---|
| MQTT URL | `mqtt://public.cloud.shiftr.io` |
| MQTT username | `public` |
| MQTT password | `public` |
| MQTT Topic | `todbot/testblink1-<date>`, e.g. `todbot/testblink1-30Nov` |

The date in the topic keeps one test session from seeing another's
leftover messages.

## Setup

1. In Blink1Control2, add an MQTT event source with the settings above.
2. Pick a "Parse output as" type (color, pattern or JSON).
3. Press **Test**. It should say
   `Connected to mqtt://public.cloud.shiftr.io`.
4. Save the rule.

## Test script

`docs/manual-tests/mqtt-send.js` sends a set of test messages, 3 seconds apart,
and prints what the blink(1) should do for each one. Pick the mode that
matches the rule's "Parse output as" setting:

```bash
node docs/manual-tests/mqtt-send.js color     # "Parse output as color"
node docs/manual-tests/mqtt-send.js pattern   # "Parse output as pattern name"
node docs/manual-tests/mqtt-send.js json      # "Parse output as JSON"
```

The topic defaults to today's `todbot/testblink1-<date>`. Give a second
argument to use another one. To use a different broker, set
`MQTT_URL`, `MQTT_USER` and `MQTT_PASS`.

The script also subscribes to the topic itself and ends with
`broker echoed N/N messages`. If that count is short, the problem is
the broker or network, not Blink1Control2.

## One-off messages

The `mqtt` CLI installed with the app's dependencies can send a single
message (`-h` is the host, `-H` is help):

```bash
app/node_modules/.bin/mqtt pub -h public.cloud.shiftr.io \
  -u public -P public -t todbot/testblink1-30Nov -m '#ff00ff'
```

Use `mqtt sub` with the same options to watch the topic.

## Message parsing

The event list only shows triggers, not MQTT errors or connection
status. "No change" means the blink(1) does nothing and no event is
logged. Turn on debug logging to see the errors.

### Parse output as color

| Message | Expected |
|---|---|
| `#ff0000` | red |
| `#0f0` | green |
| `blue` | blue (whole message as a color name) |
| `the light is #ff00ff today` | magenta (hex color found in text) |
| `color: orange ` | orange (needs whitespace after the name) |
| `notacolor` | no change |

### Parse output as pattern name

| Message | Expected |
|---|---|
| `pattern: ~blink:#ff0000-3-0.3` | blinks red 3x |
| `pattern:"~blink:cyan-5-0.2"` | blinks cyan 5x |
| `pattern:"red demo"` | plays "red demo", if that pattern exists |
| `pattern: ~off` | off |
| `hello` | no change |

### Parse output as JSON

| Message | Expected |
|---|---|
| `{"color":"#00ffff"}` | cyan |
| `{"color":"purple"}` | purple |
| `{"pattern":"~blink:yellow-3-0.3"}` | blinks yellow 3x |
| `{"pattern":"~off"}` | off |
| `{"foo":1}` | no change |
| `not json` | no change |

## Connection and passwords

| Test | Expected |
|---|---|
| Wrong password, **Test** | "Connection refused: Not authorized" |
| Wrong password, save rule | messages do nothing |
| Bad URL, **Test** | "broker not found: ..." |
| Two MQTT rules, same name | second one ignored |
| Re-save rule unchanged | still works |
| Restart app | still works |
| Edit an existing rule | form shows the saved password |

Use `mqtt://no.such.host` for the bad URL.

## Password storage

Passwords are stored in the config's `passwordHash`. With an OS keychain
(macOS Keychain, Windows DPAPI, Linux libsecret/kwallet) they start
with `ss:`. Without one they stay in the old `iv:ciphertext` format.

| Test | Expected |
|---|---|
| Save new rule with password | `passwordHash` starts with `ss:` |
| Start with old-format hash | becomes `ss:`, rule still works |
| Config copied to other machine | rule fails until password re-entered |
| Linux with no keyring | hash stays old format, console warning |
