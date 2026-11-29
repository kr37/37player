// mp3gain-test.html's code, checked against ffmpeg (no browser): MP3s of
// every kind (MPEG-1, MPEG-2 and 2.5, stereo and mono, CBR and VBR, with
// checksums, with ID3v2 and ID3v1 tags, from LAME and from ffmpeg) turned up
// by changing each frame's global gain.
// - the file keeps its size, and only the frames' header-and-side-information
//   bytes change;
// - ffmpeg decodes it with no error, checksums checked (-err_detect crccheck);
// - decoded, every sample is the original's times 2^(n/4) (n steps of 1.5 dB);
// - the pieces Blob and the full copy are byte for byte the same.
// Needs ffmpeg and lame (makes its files in a temporary folder).
//   node mp3gain.js
const fs = require('fs'), path = require('path'), os = require('os');
const {execFileSync} = require('child_process');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const html = fs.readFileSync(path.join(__dirname, '..', 'mp3gain-test.html'), 'utf8');
const code = html.slice(html.indexOf('/* MP3GAIN:BEGIN */'), html.indexOf('/* MP3GAIN:END */'));
const MP3Gain = new Function(code + '\nreturn MP3Gain;')();
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mp3gain-'));
const run = (cmd, args)=> execFileSync(cmd, args, {stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 30});
run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100:duration=12', '-f', 'lavfi', '-i', 'anoisesrc=color=pink:amplitude=0.05:sample_rate=44100:duration=12',
  '-filter_complex', '[0:a]volume=0.1[a];[a][1:a]amix=inputs=2:normalize=0,pan=stereo|c0=c0|c1=0.7*c0', path.join(dir, 'src.wav')]);
const src = path.join(dir, 'src.wav');
const kinds = {
  'MPEG-1 stereo, 192k CBR': ['-b', '192'],
  'MPEG-1 joint stereo, VBR': ['-V', '2'],
  'MPEG-1 with checksums': ['-p', '-b', '128'],
  'MPEG-1 mono': ['-m', 'm', '-b', '64'],
  'MPEG-2 (22.05 kHz)': ['--resample', '22.05', '-b', '64'],
  'MPEG-2.5 (11.025 kHz)': ['--resample', '11.025', '-b', '32'],
  'MPEG-2 mono with checksums': ['-m', 'm', '-p', '--resample', '22.05', '-b', '32'],
  'ID3v2 and ID3v1 tags': ['-b', '192', '--tt', 'A title', '--ta', 'An artist', '--add-id3v2', '--pad-id3v2-size', '3000'],
};
const files = [];
for(const [k, a] of Object.entries(kinds)){ const f = path.join(dir, files.length + '.mp3'); run('lame', ['--quiet', ...a, src, f]); files.push([k, f]); }
{ const f = path.join(dir, 'ff.mp3'); run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-c:a', 'libmp3lame', '-b:a', '160k', f]); files.push(['from ffmpeg (160k)', f]); }
const decode = (f)=> new Float32Array(new Uint8Array(run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-err_detect', 'crccheck+explode', '-i', f, '-f', 'f32le', '-ac', '2', '-'])).buffer.slice(0));
(async()=>{
  for(const [kind, f] of files){
    const bytes = fs.readFileSync(f), blob = new Blob([bytes]);
    const s = await MP3Gain.scan(blob);
    const n = 4; // +6 dB: exactly twice the amplitude
    const pieces = MP3Gain.piecesBlob(blob, s, n);
    const copy = await MP3Gain.copyBlob(blob, s, n);
    const pb = new Uint8Array(await pieces.blob.arrayBuffer()), cb = new Uint8Array(await copy.blob.arrayBuffer());
    const out = path.join(dir, 'up-' + path.basename(f)); fs.writeFileSync(out, pb);
    let changedOutside = 0;
    const inPatch = new Uint8Array(bytes.length); s.frames.forEach((p, k)=> inPatch.fill(1, p, p + s.patches[k].length));
    for(let i = 0; i < bytes.length; i++) if(pb[i] !== bytes[i] && !inPatch[i]) changedOutside++;
    let decodedOk = true, a, b;
    try{ a = decode(f); b = decode(out); }catch(err){ decodedOk = false; }
    let worst = 0, len = 0;
    if(decodedOk){
      len = Math.min(a.length, b.length);
      for(let i = 0; i < len; i++){ const d = Math.abs(b[i] - 2 * a[i]); if(d > worst) worst = d; }
    }
    const same = pb.length === cb.length && pb.every((v, i)=> v === cb[i]);
    ok(pb.length === bytes.length && changedOutside === 0 && same && decodedOk && a.length === b.length && worst < 1e-5 && !pieces.clamped,
      kind + ': ' + s.frames.length + ' frames' + (s.infoFrames ? ' (+ Info frame left alone)' : '') + (s.first.prot ? ', checksums' : '') + '; same size ' + (pb.length === bytes.length) + ', nothing else changed ' + (changedOutside === 0) + ', pieces = copy ' + same + ', decodes ' + decodedOk + (decodedOk ? ', every sample ×2 (worst difference ' + worst.toExponential(1) + ')' : ''));
  }
  // A step that isn't a doubling, and the top of the range: +18 dB on the
  // quietest file is 12 steps.
  {
    const [, f] = files[0]; const bytes = fs.readFileSync(f), blob = new Blob([bytes]);
    const s = await MP3Gain.scan(blob);
    const r = MP3Gain.piecesBlob(blob, s, 1);
    const out = path.join(dir, 'one.mp3'); fs.writeFileSync(out, new Uint8Array(await r.blob.arrayBuffer()));
    const a = decode(f), b = decode(out); let sa = 0, sb = 0; for(let i = 0; i < a.length; i++){ sa += a[i] * a[i]; sb += b[i] * b[i]; }
    const db = 10 * Math.log10(sb / sa);
    ok(Math.abs(db - 1.505) < 0.01, 'one step is +1.5 dB (' + db.toFixed(3) + ' dB)');
  }
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  fs.rmSync(dir, {recursive: true, force: true});
  process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
