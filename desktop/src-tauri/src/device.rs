// The device's own settings, kept by the shell (desktop/FILES-DESIGN.md,
// "Everything the page keeps in browser storage"; kr37, 6 Nov 2026:
// deleting the app's webview storage, as CCleaner does, must lose nothing).
//
// device.json, in the app's data folder beside roots.json and pages/, holds
// the page's device-level localStorage values that a person would miss: the
// list of libraries and where each is, the device's settings, the Library
// table's columns, the playback and background logs. The page sends them whenever they
// change (p37_device_put); the shell hands them back as the page starts
// (window.__p37Device, an initialization script), and the page fills its
// localStorage from them when its own was wiped.
//
// Written beside, then renamed into place, with the previous one kept as
// device.json.bak, so a crash mid-write never leaves neither.
use serde_json::{Map, Value};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::sync::atomic::{AtomicU64, Ordering};

/// Keys the page may keep here (others are left out, so device.json stays
/// what it says it is). "37player.install" from shell 2.5.4: the page has
/// sent it since its Install choice, and shell 2.5.3, not knowing it,
/// refused every write after (kr37's MacBook, 18 Nov 2026).
/// "37player.backgroundLog" from shell 2.9.3: page 2.9.052's one background
/// log per device, which earlier shells left out, so a wiped webview lost it
/// though the playback log came back.
pub const KEYS: [&str; 9] = [
    "37player.libraries", "37player.device", "37player.install", "37player.libTable",
    "37player.storage", "37player.autoRestore", "37player.driveSignIn", "37player.playLog",
    "37player.backgroundLog",
];
/// Large enough for both logs (400 and 1,000 lines, a few hundred KB in
/// all); a page sending more is refused.
const MAX_BYTES: usize = 4 * 1024 * 1024;

// `lock` holds the turn of the last write that landed. Each put takes a turn
// as it comes in (`ticket`) and writes only if no later one has already
// landed (shell 2.6.1). On the main thread puts ran one after another in the
// order they came; on threads of their own (the audit's fix D), one held up
// by a slow disk could otherwise land after a newer one and put back older
// values. Each put is the whole set, so one passed over loses nothing.
pub struct Device { file: PathBuf, lock: Mutex<u64>, turns: AtomicU64 }

impl Device {
    pub fn new(file: PathBuf) -> Device { Device { file, lock: Mutex::new(0), turns: AtomicU64::new(0) } }

    /// A put's turn, taken as it comes in.
    pub fn ticket(&self) -> u64 { self.turns.fetch_add(1, Ordering::SeqCst) + 1 }

    /// Replaces what's stored (see write_as), in its turn now.
    #[cfg(test)]
    pub fn write(&self, values: &Map<String, Value>) -> Result<(), String> { self.write_as(self.ticket(), values) }

    /// What's stored: {key: value}, values as the page's localStorage strings.
    pub fn read(&self) -> Map<String, Value> {
        let _g = self.lock.lock().unwrap();
        read_file(&self.file).or_else(|| read_file(&bak(&self.file))).unwrap_or_default()
    }

    /// Replaces what's stored with these values: known keys with strings.
    /// Anything else is left out, not refused, so a newer page's new key
    /// doesn't stop the rest being kept (as shell 2.5.3 did for "37player.install").
    /// `turn` is the put's ticket: if a later one has already landed, this
    /// one is passed over (Ok: what's stored is newer).
    pub fn write_as(&self, turn: u64, values: &Map<String, Value>) -> Result<(), String> {
        let out: Map<String, Value> = values.iter()
            .filter(|(k, v)| KEYS.contains(&k.as_str()) && v.is_string())
            .map(|(k, v)| (k.clone(), v.clone())).collect();
        let bytes = serde_json::to_vec_pretty(&Value::Object(out)).map_err(|e| e.to_string())?;
        if bytes.len() > MAX_BYTES { return Err("too big".into()); }
        let mut landed = self.lock.lock().unwrap();
        if turn < *landed { return Ok(()); }
        if let Some(dir) = self.file.parent() { std::fs::create_dir_all(dir).map_err(|e| e.to_string())?; }
        let tmp = self.file.with_extension("json.tmp");
        std::fs::write(&tmp, &bytes).map_err(|e| e.to_string())?;
        if self.file.exists() { let _ = std::fs::copy(&self.file, bak(&self.file)); }
        std::fs::rename(&tmp, &self.file).map_err(|e| e.to_string())?;
        *landed = turn;
        Ok(())
    }

    /// The script that hands the stored values to the page before it runs.
    pub fn init_script(&self) -> String {
        let json = serde_json::to_string(&Value::Object(self.read())).unwrap_or_else(|_| "{}".into());
        // As a JavaScript string, so nothing in a value can end the script.
        let quoted = serde_json::to_string(&json).unwrap_or_else(|_| "\"{}\"".into());
        format!("try{{ window.__p37Device = JSON.parse({quoted}); }}catch(e){{ window.__p37Device = {{}}; }}")
    }
}

fn bak(file: &Path) -> PathBuf { file.with_extension("json.bak") }

fn read_file(file: &Path) -> Option<Map<String, Value>> {
    let b = std::fs::read(file).ok()?;
    match serde_json::from_slice::<Value>(&b).ok()? {
        Value::Object(m) => Some(m.into_iter().filter(|(k, v)| KEYS.contains(&k.as_str()) && v.is_string()).collect()),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn tmp(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("p37-device-{}-{}", name, std::process::id()));
        let _ = std::fs::remove_dir_all(&d); std::fs::create_dir_all(&d).unwrap(); d.join("device.json")
    }
    fn map(pairs: &[(&str, &str)]) -> Map<String, Value> { pairs.iter().map(|(k, v)| (k.to_string(), Value::String(v.to_string()))).collect() }

    #[test]
    fn kept_and_read_back() {
        let d = Device::new(tmp("kept"));
        assert!(d.read().is_empty(), "nothing yet");
        d.write(&map(&[("37player.libraries", "{\"list\":[]}"), ("37player.device", "{\"theme\":\"dark\"}")])).unwrap();
        let r = d.read();
        assert_eq!(r["37player.device"], "{\"theme\":\"dark\"}");
        assert_eq!(r.len(), 2);
    }

    #[test]
    fn only_known_keys_and_strings_and_the_rest_still_kept() {
        let d = Device::new(tmp("keys"));
        let mut m = map(&[("something.else", "x"), ("37player.install", "abc"), ("37player.playLog", "[]"), ("37player.backgroundLog", "[1]"), ("37player.sharedLog", "old")]);
        m.insert("37player.device".into(), Value::Bool(true));
        d.write(&m).unwrap();
        let r = d.read();
        assert_eq!(r.len(), 3, "{r:?}");
        assert_eq!(r["37player.install"], "abc");
        assert_eq!(r["37player.playLog"], "[]");
        assert_eq!(r["37player.backgroundLog"], "[1]", "the background log kept (shell 2.9.3)");
    }

    #[test]
    fn a_damaged_file_falls_back_to_the_one_before() {
        let f = tmp("bak");
        let d = Device::new(f.clone());
        d.write(&map(&[("37player.device", "first")])).unwrap();
        d.write(&map(&[("37player.device", "second")])).unwrap();
        std::fs::write(&f, b"{ not json").unwrap();
        assert_eq!(d.read()["37player.device"], "first", "device.json.bak");
    }

    #[test]
    fn a_put_held_up_never_lands_after_a_newer_one() {
        let d = Device::new(tmp("turns"));
        let (older, newer) = (d.ticket(), d.ticket());
        d.write_as(newer, &map(&[("37player.device", "newer")])).unwrap();
        d.write_as(older, &map(&[("37player.device", "older")])).unwrap();
        assert_eq!(d.read()["37player.device"], "newer");
        d.write(&map(&[("37player.device", "later still")])).unwrap();
        assert_eq!(d.read()["37player.device"], "later still");
    }

    #[test]
    fn puts_from_many_threads_end_with_the_last_one_taken() {
        let d = std::sync::Arc::new(Device::new(tmp("threads")));
        let turns: Vec<u64> = (0..16).map(|_| d.ticket()).collect();
        std::thread::scope(|sc| {
            for &t in turns.iter().rev() { let d = d.clone(); sc.spawn(move || d.write_as(t, &map(&[("37player.device", &t.to_string())])).unwrap()); }
        });
        assert_eq!(d.read()["37player.device"], turns.last().unwrap().to_string());
    }

    #[test]
    fn the_script_carries_any_value_safely() {
        let d = Device::new(tmp("script"));
        d.write(&map(&[("37player.playLog", "a \"quote\" </script> \\ and\nnew line")])).unwrap();
        let s = d.init_script();
        assert!(s.starts_with("try{ window.__p37Device = JSON.parse(\""));
        // The JSON inside the JS string parses back to the value.
        let inner: String = serde_json::from_str(&s["try{ window.__p37Device = JSON.parse(".len()..s.find("); }catch").unwrap()]).unwrap();
        let v: Value = serde_json::from_str(&inner).unwrap();
        assert_eq!(v["37player.playLog"], "a \"quote\" </script> \\ and\nnew line");
    }
}
