# GUI tests, and controlling the app remotely

```
npm run test:gui
```

This builds the GUI, runs a copy of the app, and clicks on things in it to see
if they work. It takes about 45 seconds. Run it before releases, after updating
packages, and after changing the GUI.

It's separate from `npm test` because it's slower, and more likely to fail when
nothing's wrong, like if a menu item is reworded.

## On Linux, without a desktop

Electron needs a display, even though the app's window is hidden. If you're
logged in with ssh, the tests fail with `Missing X server or $DISPLAY`. Use
Xvfb, which is a pretend display:

```
sudo apt install xvfb
xvfb-run -a npm run test:gui
```

## How it works

Electron is really Chromium, so it can be controlled the same way the DevTools
window does it: with the Chrome DevTools Protocol. When the app is started with
`--remote-debugging-port`, a script can connect to it with a WebSocket and send
it mouse clicks and key presses, run JS in its window, and take screenshots.
Node has `fetch` and `WebSocket` built in (v22+), so there's nothing to install.

| File | What it does |
|---|---|
| `gui.test.js` | the tests |
| `gui-app.js` | starts a copy of the app, and has functions to control it |
| `gui-main.js` | gets loaded into that copy, so it doesn't bother you |

The copy of the app uses a temporary settings folder (`--user-data-dir`), so it
can't mess up your real settings and can run alongside your normal app. Its
window is hidden, it has two pretend blink(1)s instead of using your real ones,
and it leaves your keychain, login items, and shortcut keys alone. Errors that
would normally pop up in a dialog make the test fail instead. You may see its
tray icon.

## Pretend blink(1)s

The app talks to blink(1)s with the `node-blink1` library, so the tests swap
that for a fake one, with just the functions the app uses:

```js
class FakeBlink1 {
    static devices() { return ['aaaa1111', 'bbbb2222']; }   // serial numbers
    fadeToRGB() {}
    close() {}
}
```

Change the list of serial numbers to have more or fewer of them.

It must be swapped in before the app loads the real one. There are two ways:

- **In Electron** — `gui-main.js` gets run before the app, with Electron's `-r`
  option. It replaces `Module._load()`, which is what `require()` uses to load
  things, so that `require('node-blink1')` gets the fake one.
- **In Node** — `packages/node-blink1-server/test/multiDevice.test.js` puts the
  fake one in `require.cache`, where Node keeps modules it's already loaded.

This tests what the app tries to do, but not USB or the LEDs themselves. For
that, plug in some blink(1)s and run the hardware tests:

```
cd packages/node-blink1-server
node --test test/blink1Hardware.test.js
```

## When a test fails

Look at the screenshot: the error message says where it is. "timed out waiting
for" means it couldn't find something, or it was covered up or off-screen.

## Adding a test

Use `guiTest()` instead of `it()`. It also checks for errors in the app and
takes the screenshot.

```js
guiTest('new pattern button', async function() {
    await app.click(withText('button', 'new pattern'));
    await app.waitFor('new pattern', `!!${patternRow('pattern 1')}`);
    assert.ok(app.config().patterns.some(p => p.name === 'pattern 1'));
});
```

Elements are given as a **string of JS** that finds them, since it's run in the
app's window and not in the test. Most things in the GUI have no id or class, so
find them by their text, icon (`.fa-check`, `.caret`), or `name`.

| Function | |
|---|---|
| `app.click(el)`, `app.doubleClick(el)`, `app.hover(el)` | waits for it to appear and stop moving first |
| `app.fill(el, text)` | replace what's in a text box |
| `app.select(el, value)` | pick from a dropdown |
| `app.key('Delete')` | press a key: Backspace, Delete, Escape, or Tab |
| `app.waitFor(what, js)` | wait for some JS to be true |
| `app.js(js)` | run some JS, get its result |
| `app.config()` | the settings that have been saved |
| `app.errors` | errors that have happened in the app |
| `app.screenshot(file)` | |

Some tips:

- **Wait for things, don't pause** — after a click use `waitFor()`, not a fixed
  delay. Too short a delay fails randomly, and too long wastes time.
- **Use real clicks** — `element.click()` in JS is easier, but works even if the
  element is off-screen, so it'd miss bugs. It also skips things like focus.
- **Check what got saved** — what's on screen can look right even if
  `app.config()` isn't.
- **Test what shouldn't happen too** — like pressing Delete with nothing
  selected.
- **Make sure it can fail** — break the app on purpose and see if the test
  notices.

## Trying things without writing a test

Good for finding out how something behaves. Run `npm run webpack` first if the
GUI has changed. Save this in `test/`, or fix the path in `require()`:

```js
const { startApp } = require('./gui-app');

(async () => {
    const app = await startApp();
    try {
        await app.waitFor('GUI', `document.body.innerText.includes('Color Patterns')`);
        await app.click(`[...document.querySelectorAll('a')].find(a => a.innerText.includes('Event Sources'))`);
        console.log(await app.js(`window.electronAPI.patterns.getAllPatterns().length`), 'patterns');
        await app.screenshot('test.png');
    } finally {
        await app.stop();
    }
})();
```

`window.electronAPI` has most of the app's state (see `app/preload.js`).

This only controls the GUI. The services run in the main process, so test those
by loading them in Node, like `scriptService.test.js` does.
