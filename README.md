# shift-select

Select text in the Claude Code prompt with the keyboard, then type over it. Like in any text editor.

<a href="assets/demo.mp4"><img src="assets/demo.gif" width="800" alt="Selecting, replacing, copying and cutting text in the Claude Code prompt, with the keys shown below"></a>

## Install

In Claude Code:

```
/plugin install shift-select --marketplace davszp/shift-select
```

## Keys

| Keys | Selects |
| --- | --- |
| `Shift` + `←` `→` | letters |
| `Ctrl` + `Shift` + `←` `→` | words |
| `Alt` + `Shift` + `↑` `↓` | rows |
| `Alt` + `Shift` + `Home` `End` | to the start or end of the row |
| `Ctrl` + `Shift` + `Home` `End` | to the start or end of the prompt |
| `Alt` + `A` | everything |

Type, paste or press `Backspace` to replace what's selected. `Alt` + `C` copies, `Alt` + `X` cuts, `Esc` deselects.

Want brackets and backticks to go around the selection instead of replacing it? Turn on "Wrap the selection" in `/config`.

## Good to know

- Tested on Linux with Ghostty and Claude Code 2.1.358. I haven't tried macOS, Windows or other terminals, so tell me how it goes.
- `Shift` + `↑` `↓` still changes the effort level. That's why rows use `Alt`.
- `Ctrl` + `C` can't copy the selection, because Claude Code doesn't pass that key to plugins.
- It reads your prompt to do its job. It saves nothing and sends nothing anywhere.

## License

MIT
