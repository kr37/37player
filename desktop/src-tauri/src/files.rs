// The files a library is kept in, for the page (v2, bridge 2: see
// desktop/FILES-DESIGN.md). Rust only reaches folders on its list of
// "roots": a library's folder, or a folder used in place. Only the person
// puts one there (the system's folder dialog, or the app's default folder for
// a new library), and every command names its root as well as a path inside
// it, checked: no "..", nothing absolute, nothing that leaves the root
// through a link. Rust knows nothing about tracks or playlists; the page's
// FolderLibraryStore does the rest, as it does in the browser.
//
// Commands (all named fs_*): roots (list, default, choose, forget), and
// list, stat, read (a range), write (to a temporary file, then swapped in, so
// a reader never sees half a file), copy, rename, remove, mkdir. Every one
// that may wait for a disk does its work on a thread of its own, never the
// main thread or Tauri's shared pool (crate::blocking, shell 2.6.1).
// Recordings are also served at p37lib://localhost/<root>/<path> (on
// Windows http://p37lib.localhost/…), with Range, so the page can play and
// read a big file in pieces instead of holding it in memory.
use std::collections::BTreeMap;
use std::fs;
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Component, Path, PathBuf};
use std::sync::Mutex;
use std::time::UNIX_EPOCH;
use tauri::Manager;

// ---- Paths, checked
// A path inside a root, from the page's "A/B/c.mp3": each part must be a
// plain name. Rejected: empty parts, "." and "..", "\" (a second separator
// on Windows), ":" (drives and Windows' alternate streams), NUL, and
// anything absolute.
pub fn safe_rel(rel: &str) -> Result<PathBuf, String> {
    if rel.is_empty() { return Ok(PathBuf::new()); }
    let mut out = PathBuf::new();
    for part in rel.split('/') {
        if part.is_empty() || part == "." || part == ".." || part.contains('\\') || part.contains(':') || part.contains('\0') {
            return Err(format!("not a path inside the folder: {:?}", rel));
        }
        out.push(part);
    }
    for c in out.components() {
        if !matches!(c, Component::Normal(_)) { return Err(format!("not a path inside the folder: {:?}", rel)); }
    }
    Ok(out)
}

// The full path of rel inside root, refusing one that leaves the root
// through a link: the deepest part that exists, with links followed, must
// still be inside the root (with its links followed too).
pub fn resolve(root: &Path, rel: &str) -> Result<PathBuf, String> {
    let full = root.join(safe_rel(rel)?);
    let real_root = fs::canonicalize(root).map_err(|e| format!("the folder isn't there: {}", e))?;
    let mut probe = full.clone();
    loop {
        if probe.exists() || fs::symlink_metadata(&probe).is_ok() {
            let real = fs::canonicalize(&probe).map_err(|e| e.to_string())?;
            if !real.starts_with(&real_root) { return Err(format!("outside the folder: {:?}", rel)); }
            break;
        }
        if !probe.pop() { break; }
    }
    Ok(full)
}

// ---- Roots
// Besides the list (roots.json), files opened with 37 Player (Finder's
// Open with, a double-click, the command line; shell 2.6.0): each one is a
// root of its own for this run only, "open-<n>", never saved or listed,
// through which only that one file can be read (`get_read`), and nothing
// written, listed or removed (`get` doesn't know them).
#[derive(Default)]
pub struct Roots { map: Mutex<BTreeMap<String, PathBuf>>, file: Mutex<Option<PathBuf>>, opened: Mutex<BTreeMap<String, PathBuf>>, temp: Mutex<BTreeMap<String, PathBuf>> }

impl Roots {
    pub fn load(file: PathBuf) -> Roots {
        let map = fs::read_to_string(&file).ok()
            .and_then(|s| serde_json::from_str::<BTreeMap<String, String>>(&s).ok())
            .map(|m| m.into_iter().map(|(k, v)| (k, PathBuf::from(v))).collect())
            .unwrap_or_default();
        #[cfg(target_os = "ios")]
        let (map, moved) = match std::env::var_os("HOME") {
            Some(home) => rehome_all(map, Path::new(&home)),
            None => (map, false),
        };
        let r = Roots { map: Mutex::new(map), file: Mutex::new(Some(file)), opened: Mutex::new(BTreeMap::new()), temp: Mutex::new(BTreeMap::new()) };
        #[cfg(target_os = "ios")]
        if moved { let _ = r.save(); }
        r
    }
    // One save at a time, each writing the list as it is when its turn
    // comes (shell 2.6.1): with the commands that change the list on threads
    // of their own, two saves at once could otherwise end with the older
    // list on disk.
    fn save(&self) -> Result<(), String> {
        let file = self.file.lock().unwrap();
        let Some(file) = file.as_ref() else { return Ok(()) };
        let m: BTreeMap<String, String> = self.map.lock().unwrap().iter().map(|(k, v)| (k.clone(), v.to_string_lossy().into_owned())).collect();
        if let Some(dir) = file.parent() { fs::create_dir_all(dir).map_err(|e| e.to_string())?; }
        write_replacing(file, serde_json::to_string_pretty(&m).unwrap().as_bytes())
    }
    pub fn set(&self, id: &str, path: PathBuf) -> Result<(), String> {
        if id.is_empty() || id.contains('/') { return Err("a root's name can't be empty or have \"/\"".into()); }
        self.map.lock().unwrap().insert(id.to_string(), path);
        self.save()
    }
    pub fn forget(&self, id: &str) -> Result<(), String> { self.map.lock().unwrap().remove(id); self.save() }
    pub fn get(&self, id: &str) -> Result<PathBuf, String> {
        if let Some(p) = self.map.lock().unwrap().get(id) { return Ok(p.clone()); }
        self.temp.lock().unwrap().get(id).cloned().ok_or_else(|| format!("no folder called {:?} on the list", id))
    }
    // A folder of the app's own for this run, used like a root but never
    // saved or listed: Android's "outbox" (lib.rs), where the page puts a
    // file it made before it's saved where the person says.
    #[allow(dead_code)]
    pub fn set_temp(&self, id: &str, path: PathBuf) { self.temp.lock().unwrap().insert(id.to_string(), path); }
    pub fn list(&self) -> BTreeMap<String, String> {
        self.map.lock().unwrap().iter().map(|(k, v)| (k.clone(), v.to_string_lossy().into_owned())).collect()
    }
    // A file opened with 37 Player: its root and the path to give with it
    // (its name). The same file opened again keeps its root. None for
    // anything that isn't a file, or whose name isn't a plain name.
    pub fn open_file(&self, file: &Path) -> Option<(String, String)> {
        let file = fs::canonicalize(file).ok()?;
        if !file.is_file() { return None; }
        let name = file.file_name()?.to_str()?.to_string();
        safe_rel(&name).ok()?;
        if name.contains('/') { return None; }
        let mut m = self.opened.lock().unwrap();
        if let Some((id, _)) = m.iter().find(|(_, p)| **p == file) { return Some((id.clone(), name)); }
        let id = format!("open-{}", m.len() + 1);
        m.insert(id.clone(), file);
        Some((id, name))
    }
    // The folder to read `rel` from: any root on the list, or an opened
    // file's folder when `rel` is that file's own name (and nothing else).
    pub fn get_read(&self, id: &str, rel: &str) -> Result<PathBuf, String> {
        if let Some(f) = self.opened.lock().unwrap().get(id) {
            let ok = f.file_name().and_then(|n| n.to_str()) == Some(rel);
            return match (ok, f.parent()) {
                (true, Some(dir)) => Ok(dir.to_path_buf()),
                _ => Err(format!("only the opened file can be read through {:?}", id)),
            };
        }
        self.get(id)
    }
}

// iOS: an app's own folder moves each time the app is
// installed again ("/…/Containers/Data/Application/<a new id>/"), so a
// folder saved on the list would be lost after every update (kr37's iPad,
// 16 Dec 2026: "Where is this library's folder?" after a reinstall). A path
// inside an older app folder is moved into this one (`home`, the app's
// folder: HOME on iOS) when it isn't there as saved.
pub fn rehome(path: &Path, home: &Path) -> Option<PathBuf> {
    if path.exists() { return None; }
    let s = path.to_str()?;
    let mark = "/Containers/Data/Application/";
    let at = s.find(mark)? + mark.len();
    let rest = &s[at..];
    let slash = rest.find('/').unwrap_or(rest.len());
    let moved = home.join(rest[slash..].trim_start_matches('/'));
    if moved == path { None } else { Some(moved) }
}
#[allow(dead_code)]
fn rehome_all(map: BTreeMap<String, PathBuf>, home: &Path) -> (BTreeMap<String, PathBuf>, bool) {
    let mut moved = false;
    let map = map.into_iter().map(|(k, v)| match rehome(&v, home) {
        Some(n) => { moved = true; (k, n) }
        None => (k, v),
    }).collect();
    (map, moved)
}

// A folder name from a library's name: what Windows and the Mac refuse
// becomes "-", trailing dots and spaces go (as the page's recordingPathPart).
pub fn folder_name(name: &str) -> String {
    let mut c: String = name.chars().map(|ch| if "/\\:*?\"<>|".contains(ch) || ch.is_control() { '-' } else { ch }).collect();
    c = c.split_whitespace().collect::<Vec<_>>().join(" ");
    if c.chars().count() > 80 { c = c.chars().take(80).collect::<String>().trim().to_string(); }
    let c = c.trim_end_matches(|ch| ch == '.' || ch == ' ').to_string();
    if c.is_empty() { "Library".into() } else { c }
}

// ---- Files
#[derive(serde::Serialize, Debug, PartialEq)]
pub struct Entry { pub name: String, pub kind: &'static str, pub size: u64, pub modified: f64 }

fn entry_of(name: String, md: &fs::Metadata) -> Entry {
    let modified = md.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map(|d| d.as_secs_f64() * 1000.0).unwrap_or(0.0);
    Entry { name, kind: if md.is_dir() { "directory" } else { "file" }, size: if md.is_dir() { 0 } else { md.len() }, modified }
}

pub fn list(root: &Path, rel: &str) -> Result<Vec<Entry>, String> {
    let dir = resolve(root, rel)?;
    let mut out = vec![];
    for e in fs::read_dir(&dir).map_err(|e| e.to_string())? {
        let e = e.map_err(|e| e.to_string())?;
        let name = e.file_name().to_string_lossy().into_owned();
        if name.contains(".p37tmp-") { continue; } // a write under way (see write)
        if let Ok(md) = fs::metadata(e.path()) { out.push(entry_of(name, &md)); }
    }
    out.sort_by(|a, b| a.name.cmp(&b.name));
    Ok(out)
}

pub fn stat(root: &Path, rel: &str) -> Result<Option<Entry>, String> {
    let p = resolve(root, rel)?;
    match fs::metadata(&p) {
        Ok(md) => Ok(Some(entry_of(p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default(), &md))),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

// Bytes start..end (end exclusive; None: to the end), at most what's there.
pub fn read(root: &Path, rel: &str, start: u64, end: Option<u64>) -> Result<Vec<u8>, String> {
    let p = resolve(root, rel)?;
    let mut f = fs::File::open(&p).map_err(|e| e.to_string())?;
    let len = f.metadata().map_err(|e| e.to_string())?.len();
    let end = end.unwrap_or(len).min(len);
    if start >= end { return Ok(vec![]); }
    f.seek(SeekFrom::Start(start)).map_err(|e| e.to_string())?;
    let mut buf = vec![0u8; (end - start) as usize];
    f.read_exact(&mut buf).map_err(|e| e.to_string())?;
    Ok(buf)
}

// The whole file, written beside it under a temporary name and then swapped
// in: a reader sees the old file or the new one, never half of either.
fn write_replacing(p: &Path, bytes: &[u8]) -> Result<(), String> {
    let name = p.file_name().ok_or("no file name")?.to_string_lossy().into_owned();
    let tmp = p.with_file_name(format!("{}.p37tmp-{}", name, std::process::id() as u64 * 1000 + (std::time::SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.subsec_micros() as u64).unwrap_or(0))));
    {
        let mut f = fs::File::create(&tmp).map_err(|e| e.to_string())?;
        f.write_all(bytes).map_err(|e| { let _ = fs::remove_file(&tmp); e.to_string() })?;
        f.sync_all().ok();
    }
    fs::rename(&tmp, p).map_err(|e| { let _ = fs::remove_file(&tmp); e.to_string() })
}

pub fn write(root: &Path, rel: &str, bytes: &[u8]) -> Result<(), String> {
    if rel.is_empty() { return Err("no file name".into()); }
    let p = resolve(root, rel)?;
    if let Some(dir) = p.parent() { fs::create_dir_all(dir).map_err(|e| e.to_string())?; }
    resolve(root, rel)?; // the folders just made are still inside
    write_replacing(&p, bytes)
}

// Adds bytes to the end of a file (made if missing), for a big file the page
// writes in pieces: it writes them to a file of its own beside the target,
// then renames that onto the target, so nothing is half written.
pub fn append(root: &Path, rel: &str, bytes: &[u8]) -> Result<(), String> {
    if rel.is_empty() { return Err("no file name".into()); }
    let p = resolve(root, rel)?;
    if let Some(dir) = p.parent() { fs::create_dir_all(dir).map_err(|e| e.to_string())?; }
    resolve(root, rel)?;
    let mut f = fs::OpenOptions::new().create(true).append(true).open(&p).map_err(|e| e.to_string())?;
    f.write_all(bytes).map_err(|e| e.to_string())
}

// Appends that can't land twice (shell 2.7.5; desktop/AUDIT-boundaries.md
// 1.1 and 1.4, the audit's fix 12, B). After Tauri's switch to its slower
// route a request the shell already carried out can come again (fix 3), and
// an append that lands twice makes a longer, wrong recording. So an append
// may say how big the file should be before it (`at`): when it isn't, the
// append is refused ("the file is N bytes, not M: a piece is missing or came
// twice") and nothing is written; the page then looks at the file's size and
// goes on (the piece was already in) or writes the file again from the start.
// An append without `at` (an older page) is taken as before.
pub fn size_is(p: &Path, at: Option<u64>) -> Result<(), String> {
    let Some(at) = at else { return Ok(()) };
    let size = match fs::metadata(p) { Ok(m) => m.len(), Err(e) if e.kind() == std::io::ErrorKind::NotFound => 0, Err(e) => return Err(e.to_string()) };
    if size == at { Ok(()) } else { Err(format!("the file is {} bytes, not {}: a piece is missing or came twice", size, at)) }
}
pub fn append_at(root: &Path, rel: &str, bytes: &[u8], at: Option<u64>) -> Result<(), String> {
    if rel.is_empty() { return Err("no file name".into()); }
    size_is(&resolve(root, rel)?, at)?;
    append(root, rel, bytes)
}

// Leftovers of writes cut short (shell 2.7.5; the audit's 1.4: kr37, 23 Nov
// 2026, general housekeeping, not one-time repair): "<name>.p37part" (a big
// file written in pieces) and fs_write's own "<name>.p37tmp-…" (hidden from
// fs_list, so the page can't see them) stay behind when the page reloads or
// the app stops mid-write. Removed from a library's own folder when more
// than a day old: no write takes that long. Never a folder used in place.
pub const LEFTOVER_AGE_SECS: u64 = 24 * 3600;
pub fn is_leftover(name: &str) -> bool { name.ends_with(".p37part") || name.contains(".p37tmp-") }
pub fn tidy_leftovers(dir: &Path, now: std::time::SystemTime) -> (u64, u64) {
    let (mut n, mut bytes) = (0u64, 0u64);
    let Ok(rd) = fs::read_dir(dir) else { return (0, 0) };
    for e in rd.flatten() {
        let Ok(ft) = e.file_type() else { continue };
        if ft.is_symlink() { continue; }
        if ft.is_dir() { let (a, b) = tidy_leftovers(&e.path(), now); n += a; bytes += b; continue; }
        if !is_leftover(&e.file_name().to_string_lossy()) { continue; }
        let Ok(md) = e.metadata() else { continue };
        let old = md.modified().ok().and_then(|t| now.duration_since(t).ok()).map(|d| d.as_secs() > LEFTOVER_AGE_SECS).unwrap_or(false);
        if old && fs::remove_file(e.path()).is_ok() { n += 1; bytes += md.len(); }
    }
    (n, bytes)
}

// Bytes start..end of one file put on the end of another (made if it isn't
// there), on disk (2.5.3): the page writes new details into a recording as
// its new first bytes followed by the rest of the old file, and the rest
// never passes through the page (for the spinning wheel on Gen Palden's
// MacBook, report 2026-11-16-073224: every piece the page reads or writes
// goes through the window's main thread on a Mac).
pub fn append_range(from_root: &Path, from: &str, start: u64, end: u64, to_root: &Path, to: &str) -> Result<(), String> {
    if to.is_empty() { return Err("no file name".into()); }
    let (a, b) = (resolve(from_root, from)?, resolve(to_root, to)?);
    if a == b { return Err("a file can't be added to itself".into()); }
    let mut src = fs::File::open(&a).map_err(|e| e.to_string())?;
    let len = src.metadata().map_err(|e| e.to_string())?.len();
    if end < start || end > len { return Err(format!("bytes {}..{} of a file of {}: the file changed", start, end, len)); }
    if let Some(dir) = b.parent() { fs::create_dir_all(dir).map_err(|e| e.to_string())?; }
    resolve(to_root, to)?; // the folders just made are still inside
    let mut dst = fs::OpenOptions::new().create(true).append(true).open(&b).map_err(|e| e.to_string())?;
    src.seek(SeekFrom::Start(start)).map_err(|e| e.to_string())?;
    let n = std::io::copy(&mut (&mut src).take(end - start), &mut dst).map_err(|e| e.to_string())?;
    if n != end - start { return Err(format!("{} bytes copied of {}", n, end - start)); }
    Ok(())
}

// Copy or move a file, within a root or from one to another; the target's
// folders are made. A file already at the target is refused unless replace.
pub fn copy(from_root: &Path, from: &str, to_root: &Path, to: &str, replace: bool) -> Result<(), String> {
    let (a, b) = (resolve(from_root, from)?, resolve(to_root, to)?);
    if !replace && b.exists() { return Err(format!("already there: {:?}", to)); }
    if let Some(dir) = b.parent() { fs::create_dir_all(dir).map_err(|e| e.to_string())?; }
    let name = b.file_name().ok_or("no file name")?.to_string_lossy().into_owned();
    let tmp = b.with_file_name(format!("{}.p37tmp-copy", name));
    fs::copy(&a, &tmp).map_err(|e| { let _ = fs::remove_file(&tmp); e.to_string() })?;
    fs::rename(&tmp, &b).map_err(|e| { let _ = fs::remove_file(&tmp); e.to_string() })
}

pub fn rename(from_root: &Path, from: &str, to_root: &Path, to: &str, replace: bool) -> Result<(), String> {
    let (a, b) = (resolve(from_root, from)?, resolve(to_root, to)?);
    if !a.exists() { return Err(format!("not there: {:?}", from)); }
    // A change of capitals only is the same file on Windows and the Mac.
    let same = a.to_string_lossy().to_lowercase() == b.to_string_lossy().to_lowercase();
    if !replace && !same && b.exists() { return Err(format!("already there: {:?}", to)); }
    if let Some(dir) = b.parent() { fs::create_dir_all(dir).map_err(|e| e.to_string())?; }
    match fs::rename(&a, &b) {
        Ok(()) => Ok(()),
        // Another disk (a folder used in place on a USB stick): copy, then remove.
        Err(_) => { copy(from_root, from, to_root, to, replace)?; fs::remove_file(&a).map_err(|e| e.to_string()) }
    }
}

// A file, or an empty folder. A folder with something in it only with
// recursive, and never the root itself.
pub fn remove(root: &Path, rel: &str, recursive: bool) -> Result<bool, String> {
    if rel.is_empty() { return Err("not the folder itself".into()); }
    let p = resolve(root, rel)?;
    let md = match fs::symlink_metadata(&p) { Ok(m) => m, Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(false), Err(e) => return Err(e.to_string()) };
    if md.is_dir() {
        if recursive { fs::remove_dir_all(&p) } else { fs::remove_dir(&p) }.map_err(|e| e.to_string())?;
    } else { fs::remove_file(&p).map_err(|e| e.to_string())?; }
    Ok(true)
}

pub fn mkdir(root: &Path, rel: &str) -> Result<(), String> {
    let p = resolve(root, rel)?;
    fs::create_dir_all(&p).map_err(|e| e.to_string())?;
    resolve(root, rel).map(|_| ())
}

// ---- Commands
fn roots(app: &tauri::AppHandle) -> tauri::State<'_, Roots> { app.state::<Roots>() }

#[tauri::command]
pub fn fs_roots(app: tauri::AppHandle) -> BTreeMap<String, String> { roots(&app).list() }

// ---- Folders used in place (2.0): one the person chose for a library to
// point into. Where it is, whether it's there now (a drive unplugged), and
// whether it's on another drive than the system's (the page defaults such an
// import to Copy: removable drives come and go).
#[derive(serde::Serialize)]
pub struct RootInfo { path: String, present: bool, other_drive: bool }

pub fn other_drive(p: &Path) -> bool {
    let s = p.to_string_lossy().replace('\\', "/");
    if cfg!(target_os = "windows") {
        let sys = std::env::var("SystemDrive").unwrap_or_else(|_| "C:".into()).to_lowercase();
        return !s.to_lowercase().starts_with(&sys);
    }
    s.starts_with("/Volumes/") || s.starts_with("/media/") || s.starts_with("/run/media/") || s.starts_with("/mnt/")
}

#[tauri::command]
pub async fn fs_root_info(app: tauri::AppHandle, id: String) -> Result<RootInfo, String> {
    crate::blocking(move || {
        let p = roots(&app).get(&id)?;
        Ok(RootInfo { present: p.is_dir(), other_drive: other_drive(&p), path: p.to_string_lossy().into_owned() })
    }).await
}

// ---- The disk's free space (shell 2.13.0): how much room is left on the
// drive that holds a library's folder (`root`, one on the list), or, with
// no root, the libraries' place. For the Wi-Fi share, whose deleted
// recordings are kept while there's room (desktop/PLAN-wifi-share.md), and
// for saying how much is free before a device takes a whole shared library;
// a browser knows only its own allowance. `free` is what this app may still
// write (on a Mac without what the system could clear for it, so less than
// Finder says), `total` the drive's size, in bytes. A folder that isn't
// there yet is asked by the nearest one above it that is; a root whose
// drive is unplugged is an error.
#[derive(serde::Serialize, Debug)]
pub struct DiskFree { pub free: u64, pub total: u64 }

// The nearest folder at or above p that exists.
pub fn nearest_existing(p: &Path) -> Option<&Path> { p.ancestors().find(|a| a.exists()) }

#[cfg(unix)]
pub fn disk_free(p: &Path) -> Result<DiskFree, String> {
    use std::os::unix::ffi::OsStrExt;
    let c = std::ffi::CString::new(p.as_os_str().as_bytes()).map_err(|e| e.to_string())?;
    // SAFETY: c is a NUL-terminated path; s is writable and of statvfs's own size.
    let mut s: libc::statvfs = unsafe { std::mem::zeroed() };
    if unsafe { libc::statvfs(c.as_ptr(), &mut s) } != 0 { return Err(std::io::Error::last_os_error().to_string()); }
    let unit = if s.f_frsize > 0 { s.f_frsize as u64 } else { s.f_bsize as u64 };
    Ok(DiskFree { free: (s.f_bavail as u64).saturating_mul(unit), total: (s.f_blocks as u64).saturating_mul(unit) })
}
#[cfg(windows)]
pub fn disk_free(p: &Path) -> Result<DiskFree, String> {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;
    let wide: Vec<u16> = p.as_os_str().encode_wide().chain(Some(0)).collect();
    let (mut free, mut total) = (0u64, 0u64);
    // SAFETY: wide is NUL-terminated; the two numbers are writable; the third isn't asked for.
    if unsafe { GetDiskFreeSpaceExW(wide.as_ptr(), &mut free, &mut total, std::ptr::null_mut()) } == 0 { return Err(std::io::Error::last_os_error().to_string()); }
    Ok(DiskFree { free, total })
}

#[tauri::command]
pub async fn fs_disk_free(app: tauri::AppHandle, root: Option<String>) -> Result<DiskFree, String> {
    crate::blocking(move || {
        // A root's own folder must be there (a drive unplugged would answer
        // with the system disk's room); the libraries' place may not be made yet.
        let p = match root {
            Some(id) => { let p = roots(&app).get(&id)?; if !p.is_dir() { return Err("that folder isn't there now".into()); } p }
            None => { let p = place(&app)?; nearest_existing(&p).ok_or("no folder there")?.to_path_buf() }
        };
        disk_free(&p)
    }).await
}

// Opens one of the folders on the list in Finder, Explorer or the like
// (Settings → Library → Library folder → Show).
#[tauri::command]
pub async fn fs_root_show(app: tauri::AppHandle, id: String) -> Result<(), String> { crate::blocking(move || root_show(&app, &id)).await }
fn root_show(app: &tauri::AppHandle, id: &str) -> Result<(), String> {
    let p = roots(app).get(id)?;
    if !p.is_dir() { return Err("the folder isn't there".into()); }
    // iOS: in the Files app (the app's Documents are shown there: Info.ios.plist).
    // Android (the android branch): in the Files app (the plugin's showFolder),
    // a library's at the libraries' folder, one level up, where the libraries
    // are side by side (kr37, 18 Dec 2026: "Our actual library structure
    // takes a little looking and thinking").
    #[cfg(target_os = "android")]
    let p = if id.starts_with("lib-") { p.parent().map(Path::to_path_buf).unwrap_or(p) } else { p };
    #[cfg(mobile)]
    return crate::ios_native::run(app, "showFolder", serde_json::json!({"path": p.to_string_lossy()})).map(|_| ());
    #[cfg(target_os = "macos")]
    let r = std::process::Command::new("open").arg(&p).spawn();
    #[cfg(windows)]
    let r = std::process::Command::new("explorer").arg(&p).spawn();
    #[cfg(target_os = "linux")]
    let r = std::process::Command::new("xdg-open").arg(&p).spawn();
    #[cfg(desktop)]
    { r.map(|_| ()).map_err(|e| e.to_string()) }
}

// ---- Folders used in place, put back (kr37's wipe test on the HP,
// 7 Nov 2026): the app's data folder emptied, its list of folders goes, and
// every track used in place couldn't be read. The library's own record of
// them ("places", in its folder) names each one and its path; the shell reads
// that record itself and puts back only those, under that library's own
// ids ("in-<library>-…"), and only ones that are there.
pub fn places_to_restore(lib: &Path, lib_id: &str) -> Vec<(String, PathBuf)> {
    let mut out = vec![];
    let file = [lib.join("37 Player's own files").join("state").join("places.json"), lib.join("state").join("places.json")].into_iter().find(|p| p.is_file());
    let Some(file) = file else { return out };
    let Ok(bytes) = fs::read(&file) else { return out };
    let Ok(v) = serde_json::from_slice::<serde_json::Value>(&bytes) else { return out };
    let prefix = format!("in-{}-", lib_id);
    for e in v.get("value").and_then(|x| x.as_array()).cloned().unwrap_or_default() {
        let (Some(root), Some(label)) = (e.get("root").and_then(|x| x.as_str()), e.get("label").and_then(|x| x.as_str())) else { continue };
        if !root.starts_with(&prefix) || root.len() > 80 { continue; }
        let p = PathBuf::from(label);
        if p.is_absolute() && p.is_dir() { out.push((root.to_string(), p)); }
    }
    out
}

#[tauri::command]
pub async fn fs_places_restore(app: tauri::AppHandle, id: String) -> Result<u32, String> { crate::blocking(move || places_restore(&app, &id)).await }
fn places_restore(app: &tauri::AppHandle, id: &str) -> Result<u32, String> {
    let Some(lib_id) = id.strip_prefix("lib-") else { return Err("only a library's folder".into()) };
    let r = roots(app);
    let lib = r.get(id)?;
    let mut n = 0;
    for (root, p) in places_to_restore(&lib, lib_id) {
        if r.get(&root).map(|q| q.is_dir()).unwrap_or(false) { continue; }
        r.set(&root, p)?;
        n += 1;
    }
    Ok(n)
}

// A folder used in place that Move into the library has left with nothing in
// it but empty folders and the system's own leftovers.
pub fn only_empty(p: &Path) -> bool {
    let Ok(rd) = fs::read_dir(p) else { return false };
    for e in rd.flatten() {
        let q = e.path();
        if q.is_dir() { if !only_empty(&q) { return false; } continue; }
        let n = e.file_name().to_string_lossy().to_lowercase();
        if !(n == ".ds_store" || n == "thumbs.db" || n == "desktop.ini" || n.starts_with("._")) { return false; }
    }
    true
}

// Is it empty (dry), or remove it if it is; and forget it.
#[tauri::command]
pub async fn fs_remove_if_empty(app: tauri::AppHandle, id: String, dry: bool) -> Result<bool, String> {
    crate::blocking(move || {
        if !id.starts_with("in-") { return Err("only a folder used in place".into()); }
        let r = roots(&app);
        let p = r.get(&id)?;
        if !only_empty(&p) { return Ok(false); }
        if !dry { fs::remove_dir_all(&p).map_err(|e| e.to_string())?; r.forget(&id)?; }
        Ok(true)
    }).await
}

// ---- A library's folder to the Trash (shell 2.5.2; kr37, 16 Nov 2026:
// removing a library from the list can also remove its files). To the
// Trash (the Recycle Bin on Windows, the desktop's trash on Linux), never
// deleted outright, so a mistaken yes can still be undone; on the Mac by
// NSFileManager, which asks for no extra permission (the Finder way would ask
// to control Finder), though Finder may not offer Put Back for it: the folder
// can still be dragged out. Only a library's own folder ("lib-…": the
// recordings 37 Player keeps, never a folder used in place), only one that
// holds its "37 Player library.json", and never the home folder or a drive's
// top. dry: only what it holds, for the question before.
#[derive(serde::Serialize)]
pub struct TrashInfo { present: bool, bytes: u64, files: u64 }
pub fn tree_size(p: &Path) -> (u64, u64) {
    let (mut bytes, mut files) = (0u64, 0u64);
    let Ok(rd) = fs::read_dir(p) else { return (0, 0) };
    for e in rd.flatten() {
        let Ok(ft) = e.file_type() else { continue };
        if ft.is_symlink() { continue; }
        if ft.is_dir() { let (b, f) = tree_size(&e.path()); bytes += b; files += f; }
        else if let Ok(m) = e.metadata() { bytes += m.len(); files += 1; }
    }
    (bytes, files)
}
pub fn may_trash(p: &Path, home: Option<&Path>) -> bool {
    if !p.join(MARKER).is_file() { return false; }
    if p.parent().is_none() || p.parent().and_then(|q| q.parent()).is_none() { return false; } // a drive's top, or just under it
    if let Some(h) = home { if p == h || h.starts_with(p) { return false; } }
    true
}
#[tauri::command]
pub async fn fs_root_trash(app: tauri::AppHandle, id: String, dry: bool) -> Result<TrashInfo, String> { crate::blocking(move || root_trash(&app, &id, dry)).await }
fn root_trash(app: &tauri::AppHandle, id: &str, dry: bool) -> Result<TrashInfo, String> {
    if !id.starts_with("lib-") { return Err("only a library's own folder".into()); }
    let r = roots(app);
    let p = r.get(id)?;
    if !p.is_dir() { return Ok(TrashInfo { present: false, bytes: 0, files: 0 }); }
    let home = app.path().home_dir().ok();
    if !may_trash(&p, home.as_deref()) { return Err("not a library's folder".into()); }
    let (bytes, files) = tree_size(&p);
    // iOS has no Trash.
    #[cfg(mobile)]
    if !dry { return Err("no Trash on a phone or tablet".into()); }
    #[cfg(desktop)]
    if !dry {
        to_trash(&p)?;
        r.forget(id)?;
    }
    Ok(TrashInfo { present: true, bytes, files })
}
// The one way anything goes to the Trash (fs_root_trash, fs_trash): the
// Trash, the Recycle Bin on Windows, the desktop's trash on Linux; on the Mac
// by NSFileManager (no permission to ask for), which refuses a volume with no
// Trash; on Linux the crate moves it into the volume's trash or the home
// one, never deleting. Windows: only a fixed drive has a Recycle Bin, and on
// any other Windows deletes outright when told not to ask (shell 2.10.1:
// kr37's USB stick, 17 Dec 2026, with shell 2.10.0: seven files gone, not in
// the Recycle Bin, though the crate passes FOF_WANTNUKEWARNING), so it's
// refused there before Windows is asked (`has_recycle_bin`).
pub fn to_trash(p: &Path) -> Result<(), String> {
    // iOS has no Trash (shell_info's trash_files says so).
    #[cfg(mobile)]
    { let _ = p; return Err("no Trash on a phone or tablet".into()); }
    #[cfg(desktop)]
    { to_trash_here(p) }
}
#[cfg(desktop)]
fn to_trash_here(p: &Path) -> Result<(), String> {
    #[cfg(windows)]
    if !has_recycle_bin(p) { return Err("no Recycle Bin on this drive".into()); }
    #[allow(unused_mut)]
    let mut ctx = trash::TrashContext::default();
    #[cfg(target_os = "macos")]
    { use trash::macos::{DeleteMethod, TrashContextExtMacos}; ctx.set_delete_method(DeleteMethod::NsFileManager); }
    ctx.delete(p).map_err(|e| e.to_string())
}

// Windows: is the volume holding p a fixed drive (GetDriveTypeW, from its
// root as GetVolumePathNameW finds it, a drive letter or a folder a volume is
// mounted on)? A USB stick or memory card (removable), a network drive
// (remote), a CD or a RAM disk has no Recycle Bin. A USB hard disk that says
// it's fixed has one. Not known: no.
#[cfg(windows)]
pub fn has_recycle_bin(p: &Path) -> bool {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Storage::FileSystem::{GetDriveTypeW, GetVolumePathNameW};
    const DRIVE_FIXED: u32 = 3;
    let wide: Vec<u16> = p.as_os_str().encode_wide().chain(Some(0)).collect();
    let mut root = vec![0u16; 1024];
    if unsafe { GetVolumePathNameW(wide.as_ptr(), root.as_mut_ptr(), root.len() as u32) } == 0 { return false; }
    unsafe { GetDriveTypeW(root.as_ptr()) == DRIVE_FIXED }
}

// ---- A file or folder of the person's to the Trash (shell 2.10.0; kr37,
// 17 Dec 2026: "maybe everything should be Move to trash"). What Move into
// the library takes away from a folder used in place: each original once
// its copy is in the library, files identical to one the library has, and
// the folders that leaves empty; to the Trash, never deleted outright, so
// it can be undone. Only inside a folder used in place ("in-…"). A folder,
// or the folder itself (path ""), only when it holds nothing but empty
// folders and the system's leftovers (`only_empty`), so nothing of the
// person's goes with it; never a link, the home folder or a drive's top.
// Ok(false): it isn't there. Err: refused, or no Trash where it is (the page
// leaves it in place and says so). The folder itself gone, it's forgotten.
pub fn trash_target(base: &Path, rel: &str, home: Option<&Path>) -> Result<Option<PathBuf>, String> {
    let p = if rel.is_empty() { base.to_path_buf() } else { resolve(base, rel)? };
    let md = match fs::symlink_metadata(&p) { Ok(m) => m, Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(None), Err(e) => return Err(e.to_string()) };
    if md.file_type().is_symlink() { return Err("a link".into()); }
    if md.is_dir() {
        if !only_empty(&p) { return Err("something is still in it".into()); }
        if p.parent().is_none() || p.parent().and_then(|q| q.parent()).is_none() { return Err("a drive's top".into()); }
        if let Some(h) = home { if p == h || h.starts_with(&p) { return Err("the home folder".into()); } }
    }
    Ok(Some(p))
}
#[tauri::command]
pub async fn fs_trash(app: tauri::AppHandle, root: String, path: String) -> Result<bool, String> {
    crate::blocking(move || {
        if !root.starts_with("in-") { return Err("only in a folder used in place".into()); }
        let r = roots(&app);
        let home = app.path().home_dir().ok();
        let Some(p) = trash_target(&r.get(&root)?, &path, home.as_deref())? else { return Ok(false) };
        to_trash(&p)?;
        if path.is_empty() { r.forget(&root)?; }
        Ok(true)
    }).await
}

// ---- A library's folder follows its name (kr37, 7 Nov 2026): renamed
// within the folder it's in, at the app's start before the library opens
// (Windows won't rename a folder whose files are in use). " (2)" and so on
// when the name is taken; nothing to do when the folder already has it.
pub fn renamed_path(cur: &Path, name: &str) -> Option<PathBuf> {
    let want = folder_name(name);
    let base = cur.file_name()?.to_string_lossy().into_owned();
    let bare = match base.rfind(" (") { Some(i) if base.ends_with(')') && base[i + 2..base.len() - 1].chars().all(|c| c.is_ascii_digit()) => base[..i].to_string(), _ => base.clone() };
    if bare == want { return None; }
    let parent = cur.parent()?;
    // Only the capitals differ: the same name on Windows and Mac folders.
    if base.to_lowercase() == want.to_lowercase() { return Some(parent.join(&want)); }
    let mut p = parent.join(&want);
    let mut n = 2;
    while p.exists() { p = parent.join(format!("{} ({})", want, n)); n += 1; }
    Some(p)
}

// The folder with the library's name holds a copy of the same library (the
// T470, 13 Nov 2026: renamed to "… (2)" beside its copy, it looked like a
// library the app had made). Then the folder keeps its name.
pub fn name_held_by_copy(cur: &Path, name: &str, lib_id: &str) -> bool {
    let Some(parent) = cur.parent() else { return false };
    let other = parent.join(folder_name(name));
    if other == cur { return false; }
    matches!(read_marker(&other), Some((id, _)) if id == lib_id)
}

#[tauri::command]
pub async fn fs_root_rename(app: tauri::AppHandle, id: String, name: String) -> Result<String, String> { crate::blocking(move || root_rename(&app, &id, &name)).await }
fn root_rename(app: &tauri::AppHandle, id: &str, name: &str) -> Result<String, String> {
    if !id.starts_with("lib-") { return Err("only a library's folder".into()); }
    let r = roots(app);
    let cur = r.get(id)?;
    if name_held_by_copy(&cur, name, &id["lib-".len()..]) { return Ok(cur.to_string_lossy().into_owned()); }
    let Some(to) = renamed_path(&cur, name) else { return Ok(cur.to_string_lossy().into_owned()) };
    fs::rename(&cur, &to).map_err(|e| e.to_string())?;
    r.set(id, to.clone())?;
    Ok(to.to_string_lossy().into_owned())
}

// ---- Where the libraries live (2.0, step 4)
// The libraries' place: the folder new libraries' folders are made in, and
// where the app looks for them when its list is lost. The person chooses it
// (the first start of 2.0 asks): on the list as the root "place" (chosen
// with fs_root_choose, or fs_place_default); until then, the suggestion,
// Music/PujaPlayer Libraries (place_in). A library's folder is the root "lib-<id>".
pub const MARKER: &str = "37 Player library.json";
// The suggested folder's name (shell 2.14.1; kr37, 25 Dec 2026, of the new
// app's first question on his iPad: "I said yes to the libraries being in
// some 37 player folder, though I regret that"). It was "37 Player
// Libraries" to shell 2.14.0: where that is there already and the new name
// isn't, it is still the suggestion, so an app that has lost its list looks
// where its libraries are, and nobody gets two such folders side by side.
// A place once chosen is on the list and keeps its name.
pub const PLACE_NAME: &str = "PujaPlayer Libraries";
pub const OLD_PLACE_NAME: &str = "37 Player Libraries";
pub fn place_in(parent: &Path) -> PathBuf {
    let (new, old) = (parent.join(PLACE_NAME), parent.join(OLD_PLACE_NAME));
    if !new.exists() && old.is_dir() { old } else { new }
}
fn default_place(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    // Android (the android branch): the app's folder in Android › media,
    // which the Files app and other file managers show (android_home).
    #[cfg(target_os = "android")]
    if let Some(h) = android_home(app) { return Ok(place_in(&h)); }
    // On iOS only the app's Documents (and Library) can be written.
    #[cfg(mobile)]
    let music = app.path().document_dir().map_err(|e| e.to_string())?;
    #[cfg(desktop)]
    let music = app.path().audio_dir().or_else(|_| app.path().home_dir().map(|h| h.join("Music"))).map_err(|e| e.to_string())?;
    Ok(place_in(&music))
}
fn place(app: &tauri::AppHandle) -> Result<PathBuf, String> { roots(app).get("place").or_else(|_| default_place(app)) }

// ---- Android's libraries (the android branch; kr37, 18 Dec 2026). They
// were in the app's folder in Android › data (Tauri's document folder),
// which the Files app and other file managers can't open. Now they're in
// its folder in Android › media ("/storage/emulated/0/Android/media/
// <the app's ID>/PujaPlayer Libraries"), which they show, and Show opens.
// Like an iPad's, it goes when the app is uninstalled, but Android asks
// first whether to keep the app's data (hasFragileUserData in the app's
// manifest). No folder elsewhere: a folder of the person's choosing needs
// "All files access", which Google Play allows only some kinds of app, or
// Android's slower document access for every file. The folder is made by
// MainActivity (Android makes an app's own folder there when asked).
#[cfg(target_os = "android")]
pub fn android_home(app: &tauri::AppHandle) -> Option<PathBuf> {
    let docs = app.path().document_dir().ok()?;
    media_home_of(&docs)
}
// ".../Android/data/<id>/files/Documents" → ".../Android/media/<id>".
#[allow(dead_code)]
fn media_home_of(docs: &Path) -> Option<PathBuf> {
    let s = docs.to_str()?;
    let mark = "/Android/data/";
    let at = s.find(mark)?;
    let id = s[at + mark.len()..].split('/').next().filter(|x| !x.is_empty())?;
    Some(PathBuf::from(format!("{}/Android/media/{}", &s[..at], id)))
}
// The one phone with libraries in the old place (kr37's Pixel, the only one
// the test app had been on) had them moved by a first screen that copied
// them before Tauri started (Android won't rename between the two); it was
// taken out after (the android branch's history).

// iOS (shell 2.10.5): a README at the top of the app's folder in the Files
// app (On My iPad › 37 Player, the app's Documents), where it's seen first;
// each library's own README is four folders down (kr37, 17 Dec 2026). Its
// words follow a library's README on the iPad (the page's FOLDER_README).
// Nothing about backups: an iPad's are only made with iCloud Backup on, or
// to a computer (kr37, 17 Dec: it "might imply ... these files are being
// backed up, when they might not be"); the last lines are his.
#[cfg_attr(not(target_os = "ios"), allow(dead_code))]
pub fn top_readme(folder: &str) -> String { TOP_README.replace("{folder}", folder) }
#[cfg_attr(not(target_os = "ios"), allow(dead_code))]
const TOP_README: &str = "These are PujaPlayer's files on this iPad.\r\n\r\n\
\"{folder}\" has a folder for each of your libraries. In each one,\r\n\
\"music\" has the recordings, in a folder for each artist, then each album,\r\n\
and \"playlists\" has each playlist as an .m3u8 file. You can play them or\r\n\
copy them elsewhere.\r\n\r\n\
Please don't rename, move, add or remove files here yourself: PujaPlayer keeps\r\n\
the names in step with the details you edit in it, and a track whose file is\r\n\
gone has no sound. To change a library, use PujaPlayer.\r\n\r\n\
If you uninstall PujaPlayer, these files will be deleted. To keep a copy, use\r\n\
PujaPlayer's Export: Portable for other players, Native to bring the library\r\n\
back into PujaPlayer.\r\n";
// Writes `text` as dir/name unless it's there already as it is (whether written).
#[cfg_attr(not(target_os = "ios"), allow(dead_code))]
pub fn keep_text_file(dir: &Path, name: &str, text: &str) -> std::io::Result<bool> {
    let p = dir.join(name);
    if fs::read(&p).map(|b| b == text.as_bytes()).unwrap_or(false) { return Ok(false); }
    fs::create_dir_all(dir)?;
    let tmp = dir.join(format!(".{name}.new"));
    fs::write(&tmp, text)?;
    fs::rename(&tmp, &p)?;
    Ok(true)
}
#[cfg(target_os = "ios")]
pub fn keep_top_readme(app: &tauri::AppHandle) {
    let Ok(docs) = app.path().document_dir() else { return };
    // Named as the libraries' folder there is (place_in: the older name where that is what's there).
    let folder = place_in(&docs).file_name().and_then(|n| n.to_str()).unwrap_or(PLACE_NAME).to_string();
    if let Err(e) = keep_text_file(&docs, "README.txt", &top_readme(&folder)) { eprintln!("PujaPlayer: the Files app's README: {e}"); }
}

// A library's folder says whose it is: (id, name) from its marker file.
pub fn read_marker(dir: &Path) -> Option<(String, String)> {
    let v: serde_json::Value = serde_json::from_slice(&fs::read(dir.join(MARKER)).ok()?).ok()?;
    if v.get("format")?.as_str()? != "37player-library" { return None; }
    let id = v.get("id")?.as_str()?.to_string();
    if id.is_empty() || id.len() > 40 || !id.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-') { return None; }
    Some((id, v.get("name").and_then(|n| n.as_str()).unwrap_or("").to_string()))
}

#[derive(serde::Serialize, Debug, PartialEq)]
pub struct Found {
    pub id: String, pub name: String, pub path: String,
    // Whether 37 Player can save in it, and when its library record last
    // changed (ms): two folders can hold copies of one library (a folder
    // copied beside itself with a file manager; kr37's T470, 13 Nov
    // 2026: a read-only copy from 9 Nov was taken over the one in use).
    pub writable: bool, pub changed: u64,
}

// The folder 37 Player keeps a library's records in: "37 Player's own
// files/state", or state/ at the top for a library that began without it.
fn state_dir(lib: &Path) -> PathBuf {
    let own = lib.join("37 Player's own files");
    if own.is_dir() { own.join("state") } else { lib.join("state") }
}
fn modified_ms(p: &Path) -> u64 {
    fs::metadata(p).and_then(|m| m.modified()).ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64).unwrap_or(0)
}
// Read-only folders (no write permission) can't be saved in: the library's
// folder, its own files' folder and the records' folder.
pub fn library_writable(lib: &Path) -> bool {
    let st = state_dir(lib);
    [lib.to_path_buf(), lib.join("37 Player's own files"), st]
        .iter().filter(|p| p.is_dir())
        .all(|p| fs::metadata(p).map(|m| !m.permissions().readonly()).unwrap_or(false))
}
pub fn found_at(p: &Path) -> Option<Found> {
    let (id, name) = read_marker(p)?;
    let st = state_dir(p);
    let changed = [st.join("root.json"), p.join(MARKER)].iter().map(|f| modified_ms(f)).find(|&t| t > 0).unwrap_or(0);
    Some(Found { id, name, path: p.to_string_lossy().into_owned(), writable: library_writable(p), changed })
}
// Of several copies of one library, the one to use when nobody has said:
// one that can be saved in, then the most recently changed.
pub fn best_copy<'a>(copies: &[&'a Found]) -> Option<&'a Found> {
    copies.iter().copied().max_by(|a, b| (a.writable, a.changed).cmp(&(b.writable, b.changed)).then(b.path.cmp(&a.path)))
}

// The library folders directly inside a folder.
pub fn find_libraries(base: &Path) -> Vec<Found> {
    let mut out = vec![];
    let Ok(rd) = fs::read_dir(base) else { return out };
    for e in rd.flatten() {
        let p = e.path();
        if !p.is_dir() { continue; }
        if let Some(f) = found_at(&p) { out.push(f); }
    }
    out.sort_by(|a, b| a.path.cmp(&b.path));
    out
}

#[derive(serde::Serialize)]
pub struct Place { path: String, chosen: bool }

#[tauri::command]
pub fn fs_place(app: tauri::AppHandle) -> Result<Place, String> {
    // Android: the app's own folder, never asked (android_home).
    let chosen = cfg!(target_os = "android") || roots(&app).get("place").is_ok();
    Ok(Place { path: place(&app)?.to_string_lossy().into_owned(), chosen })
}

// The person took the suggestion: Music/PujaPlayer Libraries, made.
#[tauri::command]
pub async fn fs_place_default(app: tauri::AppHandle) -> Result<String, String> {
    crate::blocking(move || {
        let p = default_place(&app)?;
        fs::create_dir_all(&p).map_err(|e| e.to_string())?;
        roots(&app).set("place", p.clone())?;
        Ok(p.to_string_lossy().into_owned())
    }).await
}

// The library folders in the libraries' place, each put on the list as
// "lib-<id>" unless it's there already and its folder still is (the app's
// own data folder lost or emptied, a folder moved within the place).
#[tauri::command]
pub async fn fs_find_libraries(app: tauri::AppHandle) -> Result<Vec<Found>, String> { crate::blocking(move || find_and_list(&app)).await }
fn find_and_list(app: &tauri::AppHandle) -> Result<Vec<Found>, String> {
    let found = find_libraries(&place(app)?);
    let r = roots(app);
    let mut seen: Vec<&str> = vec![];
    for f in &found {
        if seen.contains(&f.id.as_str()) { continue; }
        seen.push(&f.id);
        let rid = format!("lib-{}", f.id);
        let keep = r.get(&rid).map(|p| p.is_dir()).unwrap_or(false);
        if keep { continue; }
        let copies: Vec<&Found> = found.iter().filter(|g| g.id == f.id).collect();
        if let Some(b) = best_copy(&copies) { r.set(&rid, PathBuf::from(&b.path))?; }
    }
    Ok(found)
}

// One of the copies fs_find_libraries found, chosen by the person: its folder
// becomes the library's. Only a folder in the libraries' place that holds
// that library.
#[tauri::command]
pub async fn fs_root_use_found(app: tauri::AppHandle, id: String, path: String) -> Result<(), String> {
    crate::blocking(move || {
        let p = PathBuf::from(&path);
        let base = place(&app)?;
        if p.parent() != Some(base.as_path()) { return Err("not a folder in the libraries' place".into()); }
        match read_marker(&p) { Some((mid, _)) if mid == id => {}, _ => return Err("not that library's folder".into()) }
        roots(&app).set(&format!("lib-{}", id), p)
    }).await
}

// Find a library folder…: the person chooses a folder anywhere; if it's a
// library's, it goes on the list as that library's. None if they cancel.
// The folder choosers wait on a thread of their own for as long as the
// dialog is open (shell 2.6.1): on the shared pool each held a thread.
// On the Mac they're sheets on the window, not app-wide modal loops (looked
// at in shell 2.8.1, when WebKit's picker stopped being one): the dialog
// plugin hands rfd's async dialog to the main thread, and rfd begins it with
// `beginSheetModalForWindow` on the app's main window (else its first) while
// the app is running, `runModal()` only before that.
#[tauri::command]
pub async fn fs_root_choose_library(app: tauri::AppHandle, title: String) -> Result<Option<Found>, String> {
    // No folder chooser on iOS.
    #[cfg(mobile)]
    { let _ = (app, title); return Err("no folder chooser here".into()); }
    #[cfg(desktop)]
    crate::blocking(move || {
        use tauri_plugin_dialog::DialogExt;
        let Some(p) = app.dialog().file().set_title(title).blocking_pick_folder() else { return Ok(None) };
        let path = p.into_path().map_err(|e| e.to_string())?;
        let Some(f) = found_at(&path) else { return Err("not a library folder".into()) };
        roots(&app).set(&format!("lib-{}", f.id), path.clone())?;
        Ok(Some(f))
    }).await
}

// A new library's folder in the libraries' place (see above),
// <place>/<name> (" (2)" and so on when that's taken), made and put on the
// list as `id`. Returns its path.
// One at a time (shell 2.6.1): on the main thread two couldn't overlap, and
// two at once could take the same free name.
static MAKING: Mutex<()> = Mutex::new(());
#[tauri::command]
pub async fn fs_root_default(app: tauri::AppHandle, id: String, name: String) -> Result<String, String> {
    crate::blocking(move || {
        let _one_at_a_time = MAKING.lock().unwrap_or_else(|e| e.into_inner());
        let base = place(&app)?;
        let name = folder_name(&name);
        let mut dir = base.join(&name);
        let mut n = 2;
        while dir.exists() { dir = base.join(format!("{} ({})", name, n)); n += 1; }
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        roots(&app).set(&id, dir.clone())?;
        Ok(dir.to_string_lossy().into_owned())
    }).await
}

// The person chooses a folder in the system's dialog; it goes on the list as
// `id`. None if they cancel.
#[tauri::command]
pub async fn fs_root_choose(app: tauri::AppHandle, id: String, title: String) -> Result<Option<String>, String> {
    // iOS: the Files app's folder picker, through the Swift
    // plugin, which keeps the app's access to the folder open while it runs
    // (not across a restart: the page copies such a folder into the library).
    // Files still in iCloud are asked for and waited on a little; if some
    // haven't come, nothing is chosen and the person is told to try again.
    #[cfg(target_os = "ios")]
    {
        let _ = title;
        return crate::blocking(move || {
            let v = crate::ios_native::run(&app, "chooseFolder", serde_json::json!({}))?;
            let Some(p) = v.get("path").and_then(|x| x.as_str()).map(str::to_string) else { return Ok(None) };
            let cloud = v.get("cloud").and_then(|x| x.as_u64()).unwrap_or(0);
            if cloud > 0 { return Err(format!("{} of its files are still in iCloud, and coming now: choose the folder again in a little while", cloud)); }
            roots(&app).set(&id, PathBuf::from(&p))?;
            Ok(Some(p))
        }).await;
    }
    // Android (the android branch): Android's folder picker (the plugin's
    // chooseFolder, which asks for Music and audio the first time), only
    // for a folder to import from ("in-…"): its recordings are copied in,
    // as on an iPad. The libraries stay in the app's own folder (android_home).
    #[cfg(target_os = "android")]
    {
        let _ = title;
        if !id.starts_with("in-") { return Err("On Android, PujaPlayer keeps its libraries in its own folder".into()); }
        return crate::blocking(move || {
            let v = crate::ios_native::run(&app, "chooseFolder", serde_json::json!({}))?;
            let Some(p) = v.get("path").and_then(|x| x.as_str()).map(str::to_string) else { return Ok(None) };
            roots(&app).set(&id, PathBuf::from(&p))?;
            Ok(Some(p))
        }).await;
    }
    #[cfg(desktop)]
    crate::blocking(move || {
        use tauri_plugin_dialog::DialogExt;
        let picked = app.dialog().file().set_title(title).blocking_pick_folder();
        let Some(p) = picked else { return Ok(None) };
        let path = p.into_path().map_err(|e| e.to_string())?;
        roots(&app).set(&id, path.clone())?;
        Ok(Some(path.to_string_lossy().into_owned()))
    }).await
}

// Import → Choose files…: the person picks recordings in the system's file
// dialog (shell 2.11.0; kr37, 18 Dec 2026, Copy or Move for chosen files as
// for a folder). The folder holding them all, their nearest common folder
// (a Mac's Recents or a search can hold files from several), goes on the
// list as `id`; each file comes back by its path inside it ("/" between
// folders), with its size and time. Only the files chosen are listed, but
// the page may read any file in that folder while the import runs, and
// forgets it after. Links are followed first, so a file is always inside
// the folder `resolve` checks against. `exts`: the kinds offered (none: any
// file). None if they cancel.
#[derive(serde::Serialize)]
pub struct ChosenFile { pub at: String, pub size: u64, pub modified: f64 }
#[derive(serde::Serialize)]
pub struct ChosenFiles { pub path: String, pub files: Vec<ChosenFile> }
#[tauri::command]
pub async fn fs_files_choose(app: tauri::AppHandle, id: String, title: String, filter: String, exts: Vec<String>) -> Result<Option<ChosenFiles>, String> {
    #[cfg(mobile)]
    { let _ = (app, id, title, filter, exts); return Err("no file chooser here".into()); }
    #[cfg(desktop)]
    crate::blocking(move || {
        use tauri_plugin_dialog::DialogExt;
        let mut d = app.dialog().file().set_title(title);
        if !exts.is_empty() { let e: Vec<&str> = exts.iter().map(|x| x.as_str()).collect(); d = d.add_filter(filter, &e); }
        let Some(picked) = d.blocking_pick_files() else { return Ok(None) };
        let mut paths = vec![];
        for p in picked { if let Ok(x) = p.into_path() { if let Ok(r) = fs::canonicalize(&x) { if r.is_file() { paths.push(r); } } } }
        let Some(base) = common_folder(&paths) else { return Ok(None) };
        let mut files = vec![];
        for p in &paths {
            let Some(at) = rel_under(&base, p) else { continue };
            let Ok(md) = fs::metadata(p) else { continue };
            let e = entry_of(String::new(), &md);
            files.push(ChosenFile { at, size: e.size, modified: e.modified });
        }
        if files.is_empty() { return Ok(None); }
        roots(&app).set(&id, base.clone())?;
        Ok(Some(ChosenFiles { path: base.to_string_lossy().into_owned(), files }))
    }).await
}
// The nearest folder holding every one of these files.
pub fn common_folder(files: &[PathBuf]) -> Option<PathBuf> {
    let mut base: Option<PathBuf> = None;
    for f in files {
        let dir = f.parent()?.to_path_buf();
        base = Some(match base {
            None => dir,
            Some(b) => {
                let mut out = PathBuf::new();
                for (x, y) in b.components().zip(dir.components()) { if x != y { break; } out.push(x.as_os_str()); }
                if out.as_os_str().is_empty() { return None; } // (different drives)
                out
            }
        });
    }
    base
}
// A file's path inside a folder, "/" between its parts.
pub fn rel_under(base: &Path, file: &Path) -> Option<String> {
    let rel = file.strip_prefix(base).ok()?;
    let parts: Vec<String> = rel.components().map(|c| c.as_os_str().to_string_lossy().into_owned()).collect();
    if parts.is_empty() { None } else { Some(parts.join("/")) }
}

#[tauri::command]
pub async fn fs_root_forget(app: tauri::AppHandle, id: String) -> Result<(), String> { crate::blocking(move || roots(&app).forget(&id)).await }

// Every file command below: its body on a thread of its own (see
// crate::blocking; shell 2.6.1, the audit's fix E). Each still reads at most
// one piece, so more running at once costs little.
#[tauri::command]
pub async fn fs_list(app: tauri::AppHandle, root: String, path: String) -> Result<Vec<Entry>, String> {
    crate::blocking(move || list(&roots(&app).get(&root)?, &path)).await
}

#[tauri::command]
pub async fn fs_stat(app: tauri::AppHandle, root: String, path: String) -> Result<Option<Entry>, String> {
    crate::blocking(move || stat(&roots(&app).get_read(&root, &path)?, &path)).await
}

// Whether a recording is an MP3 whose frames the shell turns as it serves
// it, at its address with "/.p37gain.<n>.mp3" on the end (shell 2.8.0,
// mp3gain.rs): the page asks before it gives a player that address, and
// turns the MP3 in a copy of its own when the answer is no.
#[tauri::command]
pub async fn fs_mp3_turnable(app: tauri::AppHandle, root: String, path: String) -> Result<bool, String> {
    crate::blocking(move || {
        let full = resolve(&roots(&app).get_read(&root, &path)?, &path)?;
        let mut f = fs::File::open(&full).map_err(|e| e.to_string())?;
        let len = f.metadata().map_err(|e| e.to_string())?.len();
        crate::mp3gain::turnable(&mut f, len).map_err(|e| e.to_string())
    }).await
}

#[tauri::command]
pub async fn fs_read(app: tauri::AppHandle, root: String, path: String, start: Option<u64>, end: Option<u64>) -> Result<tauri::ipc::Response, String> {
    crate::blocking(move || Ok(tauri::ipc::Response::new(read(&roots(&app).get_read(&root, &path)?, &path, start.unwrap_or(0), end)?))).await
}

// The bytes come as the request's body (no JSON); the root and path in the
// headers "p37-root" and "p37-path", URI-encoded (headers are ASCII). With
// "p37-append: 1" the bytes go on the end of the file (append), else they
// replace it whole.
// The file's bytes from a request's body (shell 2.7.0; the audit's fix A,
// desktop/AUDIT-boundaries.md 1.1). On Tauri's own route they're the body
// itself. When one request on that route fails (the fetch rejects), Tauri
// sends it again by the webview's message route, and every later request in
// that page goes that way too, until the page reloads (ipc-protocol.js):
// there the bytes arrive as a JSON list of numbers. Refused before 2.7.0
// ("the file's bytes must be the body"), so every save failed until a
// reload; now taken, slowly, and the second value says which route it was.
pub fn body_bytes(body: &tauri::ipc::InvokeBody) -> Result<(Vec<u8>, bool), String> {
    match body {
        tauri::ipc::InvokeBody::Raw(bytes) => Ok((bytes.clone(), false)),
        tauri::ipc::InvokeBody::Json(serde_json::Value::Array(list)) => {
            let mut out = Vec::with_capacity(list.len());
            for v in list {
                match v.as_u64() { Some(n) if n <= 255 => out.push(n as u8), _ => return Err("the file's bytes must be the body, or a list of bytes".into()) }
            }
            Ok((out, true))
        }
        _ => Err("the file's bytes must be the body, or a list of bytes".into()),
    }
}

/// How long the writes took since the page last asked (shell 2.8.1; TODO.md,
/// "A file picker during a catch-up", 4): handed to the page with the watch's
/// report (`p37_watch`), which logs it. Times in µs. `read_*`: the body read
/// on the main thread, which the Mac's wry patch measures (`p37-body-read-us`;
/// Windows and Linux don't say, so `read_count` can be less than `count`).
/// `write_*`: the rest of the command, here: the body copied for its thread,
/// the wait for that thread, and the disk. Whether the main thread's copy is
/// the cost decides whether the shell should one day receive recordings
/// itself (that item's 3b).
#[derive(serde::Serialize, Clone, Debug, Default, PartialEq)]
pub struct WriteTimes { pub count: u32, pub bytes: u64, pub read_count: u32, pub read_us: u64, pub read_us_max: u64, pub write_us: u64, pub write_us_max: u64 }

static WRITE_TIMES: Mutex<WriteTimes> = Mutex::new(WriteTimes { count: 0, bytes: 0, read_count: 0, read_us: 0, read_us_max: 0, write_us: 0, write_us_max: 0 });

impl WriteTimes {
    pub fn note(&mut self, bytes: u64, read_us: Option<u64>, write_us: u64) {
        self.count += 1;
        self.bytes += bytes;
        if let Some(r) = read_us { self.read_count += 1; self.read_us += r; self.read_us_max = self.read_us_max.max(r); }
        self.write_us += write_us;
        self.write_us_max = self.write_us_max.max(write_us);
    }
}

/// The writes since the last ask, if any (and they start again from none).
pub fn take_write_times() -> Option<WriteTimes> {
    let mut w = WRITE_TIMES.lock().unwrap_or_else(|e| e.into_inner());
    (w.count > 0).then(|| std::mem::take(&mut *w))
}

// The body is copied for its thread (Tauri lends it only for the call): a
// piece is at most 8 MB, a moment's copy. Answers "slow" when the bytes came
// by Tauri's slower route (see body_bytes), so the page knows; else nothing,
// as before. A body the Mac's wry couldn't read to its end
// ("p37-body-incomplete", shell 2.8.1) is refused, not written short.
#[tauri::command]
pub async fn fs_write(app: tauri::AppHandle, request: tauri::ipc::Request<'_>) -> Result<Option<&'static str>, String> {
    let began = std::time::Instant::now();
    let h = |k: &str| request.headers().get(k).and_then(|v| v.to_str().ok()).map(percent_decode).ok_or_else(|| format!("no {} header", k));
    if h("p37-body-incomplete").is_ok() { return Err("the bytes didn't all arrive from the page".into()); }
    let read_us = h("p37-body-read-us").ok().and_then(|v| v.parse::<u64>().ok());
    let (root, path) = (h("p37-root")?, h("p37-path")?);
    let adding = h("p37-append").map(|v| v == "1").unwrap_or(false);
    // "p37-at": the file's size before this piece (shell 2.7.5, append_at).
    let at = h("p37-at").ok().and_then(|v| v.parse::<u64>().ok());
    let (bytes, slow) = body_bytes(request.body())?;
    let r = crate::blocking(move || {
        write_piece(&app, &root, &path, &bytes, adding, at)?;
        Ok((slow.then_some("slow"), bytes.len() as u64))
    }).await;
    let (answer, size) = r?;
    WRITE_TIMES.lock().unwrap_or_else(|e| e.into_inner()).note(size, read_us, began.elapsed().as_micros() as u64);
    Ok(answer)
}

// A piece of a file from the page: fs_write's, and on Android the file
// server's (fileserver.rs, PUT), the same roots and checks.
pub fn write_piece(app: &tauri::AppHandle, root: &str, path: &str, bytes: &[u8], adding: bool, at: Option<u64>) -> Result<(), String> {
    let r = roots(app).get(root)?;
    if adding { append_at(&r, path, bytes, at) } else { write(&r, path, bytes) }
}

#[tauri::command]
pub async fn fs_copy(app: tauri::AppHandle, root: String, from: String, to_root: Option<String>, to: String, replace: Option<bool>) -> Result<(), String> {
    crate::blocking(move || {
        let r = roots(&app);
        copy(&r.get_read(&root, &from)?, &from, &r.get(to_root.as_deref().unwrap_or(&root))?, &to, replace.unwrap_or(false))
    }).await
}

// `at`: the file's size before this stretch (shell 2.7.5, size_is).
#[tauri::command]
pub async fn fs_append_range(app: tauri::AppHandle, root: String, from: String, start: u64, end: u64, to_root: Option<String>, to: String, at: Option<u64>) -> Result<(), String> {
    crate::blocking(move || {
        let r = roots(&app);
        let to_base = r.get(to_root.as_deref().unwrap_or(&root))?;
        if !to.is_empty() { size_is(&resolve(&to_base, &to)?, at)?; }
        append_range(&r.get_read(&root, &from)?, &from, start, end, &to_base, &to)
    }).await
}

// Leftovers more than a day old, out of a library's own folder (tidy_leftovers).
#[derive(serde::Serialize)]
pub struct Tidied { files: u64, bytes: u64 }
#[tauri::command]
pub async fn fs_tidy_leftovers(app: tauri::AppHandle, root: String) -> Result<Tidied, String> {
    crate::blocking(move || {
        if !root.starts_with("lib-") { return Err("only a library's own folder".into()); }
        let dir = roots(&app).get(&root)?;
        let (files, bytes) = tidy_leftovers(&dir, std::time::SystemTime::now());
        Ok(Tidied { files, bytes })
    }).await
}

#[tauri::command]
pub async fn fs_rename(app: tauri::AppHandle, root: String, from: String, to_root: Option<String>, to: String, replace: Option<bool>) -> Result<(), String> {
    crate::blocking(move || {
        let r = roots(&app);
        rename(&r.get(&root)?, &from, &r.get(to_root.as_deref().unwrap_or(&root))?, &to, replace.unwrap_or(false))
    }).await
}

#[tauri::command]
pub async fn fs_remove(app: tauri::AppHandle, root: String, path: String, recursive: Option<bool>) -> Result<bool, String> {
    crate::blocking(move || remove(&roots(&app).get(&root)?, &path, recursive.unwrap_or(false))).await
}

#[tauri::command]
pub async fn fs_mkdir(app: tauri::AppHandle, root: String, path: String) -> Result<(), String> {
    crate::blocking(move || mkdir(&roots(&app).get(&root)?, &path)).await
}

pub fn percent_decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' && i + 2 < b.len() {
            if let (Some(h), Some(l)) = ((b[i + 1] as char).to_digit(16), b.get(i + 2).and_then(|c| (*c as char).to_digit(16))) {
                out.push((h * 16 + l) as u8); i += 3; continue;
            }
        }
        out.push(b[i]); i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

// ---- p37lib://localhost/<root>/<path>, with Range
// "bytes=a-b", "bytes=a-", "bytes=-n" for a file of len bytes: the range
// start..end (end exclusive), or None for one that can't be served.
pub fn parse_range(h: &str, len: u64) -> Option<(u64, u64)> {
    let spec = h.trim().strip_prefix("bytes=")?.split(',').next()?.trim();
    let (a, b) = spec.split_once('-')?;
    if len == 0 { return None; }
    if a.is_empty() {
        let n: u64 = b.parse().ok()?;
        if n == 0 { return None; }
        return Some((len.saturating_sub(n), len));
    }
    let start: u64 = a.parse().ok()?;
    if start >= len { return None; }
    let end = if b.is_empty() { len } else { (b.parse::<u64>().ok()? + 1).min(len) };
    if end <= start { return None; }
    Some((start, end))
}

// The file for "<root>/<path>", by the same roots and checks as p37lib
// (fileserver.rs: recordings over http://127.0.0.1 on Linux, and files'
// bytes both ways on Android).
pub fn file_for(app: &tauri::AppHandle, root: &str, rel: &str) -> Result<PathBuf, String> {
    let base = roots(app).get_read(root, rel)?;
    resolve(&base, rel)
}

const SERVE_PIECE: u64 = 4 << 20; // an open-ended range gets at most this much at a time

// ---- Silence made to length (shell 2.7.4; desktop/AUDIT-boundaries.md 2.1,
// the audit's fix 11, L; kr37, 23 Nov 2026: "the shell's silence, made to
// length"). A silence on a computer plays a silent recording exactly as long
// as the time left, up to 30 s at a time, as a timer the system keeps on
// time even for a covered window (its `ended`); the page made those WAVs
// itself, and so its own memory held audio the media process waited on, the
// arrangement of the 18 Nov freeze. Now the page asks for
// p37lib://localhost/_silence/<ms> (Linux: the file server's /_silence/<ms>):
// a WAV header and zeros, 8 kHz 8-bit mono as before, made on request.
// No file is kept anywhere. "_silence" is never a root's name (roots are
// "lib-…", "in-…", "place", "open-…").
pub const SILENCE_ROOT: &str = "_silence";
pub const SILENCE_MAX_MS: u64 = 120_000;
pub fn silence_wav(ms: u64) -> Vec<u8> {
    let n = ((ms.min(SILENCE_MAX_MS) * 8) as u32).max(1); // 8 samples a millisecond
    let mut v = Vec::with_capacity(44 + n as usize);
    v.extend_from_slice(b"RIFF"); v.extend_from_slice(&(36 + n).to_le_bytes()); v.extend_from_slice(b"WAVEfmt ");
    v.extend_from_slice(&16u32.to_le_bytes()); v.extend_from_slice(&1u16.to_le_bytes()); v.extend_from_slice(&1u16.to_le_bytes());
    v.extend_from_slice(&8000u32.to_le_bytes()); v.extend_from_slice(&8000u32.to_le_bytes()); v.extend_from_slice(&1u16.to_le_bytes()); v.extend_from_slice(&8u16.to_le_bytes());
    v.extend_from_slice(b"data"); v.extend_from_slice(&n.to_le_bytes());
    v.resize(44 + n as usize, 128); // 8-bit samples: 128 is silence
    v
}
/// The length asked for at "_silence/<ms>", or None for anything else.
pub fn silence_asked(root: &str, rel: &str) -> Option<u64> {
    if root != SILENCE_ROOT { return None; }
    let ms: u64 = rel.split('/').next()?.parse().ok()?;
    (ms > 0).then_some(ms.min(SILENCE_MAX_MS))
}
/// Bytes start..end of `all` for a Range header (None: all of it), as (start, end, partial); Err for one that can't be served.
pub fn range_of(range: Option<&str>, len: u64) -> Result<(u64, u64, bool), ()> {
    match range { Some(h) => parse_range(h, len).map(|(s, e)| (s, e, true)).ok_or(()), None => Ok((0, len, false)) }
}

/// The stretch of a recording one p37lib answer carries, as (start, end,
/// partial); Err for a Range that can't be served. An open-ended Range gets
/// at most SERVE_PIECE (players come back for the rest). A request with no
/// Range gets the whole file, read into memory for the answer: that's a
/// download, and dragging a track out of the Windows app to Explorer is one
/// (WebView2 fetches the DownloadURL without a Range). Shell 2.7.9 (the
/// audit's fix 19, 1.5) gave such a request only the first SERVE_PIECE as a
/// 206, and the dragged-out file was saved cut at 4 MB (kr37, 26 Nov 2026,
/// build 84d); shell 2.7.11 answers it whole again.
pub fn piece_of(range: Option<&str>, len: u64) -> Result<(u64, u64, bool), ()> {
    match range {
        Some(h) => parse_range(h, len).map(|(s, e)| (s, e.min(s + SERVE_PIECE).max(s), true)).ok_or(()),
        None => Ok((0, len, false)),
    }
}

// The answer to a browser's "may I?" before a cross-origin request with a
// Range header (shell 2.2.2): the page's converter worker reads a big file
// a block at a time by its address (page 2.2.039), and WebKit may ask first.
pub fn preflight() -> tauri::http::Response<Vec<u8>> {
    tauri::http::Response::builder().status(tauri::http::StatusCode::NO_CONTENT)
        .header("Access-Control-Allow-Origin", "*")
        .header("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
        .header("Access-Control-Allow-Headers", "Range")
        .header("Access-Control-Max-Age", "86400")
        .body(vec![]).unwrap()
}

pub fn serve(app: &tauri::AppHandle, req: &tauri::http::Request<Vec<u8>>) -> tauri::http::Response<Vec<u8>> {
    use tauri::http::{Response, StatusCode};
    if req.method() == tauri::http::Method::OPTIONS { return preflight(); }
    let fail = |code: StatusCode, msg: String| Response::builder().status(code).header("Access-Control-Allow-Origin", "*").body(msg.into_bytes()).unwrap();
    let path = percent_decode(req.uri().path().trim_start_matches('/'));
    let Some((root, rel)) = path.split_once('/') else { return fail(StatusCode::NOT_FOUND, "no root".into()) };
    let (rel, gain) = crate::mp3gain::strip_gain_suffix(rel);
    let rel = strip_type_suffix(rel);
    if let Some(ms) = silence_asked(root, rel) {
        let all = silence_wav(ms);
        let len = all.len() as u64;
        let Ok((start, end, partial)) = range_of(req.headers().get("range").and_then(|v| v.to_str().ok()), len) else {
            return Response::builder().status(StatusCode::RANGE_NOT_SATISFIABLE).header("Content-Range", format!("bytes */{}", len)).header("Access-Control-Allow-Origin", "*").body(vec![]).unwrap();
        };
        let body = all[start as usize..end as usize].to_vec();
        let mut r = Response::builder()
            .header("Content-Type", "audio/wav").header("Accept-Ranges", "bytes").header("Content-Length", body.len().to_string())
            .header("Access-Control-Allow-Origin", "*").header("Access-Control-Allow-Headers", "Range").header("Access-Control-Expose-Headers", "Content-Range, Content-Length, Accept-Ranges");
        r = if partial { r.status(StatusCode::PARTIAL_CONTENT).header("Content-Range", format!("bytes {}-{}/{}", start, end.saturating_sub(1), len)) } else { r.status(StatusCode::OK) };
        return r.body(body).unwrap();
    }
    let base = match roots(app).get_read(root, rel) { Ok(b) => b, Err(e) => return fail(StatusCode::NOT_FOUND, e) };
    let full = match resolve(&base, rel) { Ok(p) => p, Err(e) => return fail(StatusCode::FORBIDDEN, e) };
    let len = match fs::metadata(&full) { Ok(m) if m.is_file() => m.len(), _ => return fail(StatusCode::NOT_FOUND, "not there".into()) };
    let mime = mime_for_file(&full, rel);
    let range = req.headers().get("range").and_then(|v| v.to_str().ok());
    let Ok((start, end, partial)) = piece_of(range, len) else {
        return Response::builder().status(StatusCode::RANGE_NOT_SATISFIABLE).header("Content-Range", format!("bytes */{}", len)).header("Access-Control-Allow-Origin", "*").body(vec![]).unwrap();
    };
    // An MP3 turned up or down as it's served ("/.p37gain.<n>.mp3", shell 2.8.0, mp3gain.rs).
    let got = if gain != 0 { fs::File::open(&full).and_then(|mut f| crate::mp3gain::serve_vec(&mut f, len, start, end, gain)).map_err(|e| e.to_string()) } else { read(&base, rel, start, Some(end)) };
    let body = match got { Ok(b) => b, Err(e) => return fail(StatusCode::INTERNAL_SERVER_ERROR, e) };
    let mut r = Response::builder()
        .header("Content-Type", mime).header("Accept-Ranges", "bytes").header("Content-Length", body.len().to_string())
        .header("Access-Control-Allow-Origin", "*").header("Access-Control-Allow-Headers", "Range").header("Access-Control-Expose-Headers", "Content-Range, Content-Length, Accept-Ranges");
    r = if partial { r.status(StatusCode::PARTIAL_CONTENT).header("Content-Range", format!("bytes {}-{}/{}", start, end.saturating_sub(1), len)) } else { r.status(StatusCode::OK) };
    r.body(body).unwrap()
}

// The page may end a recording's address with "/.p37type.<ext>" (page
// 2.5.050, shell 2.5.6): WebKit on the Mac chooses its player from the
// address's extension before any answer arrives, so a WebM named ".mp3"
// went to Apple's player, which can't play WebM, whatever type was served
// (kr37's MacBook, 19 Nov 2026). The tail gives WebKit the right extension;
// here it's taken off to find the file.
pub fn strip_type_suffix(rel: &str) -> &str {
    if let Some(i) = rel.rfind("/.p37type.") {
        let ext = &rel[i + "/.p37type.".len()..];
        if !ext.is_empty() && ext.len() <= 5 && ext.chars().all(|c| c.is_ascii_alphanumeric()) { return &rel[..i]; }
    }
    rel
}

// A recording's type from its first bytes when they say clearly, else from
// its extension (shell 2.5.5). WebKit on the Mac believes the type it's
// given: a WebM named ".mp3" (page 2.5.047 and before kept Standardize's
// Opus/WebM files that way) was handed to the MP3 player and wouldn't play,
// while Linux's webviews look at the content themselves (kr37, 19 Nov 2026).
// Only audio and unknown kinds are looked at; an extension that agrees with
// the content keeps its own type (raw ADTS AAC goes as audio/aac).
pub fn mime_for_file(full: &Path, rel: &str) -> &'static str {
    let by_name = mime_for(rel);
    if !(by_name.starts_with("audio/") || by_name == "application/octet-stream") { return by_name; }
    let mut head = [0u8; 12];
    let n = match fs::File::open(full).and_then(|mut f| f.read(&mut head)) { Ok(n) => n, Err(_) => return by_name };
    match sniff_audio(&head[..n]) {
        Some(t) if t != by_name && !(t == "audio/mpeg" && by_name == "audio/flac") => {
            if t == "audio/webm" && rel.to_ascii_lowercase().ends_with(".mka") { "audio/x-matroska" } else { t }
        }
        _ => by_name,
    }
}

// What a file's first bytes say it is (as the page's sniffAudioFormat).
// An ID3 tag says MP3, though a FLAC file sometimes carries one in front;
// mime_for_file keeps a ".flac" name's type then.
pub fn sniff_audio(b: &[u8]) -> Option<&'static str> {
    let at = |i: usize, s: &[u8]| b.len() >= i + s.len() && &b[i..i + s.len()] == s;
    if at(0, b"ID3") { return Some("audio/mpeg"); }
    if b.len() >= 2 && b[0] == 0xFF && (b[1] & 0xE0) == 0xE0 && (b[1] & 0x06) != 0 { return Some("audio/mpeg"); }
    if at(0, b"FORM") && (at(8, b"AIFF") || at(8, b"AIFC")) { return Some("audio/aiff"); }
    if at(4, b"ftyp") { return Some("audio/mp4"); }
    if at(0, b"RIFF") && at(8, b"WAVE") { return Some("audio/wav"); }
    if at(0, b"fLaC") { return Some("audio/flac"); }
    if at(0, b"OggS") { return Some("audio/ogg"); }
    if at(0, &[0x1A, 0x45, 0xDF, 0xA3]) { return Some("audio/webm"); }
    if b.len() >= 2 && b[0] == 0xFF && (b[1] & 0xF6) == 0xF0 { return Some("audio/aac"); }
    None
}

pub fn mime_for(rel: &str) -> &'static str {
    let ext = rel.rsplit('.').next().unwrap_or("").to_ascii_lowercase();
    match ext.as_str() {
        "mp3" => "audio/mpeg", "m4a" | "mp4" | "aac" => "audio/mp4", "wav" => "audio/wav", "flac" => "audio/flac",
        "ogg" | "opus" => "audio/ogg", "webm" => "audio/webm", "aif" | "aiff" => "audio/aiff", "wma" => "audio/x-ms-wma",
        "jpg" | "jpeg" => "image/jpeg", "png" => "image/png", "json" => "application/json", _ => "application/octet-stream",
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn the_disks_free_space() {
        let d = std::env::temp_dir().join(format!("p37-free-{}", std::process::id()));
        fs::create_dir_all(&d).unwrap();
        let f = disk_free(&d).unwrap();
        assert!(f.total > 0 && f.free > 0 && f.free <= f.total, "{f:?}");
        // A folder not made yet is asked by the nearest one above it that is.
        let deep = d.join("not").join("made yet");
        assert_eq!(nearest_existing(&deep), Some(d.as_path()));
        assert!(disk_free(&deep).is_err());
        let _ = fs::remove_dir_all(&d);
    }
    #[test]
    fn chosen_files_folder() {
        let a = PathBuf::from("/u/me/Downloads/a.mp3");
        let b = PathBuf::from("/u/me/Downloads/talks/b.mp3");
        let c = PathBuf::from("/u/me/Music/c.mp3");
        assert_eq!(common_folder(&[a.clone()]), Some(PathBuf::from("/u/me/Downloads")));
        assert_eq!(common_folder(&[a.clone(), b.clone()]), Some(PathBuf::from("/u/me/Downloads")));
        assert_eq!(common_folder(&[b.clone(), a.clone(), c.clone()]), Some(PathBuf::from("/u/me")));
        assert_eq!(rel_under(Path::new("/u/me"), &b).as_deref(), Some("Downloads/talks/b.mp3"));
        assert_eq!(rel_under(Path::new("/u/me/Downloads"), &c), None);
        assert_eq!(common_folder(&[]), None);
    }
    #[test]
    fn the_top_readme_is_written_once_and_kept_in_step() {
        let d = std::env::temp_dir().join(format!("p37-readme-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        let words = super::top_readme(super::PLACE_NAME);
        assert!(super::keep_text_file(&d, "README.txt", &words).unwrap());
        assert!(!super::keep_text_file(&d, "README.txt", &words).unwrap());
        assert_eq!(std::fs::read_to_string(d.join("README.txt")).unwrap(), words);
        assert!(words.starts_with("These are PujaPlayer's files on this iPad.\r\n\r\n\"PujaPlayer Libraries\" has a folder") && !words.contains("{folder}"));
        std::fs::write(d.join("README.txt"), "old words").unwrap();
        assert!(super::keep_text_file(&d, "README.txt", &words).unwrap());
        // The libraries' folder suggested: the new name, or the older one where only that is there.
        let p = d.join("place"); std::fs::create_dir_all(&p).unwrap();
        assert_eq!(super::place_in(&p), p.join("PujaPlayer Libraries"), "nothing there yet");
        std::fs::create_dir_all(p.join("37 Player Libraries")).unwrap();
        assert_eq!(super::place_in(&p), p.join("37 Player Libraries"), "the older folder is there");
        std::fs::create_dir_all(p.join("PujaPlayer Libraries")).unwrap();
        assert_eq!(super::place_in(&p), p.join("PujaPlayer Libraries"), "both: the new one");
        assert!(!d.join(".README.txt.new").exists());
        let _ = std::fs::remove_dir_all(&d);
    }
    #[test]
    fn a_range_gets_a_piece_and_a_download_the_whole_file() {
        let big = 10 * SERVE_PIECE;
        assert_eq!(piece_of(None, 1000), Ok((0, 1000, false)), "a small file without a Range: whole, as a 200");
        assert_eq!(piece_of(None, big), Ok((0, big, false)), "a long one without a Range (a download, a drag out to Explorer): whole, as a 200");
        assert_eq!(piece_of(Some("bytes=0-"), big), Ok((0, SERVE_PIECE, true)));
        assert_eq!(piece_of(Some("bytes=100-199"), big), Ok((100, 200, true)));
        assert_eq!(piece_of(Some("bytes=-500"), big), Ok((big - 500, big, true)));
        assert_eq!(piece_of(Some("bytes=0-"), 0), Err(()));
        assert_eq!(piece_of(Some("bytes=999999999999-"), big), Err(()));
        assert_eq!(piece_of(None, 0), Ok((0, 0, false)));
    }
    #[test]
    fn an_append_that_came_twice_is_refused() {
        let d = std::env::temp_dir().join(format!("p37-at-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d); std::fs::create_dir_all(&d).unwrap();
        super::append_at(&d, "a.p37part", b"abc", Some(0)).unwrap();
        super::append_at(&d, "a.p37part", b"def", Some(3)).unwrap();
        let e = super::append_at(&d, "a.p37part", b"def", Some(3)).unwrap_err(); // the same piece again
        assert!(e.contains("the file is 6 bytes, not 3"), "{e}");
        assert_eq!(std::fs::read(d.join("a.p37part")).unwrap(), b"abcdef", "nothing written");
        super::append_at(&d, "a.p37part", b"g", None).unwrap(); // an older page: as before
        assert_eq!(std::fs::read(d.join("a.p37part")).unwrap(), b"abcdefg");
        assert!(super::size_is(&d.join("none.p37part"), Some(0)).is_ok(), "a file not there yet is 0 bytes");
        let _ = std::fs::remove_dir_all(&d);
    }
    #[test]
    fn leftovers_a_day_old_are_tidied() {
        let d = std::env::temp_dir().join(format!("p37-left-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d); std::fs::create_dir_all(d.join("music/A/B")).unwrap();
        for f in ["music/A/B/01 x.mp3.p37part", "music/A/B/01 x.mp3", "music/A/B/02 y.mp3.p37tmp-123456", "37 Player library.json"] { std::fs::write(d.join(f), b"12345").unwrap(); }
        let soon = std::time::SystemTime::now() + std::time::Duration::from_secs(3600);
        assert_eq!(super::tidy_leftovers(&d, soon), (0, 0), "less than a day old: kept (a write may be under way)");
        let later = std::time::SystemTime::now() + std::time::Duration::from_secs(super::LEFTOVER_AGE_SECS + 60);
        assert_eq!(super::tidy_leftovers(&d, later), (2, 10));
        assert!(d.join("music/A/B/01 x.mp3").is_file() && d.join("37 Player library.json").is_file(), "nothing else");
        assert!(!d.join("music/A/B/01 x.mp3.p37part").exists() && !d.join("music/A/B/02 y.mp3.p37tmp-123456").exists());
        let _ = std::fs::remove_dir_all(&d);
    }
    #[test]
    fn silence_made_to_length() {
        let w = super::silence_wav(17_350);
        assert_eq!(&w[0..4], b"RIFF"); assert_eq!(&w[8..16], b"WAVEfmt ");
        let n = u32::from_le_bytes([w[40], w[41], w[42], w[43]]) as usize;
        assert_eq!(n, 17_350 * 8, "8 kHz: 8 samples a millisecond");
        assert_eq!(w.len(), 44 + n);
        assert!(w[44..].iter().all(|&b| b == 128), "8-bit silence");
        assert_eq!(u32::from_le_bytes([w[24], w[25], w[26], w[27]]), 8000);
        assert_eq!(super::silence_asked("_silence", "30000"), Some(30_000));
        assert_eq!(super::silence_asked("_silence", "999999"), Some(super::SILENCE_MAX_MS), "at most two minutes");
        assert_eq!(super::silence_asked("_silence", "0"), None);
        assert_eq!(super::silence_asked("_silence", "x"), None);
        assert_eq!(super::silence_asked("lib-main", "30000"), None, "only its own name");
        assert_eq!(super::range_of(Some("bytes=44-"), 100), Ok((44, 100, true)));
        assert_eq!(super::range_of(None, 100), Ok((0, 100, false)));
        assert!(super::range_of(Some("bytes=200-"), 100).is_err());
    }
    #[test]
    fn bytes_by_either_route() {
        use tauri::ipc::InvokeBody;
        assert_eq!(super::body_bytes(&InvokeBody::Raw(vec![0, 7, 255])).unwrap(), (vec![0, 7, 255], false));
        assert_eq!(super::body_bytes(&InvokeBody::Json(serde_json::json!([0, 7, 255]))).unwrap(), (vec![0, 7, 255], true), "the slower route's list of numbers");
        assert_eq!(super::body_bytes(&InvokeBody::Json(serde_json::json!([]))).unwrap(), (vec![], true), "an empty piece");
        assert!(super::body_bytes(&InvokeBody::Json(serde_json::json!([1, 256]))).is_err(), "not a byte");
        assert!(super::body_bytes(&InvokeBody::Json(serde_json::json!([1, -1]))).is_err());
        assert!(super::body_bytes(&InvokeBody::Json(serde_json::json!({"0": 1}))).is_err(), "not a list");
    }
    #[test]
    fn write_times_add_up_and_start_again() {
        let mut w = super::WriteTimes::default();
        w.note(8 << 20, Some(1_500), 4_000);
        w.note(1 << 20, None, 9_000); // Windows and Linux don't say how long the body's read took
        assert_eq!(w, super::WriteTimes { count: 2, bytes: 9 << 20, read_count: 1, read_us: 1_500, read_us_max: 1_500, write_us: 13_000, write_us_max: 9_000 });
        super::WRITE_TIMES.lock().unwrap().note(10, Some(5), 7);
        let got = super::take_write_times().expect("one write");
        assert_eq!((got.count, got.bytes, got.read_us, got.write_us), (1, 10, 5, 7));
        assert_eq!(super::take_write_times(), None, "nothing since the last ask");
    }

    use super::*;
    #[test]
    fn an_opened_file_is_its_own_root_for_reading_only() {
        let d = tmp("opened");
        fs::write(d.join("Talk.mp3"), b"ID3\x03\0\0\0\0\0\0").unwrap();
        fs::write(d.join("Other.mp3"), b"x").unwrap();
        let r = Roots::default();
        let (id, name) = r.open_file(&d.join("Talk.mp3")).unwrap();
        assert_eq!(name, "Talk.mp3");
        assert!(id.starts_with("open-"));
        assert_eq!(r.open_file(&d.join("Talk.mp3")).unwrap().0, id); // the same file keeps its root
        let base = r.get_read(&id, "Talk.mp3").unwrap();
        assert_eq!(read(&base, "Talk.mp3", 0, Some(3)).unwrap(), b"ID3");
        assert!(r.get_read(&id, "Other.mp3").is_err()); // nothing else in its folder
        assert!(r.get_read(&id, "").is_err());
        assert!(r.get(&id).is_err()); // so no writing, listing or removing through it
        assert!(r.list().is_empty()); // and it isn't on the list, or saved
        assert!(r.open_file(&d).is_none()); // a folder isn't a file
        assert!(r.open_file(&d.join("gone.mp3")).is_none());
    }
    fn tmp(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("p37-files-test-{}-{}", name, std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }
    #[test]
    fn type_suffix_comes_off() {
        assert_eq!(strip_type_suffix("music/a/01 Talk.mp3/.p37type.webm"), "music/a/01 Talk.mp3");
        assert_eq!(strip_type_suffix("music/a/01 Talk.mp3"), "music/a/01 Talk.mp3");
        assert_eq!(strip_type_suffix("music/a/01 Talk.mp3/.p37type."), "music/a/01 Talk.mp3/.p37type.");
        assert_eq!(strip_type_suffix("music/a/01 Talk.mp3/.p37type.we/bm"), "music/a/01 Talk.mp3/.p37type.we/bm");
    }
    #[test]
    fn types_by_content() {
        let d = tmp("sniff");
        let put = |name: &str, bytes: &[u8]| { fs::write(d.join(name), bytes).unwrap(); d.join(name) };
        let webm = [0x1A, 0x45, 0xDF, 0xA3, 0x9F, 0x42, 0x86, 0x81, 0x01, 0, 0, 0];
        assert_eq!(mime_for_file(&put("talk.mp3", &webm), "music/a/talk.mp3"), "audio/webm"); // Standardize's WebM, named .mp3
        assert_eq!(mime_for_file(&put("talk.mka", &webm), "music/a/talk.mka"), "audio/x-matroska");
        assert_eq!(mime_for_file(&put("x.mp3", b"ID3\x03\0\0\0\0\0\0"), "x.mp3"), "audio/mpeg");
        assert_eq!(mime_for_file(&put("x.flac", b"ID3\x03\0\0\0\0\0\0"), "x.flac"), "audio/flac"); // an ID3 tag in front of FLAC
        assert_eq!(mime_for_file(&put("y.mp3", b"\0\0\0\x20ftypM4A "), "y.mp3"), "audio/mp4");
        assert_eq!(mime_for_file(&put("z.wav", b"RIFF\0\0\0\0WAVE"), "z.wav"), "audio/wav");
        assert_eq!(mime_for_file(&put("odd.mp3", b"not audio at all"), "odd.mp3"), "audio/mpeg"); // can't tell: the name decides
        assert_eq!(mime_for_file(&put("w.json", &webm), "w.json"), "application/json"); // only audio is looked at
        assert_eq!(mime_for_file(&d.join("gone.mp3"), "gone.mp3"), "audio/mpeg");
    }
    #[test]
    fn a_range_request_may_be_asked_about_first() {
        let r = preflight();
        assert_eq!(r.status(), tauri::http::StatusCode::NO_CONTENT);
        assert_eq!(r.headers().get("Access-Control-Allow-Origin").unwrap(), "*");
        assert!(r.headers().get("Access-Control-Allow-Headers").unwrap().to_str().unwrap().contains("Range"));
        assert!(r.headers().get("Access-Control-Allow-Methods").unwrap().to_str().unwrap().contains("GET"));
    }
    #[test]
    fn a_stretch_of_a_file_goes_on_the_end_of_another() {
        let d = tmp("range");
        fs::write(d.join("old.mp3"), b"OLDTAGaudio-bytes-here").unwrap();
        write(&d, "new.mp3.p37part", b"NEW-TAG:").unwrap();
        append_range(&d, "old.mp3", 6, 22, &d, "new.mp3.p37part").unwrap();
        assert_eq!(fs::read(d.join("new.mp3.p37part")).unwrap(), b"NEW-TAG:audio-bytes-here");
        // Into a folder that isn't there yet, and nothing at all.
        append_range(&d, "old.mp3", 0, 3, &d, "sub/x.bin").unwrap();
        append_range(&d, "old.mp3", 3, 3, &d, "sub/x.bin").unwrap();
        assert_eq!(fs::read(d.join("sub/x.bin")).unwrap(), b"OLD");
        assert!(append_range(&d, "old.mp3", 0, 99, &d, "y.bin").is_err(), "past the end: the file changed");
        assert!(append_range(&d, "old.mp3", 0, 3, &d, "old.mp3").is_err(), "not onto itself");
        assert!(append_range(&d, "../old.mp3", 0, 3, &d, "z.bin").is_err(), "not outside the root");
        let _ = fs::remove_dir_all(&d);
    }
    #[test]
    fn only_a_library_folder_may_go_to_the_trash() {
        let d = tmp("trash");
        let lib = d.join("Music/37 Player Libraries/Kadampa");
        fs::create_dir_all(lib.join("37 Player's own files/audio")).unwrap();
        assert!(!may_trash(&lib, None), "no marker: not a library's folder");
        fs::write(lib.join(MARKER), b"{}").unwrap();
        fs::write(lib.join("37 Player's own files/audio/a.m4a"), vec![0u8; 1000]).unwrap();
        assert!(may_trash(&lib, None));
        assert!(!may_trash(&lib, Some(&lib)), "never the home folder");
        assert!(!may_trash(&lib, Some(&lib.join("x"))), "never a folder holding the home folder");
        assert!(may_trash(&lib, Some(&d.join("home"))));
        assert_eq!(tree_size(&lib), (1002, 2));
        assert!(!may_trash(Path::new("/"), None));
    }
    #[test]
    fn paths_must_stay_inside() {
        for bad in ["..", "a/../../b", "/etc/passwd", "a//b", "./a", "a\\..\\b", "C:/x", "a:stream", "a/\0b"] {
            assert!(safe_rel(bad).is_err(), "{:?} should be refused", bad);
        }
        assert_eq!(safe_rel("Tharpa/Prayers/01 Liberating Prayer.mp3").unwrap(), PathBuf::from("Tharpa").join("Prayers").join("01 Liberating Prayer.mp3"));
        assert_eq!(safe_rel("37 Player's own files/audio/%0041bc.json").unwrap().components().count(), 3);
    }
    #[cfg(unix)]
    #[test]
    fn a_link_out_of_the_folder_is_refused() {
        let d = tmp("link"); let outside = tmp("outside");
        fs::write(outside.join("secret.txt"), b"no").unwrap();
        std::os::unix::fs::symlink(&outside, d.join("escape")).unwrap();
        assert!(resolve(&d, "escape/secret.txt").is_err());
        assert!(read(&d, "escape/secret.txt", 0, None).is_err());
        assert!(write(&d, "escape/new.txt", b"x").is_err());
        assert!(!outside.join("new.txt").exists());
    }
    #[test]
    fn folders_used_in_place_come_back_from_the_library_s_record() {
        let d = tmp("places");
        let talks = d.join("Talks"); fs::create_dir_all(&talks).unwrap();
        let rec = format!(r#"{{"key":"places","value":[{{"root":"in-main-ab12","label":{}}},{{"root":"in-other-cd34","label":{}}},{{"root":"in-main-gone","label":{}}}]}}"#,
            serde_json::to_string(&talks.to_string_lossy()).unwrap(), serde_json::to_string(&talks.to_string_lossy()).unwrap(), serde_json::to_string(&d.join("nope").to_string_lossy()).unwrap());
        write(&d, "Lib/37 Player's own files/state/places.json", rec.as_bytes()).unwrap();
        assert_eq!(places_to_restore(&d.join("Lib"), "main"), vec![("in-main-ab12".to_string(), talks.clone())]);
        assert!(places_to_restore(&d.join("Other"), "main").is_empty());
    }
    #[test]
    fn an_emptied_folder() {
        let d = tmp("empty");
        write(&d, "A/B/.DS_Store", b"x").unwrap(); fs::create_dir_all(d.join("A/C")).unwrap();
        assert!(only_empty(&d.join("A")));
        write(&d, "A/C/left.mp3", b"x").unwrap();
        assert!(!only_empty(&d.join("A")));
    }
    #[test]
    fn what_may_go_to_the_trash() {
        let d = tmp("trashtarget");
        write(&d, "Talks/A/01.mp3", b"x").unwrap();
        write(&d, "Talks/B/.DS_Store", b"x").unwrap(); fs::create_dir_all(d.join("Talks/B/C")).unwrap();
        write(&d, "Talks/notes.txt", b"x").unwrap();
        let t = d.join("Talks");
        // a file: yes; one not there: Ok(None); outside: refused
        assert_eq!(trash_target(&t, "A/01.mp3", None).unwrap(), Some(t.join("A/01.mp3")));
        assert_eq!(trash_target(&t, "A/02.mp3", None).unwrap(), None);
        assert!(trash_target(&t, "../x", None).is_err());
        // a folder with something of the person's in it: refused; one with only leftovers and empty folders: yes
        assert!(trash_target(&t, "A", None).is_err());
        assert_eq!(trash_target(&t, "B", None).unwrap(), Some(t.join("B")));
        // the folder itself only when it's empty
        assert!(trash_target(&t, "", None).is_err());
        fs::remove_dir_all(t.join("A")).unwrap(); fs::remove_file(t.join("notes.txt")).unwrap();
        assert_eq!(trash_target(&t, "", None).unwrap(), Some(t.clone()));
        // never the home folder, or one holding it
        assert!(trash_target(&t, "", Some(&t)).is_err());
        assert!(trash_target(&t, "B", Some(&t.join("B/C"))).is_err());
        // never a link
        #[cfg(unix)]
        { std::os::unix::fs::symlink(d.join("Talks/B"), t.join("L")).unwrap(); assert!(trash_target(&t, "L", None).is_err()); }
    }
    #[test]
    fn a_folder_follows_its_library_s_name() {
        let d = tmp("rename");
        fs::create_dir_all(d.join("My library")).unwrap();
        fs::create_dir_all(d.join("Prayers")).unwrap();
        assert_eq!(renamed_path(&d.join("My library"), "My library"), None);
        assert_eq!(renamed_path(&d.join("My library (2)"), "My library"), None);
        assert_eq!(renamed_path(&d.join("My library"), "Teachings"), Some(d.join("Teachings")));
        assert_eq!(renamed_path(&d.join("My library"), "Prayers"), Some(d.join("Prayers (2)")));
        assert_eq!(renamed_path(&d.join("My library"), "My Library"), Some(d.join("My Library")));
        assert_eq!(renamed_path(&d.join("My library"), "kr37's: 2.0"), Some(d.join("kr37's- 2.0")));
    }
    #[test]
    fn another_drive() {
        if cfg!(target_os = "windows") { return; }
        assert!(other_drive(Path::new("/Volumes/USB/Talks")));
        assert!(other_drive(Path::new("/media/me/USB")));
        assert!(!other_drive(Path::new("/Users/me/Music")));
        assert!(!other_drive(Path::new("/home/me/Music")));
    }
    #[test]
    fn library_folders_are_found_by_their_marker() {
        let d = tmp("find");
        write(&d, "Kadampa/37 Player library.json", br#"{"format":"37player-library","id":"abc_1","name":"Kadampa"}"#).unwrap();
        write(&d, "Main/37 Player library.json", br#"{"format":"37player-library","id":"main"}"#).unwrap();
        write(&d, "Other/37 Player library.json", br#"{"format":"something-else","id":"x"}"#).unwrap();
        write(&d, "Bad/37 Player library.json", br#"{"format":"37player-library","id":"../x"}"#).unwrap();
        write(&d, "Plain/a.mp3", b"x").unwrap();
        let f = find_libraries(&d);
        assert_eq!(f.iter().map(|x| (x.id.as_str(), x.name.as_str())).collect::<Vec<_>>(), vec![("abc_1", "Kadampa"), ("main", "")]);
        assert!(find_libraries(&d.join("nothing")).is_empty());
        assert!(f.iter().all(|x| x.writable && x.changed > 0));
    }
    #[cfg(unix)]
    #[test]
    fn of_two_copies_the_one_that_can_be_saved_in() {
        use std::os::unix::fs::PermissionsExt;
        let d = tmp("copies");
        let marker = br#"{"format":"37player-library","id":"rz1","name":"Rz restored library"}"#;
        write(&d, "Rz restored library/37 Player library.json", marker).unwrap();
        write(&d, "Rz restored library/37 Player's own files/state/root.json", b"{}").unwrap();
        write(&d, "Old copy/37 Player library.json", marker).unwrap();
        write(&d, "Old copy/state/root.json", b"{}").unwrap();
        // The old copy is read-only (and was changed later, which doesn't matter).
        std::thread::sleep(std::time::Duration::from_millis(20));
        write(&d, "Old copy/state/root.json", b"{ }").unwrap();
        for p in ["Old copy/state", "Old copy"] { fs::set_permissions(d.join(p), fs::Permissions::from_mode(0o555)).unwrap(); }
        let f = find_libraries(&d);
        assert_eq!(f.len(), 2);
        assert_eq!(f[0].path, d.join("Old copy").to_string_lossy());
        assert!(!f[0].writable && f[1].writable);
        let all: Vec<&Found> = f.iter().collect();
        assert_eq!(best_copy(&all).unwrap().path, d.join("Rz restored library").to_string_lossy());
        // Both writable: the newer.
        for p in ["Old copy/state", "Old copy"] { fs::set_permissions(d.join(p), fs::Permissions::from_mode(0o755)).unwrap(); }
        let f = find_libraries(&d);
        let all: Vec<&Found> = f.iter().collect();
        assert_eq!(best_copy(&all).unwrap().path, d.join("Old copy").to_string_lossy());
        // Renamed to its library's name? Not beside a copy that has it.
        assert!(name_held_by_copy(&d.join("Old copy"), "Rz restored library", "rz1"));
        assert!(!name_held_by_copy(&d.join("Old copy"), "Rz restored library", "other"));
        assert!(!name_held_by_copy(&d.join("Rz restored library"), "Rz restored library", "rz1"));
    }
    #[test]
    fn a_big_file_in_pieces() {
        let d = tmp("append");
        append(&d, "A/big.wav.p37part", b"0123").unwrap();
        append(&d, "A/big.wav.p37part", b"4567").unwrap();
        write(&d, "A/big.wav", b"old").unwrap();
        rename(&d, "A/big.wav.p37part", &d, "A/big.wav", true).unwrap();
        assert_eq!(read(&d, "A/big.wav", 0, None).unwrap(), b"01234567");
        assert_eq!(list(&d, "A").unwrap().len(), 1);
    }
    #[test]
    fn write_read_list_stat() {
        let d = tmp("rw");
        write(&d, "Tharpa/Prayers/01 Liberating Prayer.mp3", b"0123456789").unwrap();
        assert_eq!(read(&d, "Tharpa/Prayers/01 Liberating Prayer.mp3", 0, None).unwrap(), b"0123456789");
        assert_eq!(read(&d, "Tharpa/Prayers/01 Liberating Prayer.mp3", 3, Some(6)).unwrap(), b"345");
        assert_eq!(read(&d, "Tharpa/Prayers/01 Liberating Prayer.mp3", 8, Some(99)).unwrap(), b"89");
        write(&d, "Tharpa/Prayers/01 Liberating Prayer.mp3", b"new").unwrap();
        assert_eq!(read(&d, "Tharpa/Prayers/01 Liberating Prayer.mp3", 0, None).unwrap(), b"new");
        let l = list(&d, "Tharpa/Prayers").unwrap();
        assert_eq!(l.len(), 1, "no temporary files left: {:?}", l);
        assert_eq!((l[0].name.as_str(), l[0].kind, l[0].size), ("01 Liberating Prayer.mp3", "file", 3));
        assert_eq!(list(&d, "").unwrap()[0].kind, "directory");
        assert!(stat(&d, "nothing.mp3").unwrap().is_none());
        assert_eq!(stat(&d, "Tharpa").unwrap().unwrap().kind, "directory");
    }
    #[test]
    fn copy_rename_remove() {
        let d = tmp("mv"); let other = tmp("mv-other");
        write(&d, "A/B/x.mp3", b"x").unwrap();
        copy(&d, "A/B/x.mp3", &d, "A/C/y.mp3", false).unwrap();
        assert!(copy(&d, "A/B/x.mp3", &d, "A/C/y.mp3", false).is_err(), "a copy doesn't write over a file");
        rename(&d, "A/C/y.mp3", &d, "D/E/z.mp3", false).unwrap();
        assert_eq!(read(&d, "D/E/z.mp3", 0, None).unwrap(), b"x");
        assert!(stat(&d, "A/C/y.mp3").unwrap().is_none());
        rename(&d, "D/E/z.mp3", &other, "z.mp3", false).unwrap();
        assert_eq!(read(&other, "z.mp3", 0, None).unwrap(), b"x");
        assert!(remove(&d, "A", false).is_err(), "a folder with something in it");
        assert!(remove(&d, "A/C", false).unwrap(), "an empty folder");
        assert!(!remove(&d, "A/C", false).unwrap(), "already gone");
        assert!(remove(&d, "", true).is_err(), "never the folder itself");
        assert!(remove(&d, "A", true).unwrap());
        assert!(stat(&d, "A").unwrap().is_none());
    }
    #[test]
    fn a_change_of_capitals_only() {
        let d = tmp("case");
        write(&d, "tharpa/x.mp3", b"x").unwrap();
        rename(&d, "tharpa/x.mp3", &d, "tharpa/X.mp3", false).unwrap();
        assert_eq!(list(&d, "tharpa").unwrap().iter().map(|e| e.name.clone()).collect::<Vec<_>>(), vec!["X.mp3"]);
    }
    #[test]
    fn ranges() {
        assert_eq!(parse_range("bytes=0-99", 1000), Some((0, 100)));
        assert_eq!(parse_range("bytes=900-", 1000), Some((900, 1000)));
        assert_eq!(parse_range("bytes=-100", 1000), Some((900, 1000)));
        assert_eq!(parse_range("bytes=990-2000", 1000), Some((990, 1000)));
        assert_eq!(parse_range("bytes=1000-", 1000), None);
        assert_eq!(parse_range("bytes=5-2", 1000), None);
        assert_eq!(parse_range("items=0-1", 1000), None);
        assert_eq!(parse_range("bytes=0-", 0), None);
    }
    #[test]
    fn names_and_roots() {
        assert_eq!(folder_name("kr37's library"), "kr37's library");
        assert_eq!(folder_name("A/B: c?. "), "A-B- c-");
        assert_eq!(folder_name("   "), "Library");
        let d = tmp("roots");
        let r = Roots::load(d.join("roots.json"));
        r.set("lib1", d.join("one")).unwrap();
        assert!(r.set("a/b", d.clone()).is_err());
        let again = Roots::load(d.join("roots.json"));
        // iOS: an older app folder's path moves into this one.
        let home = d.join("Containers/Data/Application/NEW");
        let old = PathBuf::from("/private/var/mobile/Containers/Data/Application/OLD-1234/Documents/37 Player Libraries/My library");
        assert_eq!(rehome(&old, &home), Some(home.join("Documents/37 Player Libraries/My library")));
        assert_eq!(rehome(&d, &home), None, "a folder that's there stays");
        assert_eq!(rehome(Path::new("/Users/x/Music/lib"), &home), None, "not in an app folder");
        let (m, moved) = rehome_all(BTreeMap::from([("lib1".to_string(), old.clone())]), &home);
        assert!(moved && m["lib1"] == home.join("Documents/37 Player Libraries/My library"));
        assert_eq!(again.get("lib1").unwrap(), d.join("one"));
        again.forget("lib1").unwrap();
        assert!(Roots::load(d.join("roots.json")).get("lib1").is_err());
        // Android's libraries: the media folder beside the data folder.
        assert_eq!(media_home_of(Path::new("/storage/emulated/0/Android/data/com.player37.app/files/Documents")), Some(PathBuf::from("/storage/emulated/0/Android/media/com.player37.app")));
        assert_eq!(media_home_of(Path::new("/storage/emulated/0/Android/data/com.pujaplayer.app/files/Documents")), Some(PathBuf::from("/storage/emulated/0/Android/media/com.pujaplayer.app")));
        assert_eq!(media_home_of(Path::new("/data/user/0/x/files")), None);
        // Android's outbox: found like a root, never listed or saved.
        let r = Roots::load(d.join("roots.json"));
        r.set_temp("outbox", d.join("out"));
        r.set("lib2", d.join("two")).unwrap();
        assert_eq!(r.get("outbox").unwrap(), d.join("out"));
        assert!(!r.list().contains_key("outbox"), "not listed");
        assert!(Roots::load(d.join("roots.json")).get("outbox").is_err(), "not saved");
        assert_eq!(percent_decode("kr37%27s%20library%2F%E2%80%93"), "kr37's library/–");
    }
}
