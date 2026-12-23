//! The file explorer sidebar: list a folder; create, rename and trash files
//! and folders; show one in Finder or open a terminal there.
//!
//! Hidden entries (names starting with a dot) are left out of listings, as
//! Finder does. Creating never overwrites: an existing name is an error.

use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

#[derive(Debug, Serialize, PartialEq)]
pub struct DirEntry {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
}

/// Folders first, then files, each in case-insensitive name order.
#[tauri::command]
pub fn list_dir(path: String) -> Result<Vec<DirEntry>, String> {
    let mut entries: Vec<DirEntry> = fs::read_dir(&path)
        .map_err(|e| format!("Can't read {path}: {e}"))?
        .filter_map(|entry| entry.ok())
        .filter_map(|entry| {
            let name = entry.file_name().to_string_lossy().into_owned();
            if name.starts_with('.') {
                return None;
            }
            // Follow symlinks, so a linked folder can be opened like any other.
            let is_dir = fs::metadata(entry.path()).map(|m| m.is_dir()).unwrap_or(false);
            Some(DirEntry { name, path: entry.path().to_string_lossy().into_owned(), is_dir })
        })
        .collect();
    entries.sort_by(|a, b| {
        b.is_dir
            .cmp(&a.is_dir)
            .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });
    Ok(entries)
}

/// A single path component the user typed: no separators, nothing hidden.
fn child_path(dir: &str, name: &str) -> Result<PathBuf, String> {
    let name = name.trim();
    if name.is_empty() {
        return Err("Enter a name.".into());
    }
    if name == "." || name == ".." || name.contains('/') || name.contains('\\') || name.contains('\0') {
        return Err(format!("\"{name}\" can't be used as a name."));
    }
    let dir = Path::new(dir);
    if !dir.is_dir() {
        return Err(format!("{} is not a folder.", dir.display()));
    }
    let path = dir.join(name);
    if path.symlink_metadata().is_ok() {
        return Err(format!("\"{name}\" already exists here."));
    }
    Ok(path)
}

/// Creates an empty file and returns its path.
#[tauri::command]
pub fn create_file(dir: String, name: String) -> Result<String, String> {
    let path = child_path(&dir, &name)?;
    fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&path)
        .map_err(|e| format!("Couldn't create {}: {e}", path.display()))?;
    Ok(path.to_string_lossy().into_owned())
}

/// Creates a folder and returns its path.
#[tauri::command]
pub fn create_folder(dir: String, name: String) -> Result<String, String> {
    let path = child_path(&dir, &name)?;
    fs::create_dir(&path).map_err(|e| format!("Couldn't create {}: {e}", path.display()))?;
    Ok(path.to_string_lossy().into_owned())
}

/// Renames a file or folder in place and returns its new path. Never
/// overwrites; changing only the case of a name is allowed.
#[tauri::command]
pub fn rename_path(path: String, new_name: String) -> Result<String, String> {
    let from = Path::new(&path);
    if from.symlink_metadata().is_err() {
        return Err(format!("{} no longer exists.", from.display()));
    }
    let parent = from.parent().ok_or("This can't be renamed.")?;
    let old_name = from.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    let trimmed = new_name.trim();
    if trimmed == old_name {
        return Ok(path);
    }
    // On a case-insensitive disk, "notes.md" -> "Notes.md" finds itself.
    let to = if trimmed.to_lowercase() == old_name.to_lowercase() && !trimmed.contains('/') {
        parent.join(trimmed)
    } else {
        child_path(&parent.to_string_lossy(), trimmed)?
    };
    fs::rename(from, &to).map_err(|e| format!("Couldn't rename {}: {e}", from.display()))?;
    Ok(to.to_string_lossy().into_owned())
}

/// Moves a file or folder to the Trash, so it can be got back.
#[tauri::command]
pub fn trash_path(path: String) -> Result<(), String> {
    if Path::new(&path).symlink_metadata().is_err() {
        return Err(format!("{path} no longer exists."));
    }
    #[allow(unused_mut)]
    let mut ctx = trash::TrashContext::default();
    // The system's own move-to-Trash, rather than asking Finder over
    // AppleScript, which would need the user's permission to control Finder.
    #[cfg(target_os = "macos")]
    {
        use trash::macos::{DeleteMethod, TrashContextExtMacos};
        ctx.set_delete_method(DeleteMethod::NsFileManager);
    }
    ctx.delete(&path).map_err(|e| format!("Couldn't move {path} to the Trash: {e}"))
}

/// Shows the item selected in a Finder window.
#[tauri::command]
pub fn reveal_path(path: String) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    let result = Command::new("open").arg("-R").arg(&path).status();
    #[cfg(not(target_os = "macos"))]
    let result = {
        let p = Path::new(&path);
        let dir = if p.is_dir() { p } else { p.parent().unwrap_or(p) };
        Command::new("xdg-open").arg(dir).status()
    };
    match result {
        Ok(status) if status.success() => Ok(()),
        Ok(status) => Err(format!("Couldn't show {path} ({status}).")),
        Err(e) => Err(format!("Couldn't show {path}: {e}")),
    }
}

/// Terminal apps Open in Terminal knows how to start in a folder:
/// (setting id and name used by `open -a`, name shown, bundle id, install path).
pub const TERMINALS: &[(&str, &str, &str, &str)] = &[
    ("Terminal", "Terminal", "com.apple.Terminal", "/System/Applications/Utilities/Terminal.app"),
    ("iTerm", "iTerm2", "com.googlecode.iterm2", "/Applications/iTerm.app"),
    ("Warp", "Warp", "dev.warp.Warp-Stable", "/Applications/Warp.app"),
    ("Ghostty", "Ghostty", "com.mitchellh.ghostty", "/Applications/Ghostty.app"),
    ("WezTerm", "WezTerm", "com.github.wez.wezterm", "/Applications/WezTerm.app"),
    ("kitty", "kitty", "net.kovidgoyal.kitty", "/Applications/kitty.app"),
    ("Alacritty", "Alacritty", "org.alacritty", "/Applications/Alacritty.app"),
];

#[derive(Debug, Serialize, PartialEq)]
pub struct TerminalApp {
    /// What Settings stores and open_terminal takes.
    pub id: String,
    pub name: String,
}

/// The terminal apps installed on this Mac (Terminal always is).
#[tauri::command]
pub fn installed_terminals() -> Vec<TerminalApp> {
    let home = std::env::var("HOME").unwrap_or_default();
    TERMINALS
        .iter()
        .filter(|(id, _, _, path)| {
            *id == "Terminal" || Path::new(path).exists() || Path::new(&format!("{home}{path}")).exists()
        })
        .map(|(id, name, _, _)| TerminalApp { id: id.to_string(), name: name.to_string() })
        .collect()
}

/// What "Automatic" opens: the app macOS uses for shell scripts. That is
/// the one "Make iTerm2 Default Term" (and the like in other terminals)
/// sets, so it is as close to a default terminal as macOS has.
enum DefaultTerminal {
    Known(&'static str),
    /// Some other terminal, by bundle id, with its name.
    Other(String, String),
}

#[cfg(target_os = "macos")]
fn default_terminal_app() -> Option<DefaultTerminal> {
    use objc2_core_foundation::{CFRetained, CFString};
    use std::ptr::NonNull;

    #[link(name = "CoreServices", kind = "framework")]
    extern "C" {
        fn LSCopyDefaultRoleHandlerForContentType(content_type: &CFString, role: u32) -> Option<NonNull<CFString>>;
    }
    const ROLES_SHELL: u32 = 0x0000_0008;
    const ROLES_ALL: u32 = 0xFFFF_FFFF;

    let uti = CFString::from_str("public.unix-executable");
    let bundle = [ROLES_SHELL, ROLES_ALL].iter().find_map(|&role| {
        // SAFETY: a Copy function: we own the returned string.
        let ptr = unsafe { LSCopyDefaultRoleHandlerForContentType(&uti, role) }?;
        Some(unsafe { CFRetained::from_raw(ptr) }.to_string())
    })?;
    terminal_for_bundle(&bundle, || {
        use objc2_app_kit::NSWorkspace;
        use objc2_foundation::NSString;
        let url = NSWorkspace::sharedWorkspace().URLForApplicationWithBundleIdentifier(&NSString::from_str(&bundle))?;
        let name = url.URLByDeletingPathExtension()?.lastPathComponent()?.to_string();
        Some(name)
    })
}

#[cfg(not(target_os = "macos"))]
fn default_terminal_app() -> Option<DefaultTerminal> {
    None
}

/// A bundle id as a terminal: one we know, or another app (if it has a name).
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn terminal_for_bundle(bundle: &str, app_name: impl FnOnce() -> Option<String>) -> Option<DefaultTerminal> {
    if let Some((id, ..)) = TERMINALS.iter().find(|(_, _, b, _)| b.eq_ignore_ascii_case(bundle)) {
        return Some(DefaultTerminal::Known(id));
    }
    // Anything that isn't an app (Xcode, an editor) doesn't make a terminal,
    // but we can't tell those apart, so trust what the user set.
    app_name().map(|name| DefaultTerminal::Other(bundle.to_string(), name))
}

/// The name of the terminal "Automatic" opens, for Settings and the menu.
#[tauri::command]
pub fn default_terminal() -> String {
    match default_terminal_app() {
        Some(DefaultTerminal::Known(id)) => TERMINALS.iter().find(|t| t.0 == id).map(|t| t.1).unwrap_or("Terminal").into(),
        Some(DefaultTerminal::Other(_, name)) => name,
        None => "Terminal".into(),
    }
}

/// The folder a terminal should start in: the folder itself, or a file's folder.
fn terminal_dir(path: &str) -> Result<PathBuf, String> {
    let p = Path::new(path);
    let dir = if p.is_dir() { p } else { p.parent().ok_or("No folder to open.")? };
    if !dir.is_dir() {
        return Err(format!("{} no longer exists.", dir.display()));
    }
    Ok(dir.to_path_buf())
}

/// The command that opens `app` (a setting id, or "bundle:<id>") in `dir`.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn terminal_command(app: &str, dir: &Path) -> Command {
    let mut cmd = Command::new("open");
    if let Some(bundle) = app.strip_prefix("bundle:") {
        cmd.args(["-b", bundle]).arg(dir);
        return cmd;
    }
    match app {
        // These take the folder as a launch argument rather than a document.
        "Ghostty" => {
            cmd.args(["-na", "Ghostty", "--args"]).arg(format!("--working-directory={}", dir.display()));
        }
        "WezTerm" => {
            cmd.args(["-na", "WezTerm", "--args", "start", "--cwd"]).arg(dir);
        }
        "kitty" => {
            cmd.args(["-na", "kitty", "--args", "--directory"]).arg(dir);
        }
        "Alacritty" => {
            cmd.args(["-na", "Alacritty", "--args", "--working-directory"]).arg(dir);
        }
        // Terminal, iTerm and Warp open a new window in a folder given to them.
        other => {
            let known = TERMINALS.iter().any(|t| t.0 == other);
            cmd.args(["-a", if known { other } else { "Terminal" }]).arg(dir);
        }
    }
    cmd
}

/// The app to open: the one picked in Settings, or for "auto" the default.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn resolve_terminal(app: Option<&str>) -> String {
    match app {
        Some(app) if app != "auto" && !app.is_empty() => app.to_string(),
        _ => match default_terminal_app() {
            Some(DefaultTerminal::Known(id)) => id.to_string(),
            Some(DefaultTerminal::Other(bundle, _)) => format!("bundle:{bundle}"),
            None => "Terminal".to_string(),
        },
    }
}

/// Opens a terminal window in the folder (or the file's folder), in the app
/// picked in Settings, or with "auto" (the default) the Mac's default terminal.
#[tauri::command]
pub fn open_terminal(path: String, app: Option<String>) -> Result<(), String> {
    let dir = terminal_dir(&path)?;
    #[cfg(target_os = "macos")]
    let result = terminal_command(&resolve_terminal(app.as_deref()), &dir).status();
    #[cfg(not(target_os = "macos"))]
    let result = {
        let _ = app;
        Command::new("x-terminal-emulator").current_dir(&dir).spawn().map(|_| std::process::ExitStatus::default())
    };
    match result {
        Ok(status) if status.success() => Ok(()),
        Ok(status) => Err(format!("Couldn't open a terminal in {} ({status}).", dir.display())),
        Err(e) => Err(format!("Couldn't open a terminal in {}: {e}", dir.display())),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("salmanotes-explorer-{}-{}", name, std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn lists_folders_first_and_skips_hidden() {
        let dir = temp_dir("list");
        fs::write(dir.join("b.md"), "").unwrap();
        fs::write(dir.join("A.txt"), "").unwrap();
        fs::write(dir.join(".hidden"), "").unwrap();
        fs::create_dir(dir.join("zeta")).unwrap();
        fs::create_dir(dir.join(".git")).unwrap();
        let names: Vec<_> = list_dir(dir.to_string_lossy().into())
            .unwrap()
            .into_iter()
            .map(|e| (e.name, e.is_dir))
            .collect();
        assert_eq!(
            names,
            vec![("zeta".into(), true), ("A.txt".into(), false), ("b.md".into(), false)]
        );
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn creates_files_and_folders_without_overwriting() {
        let dir = temp_dir("create");
        let d = dir.to_string_lossy().to_string();
        let file = create_file(d.clone(), " notes.md ".into()).unwrap();
        assert!(Path::new(&file).is_file());
        assert!(file.ends_with("/notes.md"));
        fs::write(&file, "keep me").unwrap();
        assert!(create_file(d.clone(), "notes.md".into()).is_err());
        assert_eq!(fs::read_to_string(&file).unwrap(), "keep me");

        let folder = create_folder(d.clone(), "Projects".into()).unwrap();
        assert!(Path::new(&folder).is_dir());
        assert!(create_folder(d.clone(), "Projects".into()).is_err());
        assert!(create_file(folder.clone(), "inside.txt".into()).is_ok());
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn rejects_names_that_are_not_a_single_component() {
        let dir = temp_dir("names");
        let d = dir.to_string_lossy().to_string();
        for bad in ["", "  ", ".", "..", "a/b", "../escape", "a\\b"] {
            assert!(create_file(d.clone(), bad.into()).is_err(), "accepted {bad:?}");
            assert!(create_folder(d.clone(), bad.into()).is_err(), "accepted {bad:?}");
        }
        assert!(create_file(dir.join("missing").to_string_lossy().into(), "x".into()).is_err());
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn renames_without_overwriting() {
        let dir = temp_dir("rename");
        let d = dir.to_string_lossy().to_string();
        let a = create_file(d.clone(), "a.md".into()).unwrap();
        create_file(d.clone(), "b.md".into()).unwrap();
        assert!(rename_path(a.clone(), "b.md".into()).is_err());
        assert!(rename_path(a.clone(), "../out.md".into()).is_err());
        let c = rename_path(a.clone(), " c.md ".into()).unwrap();
        assert!(c.ends_with("/c.md") && Path::new(&c).is_file() && !Path::new(&a).exists());
        // Case only.
        let upper = rename_path(c.clone(), "C.md".into()).unwrap();
        assert!(upper.ends_with("/C.md") && Path::new(&upper).is_file());
        // Unchanged name is a no-op.
        assert_eq!(rename_path(upper.clone(), "C.md".into()).unwrap(), upper);
        let folder = create_folder(d.clone(), "Old".into()).unwrap();
        create_file(folder.clone(), "inside.txt".into()).unwrap();
        let moved = rename_path(folder, "New".into()).unwrap();
        assert!(Path::new(&moved).join("inside.txt").is_file());
        assert!(rename_path(dir.join("missing").to_string_lossy().into(), "x".into()).is_err());
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn terminal_starts_in_the_folder() {
        let dir = temp_dir("term");
        let d = dir.to_string_lossy().to_string();
        let f = create_file(d.clone(), "x.sh".into()).unwrap();
        assert_eq!(terminal_dir(&f).unwrap(), dir);
        assert_eq!(terminal_dir(&d).unwrap(), dir);
        assert!(terminal_dir(&dir.join("gone/x").to_string_lossy()).is_err());
        let args = |app: &str| {
            terminal_command(app, &dir).get_args().map(|a| a.to_string_lossy().into_owned()).collect::<Vec<_>>()
        };
        assert_eq!(args("Terminal"), vec!["-a".to_string(), "Terminal".into(), d.clone()]);
        assert_eq!(args("iTerm"), vec!["-a".to_string(), "iTerm".into(), d.clone()]);
        assert_eq!(args("Nonsense")[1], "Terminal");
        assert_eq!(args("Ghostty").last().unwrap(), &format!("--working-directory={d}"));
        assert_eq!(args("bundle:co.zeit.hyper"), vec!["-b".to_string(), "co.zeit.hyper".into(), d.clone()]);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn trash_moves_the_item_away() {
        let dir = temp_dir("trash");
        let d = dir.to_string_lossy().to_string();
        let f = create_file(d.clone(), "bin-me.txt".into()).unwrap();
        trash_path(f.clone()).unwrap();
        assert!(!Path::new(&f).exists());
        assert!(trash_path(f).is_err());
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn default_terminal_from_bundle_id() {
        let named = |b: &str| match terminal_for_bundle(b, || Some("Hyper".into())) {
            Some(DefaultTerminal::Known(id)) => id.to_string(),
            Some(DefaultTerminal::Other(bundle, name)) => format!("{bundle}={name}"),
            None => "none".into(),
        };
        assert_eq!(named("com.googlecode.iterm2"), "iTerm");
        assert_eq!(named("com.apple.terminal"), "Terminal");
        assert_eq!(named("co.zeit.hyper"), "co.zeit.hyper=Hyper");
        assert!(terminal_for_bundle("gone.app", || None).is_none());
        // A choice made in Settings wins over the default.
        assert_eq!(resolve_terminal(Some("Warp")), "Warp");
        assert!(!resolve_terminal(Some("auto")).is_empty());
    }
}
