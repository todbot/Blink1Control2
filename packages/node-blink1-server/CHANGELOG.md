# Changelog

All notable changes to node-blink1-server.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed
- Updated `node-blink1` to 0.6.0 (and so `node-hid` to 3.1.2). Fixes fade
  times being sent slightly wrong.

### Fixed
- A fifth blink(1) caused errors on any color change.
- A fade with a bad time or LED number made the device act as if unplugged;
  now the values are clamped.
- Starting a toy mode while another was running left both running.

## [2.2.0] - 2026-12-08

### Added
- `patternsService.importPatterns()`, to add patterns without replacing any.

### Changed
- `~off` turns off all devices, not just the default one, unless a device is
  specified.

### Fixed
- `~pattern:<name>:...` was ignored if one with the same name was still playing;
  now it replaces it.
- `~pattern:<name>:...` with no colors crashed.
- With `playingSerialize` on:
  - Bad input, like an unknown pattern name, froze the pattern being played.
  - `~pattern-stop:<name>` didn't stop a pattern started by a different source.
  - A pattern played again by a different source, while still playing, would
    loop forever.
- New patterns could get the same id as an existing one, if their names were
  similar enough.
- `~pattern-stop:<name>` only worked if the pattern's id matched its name.
- Deleting or replacing a pattern while it's playing made it impossible to stop.
- `/blink1/enumerate` disconnected all devices for half a second, so commands
  sent right after it were lost. It also returned the wrong `blink1_id`.
- Patterns with more than 9 repeats weren't saved correctly.
- Patterns with no letters or numbers (a-z, 0-9) in their name got a blank id.

## [2.1.0] - 2026-12-06

### Fixed
- `~blink:<color>-<count>` without a time blinked at 0.1 secs instead of
  the intended 0.3 secs default.
- A device id of `'0'` (string) now means the default device
  (`blink1ToUse`) instead of always the first device. Numeric `0` still
  means the first device.
- `/blink1/lastColor` treated `ledn` as 0-based, unlike `fadeToRGB`; now
  `1` = top, `2` = bottom, and `0` returns LED 1's color.
  ([#245](https://github.com/todbot/Blink1Control2/issues/245))

## [2.0.2] - 2026-11-26

### Fixed
- Pattern strings where only some steps have a `ledn`
  (e.g. `3,#00ff00,1.5,1,#000000,0.5`) were parsed incorrectly; each step
  is now `color[,time[,ledn]]` independently.
  ([#154](https://github.com/todbot/Blink1Control2/issues/154))

### Added
- `CHANGELOG.md` is now included in the package and linked from the README.

## [2.0.1] - 2026-11-23

### Fixed
- `stopPattern()` removed the wrong entries from the play queue: it kept
  only the stopped pattern and dropped all others. With serialize mode on,
  stopping one pattern wiped out the other queued patterns.
- `PatternsService.initialize()` no longer mutates the pattern objects
  passed in (e.g. config-owned objects).
- `GET /blink1/random` sometimes returned a short color like `#37315`;
  colors are now always 6 hex digits, and `#FFFFFF` is possible.

### Changed
- `node-blink1` pinned to `0.5.1` (was `>=0.5.0`, which now resolves to
  0.6.0).
- `tinycolor2` minimum raised to `^1.6.0`.
- README: npm, downloads, node, license, and tests badges.

## [2.0.0] - 2026-06-07

Rewritten from the ground up to match the full
[Blink1Control2](https://github.com/todbot/Blink1Control2) API.

### Added
- Named color patterns: play, stop, add, delete, and pattern queue.
- Meta-patterns (`#rrggbb`, `~off`, `~blink:...`, `~pattern:...`).
- Multi-device support via `blink1_id` on all endpoints.
- Node.js library API: `createBlink1Server()` factory with an
  EventEmitter interface (e.g. `patternsChanged` for persistence).
- CLI options for port and host.
- Plug and unplug of blink(1) while the server is running.

[Unreleased]: https://github.com/todbot/Blink1Control2/compare/node-blink1-server-v2.2.0...HEAD
[2.2.0]: https://github.com/todbot/Blink1Control2/compare/node-blink1-server-v2.1.0...node-blink1-server-v2.2.0
[2.1.0]: https://github.com/todbot/Blink1Control2/compare/node-blink1-server-v2.0.2...node-blink1-server-v2.1.0
[2.0.2]: https://github.com/todbot/Blink1Control2/compare/node-blink1-server-v2.0.1...node-blink1-server-v2.0.2
[2.0.1]: https://github.com/todbot/Blink1Control2/compare/node-blink1-server-v2.0.0...node-blink1-server-v2.0.1
[2.0.0]: https://github.com/todbot/Blink1Control2/tree/node-blink1-server-v2.0.0/packages/node-blink1-server
