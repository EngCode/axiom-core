/*======> Reference By Comment <======
 * ===> 01 - Types
 * ===> 02 - Storage & Shell
 */

//=====> Types <=====//

use serde::Serialize;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AttachmentPayload {
    pub name: String,
    pub size: u64,
    pub path: String,
}

//=====> Storage & Shell <=====//

pub(crate) fn data_root(app: &AppHandle) -> Result<PathBuf, String> {
    if let Ok(value) = std::env::var("AXIOM_DATA_DIR") {
        if !value.is_empty() {
            return Ok(PathBuf::from(value));
        }
    }
    if let Ok(value) = std::env::var("ORBIT_DATA_DIR") {
        if !value.is_empty() {
            return Ok(PathBuf::from(value));
        }
    }

    app.path()
        .app_data_dir()
        .map_err(|error| error.to_string())
}

fn attachments_root(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(data_root(app)?.join("attachments"))
}

fn safe_name(name: &str) -> String {
    name.chars()
        .map(|character| match character {
            '\\' | '/' | ':' | '*' | '"' | '<' | '>' | '|' => '_',
            _ => character,
        })
        .collect()
}

pub fn pick_and_copy(app: &AppHandle) -> Result<Option<AttachmentPayload>, String> {
    //===> Pick A File <===//
    let Some(source) = rfd::FileDialog::new()
        .set_title("Attach a file")
        .pick_file()
    else {
        return Ok(None);
    };

    //===> Copy Into App Data <===//
    let root = attachments_root(app)?;
    fs::create_dir_all(&root).map_err(|error| error.to_string())?;
    let original = source
        .file_name()
        .map(|value| value.to_string_lossy().into_owned())
        .unwrap_or_else(|| "attachment".to_string());
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis())
        .unwrap_or(0);
    let name = format!("{stamp}-{}", safe_name(&original));
    let destination = root.join(&name);
    fs::copy(&source, &destination).map_err(|error| error.to_string())?;
    let size = fs::metadata(&destination)
        .map(|meta| meta.len())
        .unwrap_or(0);

    Ok(Some(AttachmentPayload {
        name: original,
        size,
        path: destination.to_string_lossy().into_owned(),
    }))
}

fn validated_path(app: &AppHandle, path: &str) -> Result<PathBuf, String> {
    let root = attachments_root(app)?;
    let candidate = Path::new(path)
        .canonicalize()
        .map_err(|error| {
            if error.kind() == std::io::ErrorKind::NotFound {
                "This attachment file is missing.".to_string()
            } else {
                error.to_string()
            }
        })?;
    let root = root.canonicalize().map_err(|error| error.to_string())?;
    if !candidate.starts_with(&root) {
        return Err("Attachment is outside the Axiom data folder.".to_string());
    }
    Ok(candidate)
}

pub fn read_copy_attachment(app: &AppHandle, path: &str) -> Result<Vec<u8>, String> {
    const LIMIT: u64 = 8 * 1024 * 1024;
    let target = validated_path(app, path)?;
    let file = fs::File::open(&target).map_err(|error| error.to_string())?;
    let metadata = file.metadata().map_err(|error| error.to_string())?;
    if !metadata.is_file() || metadata.len() == 0 || metadata.len() > LIMIT {
        return Err("Choose a nonempty attachment of up to 8 MiB.".to_string());
    }
    let mut bytes = Vec::new();
    file.take(LIMIT + 1).read_to_end(&mut bytes).map_err(|error| error.to_string())?;
    if bytes.is_empty() || bytes.len() as u64 > LIMIT {
        return Err("The attachment changed while it was being read.".to_string());
    }
    Ok(bytes)
}

pub fn open(app: &AppHandle, path: &str) -> Result<(), String> {
    let target = validated_path(app, path)?;
    //===> Hand Off To The OS <===//
    // Windows uses the shell, macOS `open`, and Linux `xdg-open`. Keeping this
    // cfg-gated means the same build code works on every release target.
    #[cfg(target_os = "windows")]
    let status = Command::new("cmd")
        .args(["/C", "start", ""])
        .arg(&target)
        .spawn();
    #[cfg(target_os = "macos")]
    let status = Command::new("open").arg(&target).spawn();
    #[cfg(all(unix, not(target_os = "macos")))]
    let status = Command::new("xdg-open").arg(&target).spawn();
    status.map(|_| ()).map_err(|error| error.to_string())
}

pub fn reveal(app: &AppHandle, path: &str) -> Result<(), String> {
    let target = validated_path(app, path)?;
    //===> Ask The File Manager To Select It <===//
    #[cfg(target_os = "windows")]
    let status = Command::new("explorer")
        .arg(format!("/select,{}", target.display()))
        .spawn();
    #[cfg(target_os = "macos")]
    let status = Command::new("open").arg("-R").arg(&target).spawn();
    #[cfg(all(unix, not(target_os = "macos")))]
    let status = Command::new("xdg-open")
        .arg(target.parent().unwrap_or(&target))
        .spawn();
    status.map(|_| ()).map_err(|error| error.to_string())
}

pub fn open_with(app: &AppHandle, path: &str) -> Result<(), String> {
    let target = validated_path(app, path)?;
    //===> Let The OS Pick An Application <===//
    // Windows exposes the native "Open with" chooser. The other platforms use
    // their default handler because they do not ship an equivalent dialog.
    #[cfg(target_os = "windows")]
    let status = Command::new("rundll32.exe")
        .args(["shell32.dll,OpenAs_RunDLL"])
        .arg(&target)
        .spawn();
    #[cfg(target_os = "macos")]
    let status = Command::new("open").arg(&target).spawn();
    #[cfg(all(unix, not(target_os = "macos")))]
    let status = Command::new("xdg-open").arg(&target).spawn();
    status.map(|_| ()).map_err(|error| error.to_string())
}

pub fn remove(app: &AppHandle, path: &str) -> Result<(), String> {
    let target = validated_path(app, path)?;
    fs::remove_file(target).map_err(|error| error.to_string())
}

pub fn pick_cover(app: &AppHandle) -> Result<Option<String>, String> {
    //===> Pick An Image <===//
    let Some(source) = rfd::FileDialog::new()
        .set_title("Choose a poster")
        .add_filter("Images", &["png", "jpg", "jpeg", "webp"])
        .pick_file()
    else {
        return Ok(None);
    };

    //===> Copy Into App Data <===//
    let root = data_root(app)?.join("covers");
    fs::create_dir_all(&root).map_err(|error| error.to_string())?;
    let original = source
        .file_name()
        .map(|value| value.to_string_lossy().into_owned())
        .unwrap_or_else(|| "cover.png".to_string());
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis())
        .unwrap_or(0);
    let name = format!("{stamp}-{}", safe_name(&original));
    let destination = root.join(name);
    fs::copy(&source, &destination).map_err(|error| error.to_string())?;
    Ok(Some(destination.to_string_lossy().into_owned()))
}

pub fn remove_cover(app: &AppHandle, path: &str) -> Result<(), String> {
    let root = data_root(app)?.join("covers");
    let candidate = Path::new(path)
        .canonicalize()
        .map_err(|error| error.to_string())?;
    let root = root.canonicalize().map_err(|error| error.to_string())?;
    if !candidate.starts_with(&root) {
        return Err("Cover is outside the Axiom data folder.".to_string());
    }
    fs::remove_file(candidate).map_err(|error| error.to_string())
}