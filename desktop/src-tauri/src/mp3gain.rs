// MP3s turned up or down as they're served (shell 2.8.0, page 2.8.000;
// NOTES.md, "Loudness without Web Audio"). Page 2.7.040 turns a quiet MP3 up
// without Web Audio by changing each frame's "global gain" (n steps of
// 1.5 dB, as MP3Gain does: nothing decoded or re-encoded, the file keeps its
// size), in a copy held in the page's memory and played as a blob. In the
// desktop app that's the arrangement of the 18 Nov freeze (WebKit's media
// process waiting on bytes only the page could give; 2.7.014 plays every
// recording from its address), and the whole file read through the app to
// make it. So the page asks for the recording's own address with
// "/.p37gain.<n>.mp3" on the end, and the shell changes the frames in each
// stretch it serves: from the disk, a block at a time, never the whole file.
// The file itself is never changed.
//
// The frames are found as the page's mp3GainPatch finds them: after an
// ID3v2 tag, the first frame header that another follows; then frame by
// frame, each header giving the next one's place. A range that starts later
// in the file starts LOOK bytes before it and finds the frames again there:
// three headers in a row, alike (version, layer, rate, mono or not), since
// bytes inside the sound can look like one header by chance. The first
// frame isn't changed if it's a Xing/Info/VBRI frame (it holds no sound).
use std::io::{self, Read, Seek, SeekFrom};

pub const MAX_STEPS: i32 = 60;
const BLOCK: usize = 256 * 1024;
const MARGIN: usize = 8 * 1024; // past a block: more than three of the longest frames (1441 bytes) and a side info
const LOOK: u64 = 8 * 1024; // before a range's start, to find the frames again
const HEAD_SCAN: usize = 256 * 1024; // how far after a tag the first frame may be

/// "<path>/.p37gain.<n>.mp3" → (path, n); anything else → (rel, 0). The
/// ".mp3" keeps the address's extension, by which WebKit on the Mac picks
/// its player before any answer arrives (see strip_type_suffix).
pub fn strip_gain_suffix(rel: &str) -> (&str, i32) {
    if let Some(i) = rel.rfind("/.p37gain.") {
        if let Some(num) = rel[i + "/.p37gain.".len()..].strip_suffix(".mp3") {
            if let Ok(n) = num.parse::<i32>() {
                if n != 0 && n.abs() <= MAX_STEPS { return (&rel[..i], n); }
            }
        }
    }
    (rel, 0)
}

#[derive(Clone, Copy)]
struct Header { mpeg1: bool, prot: bool, nch: usize, len: usize, side: usize, kind: u32 }

const BR1: [u32; 15] = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const BR2: [u32; 15] = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];

// A Layer III frame header at b[i], as the page's mp3FrameHeader reads it.
fn header(b: &[u8], i: usize) -> Option<Header> {
    if i + 4 > b.len() || b[i] != 0xFF || (b[i + 1] & 0xE0) != 0xE0 { return None; }
    let ver = (b[i + 1] >> 3) & 3;
    let layer = (b[i + 1] >> 1) & 3;
    let prot = b[i + 1] & 1 == 0;
    let bri = (b[i + 2] >> 4) as usize;
    let sri = ((b[i + 2] >> 2) & 3) as usize;
    let pad = ((b[i + 2] >> 1) & 1) as usize;
    let mono = (b[i + 3] >> 6) == 3;
    if ver == 1 || layer != 1 || bri == 0 || bri == 15 || sri == 3 { return None; } // Layer III only; no free format
    let mpeg1 = ver == 3;
    let sr = match ver { 3 => [44100, 48000, 32000][sri], 2 => [22050, 24000, 16000][sri], _ => [11025, 12000, 8000][sri] };
    let br = if mpeg1 { BR1[bri] } else { BR2[bri] };
    let len = ((if mpeg1 { 144000 } else { 72000 }) * br / sr) as usize + pad;
    let side = if mpeg1 { if mono { 17 } else { 32 } } else if mono { 9 } else { 17 };
    let kind = ((b[i + 1] as u32 & 0x1E) << 8) | (b[i + 2] as u32 & 0x0C) | mono as u32;
    Some(Header { mpeg1, prot, nch: if mono { 1 } else { 2 }, len, side, kind })
}

// Frames at b[i] and after it, `need` of them, alike; or as many as there
// are before the file ends (at_end: b ends where the file does).
fn chain_ok(b: &[u8], i: usize, need: usize, at_end: bool) -> bool {
    let Some(h0) = header(b, i) else { return false };
    let mut p = i + h0.len;
    for _ in 1..need {
        match header(b, p) {
            Some(h) if h.kind == h0.kind => p += h.len,
            _ => return at_end && p + 4 > b.len(),
        }
    }
    true
}

fn byte_at(b: &[u8], off: usize, bit: usize) -> u8 {
    let (i, k) = (off + (bit >> 3), bit & 7);
    if k == 0 { b[i] } else { (b[i] << k) | (b[i + 1] >> (8 - k)) }
}
fn set_at(b: &mut [u8], off: usize, bit: usize, v: u8) {
    let (i, k) = (off + (bit >> 3), bit & 7);
    if k == 0 { b[i] = v; return; }
    b[i] = (b[i] & (0xFFu8 << (8 - k))) | (v >> k);
    b[i + 1] = (b[i + 1] & (0xFFu8 >> k)) | (v << (8 - k));
}
fn crc16(b: &[u8], mut c: u16) -> u16 {
    for &x in b {
        c ^= (x as u16) << 8;
        for _ in 0..8 { c = if c & 0x8000 != 0 { (c << 1) ^ 0x8005 } else { c << 1 }; }
    }
    c
}

fn is_info(b: &[u8], pos: usize, h: &Header) -> bool {
    let at = pos + 4 + if h.prot { 2 } else { 0 } + h.side;
    let is = |r: Option<&[u8]>, s: &[u8]| r == Some(s);
    is(b.get(at..at + 4), b"Xing") || is(b.get(at..at + 4), b"Info") || is(b.get(pos + 36..pos + 40), b"VBRI")
}

// The frame at b[pos] turned by n steps: each granule's and channel's
// global gain (8 bits, 21 bits into its part of the side info), and the
// CRC over the header's last two bytes and the side info, if it has one.
fn patch(b: &mut [u8], pos: usize, h: &Header, n: i32) {
    let off = pos + 4 + if h.prot { 2 } else { 0 };
    let mut bits = [0usize; 4];
    let mut k = 0;
    if h.mpeg1 {
        let base = 9 + if h.nch == 1 { 5 } else { 3 } + 4 * h.nch;
        for gr in 0..2 { for ch in 0..h.nch { bits[k] = base + (gr * h.nch + ch) * 59 + 21; k += 1; } }
    } else {
        let base = 8 + if h.nch == 1 { 1 } else { 2 };
        for ch in 0..h.nch { bits[k] = base + ch * 63 + 21; k += 1; }
    }
    for &bit in &bits[..k] {
        let v = (byte_at(b, off, bit) as i32 + n).clamp(0, 255) as u8;
        set_at(b, off, bit, v);
    }
    if h.prot {
        let c = crc16(&b[off..off + h.side], crc16(&b[pos + 2..pos + 4], 0xFFFF));
        b[pos + 4] = (c >> 8) as u8;
        b[pos + 5] = c as u8;
    }
}

fn read_vec(f: &mut (impl Read + Seek), at: u64, want: usize) -> io::Result<Vec<u8>> {
    f.seek(SeekFrom::Start(at))?;
    let mut buf = Vec::with_capacity(want);
    f.take(want as u64).read_to_end(&mut buf)?;
    Ok(buf)
}

/// Where an MP3's frames start (after an ID3v2 tag), as the page finds
/// them; None: no frames near the start.
pub fn first_frame(f: &mut (impl Read + Seek), len: u64) -> io::Result<Option<u64>> {
    let b = read_vec(f, 0, 10)?;
    let mut pos = 0u64;
    if b.len() == 10 && &b[..3] == b"ID3" {
        let size = ((b[6] as u64 & 0x7F) << 21) | ((b[7] as u64 & 0x7F) << 14) | ((b[8] as u64 & 0x7F) << 7) | (b[9] as u64 & 0x7F);
        pos = 10 + size + if b[5] & 0x10 != 0 { 10 } else { 0 };
    }
    if pos >= len { return Ok(None); }
    let buf = read_vec(f, pos, ((len - pos) as usize).min(HEAD_SCAN + MARGIN))?;
    let at_end = pos + buf.len() as u64 >= len;
    let mut i = 0;
    while i < HEAD_SCAN && i + 4 <= buf.len() {
        if let Some(h) = header(&buf, i) {
            if if i + h.len + 4 > buf.len() { at_end } else { header(&buf, i + h.len).is_some() } { return Ok(Some(pos + i as u64)); }
        }
        i += 1;
    }
    Ok(None)
}

// The first frame, if two more like it follow it: an MP3 the shell turns.
fn frames_start(f: &mut (impl Read + Seek), len: u64) -> io::Result<Option<u64>> {
    let Some(first) = first_frame(f, len)? else { return Ok(None) };
    let b = read_vec(f, first, ((len - first) as usize).min(MARGIN))?;
    Ok(chain_ok(&b, 0, 3, first + b.len() as u64 >= len).then_some(first))
}
/// Whether the shell can turn this file's frames (the page asks before it
/// gives a player the address).
pub fn turnable(f: &mut (impl Read + Seek), len: u64) -> io::Result<bool> { Ok(frames_start(f, len)?.is_some()) }

fn copy_plain(f: &mut (impl Read + Seek), start: u64, end: u64, out: &mut dyn FnMut(&[u8]) -> io::Result<()>) -> io::Result<()> {
    let mut at = start;
    while at < end {
        let b = read_vec(f, at, ((end - at) as usize).min(BLOCK))?;
        if b.is_empty() { break; }
        out(&b)?;
        at += b.len() as u64;
    }
    Ok(())
}

/// Bytes start..end (end exclusive) of a file of len bytes with its MP3
/// frames turned by n steps, given to `out` a block at a time. A file with
/// no frames this can find goes as it is.
pub fn serve(f: &mut (impl Read + Seek), len: u64, start: u64, end: u64, n: i32, out: &mut dyn FnMut(&[u8]) -> io::Result<()>) -> io::Result<()> {
    let end = end.min(len);
    if start >= end { return Ok(()); }
    let Some(first) = frames_start(f, len)? else { return copy_plain(f, start, end, out) };
    // From the first frame, or a little before the range, to find them again.
    let (mut at, mut synced) = if start < first + LOOK { (first, true) } else { (start - LOOK, false) };
    if start < at { copy_plain(f, start, at.min(end), out)?; } // a tag before the frames, as it is
    while at < end {
        let mut b = read_vec(f, at, ((len - at) as usize).min(BLOCK + MARGIN))?;
        if b.is_empty() { break; }
        let at_end = at + b.len() as u64 >= len;
        let mut i = 0;
        while i < BLOCK && i + 4 <= b.len() {
            let Some(h) = header(&b, i) else { i += 1; synced = false; continue };
            if !synced && !chain_ok(&b, i, 3, at_end) { i += 1; continue; }
            if i + h.len > b.len() { break; } // cut short at the end of the file
            if !(at + i as u64 == first && is_info(&b, i, &h)) { patch(&mut b, i, &h, n); }
            synced = true;
            i += h.len;
        }
        // To the next frame (which starts the next block), or the end of the file.
        let done = if i >= BLOCK { i } else { b.len() };
        let (lo, hi) = (start.max(at), end.min(at + done as u64));
        if lo < hi { out(&b[(lo - at) as usize..(hi - at) as usize])?; }
        at += done as u64;
    }
    Ok(())
}

/// The same, as one piece in memory (p37lib's answers are).
pub fn serve_vec(f: &mut (impl Read + Seek), len: u64, start: u64, end: u64, n: i32) -> io::Result<Vec<u8>> {
    let mut body = Vec::with_capacity((end.min(len).saturating_sub(start)) as usize);
    serve(f, len, start, end, n, &mut |b| { body.extend_from_slice(b); Ok(()) })?;
    Ok(body)
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;
    use std::io::Cursor;

    // An MPEG1 Layer III stream: frames of 128 kbit/s at 44.1 kHz (417 or
    // 418 bytes), each side info filled with a pattern, global gains `g`.
    fn frame(mono: bool, prot: bool, pad: bool, g: u8, seed: u8) -> Vec<u8> {
        let h = [0xFF, 0xFA | if prot { 0 } else { 1 }, 0x90 | if pad { 2 } else { 0 }, if mono { 0xC0 } else { 0x40 }];
        let hd = header(&h, 0).unwrap();
        let mut f = vec![0u8; hd.len];
        f[..4].copy_from_slice(&h);
        let off = 4 + if prot { 2 } else { 0 };
        for j in 0..hd.side { f[off + j] = seed.wrapping_mul(31).wrapping_add(j as u8 * 7); }
        for j in off + hd.side..hd.len { f[j] = (j as u8).wrapping_mul(13) ^ seed; }
        patch_to(&mut f, &hd, g);
        f
    }
    fn gains(b: &[u8], pos: usize) -> Vec<u8> {
        let h = header(b, pos).unwrap();
        let off = pos + 4 + if h.prot { 2 } else { 0 };
        let base = 9 + if h.nch == 1 { 5 } else { 3 } + 4 * h.nch;
        (0..2 * h.nch).map(|k| byte_at(b, off, base + k * 59 + 21)).collect()
    }
    fn patch_to(f: &mut [u8], h: &Header, g: u8) {
        let off = 4 + if h.prot { 2 } else { 0 };
        let base = 9 + if h.nch == 1 { 5 } else { 3 } + 4 * h.nch;
        for k in 0..2 * h.nch { set_at(f, off, base + k * 59 + 21, g); }
        if h.prot { let c = crc16(&f[off..off + h.side], crc16(&f[2..4], 0xFFFF)); f[4] = (c >> 8) as u8; f[5] = c as u8; }
    }
    pub(crate) fn stream(n: usize, mono: bool, prot: bool, tag: usize, info: bool) -> Vec<u8> {
        let mut v = vec![];
        if tag > 0 {
            let s = tag - 10;
            v.extend_from_slice(b"ID3\x03\x00\x00");
            v.extend_from_slice(&[((s >> 21) & 0x7F) as u8, ((s >> 14) & 0x7F) as u8, ((s >> 7) & 0x7F) as u8, (s & 0x7F) as u8]);
            v.extend((0..s).map(|j| if j % 97 == 0 { 0xFF } else { j as u8 })); // a tag with 0xFF bytes in it
        }
        if info {
            let mut f = frame(mono, false, false, 0, 1);
            let at = 4 + if mono { 17 } else { 32 };
            for j in 4..f.len() { f[j] = 0; }
            f[at..at + 4].copy_from_slice(b"Info");
            v.extend_from_slice(&f);
        }
        for k in 0..n { v.extend_from_slice(&frame(mono, prot, k % 3 == 0, 100 + (k % 50) as u8, k as u8)); }
        v
    }
    fn frames_of(b: &[u8], from: usize) -> Vec<usize> {
        let mut out = vec![];
        let mut p = from;
        while let Some(h) = header(b, p) { if p + h.len > b.len() { break; } out.push(p); p += h.len; }
        out
    }

    #[test]
    fn the_suffix_comes_off() {
        assert_eq!(strip_gain_suffix("music/a/01 Talk.mp3/.p37gain.3.mp3"), ("music/a/01 Talk.mp3", 3));
        assert_eq!(strip_gain_suffix("music/a/01.mp3/.p37type.mp3/.p37gain.-2.mp3"), ("music/a/01.mp3/.p37type.mp3", -2));
        assert_eq!(strip_gain_suffix("music/a/01.mp3/.p37gain.0.mp3"), ("music/a/01.mp3/.p37gain.0.mp3", 0));
        assert_eq!(strip_gain_suffix("music/a/01.mp3/.p37gain.3"), ("music/a/01.mp3/.p37gain.3", 0));
        assert_eq!(strip_gain_suffix("music/a/01.mp3/.p37gain.99.mp3"), ("music/a/01.mp3/.p37gain.99.mp3", 0));
        assert_eq!(strip_gain_suffix("music/a/01.mp3"), ("music/a/01.mp3", 0));
    }

    #[test]
    fn every_frame_turned_and_its_crc_made_again() {
        for &(mono, prot) in &[(false, false), (true, false), (false, true), (true, true)] {
            let s = stream(900, mono, prot, 3000, true);
            let len = s.len() as u64;
            let mut c = Cursor::new(s.clone());
            assert!(turnable(&mut c, len).unwrap());
            let first = first_frame(&mut c, len).unwrap().unwrap() as usize;
            assert_eq!(first, 3000);
            let out = serve_vec(&mut c, len, 0, len, 4).unwrap();
            assert_eq!(out.len(), s.len());
            assert_eq!(&out[..first], &s[..first], "the tag as it was");
            let fr = frames_of(&s, first);
            assert_eq!(fr.len(), 901);
            assert_eq!(&out[fr[0]..fr[1]], &s[fr[0]..fr[1]], "the Info frame as it was");
            for &p in &fr[1..] {
                let (a, b) = (gains(&s, p), gains(&out, p));
                assert!(a.iter().zip(&b).all(|(x, y)| *y == x + 4), "mono {} prot {} at {}", mono, prot, p);
                let h = header(&out, p).unwrap();
                let off = p + 4 + if prot { 2 } else { 0 };
                if prot { assert_eq!(((out[p + 4] as u16) << 8) | out[p + 5] as u16, crc16(&out[off..off + h.side], crc16(&out[p + 2..p + 4], 0xFFFF))); }
                // only the gains (and the CRC) changed
                let diff = (p..p + h.len).filter(|&j| out[j] != s[j]).count();
                assert!(diff <= 2 * h.nch * 2 + 2, "{} bytes changed in a frame", diff);
            }
        }
    }

    #[test]
    fn any_stretch_is_the_same_as_the_whole_turned() {
        let s = stream(4000, false, true, 50_000, true);
        let len = s.len() as u64;
        let mut c = Cursor::new(s);
        let whole = serve_vec(&mut c, len, 0, len, -3).unwrap();
        let mut starts: Vec<u64> = vec![0, 1, 9_999, 50_000, 50_001, 50_418, 58_000, 58_193, 70_001, 333_333, len - 5000, len - 417, len - 1];
        for k in 0..60u64 { starts.push((k * 2_654_435_761) % len); }
        for &a in &starts {
            for &n in &[1u64, 3, 38, 417, 5000, 300_000, 1_000_000] {
                let b = (a + n).min(len);
                let part = serve_vec(&mut c, len, a, b, -3).unwrap();
                assert_eq!(part, &whole[a as usize..b as usize], "bytes {}..{}", a, b);
            }
        }
    }

    #[test]
    fn gains_stop_at_the_ends_of_their_range() {
        let mut s = stream(10, false, false, 0, false);
        let fr = frames_of(&s, 0);
        let h = header(&s, 0).unwrap();
        patch_to(&mut s[fr[1]..], &h, 250);
        patch_to(&mut s[fr[2]..], &h, 3);
        let len = s.len() as u64;
        let up = serve_vec(&mut Cursor::new(s.clone()), len, 0, len, 10).unwrap();
        assert!(gains(&up, fr[1]).iter().all(|&g| g == 255));
        let down = serve_vec(&mut Cursor::new(s), len, 0, len, -10).unwrap();
        assert!(gains(&down, fr[2]).iter().all(|&g| g == 0));
    }

    #[test]
    fn what_isn_t_an_mp3_goes_as_it_is() {
        let mut junk: Vec<u8> = (0..200_000u32).map(|j| (j.wrapping_mul(2_654_435_761) >> 13) as u8).collect();
        junk[..4].copy_from_slice(b"OggS");
        let len = junk.len() as u64;
        let mut c = Cursor::new(junk.clone());
        assert!(!turnable(&mut c, len).unwrap());
        assert_eq!(serve_vec(&mut c, len, 0, len, 5).unwrap(), junk);
        assert_eq!(serve_vec(&mut c, len, 1000, 5000, 5).unwrap(), &junk[1000..5000]);
    }

    #[test]
    fn a_tag_that_runs_past_the_end() {
        let mut s = b"ID3\x03\x00\x00\x7F\x7F\x7F\x7F".to_vec();
        s.extend_from_slice(&[1, 2, 3]);
        let len = s.len() as u64;
        let mut c = Cursor::new(s.clone());
        assert!(!turnable(&mut c, len).unwrap());
        assert_eq!(serve_vec(&mut c, len, 0, len, 2).unwrap(), s);
    }
}
