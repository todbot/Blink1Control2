# Event source examples

Examples for the File, URL, and Script event sources in Blink1Control2.

To try one:

1. In the "Event Sources" tab, click "add event source" and pick
   File, URL, or Script.
2. Choose the example and set "Parse output as" to match the tables below.
3. Click **Test** to see its output, then **OK** to start using it.

To turn off the blink(1) afterwards, disable the rule and click the
"Off" button.

## Files

In [`files/`](files/). Edit and save one while its rule is running and the
blink(1) will change.

| File | Parse output as | What it does |
|---|---|---|
| [`color.txt`](files/color.txt) | color | magenta |
| [`color-in-text.txt`](files/color-in-text.txt) | color | finds a color in other text, orange |
| [`color.json`](files/color.json) | JSON | cyan |
| [`pattern.txt`](files/pattern.txt) | pattern name | plays the "policecar" pattern |
| [`pattern-blink.txt`](files/pattern-blink.txt) | pattern name | blinks red 5 times |
| [`pattern-new.txt`](files/pattern-new.txt) | pattern name | makes a new pattern and plays it |
| [`pattern.json`](files/pattern.json) | JSON | blinks yellow 3 times |

Check "Trigger on new values only" for the pattern ones, otherwise they
start over at every check.

## URLs

The same files work as URLs. Use this, with any of the file names above:

```
https://raw.githubusercontent.com/todbot/Blink1Control2/main/docs/examples/files/color.txt
```

Or serve them from your own computer, so you can edit them:

```
cd docs/examples/files
python3 -m http.server 8000 --bind 127.0.0.1
```

and use the URL `http://127.0.0.1:8000/color.txt`.

## Scripts

In [`scripts/`](scripts/). Use `.sh` on Mac and Linux, `.bat` or `.ps1` on
Windows. (`.ps1` needs Blink1Control2 v2.5.0 or newer)

| Script | Parse output as | What it does |
|---|---|---|
| `random-color` | color | a random color each time |
| `cpu-load` | color | green when computer is idle, to red when busy |
| `battery` | JSON | green, yellow, or the "lowbattery" pattern |
| `github-build` | JSON | build light: green passed, red failed, blue building |

Check "Trigger on new values only" for `battery` and `github-build`, so they
only trigger when something changes.

For `github-build`, edit the settings at the top to use your own repo.

## Making your own

A script, file, or URL just needs to output one of these:

| Parse output as | Output |
|---|---|
| color | `#ff00ff` or `color: red` |
| pattern name | `pattern: policecar` |
| JSON | `{"color": "red"}` or `{"pattern": "policecar"}` |

Patterns can be the name of any pattern in Blink1Control2, or a
[meta-pattern](../patterns.md) like `~blink:red-3`.

Some things to know:

- Only the first 200 characters of output are looked at.
- On Mac and Linux, scripts must be executable: `chmod +x myscript.sh`
- If a script works in a terminal but not in Blink1Control2, it may need
  full paths to the commands it uses. Blink1Control2 doesn't read your
  shell's startup files, so its `PATH` can be different.
