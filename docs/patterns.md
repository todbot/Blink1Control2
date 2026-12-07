# Color patterns and meta-patterns

Scripts, files, URLs, MQTT, IFTTT, and the API server can all tell
Blink1Control2 to play a color pattern. They can give the name of a pattern
in Blink1Control2, like `policecar`. Or they can give a **meta-pattern**, a
special name that makes a new pattern on the spot, like `~blink:red-3`.

## Meta-patterns

| Meta-pattern | Example | What it does |
|---|---|---|
| `#{hexcolor}` | `#ff0033` | change to a color |
| `~off` | `~off` | stop all patterns and turn off all blink(1)s |
| `~blink:{color}-{count}` | `~blink:red-3` | blink a color some number of times |
| `~blink:{color}-{count}-{secs}` | `~blink:#ff00ff-5-0.2` | same, and set the on & off time |
| `~pattern:{name}:{patternstring}` | `~pattern:bob:3,#ff00ff,0.5,0` | make a new pattern and play it |
| `~pattern-play:{name}` | `~pattern-play:policecar` | play a pattern, same as just using its name |
| `~pattern-stop:{name}` | `~pattern-stop:policecar` | stop a pattern |

For `~blink`, the color can be a hex color or a
[CSS color name](https://developer.mozilla.org/en-US/docs/Web/CSS/named-color).

## Pattern strings

`~pattern` uses a pattern string to describe the pattern. It's a number of
repeats, followed by a list of colors. Each color has three parts: the color,
its time, and its LED.

For example, `3,#ff00ff,0.5,0,#00ff00,1.3,0` is:

| | Repeats | Color | Time | LED |
|---|---|---|---|---|
| | `3` | | | |
| first color | | `#ff00ff` | `0.5` | `0` |
| second color | | `#00ff00` | `1.3` | `0` |

So it's magenta for 0.5 seconds, then green for 1.3 seconds, played 3 times.

- **Repeats** — how many times to play it, or `0` for forever
- **Color** — hex color, like `#ff00ff`
- **Time** — how many seconds until the next color. Half of it is spent fading
  to this color
- **LED** — `0` for all LEDs, `1` for the top, or `2` for the bottom

## Examples

| To do this | Use this |
|---|---|
| Orange | `#ff9900` |
| Blink red 5 times, fast | `~blink:red-5-0.1` |
| Red, yellow, then green, for a second each | `~pattern:stoplight:1,#ff0000,1,0,#ffff00,1,0,#00ff00,1,0` |
| Pulse blue until told to stop | `~pattern:pulse:0,#0000ff,2,0,#000000,2,0` |
| Stop pulsing | `~pattern-stop:pulse` |
| Top LED red, leave the bottom as is | `~pattern:top:1,#ff0000,0.1,1` |
| Top LED red, bottom blue | `~pattern:both:1,#ff0000,0.1,1,#0000ff,0.1,2` |

## How to use them

| From | Use |
|---|---|
| Script, file, URL, or MQTT, "Parse output as pattern name" | `pattern: ~blink:red-3` |
| Script, file, URL, or MQTT, "Parse output as JSON" | `{"pattern": "~blink:red-3"}` |
| IFTTT | `~blink:red-3` as the event name. No rule is needed in Blink1Control2 |
| API server | `http://localhost:8934/blink1/pattern/play?pname=~blink:red-3` |

- In URLs, write `#` as `%23`.
- IFTTT only works with ones that start with `~`.
- Scripts, files, URLs, and MQTT only look at the first 200 characters.

There are some to try in [examples](examples/).

## Things to know

- Pattern names must match exactly, including upper & lowercase.
- When a pattern ends or is stopped, the blink(1) stays at the pattern's last
  color. To end with it off, make the last color `#000000`.
- If a rule is set to use a particular blink(1), `~off` only turns off that one.
- For `~pattern`, the name can't have a `:` in it, and shouldn't be the name of
  a pattern in Blink1Control2, or that one will play instead.
