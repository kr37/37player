// An offering read from Google Drive with a key of the apps' own (shell
// 2.12.0; desktop/PLAN-sharing.md on dev, "The apps: the shell reads, and
// opens links"). An offering is a playlist or folder of someone's Drive
// library under a link; its files are shared "Anyone with the link", and a
// taker reads them with an API key and nobody signed in. A browser's page
// does that itself with the website's key, which Google limits to
// 37player.com's addresses and so refuses from the apps' page
// (tauri://localhost). Here the shell asks instead, with a key limited to
// the Drive API only:
//  - never in the page or the repository: it comes into a build from the
//    environment (GOOGLE_DRIVE_APPS_KEY: a GitHub secret for the builds
//    there, kr37's shell for the ones made at a desk; TAURI_P37_DRIVE_KEY for
//    the iOS build, whose step inside Xcode passes on only TAURI_… settings).
//    A build without it says so (`offering` false in p37_shell_info) and the
//    page offers the browser, as before.
//  - one command, p37_offering_read, for an offering's own file, a
//    waveform, the first and last 64 KB of a recording (all small, handed to
//    the page), and a recording's pieces, which go straight onto the end of
//    a file in the library's folder and never through the page.
//  - what a page can't see, it can: the whole size from Content-Range, and
//    Google's "Sorry... your computer or network may be sending automated
//    queries" refusal (HTTP 403 with a web page, not the API's JSON; a page
//    sees only "Failed to fetch"), answered as `held`, so the page says what
//    it says in a browser once it has worked that out (the page's 2.11.043).
// Nothing is ever sent: every request is a GET. Each has an end: 30 s to
// connect, 30 s to the answer's headers, 60 s with nothing more arriving,
// half an hour in all. The key and the file's ID (the ID is the offering's
// link) are kept out of every error handed back, since the page logs those.
use std::io::{Read, Write};
use std::path::Path;
use std::time::Duration;
use base64::Engine;

const KEY: Option<&str> = match option_env!("GOOGLE_DRIVE_APPS_KEY") { Some(k) => Some(k), None => option_env!("TAURI_P37_DRIVE_KEY") };
pub fn key() -> Option<&'static str> { KEY.map(str::trim).filter(|k| !k.is_empty()) }
pub const GOOGLE: &str = "https://www.googleapis.com";
// What's handed to the page whole is small (an offering's file is a few
// hundred KB); anything bigger belongs on the disk.
pub const TO_PAGE_MAX: u64 = 8 << 20;
// Of a refusal's body, enough for the page to read Google's reason.
const REFUSAL_MAX: u64 = 4096;

#[derive(serde::Serialize, Debug, Default, PartialEq)]
pub struct Answer {
    pub status: u16,
    // Google holding back downloads by nobody signed in from this network.
    pub held: bool,
    // The whole file's size, when the answer says (Content-Range).
    pub total: Option<u64>,
    // How many bytes came: written to the file, or in `body`.
    pub bytes: u64,
    // For the page: the bytes, base64 (not when they went to a file).
    pub body: Option<String>,
    pub kind: Option<String>,
}

pub struct Ask<'a> { pub file: &'a str, pub details: bool, pub start: Option<u64>, pub end: Option<u64> }

// A Drive file's ID, as the page's own check has it: nothing that could
// change the address asked.
pub fn file_id_ok(id: &str) -> bool { (5..=200).contains(&id.len()) && id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-') }

fn scrub(s: String, key: &str, file: &str) -> String { s.replace(key, "…").replace(file, "…") }

// `end` is one past the last byte wanted, as fs_read's is.
pub fn range_header(start: Option<u64>, end: Option<u64>) -> Option<String> {
    match (start, end) {
        (None, None) => None,
        (s, Some(e)) => Some(format!("bytes={}-{}", s.unwrap_or(0), e.saturating_sub(1))),
        (Some(s), None) => Some(format!("bytes={}-", s)),
    }
}

fn total_of(content_range: Option<&str>) -> Option<u64> { content_range?.rsplit('/').next()?.trim().parse().ok() }

// One request. `into`: the file the bytes go onto the end of, which must be
// `at` bytes long before (files::size_is: a piece can't land twice); looked
// at before anything is asked of Google. Without `into`, the bytes are
// handed back for the page.
pub fn read(base: &str, key: &str, ask: &Ask, into: Option<(&Path, &str, Option<u64>)>) -> Result<Answer, String> {
    if !file_id_ok(ask.file) { return Err("not a Drive file's ID".into()); }
    let dest = match into {
        Some((root, rel, at)) => {
            if rel.is_empty() { return Err("no file name".into()); }
            let p = crate::files::resolve(root, rel)?;
            crate::files::size_is(&p, at)?;
            if let Some(dir) = p.parent() { std::fs::create_dir_all(dir).map_err(|e| e.to_string())?; }
            Some(crate::files::resolve(root, rel)?) // the folders just made are still inside
        }
        None => None,
    };
    let url = format!("{}/drive/v3/files/{}?{}&key={}", base, ask.file, if ask.details { "fields=id" } else { "alt=media" }, crate::oauth::percent_encode(key));
    let agent: ureq::Agent = ureq::Agent::config_builder()
        .timeout_connect(Some(Duration::from_secs(30)))
        .timeout_recv_response(Some(Duration::from_secs(30)))
        .timeout_per_read(Some(Duration::from_secs(60)))
        .timeout_global(Some(Duration::from_secs(1800)))
        .http_status_as_error(false)
        .user_agent("PujaPlayer")
        .build().into();
    let clean = |e: String| scrub(e, key, ask.file);
    let mut req = agent.get(&url);
    if !ask.details { if let Some(r) = range_header(ask.start, ask.end) { req = req.header("Range", &r); } }
    let mut res = req.call().map_err(|e| clean(e.to_string()))?;
    let status = res.status().as_u16();
    let head = |k: &str| res.headers().get(k).and_then(|v| v.to_str().ok()).map(str::to_string);
    let (kind, total) = (head("content-type"), total_of(head("content-range").as_deref()));
    let mut out = Answer { status, total, kind: kind.clone(), ..Default::default() };
    if !(200..300).contains(&status) {
        // A refusal: its first words, for the page to read Google's reason.
        // Google's own web page in place of the API's JSON is its hold on
        // downloads by nobody signed in.
        let mut b = Vec::new();
        let _ = res.body_mut().as_reader().take(REFUSAL_MAX).read_to_end(&mut b);
        out.held = status == 403 && kind.as_deref().is_some_and(|k| k.to_ascii_lowercase().starts_with("text/html"));
        out.bytes = b.len() as u64;
        out.body = Some(base64::engine::general_purpose::STANDARD.encode(scrub(String::from_utf8_lossy(&b).into_owned(), key, ask.file)));
        return Ok(out);
    }
    let mut reader = res.body_mut().as_reader();
    match dest {
        Some(p) => {
            let mut f = std::fs::OpenOptions::new().create(true).append(true).open(&p).map_err(|e| e.to_string())?;
            let mut buf = vec![0u8; 256 << 10];
            loop {
                // (What came before a failure stays on the file: the page
                // looks at its size and carries on from there.)
                let n = reader.read(&mut buf).map_err(|e| clean(e.to_string()))?;
                if n == 0 { break; }
                f.write_all(&buf[..n]).map_err(|e| e.to_string())?;
                out.bytes += n as u64;
            }
        }
        None => {
            let mut b = Vec::new();
            reader.take(TO_PAGE_MAX + 1).read_to_end(&mut b).map_err(|e| clean(e.to_string()))?;
            if b.len() as u64 > TO_PAGE_MAX { return Err("too big to hand to the page".into()); }
            out.bytes = b.len() as u64;
            out.body = Some(base64::engine::general_purpose::STANDARD.encode(&b));
        }
    }
    Ok(out)
}

// file: the Drive file's ID. details: only whether Google's API answers for
// it (the page's way of telling a hold from a network that didn't answer).
// start, end: a stretch of it. root, path, at: onto the end of that file in
// a folder on the list, which is `at` bytes long.
#[tauri::command]
pub async fn p37_offering_read(app: tauri::AppHandle, file: String, details: Option<bool>, start: Option<u64>, end: Option<u64>, root: Option<String>, path: Option<String>, at: Option<u64>) -> Result<Answer, String> {
    use tauri::Manager;
    let Some(key) = key() else { return Err("this build can't read offerings".into()) };
    crate::blocking(move || {
        let ask = Ask { file: &file, details: details.unwrap_or(false), start, end };
        match (root, path) {
            (Some(root), Some(path)) => {
                let base = app.state::<crate::files::Roots>().get(&root)?;
                read(GOOGLE, key, &ask, Some((&base, &path, at)))
            }
            (None, None) => read(GOOGLE, key, &ask, None),
            _ => Err("a root and a path, or neither".into()),
        }
    }).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::net::TcpListener;
    use std::sync::{Arc, Mutex};

    // A stand-in for Google: answers each request with what `answer` makes of
    // its first line and Range, and keeps what was asked.
    struct Fake { base: String, asked: Arc<Mutex<Vec<String>>> }
    fn fake(answer: impl Fn(&str, Option<&str>) -> (u16, Vec<(&'static str, String)>, Vec<u8>) + Send + 'static) -> Fake {
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let base = format!("http://127.0.0.1:{}", l.local_addr().unwrap().port());
        let asked = Arc::new(Mutex::new(Vec::new()));
        let asked2 = asked.clone();
        std::thread::spawn(move || for s in l.incoming() {
            let Ok(mut s) = s else { continue };
            let mut buf = [0u8; 8192];
            let n = s.read(&mut buf).unwrap_or(0);
            let req = String::from_utf8_lossy(&buf[..n]).into_owned();
            let line = req.lines().next().unwrap_or("").to_string();
            let range = req.lines().find_map(|l| l.strip_prefix("Range: ").or_else(|| l.strip_prefix("range: "))).map(str::to_string);
            asked2.lock().unwrap().push(format!("{} [{}]", line, range.clone().unwrap_or_default()));
            let (status, headers, body) = answer(&line, range.as_deref());
            let mut head = format!("HTTP/1.1 {} X\r\nContent-Length: {}\r\nConnection: close\r\n", status, body.len());
            for (k, v) in headers { head.push_str(&format!("{}: {}\r\n", k, v)); }
            head.push_str("\r\n");
            let _ = s.write_all(head.as_bytes());
            let _ = s.write_all(&body);
        });
        Fake { base, asked }
    }
    fn tmpdir(name: &str) -> std::path::PathBuf {
        let d = std::env::temp_dir().join(format!("p37-offering-{}-{}", name, std::process::id()));
        let _ = std::fs::remove_dir_all(&d); std::fs::create_dir_all(&d).unwrap(); d
    }
    fn body_of(a: &Answer) -> Vec<u8> { base64::engine::general_purpose::STANDARD.decode(a.body.as_deref().unwrap()).unwrap() }
    const FILE: &str = "1AbC_dEf-0123456789";
    fn ask(start: Option<u64>, end: Option<u64>) -> Ask<'static> { Ask { file: FILE, details: false, start, end } }
    // The whole "file" is 0..=255, ten times over.
    fn whole() -> Vec<u8> { (0..2560u32).map(|i| (i % 256) as u8).collect() }
    fn ranged(_line: &str, range: Option<&str>) -> (u16, Vec<(&'static str, String)>, Vec<u8>) {
        let all = whole();
        match range.and_then(|r| crate::files::parse_range(r, all.len() as u64)) {
            Some((s, e)) => (206, vec![("Content-Type", "audio/mpeg".into()), ("Content-Range", format!("bytes {}-{}/{}", s, e - 1, all.len()))], all[s as usize..e as usize].to_vec()),
            None if range.is_some() => (416, vec![], vec![]),
            None => (200, vec![("Content-Type", "application/json".into())], b"{\"p37\":\"offering\"}".to_vec()),
        }
    }

    #[test]
    fn ranges() {
        assert_eq!(range_header(None, None), None);
        assert_eq!(range_header(Some(0), Some(65536)).as_deref(), Some("bytes=0-65535"));
        assert_eq!(range_header(Some(100), None).as_deref(), Some("bytes=100-"));
        assert_eq!(range_header(None, Some(10)).as_deref(), Some("bytes=0-9"));
        assert_eq!(total_of(Some("bytes 0-9/2560")), Some(2560));
        assert_eq!(total_of(Some("bytes 0-9/*")), None);
        assert_eq!(total_of(None), None);
    }
    #[test]
    fn only_a_drive_id_is_asked_for() {
        assert!(file_id_ok(FILE));
        for bad in ["", "abc", "a/../b12345", "abcde?key=x", "abcde&x=1", "abc def"] { assert!(!file_id_ok(bad), "{bad}"); }
        let f = fake(ranged);
        assert!(read(&f.base, "KEY", &Ask { file: "../../etc/passwd", details: false, start: None, end: None }, None).is_err());
        assert!(f.asked.lock().unwrap().is_empty());
    }
    #[test]
    fn its_own_file_for_the_page_with_the_key() {
        let f = fake(ranged);
        let a = read(&f.base, "K E+Y", &ask(None, None), None).unwrap();
        assert_eq!((a.status, a.held, a.total, a.bytes), (200, false, None, 18));
        assert_eq!(body_of(&a), b"{\"p37\":\"offering\"}");
        assert_eq!(a.kind.as_deref(), Some("application/json"));
        let asked = f.asked.lock().unwrap();
        assert_eq!(asked[0], format!("GET /drive/v3/files/{FILE}?alt=media&key=K%20E%2BY HTTP/1.1 []"));
    }
    #[test]
    fn a_stretch_for_the_page_with_its_whole_size() {
        let f = fake(ranged);
        let a = read(&f.base, "KEY", &ask(Some(2560 - 64), Some(2560)), None).unwrap();
        assert_eq!((a.status, a.total, a.bytes), (206, Some(2560), 64));
        assert_eq!(body_of(&a), whole()[2560 - 64..]);
    }
    #[test]
    fn pieces_go_onto_the_end_of_a_file() {
        let (f, d) = (fake(ranged), tmpdir("pieces"));
        let rel = "37 Player's own files/receiving/t1.1.part";
        let a = read(&f.base, "KEY", &ask(Some(0), Some(1000)), Some((&d, rel, Some(0)))).unwrap();
        assert_eq!((a.status, a.total, a.bytes, a.body.is_none()), (206, Some(2560), 1000, true));
        // The same piece again (a call that came twice): refused before anything is asked.
        let before = f.asked.lock().unwrap().len();
        let e = read(&f.base, "KEY", &ask(Some(0), Some(1000)), Some((&d, rel, Some(0)))).unwrap_err();
        assert!(e.contains("a piece is missing or came twice"), "{e}");
        assert_eq!(f.asked.lock().unwrap().len(), before);
        let a = read(&f.base, "KEY", &ask(Some(1000), Some(4000)), Some((&d, rel, Some(1000)))).unwrap();
        assert_eq!((a.status, a.bytes), (206, 1560));
        assert_eq!(std::fs::read(d.join(rel)).unwrap(), whole());
        // Past the end: Google's 416, and the file as it was.
        let a = read(&f.base, "KEY", &ask(Some(2560), Some(5000)), Some((&d, rel, Some(2560)))).unwrap();
        assert_eq!((a.status, a.bytes), (416, 0));
        assert_eq!(std::fs::read(d.join(rel)).unwrap().len(), 2560);
    }
    #[test]
    fn never_outside_the_folder() {
        let (f, d) = (fake(ranged), tmpdir("outside"));
        for rel in ["../x.part", "/tmp/x.part", "a/../../x.part", ""] {
            assert!(read(&f.base, "KEY", &ask(Some(0), Some(10)), Some((&d, rel, None))).is_err(), "{rel}");
        }
        assert!(f.asked.lock().unwrap().is_empty());
    }
    #[test]
    fn googles_hold_is_told_from_its_other_refusals() {
        // The "automated queries" page: HTTP 403 and a web page.
        let f = fake(|_, _| (403, vec![("Content-Type", "text/html; charset=UTF-8".into())], b"<html>Sorry... your computer or network may be sending automated queries</html>".to_vec()));
        let d = tmpdir("held");
        let a = read(&f.base, "KEY", &ask(Some(0), Some(10)), Some((&d, "x.part", Some(0)))).unwrap();
        assert_eq!((a.status, a.held, a.bytes > 0), (403, true, true));
        assert!(!d.join("x.part").exists() || std::fs::read(d.join("x.part")).unwrap().is_empty()); // nothing of a refusal goes onto the file
        // The API's own refusals, in JSON: not a hold; the page reads the reason. The key and the ID aren't in it.
        let json = format!("{{\"error\":{{\"code\":404,\"message\":\"File not found: {FILE}. key SECRETKEY\",\"errors\":[{{\"reason\":\"notFound\"}}]}}}}");
        let f = fake(move |_, _| (404, vec![("Content-Type", "application/json; charset=UTF-8".into())], json.clone().into_bytes()));
        let a = read(&f.base, "SECRETKEY", &ask(None, None), None).unwrap();
        assert_eq!((a.status, a.held), (404, false));
        let said = String::from_utf8(body_of(&a)).unwrap();
        assert!(said.contains("notFound") && !said.contains(FILE) && !said.contains("SECRETKEY"), "{said}");
        let f = fake(|_, _| (403, vec![("Content-Type", "application/json".into())], b"{\"error\":{\"errors\":[{\"reason\":\"rateLimitExceeded\"}]}}".to_vec()));
        assert!(!read(&f.base, "KEY", &ask(None, None), None).unwrap().held);
    }
    #[test]
    fn its_details() {
        let f = fake(|line, _| if line.contains("fields=id") { (200, vec![("Content-Type", "application/json".into())], b"{\"id\":\"x\"}".to_vec()) } else { (500, vec![], vec![]) });
        let a = read(&f.base, "KEY", &Ask { file: FILE, details: true, start: Some(5), end: Some(9) }, None).unwrap();
        assert_eq!(a.status, 200);
        assert!(f.asked.lock().unwrap()[0].ends_with("[]")); // no Range with it
    }
    #[test]
    fn nothing_answering_is_an_error_without_the_key_or_the_id() {
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let base = format!("http://127.0.0.1:{}", l.local_addr().unwrap().port());
        drop(l);
        let e = read(&base, "SECRETKEY", &ask(None, None), None).unwrap_err();
        assert!(!e.contains("SECRETKEY") && !e.contains(FILE), "{e}");
    }
    #[test]
    fn too_big_for_the_page() {
        let f = fake(|_, _| (200, vec![], vec![0u8; (TO_PAGE_MAX + 2) as usize]));
        assert!(read(&f.base, "KEY", &ask(None, None), None).unwrap_err().contains("too big"));
    }
}
