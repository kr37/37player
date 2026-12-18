// Recordings over http://127.0.0.1 (shell 2.5.0; kr37's T470, 13 Nov
// 2026). On Linux the webview is WebKitGTK, whose player (GStreamer) takes
// audio only from http(s) and blob: addresses:
//  - from a blob: it played the wrong part of a recording (an ordinary CBR
//    MP3: the clock ran from 0 while the sound came from the middle, with
//    dropouts), reproduced with nothing of 37 Player's in the page;
//  - from p37lib:// (the files' own protocol, used for recordings over
//    32 MB) it refuses outright ("FormatError").
// From http://127.0.0.1 it plays correctly, seeking included. So on Linux
// the shell serves the libraries' files there too: the same roots and the
// same checks as p37lib (files.rs), with Range, sent straight from the disk.
// Only this computer can reach it (127.0.0.1), and only with the address's
// secret first part, new at every start, which the page gets from
// p37_shell_info: another program or web page on the computer can't read a
// library by guessing.
//
// On Android (the android branch) the page's file reads and writes come
// here too (p37_shell_info's `bytes_http`, not `files_http`: the page plays
// through the app's own player there). Tauri's own route is never used on
// Android (its web view can't hand a request's body to the app), so
// fs_read's and fs_write's bytes went as JSON lists of numbers: 571 MB of a
// recording took 388 s to write, and held the library's files meanwhile
// (kr37's Pixel 6a, 18 Dec 2026). Here a read is a GET (with Range) and a
// write a PUT, the bytes as they are: the same pieces, headers and checks
// as fs_write (files::write_piece). Only where the shell asks for it (the
// `put` given to serve_on); on Linux a PUT is refused as before.
use std::fs::File;
use std::hash::{BuildHasher, Hasher};
use std::io::{BufRead, BufReader, Read, Seek, SeekFrom, Write};
use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::time::Duration;

pub struct FileServer { pub base: String }

fn secret() -> String {
    let part = || std::collections::hash_map::RandomState::new().build_hasher().finish();
    format!("{:016x}{:016x}", part(), part())
}

pub struct Request { pub method: String, pub path: String, pub range: Option<String>, pub length: Option<u64>, pub append: bool, pub at: Option<u64> }

// The request line and the one header that matters.
pub fn read_request(r: &mut impl BufRead) -> Option<Request> {
    let mut line = String::new();
    r.read_line(&mut line).ok()?;
    let mut parts = line.split_whitespace();
    let (method, path) = (parts.next()?.to_string(), parts.next()?.to_string());
    let (mut range, mut length, mut append, mut at) = (None, None, false, None);
    for _ in 0..100 {
        let mut h = String::new();
        if r.read_line(&mut h).ok()? == 0 { break; }
        let h = h.trim_end();
        if h.is_empty() { break; }
        if let Some((k, v)) = h.split_once(':') {
            let v = v.trim();
            if k.eq_ignore_ascii_case("range") { range = Some(v.to_string()); }
            else if k.eq_ignore_ascii_case("content-length") { length = v.parse().ok(); }
            else if k.eq_ignore_ascii_case("p37-append") { append = v == "1"; }
            else if k.eq_ignore_ascii_case("p37-at") { at = v.parse().ok(); }
        }
    }
    Some(Request { method, path, range, length, append, at })
}

fn head(status: &str, extra: &[(&str, String)]) -> String {
    let mut s = format!("HTTP/1.1 {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Headers: Range, p37-append, p37-at, Content-Type\r\nAccess-Control-Expose-Headers: Content-Range, Content-Length, Accept-Ranges\r\n", status);
    for (k, v) in extra { s.push_str(&format!("{}: {}\r\n", k, v)); }
    s.push_str("\r\n");
    s
}

// One request, answered. find: the file for "<root>/<path>" (the same roots
// and checks as p37lib), or why not.
pub fn answer(req: &Request, token: &str, find: &dyn Fn(&str, &str) -> Result<PathBuf, String>, out: &mut impl Write) -> std::io::Result<()> {
    if req.method == "OPTIONS" { return out.write_all(head("204 No Content", &[("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS".into()), ("Content-Length", "0".into())]).as_bytes()); }
    let refuse = |out: &mut dyn Write, status: &str| out.write_all(head(status, &[("Content-Length", "0".into())]).as_bytes());
    if req.method != "GET" && req.method != "HEAD" { return refuse(out, "405 Method Not Allowed"); }
    let path = req.path.split('?').next().unwrap_or("");
    let Some(rest) = path.strip_prefix('/').and_then(|p| p.strip_prefix(token)).and_then(|p| p.strip_prefix('/')) else { return refuse(out, "403 Forbidden") };
    let rest = crate::files::percent_decode(rest);
    let Some((root, rel)) = rest.split_once('/') else { return refuse(out, "404 Not Found") };
    let (rel, gain) = crate::mp3gain::strip_gain_suffix(rel);
    let rel = crate::files::strip_type_suffix(rel);
    // Silence made to length (shell 2.7.4, files::silence_wav), as p37lib serves it.
    if let Some(ms) = crate::files::silence_asked(root, rel) {
        let all = crate::files::silence_wav(ms);
        let len = all.len() as u64;
        let Ok((start, end, partial)) = crate::files::range_of(req.range.as_deref(), len) else {
            return out.write_all(head("416 Range Not Satisfiable", &[("Content-Range", format!("bytes */{}", len)), ("Content-Length", "0".into())]).as_bytes());
        };
        let mut extra = vec![("Content-Type", "audio/wav".to_string()), ("Accept-Ranges", "bytes".to_string()), ("Content-Length", (end - start).to_string())];
        if partial { extra.push(("Content-Range", format!("bytes {}-{}/{}", start, end - 1, len))); }
        out.write_all(head(if partial { "206 Partial Content" } else { "200 OK" }, &extra).as_bytes())?;
        if req.method == "HEAD" { return Ok(()); }
        return out.write_all(&all[start as usize..end as usize]);
    }
    let Ok(full) = find(root, rel) else { return refuse(out, "404 Not Found") };
    let len = match std::fs::metadata(&full) { Ok(m) if m.is_file() => m.len(), _ => return refuse(out, "404 Not Found") };
    let (start, end, partial) = match req.range.as_deref() {
        Some(h) => match crate::files::parse_range(h, len) {
            Some((s, e)) => (s, e, true),
            None => return out.write_all(head("416 Range Not Satisfiable", &[("Content-Range", format!("bytes */{}", len)), ("Content-Length", "0".into())]).as_bytes()),
        },
        None => (0, len, false),
    };
    let mut extra = vec![("Content-Type", crate::files::mime_for_file(&full, rel).to_string()), ("Accept-Ranges", "bytes".to_string()), ("Content-Length", (end - start).to_string())];
    if partial { extra.push(("Content-Range", format!("bytes {}-{}/{}", start, end - 1, len))); }
    out.write_all(head(if partial { "206 Partial Content" } else { "200 OK" }, &extra).as_bytes())?;
    if req.method == "HEAD" { return Ok(()); }
    // Straight from the disk, a piece at a time: a long recording is never held whole.
    let mut f = File::open(&full)?;
    // An MP3 turned up or down as it's served ("/.p37gain.<n>.mp3", shell 2.8.0, mp3gain.rs).
    if gain != 0 { return crate::mp3gain::serve(&mut f, len, start, end, gain, &mut |b| out.write_all(b)); }
    f.seek(SeekFrom::Start(start))?;
    let mut left = end - start;
    let mut buf = vec![0u8; 64 * 1024];
    while left > 0 {
        let want = left.min(buf.len() as u64) as usize;
        let n = f.read(&mut buf[..want])?;
        if n == 0 { break; }
        out.write_all(&buf[..n])?;
        left -= n as u64;
    }
    Ok(())
}

// The largest piece a PUT may bring (the page's are at most 8 MB).
const PUT_MAX: u64 = 64 << 20;
type PutFn = dyn Fn(&str, &str, &[u8], bool, Option<u64>) -> Result<(), String>;
// A write (Android): "<token>/<root>/<path>", the bytes as the body. 204 when
// written; otherwise the reason, as text, for the page's error.
pub fn answer_put(req: &Request, token: &str, body: &[u8], put: &PutFn, out: &mut impl Write) -> std::io::Result<()> {
    let say = |out: &mut dyn Write, status: &str, why: &str| out.write_all(&[head(status, &[("Content-Type", "text/plain; charset=utf-8".into()), ("Content-Length", why.len().to_string())]).as_bytes(), why.as_bytes()].concat());
    let path = req.path.split('?').next().unwrap_or("");
    let Some(rest) = path.strip_prefix('/').and_then(|p| p.strip_prefix(token)).and_then(|p| p.strip_prefix('/')) else { return say(out, "403 Forbidden", "") };
    let rest = crate::files::percent_decode(rest);
    let Some((root, rel)) = rest.split_once('/') else { return say(out, "404 Not Found", "no path") };
    match put(root, rel, body, req.append, req.at) {
        Ok(()) => out.write_all(head("204 No Content", &[("Content-Length", "0".into())]).as_bytes()),
        Err(e) => say(out, "500 Internal Server Error", &e),
    }
}

fn handle(stream: TcpStream, token: &str, find: &dyn Fn(&str, &str) -> Result<PathBuf, String>, put: Option<&PutFn>) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(10)));
    let Ok(read_half) = stream.try_clone() else { return };
    let mut reader = BufReader::new(read_half);
    let Some(req) = read_request(&mut reader) else { return };
    let mut out = stream;
    match (req.method.as_str(), put) {
        ("OPTIONS", Some(_)) => { let _ = out.write_all(head("204 No Content", &[("Access-Control-Allow-Methods", "GET, HEAD, PUT, OPTIONS".into()), ("Content-Length", "0".into())]).as_bytes()); }
        ("PUT", Some(put)) => {
            let n = req.length.unwrap_or(0);
            if n > PUT_MAX { let _ = out.write_all(head("413 Payload Too Large", &[("Content-Length", "0".into())]).as_bytes()); return; }
            let mut body = vec![0u8; n as usize];
            if reader.read_exact(&mut body).is_err() { return; } // (cut off: nothing written)
            let _ = answer_put(&req, token, &body, put, &mut out);
        }
        _ => { let _ = answer(&req, token, find, &mut out); } // (the player closing early, at a seek, is not an error)
    }
    let _ = out.flush();
}

const ACCEPT_BACKOFF: Duration = Duration::from_millis(200);
// No time limit on writing (the audit's fix 19 proposed 30 s): the one
// connection that waits in write_all is a paused player's, its buffer full,
// and a limit would close it under the pause, leaving the resume to a
// reconnect (shell 2.7.9). A player that goes away closes its connection,
// and the write ends at once.
type Find = std::sync::Arc<dyn Fn(&str, &str) -> Result<PathBuf, String> + Send + Sync>;
type Put = std::sync::Arc<dyn Fn(&str, &str, &[u8], bool, Option<u64>) -> Result<(), String> + Send + Sync>;
// Answers on a listener until the app ends; each request on its own thread
// (the player keeps one open while it plays, and opens another to seek).
pub fn serve_on(listener: TcpListener, token: String, find: Find, put: Option<Put>) {
    std::thread::spawn(move || {
        for stream in listener.incoming() {
            // An error here (out of file handles, say) comes back at once on
            // every try: a short wait, not a loop at full speed (shell 2.7.9,
            // desktop/AUDIT-boundaries.md 1.6).
            let Ok(stream) = stream else { std::thread::sleep(ACCEPT_BACKOFF); continue };
            let (find, token, put) = (find.clone(), token.clone(), put.clone());
            std::thread::spawn(move || handle(stream, &token, &*find, put.as_deref().map(|p| p as &PutFn)));
        }
    });
}
// Starts it; None if this computer won't give a port (the page then plays,
// or reads and writes, as before). `writes`: PUTs taken (Android).
pub fn start(app: &tauri::AppHandle, writes: bool) -> Option<FileServer> {
    let listener = TcpListener::bind("127.0.0.1:0").ok()?;
    let port = listener.local_addr().ok()?.port();
    let token = secret();
    let base = format!("http://127.0.0.1:{}/{}", port, token);
    let app = app.clone();
    let app2 = app.clone();
    let put: Option<Put> = writes.then(|| std::sync::Arc::new(move |root: &str, rel: &str, bytes: &[u8], adding: bool, at: Option<u64>| crate::files::write_piece(&app2, root, rel, bytes, adding, at)) as Put);
    serve_on(listener, token, std::sync::Arc::new(move |root: &str, rel: &str| crate::files::file_for(&app, root, rel)), put);
    Some(FileServer { base })
}

#[cfg(test)]
mod tests {
    use super::*;
    fn ask(method: &str, path: &str, range: Option<&str>, dir: &std::path::Path) -> (String, Vec<u8>) {
        let req = Request { method: method.into(), path: path.into(), range: range.map(|r| r.to_string()), length: None, append: false, at: None };
        let d = dir.to_path_buf();
        let mut out = vec![];
        answer(&req, "s3cret", &move |root, rel| if root == "lib-a" { crate::files::resolve(&d, rel) } else { Err("no such root".into()) }, &mut out).unwrap();
        let cut = out.windows(4).position(|w| w == b"\r\n\r\n").unwrap();
        (String::from_utf8_lossy(&out[..cut]).into_owned(), out[cut + 4..].to_vec())
    }
    #[test]
    fn serves_a_recording_whole_and_in_part_only_with_the_secret() {
        let d = std::env::temp_dir().join(format!("p37-fileserver-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(d.join("music/An album")).unwrap();
        let bytes: Vec<u8> = (0..200_000u32).map(|i| (i % 251) as u8).collect();
        std::fs::write(d.join("music/An album/01 A track.mp3"), &bytes).unwrap();
        let p = "/s3cret/lib-a/music/An%20album/01%20A%20track.mp3";
        let (h, b) = ask("GET", p, None, &d);
        assert!(h.starts_with("HTTP/1.1 200") && h.contains("Content-Type: audio/mpeg") && h.contains("Accept-Ranges: bytes") && h.contains("Content-Length: 200000"), "{}", h);
        assert_eq!(b, bytes);
        // A part, an open-ended part (all of the rest: never cut short), the end.
        let (h, b) = ask("GET", p, Some("bytes=100-199"), &d);
        assert!(h.starts_with("HTTP/1.1 206") && h.contains("Content-Range: bytes 100-199/200000"), "{}", h);
        assert_eq!(b, bytes[100..200]);
        let (h, b) = ask("GET", p, Some("bytes=150000-"), &d);
        assert!(h.contains("Content-Range: bytes 150000-199999/200000"), "{}", h);
        assert_eq!(b, bytes[150000..]);
        let (h, b) = ask("HEAD", p, None, &d);
        assert!(h.starts_with("HTTP/1.1 200") && b.is_empty());
        assert!(ask("GET", p, Some("bytes=200000-"), &d).0.starts_with("HTTP/1.1 416"));
        // Not without the secret, not another root, not outside the library, not by writing.
        assert!(ask("GET", "/wrong/lib-a/music/An%20album/01%20A%20track.mp3", None, &d).0.starts_with("HTTP/1.1 403"));
        assert!(ask("GET", "/lib-a/music/An%20album/01%20A%20track.mp3", None, &d).0.starts_with("HTTP/1.1 403"));
        assert!(ask("GET", "/s3cret/lib-b/music/x.mp3", None, &d).0.starts_with("HTTP/1.1 404"));
        assert!(ask("GET", "/s3cret/lib-a/../../etc/passwd", None, &d).0.starts_with("HTTP/1.1 404"));
        assert!(ask("PUT", p, None, &d).0.starts_with("HTTP/1.1 405"));
        assert!(ask("OPTIONS", p, None, &d).0.starts_with("HTTP/1.1 204"));
        let _ = std::fs::remove_dir_all(&d);
    }
    #[test]
    fn serves_an_mp3_turned() {
        let d = std::env::temp_dir().join(format!("p37-fileserver-gain-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(d.join("music")).unwrap();
        let s = crate::mp3gain::tests::stream(2000, false, true, 3000, true);
        std::fs::write(d.join("music/01 Quiet.mp3"), &s).unwrap();
        let len = s.len() as u64;
        let whole = crate::mp3gain::serve_vec(&mut std::io::Cursor::new(s.clone()), len, 0, len, 4).unwrap();
        assert_ne!(whole, s);
        let p = "/s3cret/lib-a/music/01%20Quiet.mp3/.p37gain.4.mp3";
        let (h, b) = ask("GET", p, None, &d);
        assert!(h.starts_with("HTTP/1.1 200") && h.contains("Content-Type: audio/mpeg") && h.contains(&format!("Content-Length: {}", len)), "{}", h);
        assert_eq!(b, whole);
        let (h, b) = ask("GET", p, Some("bytes=100000-300000"), &d);
        assert!(h.contains(&format!("Content-Range: bytes 100000-300000/{}", len)), "{}", h);
        assert_eq!(b, whole[100_000..300_001]);
        let (_, b) = ask("GET", "/s3cret/lib-a/music/01%20Quiet.mp3/.p37type.mp3/.p37gain.4.mp3", Some("bytes=5-"), &d);
        assert_eq!(b, whole[5..]);
        // Without the tail, as it is.
        assert_eq!(ask("GET", "/s3cret/lib-a/music/01%20Quiet.mp3", None, &d).1, s);
        let _ = std::fs::remove_dir_all(&d);
    }
    #[test]
    fn serves_silence_made_to_length() {
        let d = std::env::temp_dir();
        let (h, b) = ask("GET", "/s3cret/_silence/2500", None, &d);
        assert!(h.starts_with("HTTP/1.1 200") && h.contains("Content-Type: audio/wav") && h.contains(&format!("Content-Length: {}", 44 + 20_000)), "{}", h);
        assert_eq!(b, crate::files::silence_wav(2500));
        let (h, b) = ask("GET", "/s3cret/_silence/2500", Some("bytes=44-"), &d);
        assert!(h.starts_with("HTTP/1.1 206") && h.contains("Content-Range: bytes 44-20043/20044"), "{}", h);
        assert!(b.len() == 20_000 && b.iter().all(|&x| x == 128));
        assert!(ask("GET", "/wrong/_silence/2500", None, &d).0.starts_with("HTTP/1.1 403"), "the secret still");
    }
    // By hand, against a real WebKitGTK window: P37_FS_DIR=<folder> cargo test --lib fileserver -- --ignored
    // serves that folder as root "lib-a" at http://127.0.0.1:8897/s3cret/lib-a/… for two minutes.
    #[test]
    #[ignore]
    fn by_hand() {
        let d = PathBuf::from(std::env::var("P37_FS_DIR").unwrap());
        serve_on(TcpListener::bind("127.0.0.1:8897").unwrap(), "s3cret".into(), std::sync::Arc::new(move |root: &str, rel: &str| if root == "lib-a" { crate::files::resolve(&d, rel) } else { Err("no".into()) }), None);
        std::thread::sleep(Duration::from_secs(120));
    }
    // Android's writes: a PUT over a real connection, written by the `put`
    // given (here into a folder, with files::append_at's check of the size).
    fn send(port: u16, raw: &[u8]) -> String {
        let mut c = TcpStream::connect(("127.0.0.1", port)).unwrap();
        c.write_all(raw).unwrap();
        let mut out = String::new(); let _ = c.read_to_string(&mut out); out
    }
    fn put_req(path: &str, extra: &str, body: &[u8]) -> Vec<u8> {
        [format!("PUT {} HTTP/1.1\r\nHost: x\r\nContent-Length: {}\r\n{}\r\n", path, body.len(), extra).as_bytes(), body].concat()
    }
    #[test]
    fn takes_a_write_only_with_the_secret_and_only_where_asked() {
        let d = std::env::temp_dir().join(format!("p37-fileserver-put-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        let (d1, d2) = (d.clone(), d.clone());
        let find: Find = std::sync::Arc::new(move |root: &str, rel: &str| if root == "lib-a" { crate::files::resolve(&d1, rel) } else { Err("no such root".into()) });
        let put: Put = std::sync::Arc::new(move |root: &str, rel: &str, b: &[u8], adding: bool, at: Option<u64>| {
            if root != "lib-a" { return Err("no such root".into()); }
            if adding { crate::files::append_at(&d2, rel, b, at) } else { crate::files::write(&d2, rel, b) }
        });
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = l.local_addr().unwrap().port();
        serve_on(l, "s3cret".into(), find.clone(), Some(put));
        let pre = send(port, b"OPTIONS /s3cret/lib-a/x HTTP/1.1\r\nHost: x\r\n\r\n");
        assert!(pre.starts_with("HTTP/1.1 204") && pre.contains("PUT") && pre.contains("p37-at"), "{}", pre);
        assert!(send(port, &put_req("/s3cret/lib-a/a%20b/c.wav", "", b"hello ")).starts_with("HTTP/1.1 204"));
        assert!(send(port, &put_req("/s3cret/lib-a/a%20b/c.wav", "p37-append: 1\r\np37-at: 6\r\n", b"world")).starts_with("HTTP/1.1 204"));
        assert_eq!(std::fs::read(d.join("a b/c.wav")).unwrap(), b"hello world");
        // A piece meant for another size isn't added (the page sends it again from the start).
        let wrong = send(port, &put_req("/s3cret/lib-a/a%20b/c.wav", "p37-append: 1\r\np37-at: 6\r\n", b"again"));
        assert!(wrong.starts_with("HTTP/1.1 500"), "{}", wrong);
        assert_eq!(std::fs::read(d.join("a b/c.wav")).unwrap(), b"hello world");
        assert!(send(port, &put_req("/wrong/lib-a/z.wav", "", b"x")).starts_with("HTTP/1.1 403"));
        assert!(send(port, &put_req("/s3cret/lib-b/z.wav", "", b"x")).starts_with("HTTP/1.1 500"));
        assert!(!d.join("z.wav").exists());
        // And read back by GET, as the page reads on Android.
        let got = send(port, b"GET /s3cret/lib-a/a%20b/c.wav HTTP/1.1\r\nHost: x\r\nRange: bytes=6-10\r\n\r\n");
        assert!(got.starts_with("HTTP/1.1 206") && got.ends_with("world"), "{}", got);
        // Without `put` (Linux), as before: refused.
        let l2 = TcpListener::bind("127.0.0.1:0").unwrap();
        let port2 = l2.local_addr().unwrap().port();
        serve_on(l2, "s3cret".into(), find, None);
        assert!(send(port2, &put_req("/s3cret/lib-a/y.wav", "", b"x")).starts_with("HTTP/1.1 405"));
        assert!(!d.join("y.wav").exists());
        let _ = std::fs::remove_dir_all(&d);
    }
    #[test]
    fn reads_the_request_and_its_range() {
        let raw = b"GET /s/lib-a/x.mp3 HTTP/1.1\r\nHost: 127.0.0.1:5\r\nrange: bytes=5-\r\n\r\n";
        let r = read_request(&mut BufReader::new(&raw[..])).unwrap();
        assert_eq!((r.method.as_str(), r.path.as_str(), r.range.as_deref()), ("GET", "/s/lib-a/x.mp3", Some("bytes=5-")));
        assert!(secret() != secret() && secret().len() == 32);
    }
}
