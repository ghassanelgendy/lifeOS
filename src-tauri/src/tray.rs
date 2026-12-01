//! System tray / AppIndicator icon, switchable at runtime from Settings.

use std::sync::atomic::{AtomicBool, Ordering};

use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager,
};

use crate::show_main_window;

const TRAY_ID: &str = "lifeos-tray";

#[derive(Default)]
pub struct TrayState(AtomicBool);

pub fn is_visible(app: &AppHandle) -> bool {
    app.state::<TrayState>().0.load(Ordering::Relaxed)
}

/// Builds the icon on first use and re-shows it afterwards. It is hidden rather than removed,
/// because re-registering an AppIndicator under the same name fails on D-Bus.
pub fn show(app: &AppHandle) -> tauri::Result<()> {
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        tray.set_visible(true)?;
    } else {
        let open = MenuItem::with_id(app, "open", "Open lifeOS", true, None::<&str>)?;
        let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
        let menu = Menu::with_items(app, &[&open, &quit])?;
        let mut builder = TrayIconBuilder::with_id(TRAY_ID)
            .tooltip("lifeOS")
            .menu(&menu)
            .show_menu_on_left_click(false)
            .on_menu_event(|app, event| match event.id.as_ref() {
                "open" => show_main_window(app),
                "quit" => app.exit(0),
                _ => {}
            })
            // Linux AppIndicators report no clicks; the menu covers them.
            .on_tray_icon_event(|tray, event| {
                if let TrayIconEvent::Click {
                    button: MouseButton::Left,
                    button_state: MouseButtonState::Up,
                    ..
                } = event
                {
                    show_main_window(tray.app_handle());
                }
            });
        if let Some(icon) = app.default_window_icon() {
            builder = builder.icon(icon.clone());
        }
        builder.build(app)?;
    }
    app.state::<TrayState>().0.store(true, Ordering::Relaxed);
    Ok(())
}

#[tauri::command]
pub fn set_tray_visible(app: AppHandle, visible: bool) -> Result<(), String> {
    if visible {
        return show(&app).map_err(|e| e.to_string());
    }
    app.state::<TrayState>().0.store(false, Ordering::Relaxed);
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        tray.set_visible(false).map_err(|e| e.to_string())?;
    }
    Ok(())
}
