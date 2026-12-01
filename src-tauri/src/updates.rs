//! Checks the latest GitHub release at startup and installs it when the user agrees.

use tauri::AppHandle;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};
use tauri_plugin_updater::UpdaterExt;

pub fn check_in_background(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        if let Err(error) = check(app).await {
            eprintln!("update check failed: {error}");
        }
    });
}

async fn check(app: AppHandle) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let Some(update) = app.updater()?.check().await? else {
        return Ok(());
    };

    let dialog = app.clone();
    let message = format!(
        "lifeOS {} is available. You have {}. Install it and restart now?",
        update.version, update.current_version
    );
    let accepted = tauri::async_runtime::spawn_blocking(move || {
        dialog
            .dialog()
            .message(message)
            .title("Update lifeOS")
            .buttons(MessageDialogButtons::OkCancelCustom(
                "Install".into(),
                "Later".into(),
            ))
            .blocking_show()
    })
    .await?;

    if accepted {
        update.download_and_install(|_, _| {}, || {}).await?;
        app.restart();
    }
    Ok(())
}
