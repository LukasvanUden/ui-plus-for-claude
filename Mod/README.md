# UI+ as a Claude Code mod

Claude desktop 8 no longer loads the extension that UI+ for Claude installed. This mod brings back the two things that mattered most, through Claude Code's own mod interface. It works in the Code tab only.

- **Limits with pace above the message box:** your 5-hour limit on the left and your weekly limit on the right, each with the time until it resets, how much of its window has passed, and whether you are over or under pace. **5h** switches the 5-hour limit off and on. Where your plan has a separate Fable weekly limit, **Fable** opens it as a second bar under the weekly one, and closes it again. The small **–** folds it away, leaving a small **● UI+** at the bottom right of the message box; click that to open it again.
- **Session state in the sidebar:** the mod puts a mark in front of the session's title: ⚙️ working, 🟠 waiting for you, 🟢 done and not yet seen, 🔴 ended in an error.

## Install

Type this at the prompt of a Claude Code session in a terminal, then answer the questions:

```text
/plugin install ui-plus --marketplace LukasvanUden/ui-plus-for-claude
```

## What it reads on your Mac

Claude Code does not tell a mod whether you are looking at a session. To take 🟢 down, the mod looks while a session shows it, every few seconds:

- in the desktop app's log (`~/Library/Logs/Claude/main.log`), for the last line saying which session was opened, and nothing else from it;
- which app macOS has in front (`lsappinfo`).

Neither is sent anywhere. The log is not an interface, so an app update can stop this from working; 🟢 then stays until Claude works there again. On Windows it stays too.

## Good to know

- The marks are part of the title, so they also show up wherever the title does. 🟢 goes away within a few seconds of opening the session. Right after an app restart it can stay until you send a message there.
- If the app asks you to approve a new title, or refuses it, the mod stops marking that session.
- The figures arrive with Claude's responses, so they can be missing for a moment after a reset.
- Limits of single models are not shown, since mods are not given them.
