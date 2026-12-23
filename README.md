<div align="center">

<img src="assets/icon-classic.png" alt="Classic SalmaNotes icon: a notepad and pen" width="120" />&nbsp;&nbsp;&nbsp;<img src="assets/icon-salma.png" alt="Salma SalmaNotes icon: Salma with a notepad and pencil" width="120" />

# SalmaNotes

**A notepad for Mac.**

Fast, tiny and private. Tabs that never get lost, live Markdown, Slack style code blocks, and a Dracula dark mode.

**[salmanotes.com](https://salmanotes.com/)**

[![Release](https://img.shields.io/github/v/release/kmaqsudi/SalmaNotes?style=flat-square&color=bd93f9&labelColor=282a36)](https://github.com/kmaqsudi/SalmaNotes/releases/latest)
[![macOS 11+](https://img.shields.io/badge/macOS-11%2B-8be9fd?style=flat-square&labelColor=282a36)](#install)
[![License: MIT](https://img.shields.io/badge/license-MIT-50fa7b?style=flat-square&labelColor=282a36)](LICENSE)

<br />

<img src="assets/screenshot.png" alt="SalmaNotes in Dracula dark mode: a file explorer sidebar, four tabs, and a plain-text note with a highlighted Bash code block" width="900" />

<img src="assets/screenshot-light.png" alt="The same window in the light theme" width="900" />

</div>

<br />

## Why SalmaNotes

- **Your tabs are always there.** Quit, crash or restart: every tab comes back, saved or not.
- **Live Markdown.** Paste notes from Claude or Obsidian and tables, headings, bold and `code` render as you go.
- **Slack style code blocks.** Notes stay plain text; drop in a block of Bash, Python or YAML and it's highlighted, with a copy button.
- **A file explorer.** Browse a folder in the sidebar; create, rename and trash files and folders; copy a path, reveal it in Finder or open a terminal there.
- **Auto-save** for files, with find and replace, word wrap and zoom.
- **Dracula dark mode** or a clean light mode, following your Mac's appearance.
- **Two app icons.** The classic notepad or Salma, shown above. Switch in **Settings → App icon**.
- **Private.** No accounts, no telemetry, no network requests.

## Install

```bash
brew tap kmaqsudi/salmanotes https://github.com/kmaqsudi/SalmaNotes
```

```bash
brew trust kmaqsudi/salmanotes
```

```bash
brew install --cask salmanotes
```

SalmaNotes updates itself: it checks for a new version when it starts and every few hours, and **File → Check for Updates…** checks on demand. Choose **Update and Restart** and your tabs, unsaved ones included, come back after the restart. Turn the automatic check off in **Settings → Updates**. (Versions before 2.7.0 need one last `brew upgrade --cask salmanotes`.) On older Homebrew, skip `brew trust`.

Or download the DMG for [Apple Silicon](https://github.com/kmaqsudi/SalmaNotes/releases/download/app-v2.9.1/SalmaNotes_2.9.1_aarch64.dmg) or [Intel](https://github.com/kmaqsudi/SalmaNotes/releases/download/app-v2.9.1/SalmaNotes_2.9.1_x64.dmg). Releases aren't notarized; if macOS says the app is damaged, run:

```bash
xattr -cr /Applications/SalmaNotes.app
```

## Live Markdown

Markdown renders where you type it, the way Obsidian's live preview does: tables, headings, bold, italics, `inline code`, links, lists, checkboxes, quotes and callouts. The line your cursor is on shows its raw Markdown so you can edit it, and a table turns back into text while you're inside it. The file itself stays plain Markdown.

<kbd>⌘</kbd>-click a link to open it. Turn rendering off with **View → Render Markdown**.

## Formatting toolbar

The row under the menus formats the note: heading level, **bold**, *italic*, <u>underline</u>, ~~strikethrough~~, ==highlight==, `inline code`, links, bulleted, numbered and check lists, quotes, code blocks, tables and images. Click a button again to take the formatting off. The font and size controls on the right change the whole editor, the same as Settings.

Everything is written as plain Markdown, so the file reads the same in any other app. Underline is the exception: Markdown has none, so it is saved as `<u>text</u>`, which GitHub shows as an underline but some apps show as tags. Highlight is saved as Obsidian's `==text==`.

The buttons are greyed out for `.py` and `.sh` files, which are shown as code. Hide the row with **View → Toolbar**.

## Images

Paste a screenshot (<kbd>⌘</kbd><kbd>V</kbd>), drag an image in from Finder, or use the toolbar's image button. The image is saved in an `attachments` folder next to the note and linked with ordinary Markdown, `![](attachments/pasted-image-20261216-101500.png)`, so it shows up wherever the note is opened. The picture appears in place of the link; put the cursor on that line to edit the link. Obsidian's `![[image.png]]` embeds show too, found next to the note or anywhere in the folder open in the sidebar. To resize an image, hover it and drag the dot at its bottom-right corner; the width is saved in the link (`![|300](path)`, or `![[image.png|300]]` for embeds), which Obsidian reads too. You can also type the width yourself. Retina screenshots come in at the size they were on screen rather than twice as big.

In an untitled tab, images wait in the app's own folder and move next to the note when you first save it.

## Slack style code blocks

Click the code-block button in the toolbar, or press <kbd>⇧</kbd><kbd>⌘</kbd><kbd>C</kbd>. You can also type ` ``` ` and press <kbd>Return</kbd>. Blocks highlight as Bash; hover a block and click its label to switch to Python, YAML or Mermaid.

Blocks are saved as ordinary Markdown fences, so your notes read the same anywhere else:

````text
```python
print("Hello")
```
````

## Mermaid diagrams

Tag a code block `mermaid` and it's drawn as a diagram as soon as the cursor leaves it, the way Obsidian does. Click the diagram to get the text back. Diagrams follow the app's light or dark theme, and your own `style`, `classDef` and `linkStyle` lines still set the colours. A diagram with a mistake shows Mermaid's error in its place.

````text
```mermaid
flowchart LR
  A[Write] --> B[Click away] --> C[Diagram]
```
````

## Export

**File → Export as HTML…** and **Export as PDF…** save the note as a finished page: Markdown rendered, images and diagrams included, so the file can be sent on its own. Scripts (`.py`, `.sh`) export as code.

## File explorer

Choose **File → Open Folder…** (<kbd>⇧</kbd><kbd>⌘</kbd><kbd>O</kbd>) and the folder appears in the left sidebar. Click a file to open it. Use the buttons at the top, or right-click, to create a file or folder; a file named without an extension becomes a `.md` note.

Right-click a file or folder for **Open in New Tab**, **Rename…**, **Move to Trash**, **Copy Path**, **Reveal in Finder** and **Open in Terminal**. Right-click empty space for the same on the folder you opened. Open in Terminal uses your Mac's default terminal (the app that opens shell scripts, which iTerm2 → **Make iTerm2 Default Term** sets), or the app you choose in **Settings → Files → Terminal app**: Terminal, iTerm2, Warp, Ghostty, WezTerm, kitty or Alacritty. Hide the sidebar with **View → File Explorer** (<kbd>⇧</kbd><kbd>⌘</kbd><kbd>E</kbd>).

## Saved tabs

SalmaNotes never asks "save changes?". Untitled tabs and unsaved edits are backed up as you type and restored on launch, cursor and all. Saved files reopen fresh from disk. If a file changed on disk under your unsaved edits, you choose which version to keep.

Backups live in `~/Library/Application Support/com.kmaqsudi.notepad/`.

## Shortcuts

| | | | |
| --- | --- | --- | --- |
| New tab | <kbd>⌘</kbd><kbd>N</kbd> | Find | <kbd>⌘</kbd><kbd>F</kbd> |
| Open | <kbd>⌘</kbd><kbd>O</kbd> | Replace | <kbd>⌘</kbd><kbd>H</kbd> |
| Save | <kbd>⌘</kbd><kbd>S</kbd> | Code block | <kbd>⇧</kbd><kbd>⌘</kbd><kbd>C</kbd> |
| Close tab | <kbd>⌘</kbd><kbd>W</kbd> | Reopen closed tab | <kbd>⇧</kbd><kbd>⌘</kbd><kbd>T</kbd> |
| Print | <kbd>⌘</kbd><kbd>P</kbd> | Time and date | <kbd>F5</kbd> |
| Open folder | <kbd>⇧</kbd><kbd>⌘</kbd><kbd>O</kbd> | File explorer | <kbd>⇧</kbd><kbd>⌘</kbd><kbd>E</kbd> |
| Bold | <kbd>⌘</kbd><kbd>B</kbd> | Italic | <kbd>⌘</kbd><kbd>I</kbd> |
| Underline | <kbd>⌘</kbd><kbd>U</kbd> | Link | <kbd>⌘</kbd><kbd>K</kbd> |
| Settings | <kbd>⌘</kbd><kbd>,</kbd> | | |

The Mac menu bar has the same File, Edit and View menus as the window. What's new in each version is in [CHANGELOG.md](CHANGELOG.md).

## Build from source

You need [Node.js](https://nodejs.org) 20.19+, [Rust](https://rustup.rs) and the Xcode command line tools.

```bash
git clone https://github.com/kmaqsudi/SalmaNotes.git
```

```bash
cd SalmaNotes && npm install
```

```bash
npm run tauri dev
```

`npm run tauri build` makes the `.app` and `.dmg`. To publish a release, run `npm run release <version>`; GitHub Actions builds both Macs and updates the Homebrew cask.

<br />

<div align="center">
<sub>MIT licensed. Dark mode colours from <a href="https://draculatheme.com">Dracula</a>.</sub>
</div>
