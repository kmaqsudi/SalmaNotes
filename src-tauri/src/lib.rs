mod app_icon;
mod explorer;
mod file_ops;
mod fonts;
mod images;
mod menu;
mod pdf;
mod models;
mod session;

use app_icon::set_app_icon;
use explorer::{create_file, create_folder, list_dir};
use file_ops::{read_file, write_file};
use fonts::list_system_fonts;
use images::{find_file, import_image, paste_clipboard_image, prune_untitled_attachments, read_image, save_image, untitled_attachments_dir};
use session::{acknowledge_disk_change, load_session, save_session};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

/// Files macOS asked us to open before the webview was ready to listen. On a
/// cold launch (double-clicking a .txt in Finder) the Opened event arrives well
/// before the frontend mounts, so the paths are parked here and collected by
/// `take_pending_files` once it starts.
static PENDING_OPEN_FILES: Mutex<Vec<String>> = Mutex::new(Vec::new());

#[tauri::command]
fn take_pending_files() -> Vec<String> {
    PENDING_OPEN_FILES
        .lock()
        .map(|mut pending| std::mem::take(&mut *pending))
        .unwrap_or_default()
}

/// Opens the system print panel. wry drives this through NSPrintOperation, so
/// it is the real macOS dialog with printer selection, paper size and preview.
/// What gets printed is the rendered webview, which is why the frontend has a
/// print-only stylesheet that hides the chrome.
#[tauri::command]
fn print_document(webview: tauri::Webview) -> Result<(), String> {
    webview.print().map_err(|e| e.to_string())
}

/* ---------- quitting without losing the last keystrokes ----------
 *
 * The frontend saves the session half a second after you stop typing. To
 * keep that last half second, closing the window or quitting is held back:
 * the frontend is asked to save now, and says when it is done by calling
 * `finish_quit`. If it never answers (hung, or already gone), the app quits
 * anyway after a few seconds; the backups on disk are at most one debounce
 * old. */

/// Set once the frontend has saved: from then on, let everything close.
static QUIT_READY: AtomicBool = AtomicBool::new(false);
/// Set once a quit has been asked for, so a second request doesn't re-ask.
static QUIT_PENDING: AtomicBool = AtomicBool::new(false);

fn begin_quit(app: &AppHandle) {
    if QUIT_PENDING.swap(true, Ordering::SeqCst) {
        return;
    }
    if app.emit("save-session-before-quit", ()).is_err() {
        finish(app);
        return;
    }
    let handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(3));
        finish(&handle);
    });
}

fn finish(app: &AppHandle) {
    QUIT_READY.store(true, Ordering::SeqCst);
    app.exit(0);
}

#[tauri::command]
fn finish_quit(app: AppHandle) {
    finish(&app);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    // The Mac menu bar mirrors the window's own menus (see menu.rs).
    // Elsewhere the window would grow a second menu bar, so macOS only.
    #[cfg(target_os = "macos")]
    let builder = builder.menu(menu::build).on_menu_event(menu::on_event);
    let app = builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .invoke_handler(tauri::generate_handler![
            read_file,
            write_file,
            list_dir,
            set_app_icon,
            create_file,
            create_folder,
            explorer::rename_path,
            explorer::trash_path,
            explorer::reveal_path,
            explorer::open_terminal,
            explorer::installed_terminals,
            explorer::default_terminal,
            save_session,
            load_session,
            acknowledge_disk_change,
            finish_quit,
            take_pending_files,
            print_document,
            list_system_fonts,
            save_image,
            paste_clipboard_image,
            import_image,
            read_image,
            untitled_attachments_dir,
            prune_untitled_attachments,
            find_file,
            menu::sync_menu_checks,
            pdf::export_pdf,
        ])
        .on_window_event(|window, event| {
            // The red close button. SalmaNotes is one window, so closing it
            // quits; save the session first.
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if !QUIT_READY.load(Ordering::SeqCst) {
                    api.prevent_close();
                    begin_quit(window.app_handle());
                }
            }
        })
        // build + run, rather than .run(), so we can observe RunEvent::Opened.
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(|app_handle, event| {
        // ⌘Q, or Quit from the Dock. `code` is None when the request came from
        // the system rather than from our own `app.exit`.
        if let tauri::RunEvent::ExitRequested { code: None, api, .. } = &event {
            if !QUIT_READY.load(Ordering::SeqCst) {
                api.prevent_exit();
                begin_quit(app_handle);
                return;
            }
        }

        // Fired when the app is asked to open files: Finder double-click,
        // "Open With", or `open -a SalmaNotes file.txt`. macOS only; the
        // event doesn't exist elsewhere, and gating it lets the crate build
        // (and its tests run) on Linux too.
        #[cfg(any(target_os = "macos", target_os = "ios"))]
        if let tauri::RunEvent::Opened { urls } = event {
            for url in urls {
                let Ok(path) = url.to_file_path() else { continue };
                let Some(path) = path.to_str() else { continue };
                let path = path.to_string();

                if let Ok(mut pending) = PENDING_OPEN_FILES.lock() {
                    pending.push(path.clone());
                }
                // Also emit live, for when the app is already running.
                let _ = app_handle.emit("open-file-path", path);
            }
        }
    });
}
