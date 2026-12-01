//! WebKitGTK and GNOME specifics.

use std::{
    io::{BufRead, BufReader},
    process::{Command, Stdio},
};

use tauri::{AppHandle, Emitter, WebviewWindow};
use webkit2gtk::{
    glib::prelude::ObjectExt, GeolocationPermissionRequest, PermissionRequestExt, SettingsExt,
    UserMediaPermissionRequest, WebViewExt,
};

const SCHEMA: &str = "org.gnome.desktop.wm.preferences";
const KEY: &str = "button-layout";

fn unquote(value: &str) -> String {
    value.trim().trim_matches('\'').to_string()
}

pub fn button_layout() -> String {
    Command::new("gsettings")
        .args(["get", SCHEMA, KEY])
        .output()
        .map(|out| unquote(&String::from_utf8_lossy(&out.stdout)))
        .unwrap_or_default()
}

/// Re-emits the layout whenever the user changes it, so the title bar follows live.
pub fn watch_button_layout(app: AppHandle) {
    std::thread::spawn(move || {
        let Ok(mut child) = Command::new("gsettings")
            .args(["monitor", SCHEMA, KEY])
            .stdout(Stdio::piped())
            .spawn()
        else {
            return;
        };
        let Some(stdout) = child.stdout.take() else {
            return;
        };
        for line in BufReader::new(stdout).lines().map_while(Result::ok) {
            if let Some((_, value)) = line.split_once(": ") {
                let _ = app.emit("gnome-button-layout-changed", unquote(value));
            }
        }
    });
}

/// WebKitGTK leaves the microphone off and silently denies permission requests. Quran recitation
/// needs the microphone and prayer times need the location. Only the bundled app is ever loaded
/// in this window, so those two requests are granted.
pub fn setup_webview(window: &WebviewWindow) -> tauri::Result<()> {
    window.with_webview(|webview| {
        let view = webview.inner();
        if let Some(settings) = WebViewExt::settings(&view) {
            settings.set_enable_media_stream(true);
        }
        view.connect_permission_request(|_, request| {
            if request.is::<UserMediaPermissionRequest>()
                || request.is::<GeolocationPermissionRequest>()
            {
                request.allow();
                return true;
            }
            false
        });
    })
}
