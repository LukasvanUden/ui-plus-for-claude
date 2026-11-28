# UI+ for Claude

**See your limits coming, and which sessions need you.** UI+ is a mod for Claude Code that adds your 5-hour and weekly pace above the message box and the state of every session to the sidebar of the Claude desktop app.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

![The demo: sessions in the sidebar carry marks for working, waiting and done, a finished session loses its green dot once opened, the weekly pace bar above the message box runs through a week sped up from green to orange to red, folds away and comes back, and the video ends on the install command](docs/screenshots/demo.gif)

Claude shows how much of your limit you've used, but not whether that's too fast for the time that's left, and it barely shows which of your sessions is done or waiting for you. UI+ adds both, right where you work.

**[Your limits, with pace](#your-limits-with-pace)** · **[Sessions at a glance](#sessions-at-a-glance)** · **[Install](#install)** · **[Private by design](#private-by-design)**

## Your limits, with pace

Above the message box you see your 5-hour limit on the left and your weekly limit on the right, each with the time until it resets and how far over or under pace you are. The thin line on top shows how much of that window has passed:

<img src="docs/screenshots/limits.png" alt="The 5-hour limit on the left and the weekly limit on the right above the message box, and below it the weekly limit alone after switching 5h off" width="760">

The colors of the thin line, shown for the weekly limit:

<img src="docs/screenshots/pace.png" alt="Four states of the weekly limit: room to spare (20% under pace, green line), on pace, too fast (26% over pace, orange line) and near the limit (21% over pace, red line above a yellow bar)" width="880">

| The line | means |
| --- | --- |
| **Grey** | Usage and time agree. |
| **Green** | Time is ahead of your usage: room to spare. |
| **Orange** | Your usage is ahead of time: you're going too fast. |
| **Red** | Too fast, with 90% or more used. |

**On pace** means within three points of the time that has passed. **5h** switches the 5-hour limit off and on, for weekly only; on a plan without a 5-hour limit you only see the weekly one. Where your plan has a separate Fable weekly limit, **Fable** opens it as a second bar under the weekly one; click it again to close it. The small **–** folds the bar away and leaves a **● UI+** next to the message box; click it to bring the bar back.

## Sessions at a glance

Each session's title in the sidebar starts with what Claude is doing in it, so you can work in one while the others run:

<img src="docs/screenshots/sessions.png" alt="Session titles in the sidebar with their marks: a gear for working, an orange dot for waiting, a green dot for done and not yet seen, a red dot for an error, and no mark" width="900">

| Mark | Means |
| --- | --- |
| ⚙️ | **Working.** Claude is on it, or an agent it started is still running. |
| 🟠 | **Waiting.** Claude needs your answer. |
| 🟢 | **Done, not seen yet.** It goes away a few seconds after you open the session. |
| 🔴 | **Error.** The turn ended in an error. |
| no mark | Nothing new. |

## Install

Type this in a Claude Code session in a terminal and answer the questions:

```text
/plugin install ui-plus --marketplace LukasvanUden/ui-plus-for-claude
```

**Or from your shell:**

```sh
claude plugin install ui-plus --marketplace LukasvanUden/ui-plus-for-claude
```

Then start a new session in the Code tab of the desktop app. UI+ works in sessions started after the install.

To update or remove it, use `/plugin` in a terminal session.

## Before and now

UI+ used to be a Mac app that added a browser extension to the Claude desktop app. Claude desktop 8 no longer loads it, so UI+ was rebuilt as a mod, on Claude Code's own interface for add-ons:

![Before: the old add-on with usage bars in the sidebar and in the usage popover. Now: the mod with the weekly pace above the message box and marks on the session titles](docs/screenshots/compare.png)

The mod shows less than the old app did: mods are not given the limits of single models, and they cannot draw into the sidebar or Claude's usage popover. The context view is left out.

**Still have the old app?** It does nothing any more. Open **UI+ for Claude** from Applications and click **Uninstall**, or move it to the Trash.

## Private by design

- It reads your usage as Claude Code hands it to mods. It stores no tokens and sends nothing anywhere.
- It keeps the last usage figures and whether the bar is folded, on your Mac.
- It renames your sessions: the marks are part of the title, so they show up wherever the title does.
- Claude Code does not tell a mod whether you are looking at a session. To take 🟢 down, the mod looks every few seconds, while a session shows it, at the last "which session was opened" line in the desktop app's log (`~/Library/Logs/Claude/main.log`) and at which app macOS has in front (`lsappinfo`). Nothing else is taken from the log.
- It's open source (MIT), and small enough to read: [Mod/hooks](Mod/hooks).

## Good to know

- UI+ works in the Code tab only.
- Right after you restart the Claude app, a session can keep its 🟢 when you open it, until you send a message there.
- The app log is not an interface, so a Claude update can stop 🟢 from going away; it then stays until Claude works there again.
- Built and tested on macOS with Claude Code 2.1.331. On Windows, 🟢 stays; the rest is untested there.
- If the app asks you to approve a new title, or refuses it, the mod stops marking that session.
- The figures arrive with Claude's responses, so they can be missing for a moment after a reset.

## FAQ

**Is this made by Anthropic?**
No. It's a community project, not affiliated with or endorsed by Anthropic.

**Which plans does it work with?**
Any Claude plan with a weekly limit.

**What happens when Claude updates?**
A mod uses Claude Code's own interface for add-ons, not a developer hook like the old app. Only the part that removes 🟢 reads something that is not meant for add-ons.

## Development

```sh
claude plugin test Mod
claude plugin validate Mod
```

The images and the video above come from [docs/mockup](docs/mockup/index.html), a rebuild of the Claude desktop app with the mod drawn in; every name and figure there is made up. `npm install && npm run screenshots` exports them to [docs/screenshots](docs/screenshots), including [demo.mp4](docs/screenshots/demo.mp4); the video needs ffmpeg.

[App](App), [Extension](Extension), [Windows](Windows) and `npm test` belong to the old app.

---

The project is [MIT licensed](LICENSE). Claude is a trademark of Anthropic, PBC. UI+ for Claude is an independent project and is not affiliated with, endorsed by, or sponsored by Anthropic.
