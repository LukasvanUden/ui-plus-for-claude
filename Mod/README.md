# UI+ as a Claude Code mod

Claude desktop 8 no longer loads the extension that UI+ for Claude installed. This mod brings back the two things that mattered most, through Claude Code's own mod interface. It works in the Code tab only.

- **Weekly pace above the message box:** your weekly limit, how much of the week has passed, and whether you are over or under pace. The small **–** folds it away, leaving a small **● UI+** at the bottom right of the message box; click that to open it again.
- **Session state in the sidebar:** the mod puts a mark in front of the session's title: ⚙️ working, 🟠 waiting for you, 🟢 done, 🔴 ended in an error.

## Install

Type this at the prompt of a Claude Code session in a terminal, then answer the questions:

```text
/plugin install ui-plus --marketplace LukasvanUden/ui-plus-for-claude
```

## Good to know

- The marks are part of the title, so they also show up wherever the title does. 🟢 stays until the session's state changes.
- If the app asks you to approve a new title, or refuses it, the mod stops marking that session.
- The weekly figures arrive with Claude's responses, so they can be missing for a moment after a reset.
- Limits of single models are not shown, since mods are not given them.
