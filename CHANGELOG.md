# Changelog

What's new in each version of SalmaNotes. The release workflow copies the
section for a version into its GitHub release and into the in-app update
notice, and refuses to release a version without one, so add a section here
before tagging.

## 2.9.1

- **Open in Terminal uses your default terminal.** If you've made iTerm2 (or Warp, Ghostty, or any other terminal) your default, for example with iTerm2 → Make iTerm2 Default Term, the explorer's menu opens it and says so: "Open in iTerm2". Settings → Files → Terminal app is now **Automatic** unless you choose a specific app there.

## 2.9.0

- **More in the file explorer's right-click menu:** Open in New Tab, Rename…, Move to Trash, Copy Path, Reveal in Finder and **Open in Terminal**. Right-clicking empty space in the sidebar does the same for the folder itself.
- **Open in Terminal** opens a new terminal window in that folder, or in a file's folder. Pick Terminal, iTerm, Warp, Ghostty, WezTerm, kitty or Alacritty in Settings → Files; only the ones you have installed are listed.
- Renaming a file or folder keeps its open tabs pointing at it. Move to Trash asks first and puts the item in the Trash, so you can get it back; tabs with unsaved changes stay open.

## 2.8.1

- **Export as PDF saves to the file you choose** instead of going to your printer. If macOS ever won't save it as a file, you're told so and nothing is printed.
- If an export can't be saved, a message now says why.

## 2.8.0

- **Mermaid diagrams.** A code block tagged `mermaid` is drawn as its diagram once the cursor leaves it; click the diagram to edit it again. Your own `style` and `linkStyle` colours are kept, and a diagram with a mistake shows what's wrong. Mermaid is also in the code block's language picker.
- **Export as HTML and PDF** (File menu). Exports show the note as rendered Markdown, with images and diagrams included, so the file works on its own. PDFs are saved straight to the file you choose.
- **A full Mac menu bar.** The menu bar at the top of the screen now has the same File, Edit and View items as the window's own menus, with their shortcuts, plus Settings… (⌘,) and Check for Updates… under SalmaNotes. The View checkmarks always match your settings.
- **Better update notices.** The update notice now lists what's new in the version on offer.

## 2.7.1

- The Dock keeps showing the Salma icon after you quit, if that's the icon you chose.

## 2.7.0

- **Built-in updater.** File → Check for Updates… downloads and installs a new version, then restarts. SalmaNotes also checks by itself shortly after launch and every six hours; turn that off in Settings → Updates.
- New inline code and code block icons in the toolbar, side by side.

## 2.6.0

- Drag the handle at an image's corner to resize it; the width is saved in the note.
- Screenshots from Retina screens paste at their real size instead of twice as large.

## 2.5.1

- Pressing Enter in a checklist, bulleted list, numbered list or quote continues it; Enter on an empty item ends the list.

## 2.5.0

- **Formatting toolbar** (View → Toolbar): headings, bold, italic, underline, strikethrough, highlight, code, links, lists, checklists, quotes, tables and images, plus the font and size.
- **Images.** Paste or drop images into a note; they're saved in an `attachments` folder beside it.
- Triple-click selects just the line you clicked.
