# Blink1Control2 Manual

Blink1Control2 is a GUI application for hooking notification events to blink(1) devices. It is the primary application for controlling blink(1). These notification events can be on your computer or on the Net, and these events trigger colors or color patterns to be played on the blink(1) device.

![blink1control2 screenshot](images/000001.png)

## Blink1Control2 Features

- Full 24-bit control of both top and bottom RGB LEDs of blink(1) devices
- Control up to 8 different blink(1) devices
- Create custom "Big Buttons" to easily set Presence (Away/Busy/Meeting) or play favorite color patterns
- Event source notification system connects IFTTT, Mail, scripts, and more to blink(1) color patterns
- Create and use on-the-fly "meta-pattern" color patterns in any event source
- Entirely open-source

## In this Manual

<!-- toc -->

## 1. Overview

The blink(1) is a small USB device with two independently-addressable RGB LEDs and a tiny computer that runs a color mixing and color pattern state machine. It is designed to be unobtrusive yet can be very bright when lit to get your attention.

![blink(1) device](images/000000.jpg)

While blink(1) requires no drivers (thanks to it being a HID-class USB device), it does need a program to control it. Blink1Control2 is the primary GUI-based program designed to be used with blink(1) devices. It acts as a conduit to blink(1), looking for events you tell it you want to be notified about and controlling the blink(1) hardware.

The Blink1Control2 application can natively receive events from:

- IFTTT channels (more than 300 and counting, and all free to use!)
- IMAP and GMAIL email services
- Files or URLs containing text or JSON data structs
- Executable programs or scripts that emit text or JSON data structs


### 1.1 How Blink1Control2 works

The Blink1Control2 application uses events from the event sources you configure
to trigger colors or color patterns on the blink(1). The application can independently
control both LEDs in a blink(1) device and multiple blink(1) devices are supported, 
allowing you to assign different events to different devices.

Events trigger color patterns, color patterns change blink(1):

>
> Event from Event Source --> Color Pattern plays --> blink(1) device changes color
>

## 2. Installation

### 2.1 Installing the blink(1) hardware

To install the blink(1) hardware, just plug in the blink(1) device into any open USB port. No driver installation required! On Windows, you will see it say "installing hardware" but it's not actually doing anything.

### 2.2 Installing the Blink1Control2 software

The Blink1Control2 software comes as either a zip bundle for installation in any directory you want, or a DMG (Mac) or EXE (Windows) installer for system-wide installation.

### 2.3 Running Blink1Control2 (and quitting)

Once you have the application installed how you like it, double-click its application icon to launch it. It will open up its main window (see first screenshot) and auto-detect any blink(1) devices that are plugged in.

**Note:** Closing the Blink1Control2 window will not quit the app, just hides it. You can access it again via its Menu Bar / System Tray Menu. This is also how you quit Blink1Control2 (see Section 9 "Tray Menu").

## 3. Device Information

The Device Information panel in Blink1Control2 is the first area you should look at when running Blink1Control. It consists of a "virtual blink(1)" that mirrors the colors displayed on a real blink(1) if present and a status area that includes information about device connection, its serial number and the IFTTT key used with [IFTTT.com](http://ifttt.com).

![Device Information panel](images/000003.png)

### 3.1 Device Status

The "Status" field indicates how many blink(1) devices Blink1Control2 can see and has control of.

**Note:** Once Blink1Control2 sees a blink(1) device, that device cannot be used by other programs that access the device directly (like the command-line program "blink1-tool").

### 3.2 Serial number and IFTTT key

The serial number field is the 8-hexdigit serial number of the primary (highest numbered) blink(1) device plugged into the system. Every blink(1) ships with a unique serial number. This allows you to easily and repeatably address a specific blink(1), as well as provide a unique identifier to online services such as IFTTT.

The **IFTTT key** is a 16-hexdigit identifier composed of a 8-hexdigit "Host Id" and the 8-hexdigit blink(1) serial number. The Host Id is randomly generated and if you would like the same Host Id so you can use the same blink(1) on multiple computers, you can edit the "hostId" value to match.

When activating the IFTTT blink(1) channel, you will be asked for the IFTTT Key — copy and paste the key from Blink1Control2 to IFTTT.

![IFTTT key entry](images/000002.png)

**Note:** The "hostId" config value is in the config file "blink1control-config.json". The path to the config file is available in the "About" menu. For more details, see Section 11 "Configuration file".

### 3.3 Multiple blink(1) display

If you have multiple blink(1) devices plugged in, colored icons for each blink(1) will be displayed to the left of the primary blink(1) image. These icons mirror the color state of the blink(1) devices.

To see the serial number of the non-primary blink(1)s, hover over the color spots with the mouse cursor to see detailed info about each blink(1).

With multiple blink(1)s installed, event sources can now be configured to use a specific blink(1).

**Note:** Blink1Control2 only does a full USB rescan on application startup or if there are no devices plugged in. If you plug in an additional blink(1) with one already plugged in, please restart the application.

### 3.4 Preferences (gear icon)

This panel also includes a gear icon button to bring up more advanced Preferences. For more information, see Section 10 "Preferences".

## 4. Big Buttons

![Big Buttons panel](images/000004.png)

When Blink1Control is started, you are most notably presented with a collection of big buttons that we call "Big Buttons". These buttons are in two groups: an upper set of demos & tools to play around with blink(1), and a lower set of customizable buttons that come pre-configured for common presence indications like "Away", "Busy" or "Meeting". These Big Buttons can be assigned any color or color pattern.

Right-click on an existing button to edit its parameters.

![Button context menu](images/000005.png)

## 5. Color Picker

The Blink1Control2 color picker lets you select colors via a color grid, a hex string text field, or a red/green/blue numbers. Changing the color in any way using the color picker will also change the color on the blink(1), to let you easily try out new colors.

![Color Picker](images/000006.png)

Click on any of the colors in the picker to select a new color. Or enter a specific color in the R,G,B text fields or a hex color string.

You can also pick which LED of the blink(1) to control (AB == both LEDs, A = top LED, B = bottom LED). When multiple blink(1) devices are plugged in, you can also select which blink(1) to address. The time field determines how long it will take to fade to that color.

## 6. Color Patterns

### 6.1 Patterns in General

Blink1Control2 ships with a collection of color patterns and you can create your own.

![Color Patterns panel](images/000007.png)

A color pattern is list of colors, where each color contains a time duration and which LED (A, B, or both AB) to be that color. A color pattern also contains a number of times to repeat. The repeat symbols have the following meaning:

![Repeat symbols](images/000008.png)

To try out a pattern, click on the triangular play button to the left of the pattern name. The pattern will start playing and the play button turns into a rectangular stop button.

### 6.2 Editing Patterns

The patterns that come with Blink1Control2 are read-only and cannot be edited. However, they can be copied and edited. To copy or edit a pattern, click on the right-hand arrow next to the pattern in question and pick an option from the drop-down menu.

![Pattern drop-down menu](images/000009.png)

To edit a pattern, choose "Edit pattern" from the drop-down menu. Now the pattern line will change and you can inline-edit the name, add more colors to the pattern (based on the current setting in the Color Picker).

![Pattern editing](images/000011.png)

To change an existing color, click on its color spot. The Color Picker will change to reflect that color and any changes made in the Color Picker will be reflected in the color spot.

To delete a color, click on its color spot and press the Delete key. A pattern must have at least one color.

When done, click the right-hand checkmark to finish editing.

### 6.3 Meta-patterns

The URL, Script, and File event sources (and the API server) can specify an existing pattern name or a "meta-pattern". A meta-pattern is a special pattern name that is actually a command into Blink1Control2 for on-the-fly creation of new temporary color patterns.

Allowed meta-patterns:

- `#hexcolor` — turn to a hex color
  - e.g. `#ff0033`
- `~blink:{color}-{count}` — blink on/off a color the specified number of times
  - e.g. `~blink:red-3`
  - e.g. `~blink:#ff00ff-5`
- `~blink:{color}-{count}-{on/off time}` — blink on/off with a blink time duration
  - e.g. `~blink:white-3-0.2`
- `~pattern:{name}:{patternstring}` — create a new pattern and play it
  - e.g. `~pattern:bob:3,#ff00ff,0.5,0,#00ff00,1.3,0`
  - e.g. `~pattern:good to go:1,#00f300,0.5,0,#000000,0.5,0`
- `~pattern-play:{patternname}` — play an existing pattern
  - e.g. `~pattern-play:policecar`
- `~pattern-stop:{patternname}` — stop a currently playing pattern
  - e.g. `~pattern-stop:policecar`
- `~off` — stop all patterns and make all blink(1)s go dark, or just the rule's blink(1) if it's set to use a particular one

## 7. Event Sources

Events sources in Blink1Control generate events that result in color patterns playing. The event source most people will use is the free IFTTT service. You can have multiple event sources of the same type and Blink1Control ships with two demonstration IFTTT sources configured called "red demo" and "green demo".

To see a list of your configured event sources, click on the "Event Sources" tab.

![Event Sources tab](images/000012.png)

To edit an event source, double-click on it or click on the pencil icon to the right of it.

To create a new event source, click the **+ add event source** button and you'll be presented with the available event source types:

![Add event source dialog](images/000013.png)

Choose the event source type and a dialog of options for that event source will open.

Every event source dialog will allow you to enable/disable the event source, rename it, delete it, or copy it.

### 7.1 IFTTT

The IFTTT event source is the simplest and only has two fields: Rule Name and Pattern. (If you have multiple blink(1)s, there is an optional third field of which blink(1) to use.) The Pattern is a list of the currently available color patterns, and is an option that is common to most every Event Source.

![IFTTT event source dialog](images/000014.png)

The Rule Name is a text field and should match what you have configured in your IFTTT recipe's action.

When you create a new recipe on IFTTT and configure the recipe's action, choose the blink(1) channel and its single action "Send blink event". This action has a single text field option called "Rule name". It is this field that must match the "Rule Name" in Blink1Control.

![IFTTT recipe configuration](images/000015.png)

**Note:** Be sure to activate the blink(1) channel on IFTTT.

**Note:** When using multiple blink(1) devices with IFTTT, the IFTTT Key is based off of the first blink(1), but you can use IFTTT to trigger Event Sources bound to different blink(1) devices.

### 7.2 Email

The Email Event Source is one of the most complex because there are many different settings for email and many different ways to trigger off email events. Some users find the way IFTTT works with email easier, so that is always an option instead of using Blink1Control's built-in email support.

![Email event source dialog](images/000016.png)

The Email settings dialog is divided into two halves: on the left is typical email login credentials info needed for any system that checks mail, on the right are settings on how to trigger on changes to your mail's state.

Only unread emails that arrive after Blink1Control2 starts are counted. The pattern plays each time a new one matches.

Email login credentials are stored encrypted on disk. Blink1Control2 only looks at email headers and it never issues any email commands that could delete mail. But if this is a delicate email account, we recommend not using it with Blink1Control2.

**Note:** Currently only IMAP and Gmail via IMAP are supported.

**Note:** Currently only the INBOX is monitored.

#### Using Gmail

Gmail won't accept your regular Google password, so you'll need to make an "app password" just for Blink1Control2. Blink1Control2 then never knows your real password, and you can revoke the app password whenever you want.

1. Turn on [2-Step Verification](https://myaccount.google.com/signinoptions/twosv) for your Google account, if it isn't already
2. Go to [https://myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)
3. Type in a name, like "Blink1Control2", and click "Create"
4. Copy the 16-character password it shows you. You won't be able to see it again.
5. In Blink1Control2, use that as the password and your full Gmail address as the username

If you change your Google password, Google revokes your app passwords and you'll need to make a new one.

If Google says app passwords aren't available, you may have a work or school account, Advanced Protection, or 2-Step Verification that only uses security keys.

#### Using Outlook

Blink1Control2 can't check Outlook.com, Hotmail, or Microsoft 365 email directly. Microsoft no longer lets apps check email with just a password, even an app password. Instead, you can have Outlook forward email to a Gmail account and have Blink1Control2 check that.

1. Set up a Gmail account in Blink1Control2, as described above. A new Gmail account just for this works well.
2. Go to [https://outlook.com](https://outlook.com) and click Settings (the gear icon), then "Mail", then "Rules"
3. Click "Add new rule" and give it a name, like "Blink1Control2"
4. Add a condition for which emails should trigger the blink(1), like who they're from, or pick "Apply to all messages"
5. Add the action "Forward to", enter your Gmail address, and click "Save"
6. Send yourself a test email that matches the rule and make sure it shows up in the Gmail inbox, not in spam

Some things to know:

- Forwarded emails come from your Outlook address, so choose senders in the Outlook rule instead of using "Sender contains" in Blink1Control2.
- Reading an email in Outlook doesn't mark the Gmail copy as read. If you use "Unread email count", you'll need to read it in Gmail too.
- For a work or school account, check that you're allowed to forward email. Many organizations block it.

### 7.3 URLs, Scripts and Files

The dialog for URLs, Scripts and Files is almost identical, differing only in the source (Script path, File path, or URL) field.

In every case, you can choose how you want the output to be parsed. The **output as JSON** option looks for a JSON object with either a "pattern" key or a "color" key.

For more details on the output formats, see:
[https://github.com/todbot/blink1/blob/master/docs/blink1control-file-script-url-format.md](https://github.com/todbot/blink1/blob/master/docs/blink1control-file-script-url-format.md)

For examples to try, see:
[https://github.com/todbot/Blink1Control2/tree/main/docs/examples](https://github.com/todbot/Blink1Control2/tree/main/docs/examples)

![URLs/Scripts/Files dialog](images/000017.png)

### 7.4 MQTT

The MQTT event source subscribes to a topic on an MQTT broker and plays a color or pattern whenever a message arrives on that topic. This is a good fit for home-automation systems like Home Assistant or Node-RED, cloud brokers like Adafruit IO, or your own Mosquitto server.

![MQTT event source dialog](images/000022.png)

The MQTT dialog has these fields:

- **Rule Name** — a name for this rule. Each MQTT rule must have a unique name.
- **MQTT Topic** — the topic to subscribe to, e.g. `home/office/blink1`. MQTT wildcards (`+` and `#`) can be used.
- **MQTT URL** — the broker's address, e.g. `mqtt://192.168.1.10` or `mqtts://io.adafruit.com`. Use `mqtts://` for a TLS connection.
- **MQTT username** and **MQTT password** — leave these blank if your broker doesn't require a login. The password is stored encrypted on disk.

Click **Test Connection** to check the broker URL and login before saving. This only checks that Blink1Control2 can connect to the broker; it does not subscribe to the topic or play anything.

Choose how incoming messages are parsed:

- **JSON** — the message is a JSON object with a "color" or "pattern" key, e.g. `{"color": "#ff00ff"}` or `{"pattern": "policecar"}`. The pattern can also be a meta-pattern, e.g. `{"pattern": "~blink:red-3"}`.
- **Pattern name** — the message contains `pattern:` followed by a pattern name, e.g. `pattern: policecar`. Use quotes for names with spaces, e.g. `pattern: "good to go"`. Meta-patterns work here too.
- **Color** — the message contains a hex color like `#ff0000` or `#f00`, or the whole message is a color name like `red` or `forestgreen`.

Only the first 200 characters of a message are looked at. If the connection to the broker drops, Blink1Control2 tries to reconnect every 10 seconds.

For example, with a rule set to parse as color and the Mosquitto command-line tools, this turns the blink(1) green:

```
mosquitto_pub -h 192.168.1.10 -t home/office/blink1 -m '#00ff00'
```

**Note:** Messages that trigger a color or pattern appear in Recent Events, but connection status and errors do not. If nothing happens when you publish a message, use **Test Connection** to check the broker settings.

### 7.5 Network Health

The Network Health event source checks a host or website on a regular interval and plays a pattern when it goes down. It can also play a pattern when it comes back up. Use it to watch your website, home server, router, or anything else on the network.

![Network Health event source dialog](images/000023.png)

The Network Health dialog has these fields:

- **Rule Name** — a name for this rule. Each rule must have a unique name.
- **Check** — the kind of check to do:
  - **HTTP / HTTPS** — fetch a URL. The site is up if it answers with a status code below 400. For `https://` URLs, an invalid or expired certificate counts as down.
  - **Ping** — ping a host with the computer's `ping` command.
  - **TCP port** — connect to a port on a host, e.g. `22` for SSH. This is useful for hosts that don't answer pings.
- **Target** — what to check: a URL like `https://example.com/` for HTTP, a host like `192.168.1.1` for Ping, or `host:port` like `example.com:22` for TCP.
- **Check every** — how often to check, in seconds.
- **Timeout** — how long to wait for an answer before counting the target as down, in seconds.
- **Down pattern** — the pattern to play when the target goes down. If it's a repeating pattern, it's stopped when the target comes back up.
- **Up pattern** — an optional pattern to play when the target comes back up.

Click **Test** to run the check once and see the result.

Patterns only play when the target changes from up to down or down to up, not on every check. The "Last event" column in the Event Sources list shows the result of the most recent check.

Checks pause while the computer is offline (e.g. Wi-Fi is off) and for a few seconds after it wakes from sleep, so a laptop going offline doesn't make every target look down.

### 7.6 Alarm

The Alarm event source plays a pattern at a certain time. Use it as a daily reminder, an hourly chime, or a timer.

![Alarm event source dialog](images/000024.png)

The Alarm dialog has these fields:

- **Rule Name** — a name for this rule. Each rule must have a unique name.
- **Trigger when** — when to play the pattern:
  - **every hour** — at this many minutes past the hour, e.g. `30` for 1:30, 2:30, and so on.
  - **every day** — at this time each day.
  - **elapsed time** — this many minutes after you click **OK**. It only plays once. To restart it, edit the rule and click **OK** again.
- **Pattern** — the pattern to play.

**Note:** Alarms don't go off if Blink1Control2 isn't running or the computer is asleep. An "elapsed time" alarm goes off when the computer wakes up.

## 8. Recent Events

The Recent Events panel shows a timestamped text view of events created by event sources. It also shows when Big Buttons are pressed. This can help with time tracking.

![Recent Events panel](images/000019.png)

## 9. Tray Menu

Blink1Control2 has a Menu Bar icon on Mac OS X and a System Tray icon on Windows and Linux. Click (Mac) or right-click (Windows, Linux) on this icon to bring up a menu to manage Blink1Control2 without opening up its main window. On Windows and some Linux desktops, clicking on the icon opens the main window.

The tray menu is also primarily how you quit Blink1Control2, as closing the main window only hides it.

![Tray menu](images/000021.png)

## 10. Preferences

From the gear icon above in the Device section or the Preferences menu option, you can open up the advanced Preferences window.

![Preferences window](images/000020.png)

Most of these settings you will not need to modify (and some do not yet fully work).

### 10.1 Start minimized

When checked, this option will cause the application to not show any window on startup. It will still create a tray menu icon to let you open the window.

### 10.2 Start at login

When checked, this option will set the application to automatically start when the computer is restarted. On most systems, you will have to configure it to do automatic user login too.

### 10.3 Pattern play serialize

In previous versions of Blink1Control, multiple patterns could play simultaneously. This could be very confusing. With this option checked, a new event triggering a new pattern will cause the current pattern to pause, play this new pattern, then resume the previous pattern.

### 10.4 Start API server

Blink1Control2 has a full HTTP REST API. This option enables it. For details on the REST API see:

- [API reference](https://github.com/todbot/blink1/blob/main/docs/app-url-api.md)
- [API examples](https://github.com/todbot/blink1/blob/main/docs/app-url-api-examples.md)

#### Using HTTPS

The API server only does HTTP, which is fine for most uses. Chrome and Firefox even let HTTPS web pages use `http://localhost` URLs. If you do need HTTPS, run [Caddy](https://caddyserver.com/docs/install) in front of the API server:

```
caddy reverse-proxy --from localhost:8935 --to localhost:8934 --disable-redirects
```

Then use `https://localhost:8935` instead of `http://localhost:8934`, e.g. `https://localhost:8935/blink1/red`. The first time it runs, Caddy makes a local certificate and may ask for your password so your computer will trust it.

### 10.5 Use multi blink(1) devices in rules

If multiple blink(1) devices are present and this option is checked, a new option will appear when configuring Event Sources to allow specifying a blink(1) device to be used.

### 10.6 Export and import color patterns

Use these to move your color patterns to another computer, or to share them.

- **Export to file...** saves all the patterns you've made.
- **Import from file...** adds the patterns from a file to yours. It never replaces any you have. If you have a different pattern with the same name, "(imported)" is added to the new one's name.

You can also import the patterns from another computer's configuration file (see next section).

## 11. Configuration file

The configuration file for Blink1Control contains the settings for color patterns, event sources, and preferences. This file is a JSON text file, editable by any text editor. The "About" window will give the path to this file.

Any login credentials are encrypted.

**Note:** If you edit this file, make sure Blink1Control2 is not running, or your edits may be over-written.

**Note:** If this file gets corrupted, it could prevent Blink1Control2 from starting up correctly. If you encounter this, try deleting the file and restarting. A fresh copy will be auto-generated.
