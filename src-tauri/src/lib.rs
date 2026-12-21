pub mod scenario_cashflow;

use serde::{Deserialize, Serialize};
use std::collections::hash_map::RandomState;
use std::collections::VecDeque;
use std::hash::{BuildHasher, Hasher};
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{Manager, RunEvent, State};

#[cfg(windows)]
use std::os::windows::io::AsRawHandle;
#[cfg(windows)]
use std::os::windows::process::CommandExt;

const KEYRING_SERVICE: &str = "c-suite-boardroom";
const MAX_DIAGNOSTIC_LINES: usize = 80;
const PROFILE_MAX_BYTES: usize = 16_000;

#[cfg(windows)]
mod win_job {
    use std::ffi::c_void;

    const JOB_OBJECT_EXTENDED_LIMIT_INFORMATION: u32 = 9;
    pub const JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE: u32 = 0x0000_2000;

    #[repr(C)]
    struct IoCounters {
        read_operation_count: u64,
        write_operation_count: u64,
        other_operation_count: u64,
        read_transfer_count: u64,
        write_transfer_count: u64,
        other_transfer_count: u64,
    }

    #[repr(C)]
    struct JobObjectBasicLimitInformation {
        per_process_user_time_limit: i64,
        per_job_user_time_limit: i64,
        limit_flags: u32,
        minimum_working_set_size: usize,
        maximum_working_set_size: usize,
        active_process_limit: u32,
        affinity: usize,
        priority_class: u32,
        scheduling_class: u32,
    }

    #[repr(C)]
    struct JobObjectExtendedLimitInformation {
        basic_limit_information: JobObjectBasicLimitInformation,
        io_info: IoCounters,
        process_memory_limit: usize,
        job_memory_limit: usize,
        peak_process_memory_used: usize,
        peak_job_memory_used: usize,
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn CreateJobObjectW(lp_job_attributes: *mut c_void, lp_name: *const u16) -> isize;
        fn SetInformationJobObject(
            h_job: isize,
            job_object_information_class: u32,
            lp_job_object_information: *const c_void,
            cb_job_object_information_length: u32,
        ) -> i32;
        fn AssignProcessToJobObject(h_job: isize, h_process: isize) -> i32;
        fn CloseHandle(h_object: isize) -> i32;
    }

    pub struct WindowsJob(isize);

    impl WindowsJob {
        pub fn create_and_assign(process_handle: isize) -> Result<Self, String> {
            unsafe {
                let job = CreateJobObjectW(std::ptr::null_mut(), std::ptr::null());
                if job == 0 {
                    return Err("CreateJobObjectW failed".to_string());
                }
                let mut info: JobObjectExtendedLimitInformation = std::mem::zeroed();
                info.basic_limit_information.limit_flags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
                let ok = SetInformationJobObject(
                    job,
                    JOB_OBJECT_EXTENDED_LIMIT_INFORMATION,
                    (&info as *const JobObjectExtendedLimitInformation).cast(),
                    std::mem::size_of::<JobObjectExtendedLimitInformation>() as u32,
                );
                if ok == 0 {
                    CloseHandle(job);
                    return Err("SetInformationJobObject failed".to_string());
                }
                if AssignProcessToJobObject(job, process_handle) == 0 {
                    CloseHandle(job);
                    return Err("AssignProcessToJobObject failed".to_string());
                }
                Ok(Self(job))
            }
        }
    }

    impl Drop for WindowsJob {
        fn drop(&mut self) {
            if self.0 != 0 {
                unsafe {
                    CloseHandle(self.0);
                }
                self.0 = 0;
            }
        }
    }
}

#[derive(Default)]
pub struct DesktopState {
    pub port: Mutex<Option<u16>>,
    pub db_path: Mutex<Option<String>>,
    pub app_data_dir: Mutex<Option<PathBuf>>,
    pub child: Mutex<Option<Child>>,
    #[cfg(windows)]
    pub job: Mutex<Option<win_job::WindowsJob>>,
    pub diagnostics: Arc<Mutex<VecDeque<String>>>,
    pub secrets: Arc<Mutex<Vec<String>>>,
    pub runtime_allow_paid: Mutex<bool>,
    pub runtime_openrouter_active: Mutex<bool>,
    pub runtime_anthropic_active: Mutex<bool>,
    pub launch_mode: Mutex<String>,
    pub node_source: Mutex<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopStatus {
    pub runtime: &'static str,
    pub port: Option<u16>,
    pub db_path: Option<String>,
    pub openrouter_saved: bool,
    pub anthropic_saved: bool,
    pub allow_paid_policy: bool,
    pub runtime_allow_paid: bool,
    pub runtime_openrouter_active: bool,
    pub runtime_anthropic_active: bool,
    pub launch_mode: String,
    pub node_source: String,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopPolicy {
    pub schema_version: u32,
    pub allow_paid_models: bool,
}

impl Default for DesktopPolicy {
    fn default() -> Self {
        Self {
            schema_version: 1,
            allow_paid_models: false,
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
pub struct BackendRuntime {
    pub root: PathBuf,
    pub node_bin: PathBuf,
    pub launch_mode: &'static str,
    pub node_source: &'static str,
}

#[derive(Deserialize)]
struct ReadyAnnouncement {
    port: u16,
    pid: u32,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ReadyResponse {
    ok: bool,
    pid: u32,
    ready_token: String,
}

pub fn validate_provider(provider: &str) -> Result<&'static str, String> {
    match provider {
        "openrouter" => Ok("openrouter"),
        "anthropic" => Ok("anthropic"),
        _ => Err("Unsupported provider; expected openrouter or anthropic".to_string()),
    }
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
    include_str!("../../src/anthropic-models.json")
}

pub fn is_authorized_origin(url: &str, expected_port: u16) -> bool {
    let prefix = format!("http://127.0.0.1:{expected_port}");
    if !url.starts_with(&prefix) {
        return false;
    }
    let rest = &url[prefix.len()..];
    rest.is_empty() || rest.starts_with('/') || rest.starts_with('?') || rest.starts_with('#')
}

pub fn redact_secrets(line: &str, secrets: &[String]) -> String {
    let mut out = line.to_string();
    for s in secrets {
        if !s.is_empty() {
            out = out.replace(s, "[REDACTED]");
        }
    }
    for prefix in ["sk-ant-", "sk-or-"] {
        while let Some(idx) = out.find(prefix) {
            let end = out[idx..]
                .find(|c: char| c.is_whitespace() || c == '"' || c == '\'' || c == ',')
                .map(|o| idx + o)
                .unwrap_or(out.len());
            out.replace_range(idx..end, "[REDACTED]");
        }
    }
    if let Some(idx) = out.find("Bearer ") {
        let start = idx + "Bearer ".len();
        let end = out[start..]
            .find(|c: char| c.is_whitespace() || c == '"' || c == '\'')
            .map(|o| start + o)
            .unwrap_or(out.len());
        if end > start {
            out.replace_range(start..end, "[REDACTED]");
        }
    }
    out
}

pub fn parse_ready_line(line: &str) -> Option<(u16, u32)> {
    let payload = line.strip_prefix("C_SUITE_READY ")?;
    let parsed: ReadyAnnouncement = serde_json::from_str(payload.trim()).ok()?;
    if parsed.port < 1024 {
        return None;
    }
    Some((parsed.port, parsed.pid))
}

fn validate_route_obj(
    val: &serde_json::Value,
    context: &str,
) -> Result<(String, String), String> {
    let route = val
        .as_object()
        .ok_or_else(|| format!("{context} must be an object"))?;
    if route.len() != 2 {
        return Err(format!("{context} must contain only provider and model"));
    }
    let provider = route
        .get("provider")
        .and_then(|v| v.as_str())
        .ok_or_else(|| format!("Missing {context} provider"))?;
    if !matches!(provider, "openrouter" | "openai" | "anthropic" | "ggcore") {
        return Err(format!("Unsupported {context} provider"));
    }
    let model = route
        .get("model")
        .and_then(|v| v.as_str())
        .ok_or_else(|| format!("Missing {context} model"))?;
    if model.trim().is_empty()
        || model != model.trim()
        || model.len() > 200
        || model.chars().any(char::is_control)
    {
        return Err(format!("Invalid {context} model identifier"));
    }
    Ok((provider.to_string(), model.to_string()))
}

pub fn validate_inference_profile_json(raw: &str) -> Result<String, String> {
    if raw.len() > PROFILE_MAX_BYTES {
        return Err("Inference profile exceeds size limit".to_string());
    }
    let value: serde_json::Value =
        serde_json::from_str(raw).map_err(|_| "Invalid inference profile JSON".to_string())?;
    let obj = value
        .as_object()
        .ok_or_else(|| "Inference profile must be a JSON object".to_string())?;
    let version = obj
        .get("schemaVersion")
        .and_then(|v| v.as_u64())
        .ok_or_else(|| "Inference profile schemaVersion is required".to_string())?;
    let (global_provider, global_model) = match version {
        1 => {
            if obj.len() != 2 || !obj.contains_key("assignments") {
                return Err(
                    "Inference profile v1 must contain only schemaVersion: 1 and assignments"
                        .to_string(),
                );
            }
            ("openrouter".to_string(), "openrouter/free".to_string())
        }
        2 => {
            if obj.len() != 3
                || !obj.contains_key("globalDefault")
                || !obj.contains_key("assignments")
            {
                return Err(
                    "Inference profile v2 must contain only schemaVersion: 2, globalDefault, and assignments"
                        .to_string(),
                );
            }
            validate_route_obj(
                obj.get("globalDefault").unwrap(),
                "globalDefault",
            )?
        }
        _ => {
            return Err("Unsupported inference profile schemaVersion".to_string());
        }
    };
    let assignments = obj
        .get("assignments")
        .and_then(|v| v.as_object())
        .ok_or_else(|| "Inference profile assignments must be an object".to_string())?;
    if assignments.len() > 9 {
        return Err("Too many officer assignments".to_string());
    }
    let mut normalized_assignments = serde_json::Map::new();
    for (officer, route_val) in assignments {
        if officer.trim().is_empty() || officer.len() > 64 {
            return Err("Invalid officer identifier".to_string());
        }
        let (provider, model) = validate_route_obj(route_val, "Officer route")?;
        normalized_assignments.insert(
            officer.clone(),
            serde_json::json!({ "provider": provider, "model": model }),
        );
    }
    let normalized = serde_json::json!({
        "schemaVersion": 2,
        "globalDefault": { "provider": global_provider, "model": global_model },
        "assignments": normalized_assignments,
    });
    serde_json::to_string(&normalized).map_err(|_| "Failed to serialize profile".to_string())
}

fn generate_random_hex_128() -> String {
    let mut out = String::with_capacity(32);
    for _ in 0..2 {
        let mut hasher = RandomState::new().build_hasher();
        hasher.write_u32(std::process::id());
        let val = hasher.finish();
        out.push_str(&format!("{val:016x}"));
    }
    out
}

fn push_diagnostic(
    diagnostics: &Arc<Mutex<VecDeque<String>>>,
    secrets: &Arc<Mutex<Vec<String>>>,
    line: &str,
) {
    let secret_list = secrets.lock().map(|g| g.clone()).unwrap_or_default();
    let redacted = redact_secrets(line.trim_end(), &secret_list);
    if redacted.is_empty() {
        return;
    }
    if let Ok(mut guard) = diagnostics.lock() {
        if guard.len() >= MAX_DIAGNOSTIC_LINES {
            guard.pop_front();
        }
        guard.push_back(redacted);
    }
}

fn find_dev_repo_root() -> Result<PathBuf, String> {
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

fn sidecar_binary_name() -> &'static str {
    if cfg!(windows) {
        "node.exe"
    } else {
        "node"
    }
}

pub fn resolve_backend_runtime(resource_dir: Option<&Path>) -> Result<BackendRuntime, String> {
    let (root, launch_mode) = if let Some(res) = resource_dir {
        if res.join("src").join("server.mjs").is_file() {
            (res.to_path_buf(), "bundled")
        } else {
            (find_dev_repo_root()?, "dev-checkout")
        }
    } else {
        (find_dev_repo_root()?, "dev-checkout")
    };

    if let Some(res) = resource_dir {
        let bundled_node = res.join("runtime").join(sidecar_binary_name());
        if bundled_node.is_file() {
            return Ok(BackendRuntime {
                root,
                node_bin: bundled_node,
                launch_mode,
                node_source: "bundled-sidecar",
            });
        }
    }

    if let Ok(override_bin) = std::env::var("C_SUITE_NODE_BIN") {
        let trimmed = override_bin.trim();
        if !trimmed.is_empty() {
            return Ok(BackendRuntime {
                root,
                node_bin: PathBuf::from(trimmed),
                launch_mode,
                node_source: "env-override",
            });
        }
    }

    Ok(BackendRuntime {
        root,
        node_bin: PathBuf::from("node"),
        launch_mode,
        node_source: "system-path",
    })
}

fn policy_path(app_data_dir: &Path) -> PathBuf {
    app_data_dir.join("desktop-policy.json")
}

fn profile_path(app_data_dir: &Path) -> PathBuf {
    app_data_dir.join("inference-profile.json")
}

fn read_desktop_policy(app_data_dir: &Path) -> DesktopPolicy {
    let path = policy_path(app_data_dir);
    let Ok(raw) = std::fs::read_to_string(path) else {
        return DesktopPolicy::default();
    };
    serde_json::from_str::<DesktopPolicy>(&raw)
        .ok()
        .filter(|p| p.schema_version == 1)
        .unwrap_or_default()
}

fn write_desktop_policy(app_data_dir: &Path, policy: &DesktopPolicy) -> Result<(), String> {
    let raw = serde_json::to_string_pretty(policy)
        .map_err(|e| format!("Failed to serialize desktop policy: {e}"))?;
    std::fs::write(policy_path(app_data_dir), raw)
        .map_err(|e| format!("Failed to write desktop policy: {e}"))
}

fn read_keyring_secret(account: &str) -> Option<String> {
    keyring::Entry::new(KEYRING_SERVICE, account)
        .ok()
        .and_then(|entry| entry.get_password().ok())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty() && !s.chars().any(char::is_whitespace))
}

fn verify_backend_ready(
    port: u16,
    expected_pid: u32,
    ready_probe: &str,
    expected_token: &str,
) -> Result<(), String> {
    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    let mut stream = TcpStream::connect_timeout(&addr, Duration::from_millis(2000))
        .map_err(|e| format!("Failed to connect to local backend: {e}"))?;
    let _ = stream.set_read_timeout(Some(Duration::from_millis(2000)));
    let _ = stream.set_write_timeout(Some(Duration::from_millis(2000)));
    let req = format!(
        "GET /api/ready HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nx-csuite-ready-probe: {ready_probe}\r\nConnection: close\r\n\r\n"
    );
    stream
        .write_all(req.as_bytes())
        .map_err(|e| format!("Failed to send readiness probe: {e}"))?;
    let mut raw = String::new();
    stream
        .read_to_string(&mut raw)
        .map_err(|e| format!("Failed to read readiness response: {e}"))?;
    let body = readiness_body(&raw)?;
    let parsed: ReadyResponse = serde_json::from_str(body.trim())
        .map_err(|_| "Invalid backend readiness JSON payload".to_string())?;
    if !parsed.ok || parsed.pid != expected_pid || parsed.ready_token != expected_token {
        return Err("Backend readiness identity verification failed".to_string());
    }
    Ok(())
}

/// Extracts the JSON body of the readiness reply. Node answers HTTP/1.1 requests with chunked
/// transfer encoding unless a length is set, so both framings are accepted.
pub fn readiness_body(raw: &str) -> Result<String, String> {
    let (head, body) = raw
        .split_once("\r\n\r\n")
        .ok_or_else(|| "Malformed readiness HTTP response".to_string())?;
    let status_line = head.lines().next().unwrap_or("");
    if status_line.split_whitespace().nth(1) != Some("200") {
        return Err(format!("Backend readiness check failed ({status_line})"));
    }
    let chunked = head.lines().skip(1).any(|l| {
        let l = l.to_ascii_lowercase();
        l.starts_with("transfer-encoding:") && l.contains("chunked")
    });
    if !chunked {
        return Ok(body.to_string());
    }
    let mut out = String::new();
    let mut rest = body;
    loop {
        let (size_line, after) = rest
            .split_once("\r\n")
            .ok_or_else(|| "Malformed chunked readiness response".to_string())?;
        let size = usize::from_str_radix(size_line.split(';').next().unwrap_or("").trim(), 16)
            .map_err(|_| "Malformed chunked readiness response".to_string())?;
        if size == 0 {
            return Ok(out);
        }
        if size > 4096 || !after.is_char_boundary(size) || after.len() < size {
            return Err("Malformed chunked readiness response".to_string());
        }
        out.push_str(&after[..size]);
        rest = after[size..]
            .strip_prefix("\r\n")
            .ok_or_else(|| "Malformed chunked readiness response".to_string())?;
    }
}

fn assert_authorized_caller(
    window: &tauri::WebviewWindow,
    state: &DesktopState,
) -> Result<(), String> {
    if window.label() != "main" {
        return Err("Unauthorized desktop window caller".to_string());
    }
    let expected_port = state
        .port
        .lock()
        .map_err(|_| "Desktop state unavailable".to_string())?
        .ok_or_else(|| "Backend session port is not established".to_string())?;
    let url = window
        .url()
        .map_err(|e| format!("Unable to verify caller origin: {e}"))?;
    if !is_authorized_origin(url.as_str(), expected_port) {
        return Err("Unauthorized desktop caller origin".to_string());
    }
    Ok(())
}

fn build_status(state: &DesktopState) -> DesktopStatus {
    let port = *state.port.lock().unwrap();
    let db_path = state.db_path.lock().unwrap().clone();
    let allow_paid_policy = state
        .app_data_dir
        .lock()
        .unwrap()
        .as_ref()
        .map(|d| read_desktop_policy(d).allow_paid_models)
        .unwrap_or(false);
    DesktopStatus {
        runtime: "tauri-v2-rust-loopback",
        port,
        db_path,
        openrouter_saved: read_keyring_secret("openrouter").is_some(),
        anthropic_saved: read_keyring_secret("anthropic").is_some(),
        allow_paid_policy,
        runtime_allow_paid: *state.runtime_allow_paid.lock().unwrap(),
        runtime_openrouter_active: *state.runtime_openrouter_active.lock().unwrap(),
        runtime_anthropic_active: *state.runtime_anthropic_active.lock().unwrap(),
        launch_mode: state.launch_mode.lock().unwrap().clone(),
        node_source: state.node_source.lock().unwrap().clone(),
    }
}

#[tauri::command]
fn desktop_status(
    window: tauri::WebviewWindow,
    state: State<DesktopState>,
) -> Result<DesktopStatus, String> {
    assert_authorized_caller(&window, &state)?;
    Ok(build_status(&state))
}

#[tauri::command]
fn save_provider_key(
    window: tauri::WebviewWindow,
    state: State<DesktopState>,
    provider: String,
    key: String,
) -> Result<(), String> {
    assert_authorized_caller(&window, &state)?;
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
fn delete_provider_key(
    window: tauri::WebviewWindow,
    state: State<DesktopState>,
    provider: String,
) -> Result<(), String> {
    assert_authorized_caller(&window, &state)?;
    let account = validate_provider(provider.trim())?;
    let entry = keyring::Entry::new(KEYRING_SERVICE, account)
        .map_err(|e| format!("Keyring initialization failed: {e}"))?;
    match entry.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(format!("Failed to delete key from OS credential manager: {e}")),
    }
}

#[tauri::command]
fn set_paid_models_policy(
    window: tauri::WebviewWindow,
    state: State<DesktopState>,
    allow: bool,
) -> Result<DesktopStatus, String> {
    assert_authorized_caller(&window, &state)?;
    let dir = state
        .app_data_dir
        .lock()
        .map_err(|_| "Desktop state unavailable".to_string())?
        .clone()
        .ok_or_else(|| "Desktop app data directory unavailable".to_string())?;
    let policy = DesktopPolicy {
        schema_version: 1,
        allow_paid_models: allow,
    };
    write_desktop_policy(&dir, &policy)?;
    Ok(build_status(&state))
}

#[tauri::command]
fn desktop_diagnostics(
    window: tauri::WebviewWindow,
    state: State<DesktopState>,
) -> Result<Vec<String>, String> {
    assert_authorized_caller(&window, &state)?;
    Ok(state
        .diagnostics
        .lock()
        .map(|g| g.iter().cloned().collect())
        .unwrap_or_default())
}

#[tauri::command]
fn load_desktop_profile(
    window: tauri::WebviewWindow,
    state: State<DesktopState>,
) -> Result<Option<String>, String> {
    assert_authorized_caller(&window, &state)?;
    let dir = state
        .app_data_dir
        .lock()
        .map_err(|_| "Desktop state unavailable".to_string())?
        .clone()
        .ok_or_else(|| "Desktop app data directory unavailable".to_string())?;
    let path = profile_path(&dir);
    match std::fs::read_to_string(path) {
        Ok(raw) => Ok(Some(validate_inference_profile_json(&raw)?)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(format!("Failed to read desktop inference profile: {e}")),
    }
}

#[tauri::command]
fn save_desktop_profile(
    window: tauri::WebviewWindow,
    state: State<DesktopState>,
    profile_json: String,
) -> Result<(), String> {
    assert_authorized_caller(&window, &state)?;
    let normalized = validate_inference_profile_json(&profile_json)?;
    let dir = state
        .app_data_dir
        .lock()
        .map_err(|_| "Desktop state unavailable".to_string())?
        .clone()
        .ok_or_else(|| "Desktop app data directory unavailable".to_string())?;
    std::fs::write(profile_path(&dir), normalized)
        .map_err(|e| format!("Failed to save desktop inference profile: {e}"))
}

#[tauri::command]
fn delete_desktop_profile(
    window: tauri::WebviewWindow,
    state: State<DesktopState>,
) -> Result<(), String> {
    assert_authorized_caller(&window, &state)?;
    let dir = state
        .app_data_dir
        .lock()
        .map_err(|_| "Desktop state unavailable".to_string())?
        .clone()
        .ok_or_else(|| "Desktop app data directory unavailable".to_string())?;
    match std::fs::remove_file(profile_path(&dir)) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!("Failed to remove desktop inference profile: {e}")),
    }
}

fn shutdown_backend(state: &DesktopState) {
    if let Ok(mut guard) = state.child.lock() {
        if let Some(mut child) = guard.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
    }
    #[cfg(windows)]
    if let Ok(mut job_guard) = state.job.lock() {
        job_guard.take();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .manage(DesktopState::default())
        .invoke_handler(tauri::generate_handler![
            desktop_status,
            save_provider_key,
            delete_provider_key,
            set_paid_models_policy,
            desktop_diagnostics,
            load_desktop_profile,
            save_desktop_profile,
            delete_desktop_profile
        ])
        .setup(|app| {
            let resource_dir = app.path().resource_dir().ok();
            let runtime = resolve_backend_runtime(resource_dir.as_deref())
                .map_err(std::io::Error::other)?;
            let app_data_dir = match std::env::var("C_SUITE_APP_DATA_DIR") {
                Ok(raw) if !raw.trim().is_empty() => PathBuf::from(raw.trim()),
                _ => app
                    .path()
                    .app_local_data_dir()
                    .map_err(|e| std::io::Error::other(e.to_string()))?,
            };
            std::fs::create_dir_all(&app_data_dir)?;

            let db_path = resolve_db_path(std::env::var("C_SUITE_DB_PATH").ok(), app_data_dir.clone());
            if let Some(parent) = db_path.parent() {
                std::fs::create_dir_all(parent)?;
            }

            let policy = read_desktop_policy(&app_data_dir);
            let openrouter_key = read_keyring_secret("openrouter");
            let anthropic_key = read_keyring_secret("anthropic");
            let ready_probe = generate_random_hex_128();
            let ready_token = generate_random_hex_128();

            let state: State<DesktopState> = app.state();
            {
                let mut sec = state.secrets.lock().unwrap();
                sec.push(ready_probe.clone());
                sec.push(ready_token.clone());
                if let Some(ref k) = openrouter_key {
                    sec.push(k.clone());
                }
                if let Some(ref k) = anthropic_key {
                    sec.push(k.clone());
                }
            }
            *state.app_data_dir.lock().unwrap() = Some(app_data_dir);
            *state.db_path.lock().unwrap() = Some(db_path.to_string_lossy().into_owned());
            *state.runtime_allow_paid.lock().unwrap() = policy.allow_paid_models;
            *state.runtime_openrouter_active.lock().unwrap() = openrouter_key.is_some();
            *state.runtime_anthropic_active.lock().unwrap() = anthropic_key.is_some();
            *state.launch_mode.lock().unwrap() = runtime.launch_mode.to_string();
            *state.node_source.lock().unwrap() = runtime.node_source.to_string();

            let mut cmd = Command::new(&runtime.node_bin);
            cmd.current_dir(&runtime.root)
                .arg("src/server.mjs")
                .env("PORT", "0")
                .env_remove("C_SUITE_IN_APP_CREDS")
                .env_remove("CORE_AUTH_TOKEN")
                .env("C_SUITE_LOCAL_SESSION", "1")
                .env("C_SUITE_DB_PATH", &db_path)
                .env(
                    "ALLOW_PAID_MODELS",
                    if policy.allow_paid_models { "1" } else { "0" },
                )
                .env("C_SUITE_OPENROUTER_FREE_ONLY", "1")
                .env("C_SUITE_READY_PROBE", &ready_probe)
                .env("C_SUITE_READY_TOKEN", &ready_token)
                .stdout(Stdio::piped())
                .stderr(Stdio::piped());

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

            let mut child = cmd.spawn().map_err(|e| {
                std::io::Error::other(format!(
                    "Failed to start C-Suite backend ({}): {e}",
                    runtime.node_source
                ))
            })?;
            let child_pid = child.id();

            #[cfg(windows)]
            if let Ok(job) = win_job::WindowsJob::create_and_assign(child.as_raw_handle() as isize) {
                *state.job.lock().unwrap() = Some(job);
            }

            let stdout = child.stdout.take();
            let stderr = child.stderr.take();
            let diag_err = Arc::clone(&state.diagnostics);
            let sec_err = Arc::clone(&state.secrets);
            if let Some(err_pipe) = stderr {
                std::thread::spawn(move || {
                    for line in BufReader::new(err_pipe).lines().map_while(Result::ok) {
                        push_diagnostic(&diag_err, &sec_err, &line);
                    }
                });
            }

            let diag_out = Arc::clone(&state.diagnostics);
            let sec_out = Arc::clone(&state.secrets);
            let (ready_tx, ready_rx) = std::sync::mpsc::channel::<(u16, u32)>();
            if let Some(out_pipe) = stdout {
                std::thread::spawn(move || {
                    let mut announced = false;
                    for line in BufReader::new(out_pipe).lines().map_while(Result::ok) {
                        push_diagnostic(&diag_out, &sec_out, &line);
                        if !announced {
                            if let Some(info) = parse_ready_line(&line) {
                                announced = true;
                                let _ = ready_tx.send(info);
                            }
                        }
                    }
                });
            }

            *state.child.lock().unwrap() = Some(child);

            let deadline = Instant::now() + Duration::from_millis(10_000);
            let mut bound_info: Option<(u16, u32)> = None;
            while Instant::now() < deadline {
                if let Ok(info) = ready_rx.recv_timeout(Duration::from_millis(100)) {
                    bound_info = Some(info);
                    break;
                }
                if let Ok(mut guard) = state.child.lock() {
                    if let Some(ref mut c) = *guard {
                        if let Ok(Some(status)) = c.try_wait() {
                            drop(guard);
                            shutdown_backend(&state);
                            return Err(std::io::Error::other(format!(
                                "C-Suite local backend exited before readiness ({status})"
                            ))
                            .into());
                        }
                    }
                }
            }

            let (bound_port, announced_pid) = match bound_info {
                Some(info) if info.1 == child_pid => info,
                _ => {
                    shutdown_backend(&state);
                    return Err(std::io::Error::other(
                        "C-Suite local backend did not announce authenticated readiness in time",
                    )
                    .into());
                }
            };

            if let Err(err) = verify_backend_ready(bound_port, child_pid, &ready_probe, &ready_token)
            {
                let _ = announced_pid;
                shutdown_backend(&state);
                return Err(std::io::Error::other(err).into());
            }

            *state.port.lock().unwrap() = Some(bound_port);

            app.add_capability(
                tauri::ipc::CapabilityBuilder::new("loopback-session")
                    .local(false)
                    .window("main")
                    .remote(format!("http://127.0.0.1:{bound_port}"))
                    .permission("core:default"),
            )?;

            if let Some(window) = app.get_webview_window("main") {
                let url: tauri::Url = format!("http://127.0.0.1:{bound_port}")
                    .parse()
                    .map_err(|e| std::io::Error::other(format!("{e}")))?;
                if let Err(e) = window.navigate(url) {
                    shutdown_backend(&state);
                    return Err(e.into());
                }
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building C-Suite Tauri application");

    app.run(|app_handle, event| {
        if matches!(event, RunEvent::ExitRequested { .. } | RunEvent::Exit) {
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

    #[test]
    fn checks_authorized_origin_strictly() {
        assert!(is_authorized_origin("http://127.0.0.1:4173", 4173));
        assert!(is_authorized_origin("http://127.0.0.1:4173/", 4173));
        assert!(is_authorized_origin("http://127.0.0.1:4173/index.html", 4173));
        assert!(!is_authorized_origin("http://127.0.0.1:41730", 4173));
        assert!(!is_authorized_origin("http://127.0.0.1:4174/", 4173));
        assert!(!is_authorized_origin("https://127.0.0.1:4173/", 4173));
        assert!(!is_authorized_origin("http://localhost:4173/", 4173));
    }

    #[test]
    fn redacts_secrets_and_prefixes() {
        let line = "auth failed for sk-ant-secret123 and Bearer tok999 and custom-probe";
        let redacted = redact_secrets(line, &["custom-probe".to_string()]);
        assert!(!redacted.contains("secret123"));
        assert!(!redacted.contains("tok999"));
        assert!(!redacted.contains("custom-probe"));
        assert!(redacted.contains("[REDACTED]"));
    }

    #[test]
    fn validates_inference_profile_and_rejects_secrets_or_consent() {
        let ok_v1 = r#"{"schemaVersion":1,"assignments":{"alex":{"provider":"openrouter","model":"openrouter/free"}}}"#;
        let migrated = validate_inference_profile_json(ok_v1).expect("v1 migrates to v2");
        let parsed_v1: serde_json::Value = serde_json::from_str(&migrated).unwrap();
        assert_eq!(parsed_v1["schemaVersion"], 2);
        assert_eq!(parsed_v1["globalDefault"]["provider"], "openrouter");
        assert_eq!(parsed_v1["globalDefault"]["model"], "openrouter/free");
        assert_eq!(parsed_v1["assignments"]["alex"]["model"], "openrouter/free");

        let ok_v2 = r#"{"schemaVersion":2,"globalDefault":{"provider":"anthropic","model":"claude-sonnet-5-5"},"assignments":{"daniel":{"provider":"openrouter","model":"openrouter/free"}}}"#;
        let validated_v2 = validate_inference_profile_json(ok_v2).expect("v2 valid");
        let parsed_v2: serde_json::Value = serde_json::from_str(&validated_v2).unwrap();
        assert_eq!(parsed_v2["schemaVersion"], 2);
        assert_eq!(parsed_v2["globalDefault"]["provider"], "anthropic");
        assert_eq!(parsed_v2["globalDefault"]["model"], "claude-sonnet-5-5");

        let local = r#"{"schemaVersion":2,"globalDefault":{"provider":"ggcore","model":"local-model"},"assignments":{"nadia":{"provider":"ggcore","model":"product-model"}}}"#;
        assert!(validate_inference_profile_json(local).is_ok());
        assert!(validate_provider("ggcore").is_err()); // Never write IPC tokens to the cloud keyring.

        let bad_global = r#"{"schemaVersion":2,"globalDefault":{"provider":"unknown","model":"x"},"assignments":{}}"#;
        assert!(validate_inference_profile_json(bad_global).is_err());

        let with_consent = r#"{"schemaVersion":2,"globalDefault":{"provider":"openrouter","model":"openrouter/free"},"assignments":{"alex":{"provider":"openrouter","model":"openrouter/free"}},"paid":true}"#;
        assert!(validate_inference_profile_json(with_consent).is_err());

        let with_extra_route = r#"{"schemaVersion":1,"assignments":{"alex":{"provider":"openrouter","model":"openrouter/free","apiKey":"secret"}}}"#;
        assert!(validate_inference_profile_json(with_extra_route).is_err());
    }

    #[test]
    fn readiness_body_accepts_chunked_and_sized_replies() {
        let json = r#"{"ok":true,"pid":7,"readyToken":"ab"}"#;
        let chunked = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nTransfer-Encoding: chunked\r\n\r\n{:x}\r\n{}\r\n0\r\n\r\n",
            json.len(),
            json
        );
        assert_eq!(readiness_body(&chunked).unwrap(), json);
        let sized = format!("HTTP/1.1 200 OK\r\nContent-Length: {}\r\n\r\n{}", json.len(), json);
        assert_eq!(readiness_body(&sized).unwrap(), json);
        assert!(readiness_body("HTTP/1.1 404 Not Found\r\n\r\n{}").is_err());
        assert!(readiness_body("HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\nzz\r\n").is_err());
        assert!(readiness_body("HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\nff\r\nshort\r\n0\r\n\r\n").is_err());
    }

    #[test]
    fn parses_ready_announcement_safely() {
        assert_eq!(
            parse_ready_line(r#"C_SUITE_READY {"port":51234,"pid":9876}"#),
            Some((51234, 9876))
        );
        assert_eq!(
            parse_ready_line(r#"C_SUITE_READY {"port":80,"pid":9876}"#),
            None
        );
        assert_eq!(parse_ready_line("C-Suite boardroom: http://127.0.0.1:51234"), None);
    }
}
