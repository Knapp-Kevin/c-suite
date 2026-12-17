use serde::Serialize;
use std::net::{SocketAddr, TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{Manager, RunEvent, State};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

const KEYRING_SERVICE: &str = "c-suite-boardroom";

#[derive(Default)]
pub struct DesktopState {
    pub port: Mutex<Option<u16>>,
    pub db_path: Mutex<Option<String>>,
    pub child: Mutex<Option<Child>>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopStatus {
    pub runtime: &'static str,
    pub port: Option<u16>,
    pub db_path: Option<String>,
    pub openrouter_saved: bool,
    pub anthropic_saved: bool,
}

pub fn validate_provider(provider: &str) -> Result<&'static str, String> {
    match provider {
        "openrouter" => Ok("openrouter"),
        "anthropic" => Ok("anthropic"),
        _ => Err("Unsupported provider; expected openrouter or anthropic".to_string()),
    }
}

pub fn pick_loopback_port() -> Result<u16, String> {
    let listener = TcpListener::bind("127.0.0.1:0")
        .map_err(|e| format!("Failed to bind loopback port: {e}"))?;
    listener
        .local_addr()
        .map(|addr| addr.port())
        .map_err(|e| format!("Failed to read bound port: {e}"))
}

pub fn resolve_db_path(override_path: Option<String>, app_data_dir: PathBuf) -> PathBuf {
    if let Some(raw) = override_path {
        let trimmed = raw.trim();
        if !trimmed.is_empty() {
            return PathBuf::from(trimmed);
        }
    }
    app_data_dir.join("workspace.sqlite")
}

pub fn default_anthropic_models_json() -> &'static str {
    r#"[{"id":"claude-sonnet-5-5","context_length":1000000,"pricing":{"prompt":"0.000002","completion":"0.000010"}},{"id":"claude-haiku-5-5","context_length":1000000,"pricing":{"prompt":"0.0000005","completion":"0.0000025"}},{"id":"claude-opus-5-5","context_length":1000000,"pricing":{"prompt":"0.000004","completion":"0.000020"}}]"#
}

pub fn wait_for_loopback(port: u16, timeout_ms: u64) -> bool {
    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    let deadline = Instant::now() + Duration::from_millis(timeout_ms);
    while Instant::now() < deadline {
        if TcpStream::connect_timeout(&addr, Duration::from_millis(100)).is_ok() {
            return true;
        }
        std::thread::sleep(Duration::from_millis(50));
    }
    false
}

fn find_repo_root() -> Result<PathBuf, String> {
    let mut candidates = Vec::new();
    if let Ok(cwd) = std::env::current_dir() {
        candidates.push(cwd);
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(parent) = exe.parent() {
            candidates.push(parent.to_path_buf());
        }
    }
    for start in candidates {
        let mut cur: Option<&Path> = Some(start.as_path());
        while let Some(dir) = cur {
            if dir.join("src").join("server.mjs").is_file() {
                return Ok(dir.to_path_buf());
            }
            cur = dir.parent();
        }
    }
    Err("Unable to locate C-Suite backend (src/server.mjs)".to_string())
}

fn read_keyring_secret(account: &str) -> Option<String> {
    keyring::Entry::new(KEYRING_SERVICE, account)
        .ok()
        .and_then(|entry| entry.get_password().ok())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty() && !s.chars().any(char::is_whitespace))
}

#[tauri::command]
fn desktop_status(state: State<DesktopState>) -> DesktopStatus {
    let port = *state.port.lock().unwrap();
    let db_path = state.db_path.lock().unwrap().clone();
    DesktopStatus {
        runtime: "tauri-v2-rust-loopback",
        port,
        db_path,
        openrouter_saved: read_keyring_secret("openrouter").is_some(),
        anthropic_saved: read_keyring_secret("anthropic").is_some(),
    }
}

#[tauri::command]
fn save_provider_key(provider: String, key: String) -> Result<(), String> {
    let account = validate_provider(provider.trim())?;
    let trimmed = key.trim();
    if trimmed.is_empty() || trimmed.chars().any(char::is_whitespace) {
        return Err("API key must be non-empty without whitespace".to_string());
    }
    let entry = keyring::Entry::new(KEYRING_SERVICE, account)
        .map_err(|e| format!("Keyring initialization failed: {e}"))?;
    entry
        .set_password(trimmed)
        .map_err(|e| format!("Failed to store key in OS credential manager: {e}"))
}

#[tauri::command]
fn delete_provider_key(provider: String) -> Result<(), String> {
    let account = validate_provider(provider.trim())?;
    let entry = keyring::Entry::new(KEYRING_SERVICE, account)
        .map_err(|e| format!("Keyring initialization failed: {e}"))?;
    match entry.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(format!("Failed to delete key from OS credential manager: {e}")),
    }
}

fn shutdown_backend(state: &DesktopState) {
    if let Ok(mut guard) = state.child.lock() {
        if let Some(mut child) = guard.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .manage(DesktopState::default())
        .invoke_handler(tauri::generate_handler![
            desktop_status,
            save_provider_key,
            delete_provider_key
        ])
        .setup(|app| {
            let root = find_repo_root().map_err(std::io::Error::other)?;
            let app_data_dir = app
                .path()
                .app_local_data_dir()
                .map_err(|e| std::io::Error::other(e.to_string()))?;
            std::fs::create_dir_all(&app_data_dir)?;

            let db_path = resolve_db_path(std::env::var("C_SUITE_DB_PATH").ok(), app_data_dir);
            if let Some(parent) = db_path.parent() {
                std::fs::create_dir_all(parent)?;
            }

            let port = pick_loopback_port().map_err(std::io::Error::other)?;
            let openrouter_key = read_keyring_secret("openrouter");
            let anthropic_key = read_keyring_secret("anthropic");

            let mut cmd = Command::new("node");
            cmd.current_dir(&root)
                .arg("src/server.mjs")
                .env("PORT", port.to_string())
                .env("C_SUITE_DB_PATH", &db_path)
                .env(
                    "ALLOW_PAID_MODELS",
                    if anthropic_key.is_some() { "1" } else { "0" },
                )
                .env("C_SUITE_OPENROUTER_FREE_ONLY", "1")
                .stdout(Stdio::null())
                .stderr(Stdio::null());

            if let Some(k) = openrouter_key {
                cmd.env("OPENROUTER_API_KEY", k);
            } else {
                cmd.env_remove("OPENROUTER_API_KEY");
            }
            if let Some(k) = anthropic_key {
                cmd.env("ANTHROPIC_API_KEY", k);
                cmd.env("ANTHROPIC_MODELS_JSON", default_anthropic_models_json());
            } else {
                cmd.env_remove("ANTHROPIC_API_KEY");
            }

            #[cfg(windows)]
            {
                const CREATE_NO_WINDOW: u32 = 0x0800_0000;
                cmd.creation_flags(CREATE_NO_WINDOW);
            }

            let child = cmd.spawn()?;
            {
                let state: State<DesktopState> = app.state();
                *state.port.lock().unwrap() = Some(port);
                *state.db_path.lock().unwrap() = Some(db_path.to_string_lossy().into_owned());
                *state.child.lock().unwrap() = Some(child);
            }

            if !wait_for_loopback(port, 8000) {
                let state: State<DesktopState> = app.state();
                shutdown_backend(&state);
                return Err(std::io::Error::other(
                    "C-Suite local backend did not become ready in time",
                )
                .into());
            }

            if let Some(window) = app.get_webview_window("main") {
                let url: tauri::Url = format!("http://127.0.0.1:{port}")
                    .parse()
                    .map_err(|e: tauri::url::ParseError| std::io::Error::other(e.to_string()))?;
                window.navigate(url)?;
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building C-Suite Tauri application");

    app.run(|app_handle, event| {
        if let RunEvent::Exit = event {
            let state: State<DesktopState> = app_handle.state();
            shutdown_backend(&state);
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_supported_providers_only() {
        assert_eq!(validate_provider("openrouter"), Ok("openrouter"));
        assert_eq!(validate_provider("anthropic"), Ok("anthropic"));
        assert!(validate_provider("unknown").is_err());
        assert!(validate_provider("").is_err());
    }

    #[test]
    fn picks_ephemeral_loopback_port() {
        let port = pick_loopback_port().expect("ephemeral port");
        assert!(port >= 1024);
    }

    #[test]
    fn resolves_explicit_or_default_db_path() {
        let fallback = PathBuf::from(r"C:\Users\Example\AppData\Local\C-Suite");
        assert_eq!(
            resolve_db_path(None, fallback.clone()),
            fallback.join("workspace.sqlite")
        );
        assert_eq!(
            resolve_db_path(Some("  ".to_string()), fallback.clone()),
            fallback.join("workspace.sqlite")
        );
        assert_eq!(
            resolve_db_path(Some(r"D:\Data\custom.sqlite".to_string()), fallback),
            PathBuf::from(r"D:\Data\custom.sqlite")
        );
    }

    #[test]
    fn default_anthropic_catalog_is_valid_json_with_haiku_sonnet_opus() {
        let parsed: serde_json::Value =
            serde_json::from_str(default_anthropic_models_json()).expect("valid JSON");
        let arr = parsed.as_array().expect("array");
        assert_eq!(arr.len(), 3);
        let ids: Vec<&str> = arr
            .iter()
            .filter_map(|v| v.get("id").and_then(|s| s.as_str()))
            .collect();
        assert_eq!(
            ids,
            vec!["claude-sonnet-5-5", "claude-haiku-5-5", "claude-opus-5-5"]
        );
    }
}
