//! lifeOS desktop shell (Windows and Linux) around the web app built with `vite build --mode desktop`.

#[cfg(target_os = "linux")]
mod linux;
mod tray;
mod updates;

use std::path::{Path, PathBuf};

use tauri::{
    webview::{DownloadEvent, NewWindowResponse},
    AppHandle, Manager, WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_opener::OpenerExt;
use tauri_plugin_window_state::StateFlags;

const MAIN_WINDOW: &str = "main";

fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(MAIN_WINDOW) {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

/// Native notification. WebKitGTK has no permission prompt for the web Notification API,
/// so the page cannot raise notifications by itself on Linux.
#[tauri::command]
fn send_notification(app: AppHandle, title: String, body: String) -> Result<(), String> {
    app.notification()
        .builder()
        .title(title)
        .body(body)
        .show()
        .map_err(|e| e.to_string())
}

/// Window-button layout from GNOME, e.g. `appmenu:minimize,maximize,close`. Empty elsewhere.
#[tauri::command]
fn get_gnome_button_layout() -> String {
    #[cfg(target_os = "linux")]
    {
        linux::button_layout()
    }
    #[cfg(not(target_os = "linux"))]
    {
        String::new()
    }
}

/// `report.pdf` -> `report (1).pdf` when the first name is taken.
fn free_path(dir: &Path, name: &str) -> PathBuf {
    let candidate = dir.join(name);
    if !candidate.exists() {
        return candidate;
    }
    let path = Path::new(name);
    let stem = path.file_stem().unwrap_or_default().to_string_lossy();
    let extension = path
        .extension()
        .map(|e| format!(".{}", e.to_string_lossy()))
        .unwrap_or_default();
    (1..)
        .map(|n| dir.join(format!("{stem} ({n}){extension}")))
        .find(|p| !p.exists())
        .expect("unbounded range")
}

fn create_main_window(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let config = app
        .config()
        .app
        .windows
        .iter()
        .find(|w| w.label == MAIN_WINDOW)
        .ok_or("main window missing from tauri.conf.json")?;

    let opener = app.clone();
    let downloads = app.clone();
    let builder = WebviewWindowBuilder::from_config(app, config)?
        // The same profile folder the earlier (Pake) desktop builds used, so upgrading keeps
        // people signed in with their settings and offline data.
        .data_directory(app.path().config_dir()?.join("lifeOS"))
        // Links that ask for a new window open in the system browser.
        .on_new_window(move |url, _features| {
            if matches!(url.scheme(), "http" | "https" | "mailto" | "webcal") {
                let _ = opener.opener().open_url(url.as_str(), None::<&str>);
            }
            NewWindowResponse::Deny
        })
        // Backups and calendar exports are saved to the Downloads folder.
        .on_download(move |_webview, event| {
            match event {
                DownloadEvent::Requested { destination, .. } => {
                    let name = destination
                        .file_name()
                        .map(|n| n.to_string_lossy().into_owned())
                        .unwrap_or_else(|| "lifeos-download".into());
                    if let Ok(dir) = downloads.path().download_dir() {
                        *destination = free_path(&dir, &name);
                    }
                }
                DownloadEvent::Finished { success, .. } => {
                    let message = if success {
                        "Saved to your Downloads folder."
                    } else {
                        "The download failed."
                    };
                    let _ = send_notification(downloads.clone(), "lifeOS".into(), message.into());
                }
                _ => {}
            }
            true
        });

    // GNOME's own title bar buttons did not respond for this app, so Linux draws its own
    // (src/components/desktop/LinuxTitleBar.tsx).
    #[cfg(target_os = "linux")]
    let builder = builder.decorations(false);

    let window = builder.build()?;

    #[cfg(target_os = "linux")]
    linux::setup_webview(&window)?;
    #[cfg(not(target_os = "linux"))]
    let _ = window;

    Ok(())
}

pub fn run() {
    tauri::Builder::default()
        // Must stay first: a second launch (or a lifeos:// link) focuses the running app.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_main_window(app)
        }))
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            tauri_plugin_window_state::Builder::default()
                // Visibility and decorations are decided by the app, never restored.
                .with_state_flags(StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED)
                .build(),
        )
        .manage(tray::TrayState::default())
        .invoke_handler(tauri::generate_handler![
            send_notification,
            get_gnome_button_layout,
            tray::set_tray_visible
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            create_main_window(&handle)?;
            // A desktop without tray support must not stop the app from starting.
            if let Err(error) = tray::show(&handle) {
                eprintln!("tray unavailable: {error}");
            }

            // Installers register lifeos:// themselves; AppImages and dev builds cannot.
            #[cfg(any(target_os = "linux", all(debug_assertions, windows)))]
            {
                use tauri_plugin_deep_link::DeepLinkExt;
                if let Err(error) = app.deep_link().register_all() {
                    eprintln!("could not register lifeos:// links: {error}");
                }
            }

            #[cfg(target_os = "linux")]
            linux::watch_button_layout(handle.clone());

            if !cfg!(debug_assertions) {
                updates::check_in_background(handle);
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                // With a tray icon, closing keeps reminders running in the background.
                if tray::is_visible(window.app_handle()) {
                    api.prevent_close();
                    let _ = window.hide();
                } else {
                    window.app_handle().exit(0);
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running lifeOS");
}
