// MP3s turned up in a copy, with no Web Audio (2.7.040; NOTES.md, "Loudness
// without Web Audio"). Evening out track by track (−18 LUFS), with:
//   q: a quiet MP3 (−30 LUFS: +12 dB, 8 steps of 1.5 dB);
//   l: a loud MP3 (−12 LUFS: −6 dB);
//   w: a quiet track that isn't an MP3 (named .wav);
//   b: a quiet MP3 too big for a copy (82 MB; the limit made 50 MB here).
// On a computer (the player's volume can be set):
// - q plays from a copy turned up 8 steps, the same size, decoded 12 dB
//   louder than the original; the player's volume trims the rest; no Web
//   Audio; the copy is made ahead while the track before plays, also when
//   the next track was made ready already (2.7.041);
// - l plays from its own file, turned down by the player's volume;
// - the Library's player turns q up the same way;
// - with "Play it at its own level", b and w play at their own level, no
//   Web Audio, and the log says why for b;
// - with "Turn it up through Web Audio" (the default), w goes through Web
//   Audio as before;
// - copies don't pile up.
// As on an iPad (told by what it is: a desktop-mode iPad's user agent says
// "Macintosh", with a touch screen; its players keep the volume they're given
// and ignore it, as a Center's iPad did, 12 Dec 2026): l plays from a copy
// turned down 4 steps; q up 8; no Web Audio; m (loud, not an MP3) plays at
// its own level and the log and its details say it can't be turned down;
// Playing's volume slider is hidden.
//   node mp3turnup.js     (needs only the page server; www/ten.mp3 from make-fixtures.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
async function open(b, ipad){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  if(ipad) await p.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Safari/605.1.15');
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument((ipad)=>{
    window.__noAutoConverter = true; window.__playableCheckMs = 600000; window.__nextReadyMs = 500; window.__mp3GainMaxBytes = 50 * 1048576;
    // A desktop-mode iPad: a touch screen (its players' volume reads back what
    // it's given, as on the real one).
    if(ipad) Object.defineProperty(Navigator.prototype, 'maxTouchPoints', {get(){ return 5; }, configurable: true});
  }, !!ipad);
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await p.evaluate(async()=>{
    const r = window.__dbg.getRoot(); const blob = await (await fetch('ten.mp3')).blob(), big = await (await fetch('long2h.mp3')).blob();
    const peaks = Array.from({length: 720}, (_, i)=> 0.2 + (i % 5) / 10);
    const tr = (id, name, ext, i, size)=> ({id, name, filename: id + '.' + ext, fileType: ext, fileSize: size || blob.size, duration: 600, peaks, loudness: {i, peak: 0.3}});
    r.library = [tr('q', 'Quiet', 'mp3', -30), tr('l', 'Loud', 'mp3', -12), tr('w', 'Quiet, not an MP3', 'wav', -30), tr('b', 'Quiet and big', 'mp3', -30, big.size), tr('m', 'Loud, not an MP3', 'm4a', -12)];
    for(const t of r.library) await window.__dbg3.put('audio', {id: t.id, blob: t.id === 'b' ? big : blob});
    r.tree = [{id: 'pl', kind: 'playlist', name: 'P', items: ['l', 'q', 'b', 'w', 'm'].map((x, k)=> ({id: 'i' + x, kind: 'track', refId: x, order: k}))}];
    r.settings.levelMode = 'track';
    await window.__dbg.saveState();
    window.__dbg.setMode('playing');
  });
  return p;
}
const state = (p)=> p.evaluate(()=>{ const a = document.getElementById('audioEl'); return {src: a.src, vol: a.volume, gain: window.__mp3g.of(a), routed: window.__lvl().routed, paused: a.paused, err: a.error && a.error.code}; });
const logHas = (p, re)=> p.evaluate((src)=> window.__log().some(l=> new RegExp(src).test(l)), re.source);
const logCount = (p, re)=> p.evaluate((src)=> window.__log().filter(l=> new RegExp(src).test(l)).length, re.source);
// The loudness (RMS, dB) of a recording at an address, decoded (only to check it).
const rmsDb = (p, url)=> p.evaluate(async(url)=>{
  const buf = await (await fetch(url)).arrayBuffer();
  const ctx = new OfflineAudioContext(1, 1, 44100), a = await ctx.decodeAudioData(buf);
  let s = 0, n = 0; for(let c = 0; c < a.numberOfChannels; c++){ const d = a.getChannelData(c); for(let i = 0; i < d.length; i += 7){ s += d[i] * d[i]; n++; } }
  return {db: 10 * Math.log10(s / n), size: buf.byteLength};
}, url);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  // ---- a computer
  let p = await open(b, false);
  ok(await p.evaluate(()=> window.__mp3g.steps('q')) === 8 && await p.evaluate(()=> window.__mp3g.steps('l')) === 0, 'steps: the quiet MP3 8 up, the loud one none (its player turns it down)');
  await p.evaluate(()=> window.__play('il')); await sleep(1500);
  let s = await state(p);
  ok(!s.paused && s.gain && s.gain.steps === 0 && Math.abs(s.vol - Math.pow(10, -6 / 20)) < 0.01 && !s.routed, 'the loud MP3 plays from its own file, its player at ' + s.vol.toFixed(3) + ' (−6 dB), no Web Audio');
  await sleep(1200);
  ok((await p.evaluate(()=> window.__mp3g.copies())).includes('q'), 'while it plays, the next track (the quiet MP3) has its copy made ahead');
  // The next track made ready already, but its copy gone (as after a reload,
  // where the next track was made ready before): the copy is made again
  // ahead (2.7.041), not at the start.
  await p.evaluate(()=> window.__mp3g.forget());
  await p.evaluate(()=> window.__play('il')); await sleep(2000);
  ok((await p.evaluate(()=> window.__mp3g.copies())).includes('q') && await p.evaluate(()=> window.__nextReady()) === 'q', 'the next track already made ready, its copy gone: made again ahead');
  const origUrl = await p.evaluate(async()=> URL.createObjectURL((await window.__dbg3.get('audio', 'q')).blob)).catch(()=> null);
  await p.evaluate(()=> window.__play('iq')); await sleep(1500);
  s = await state(p);
  ok(!s.paused && !s.err && s.gain && s.gain.steps === 8 && /^blob:/.test(s.src) && !s.routed, 'the quiet MP3 plays from a copy turned up 8 steps, no Web Audio');
  ok(Math.abs(s.vol - Math.pow(10, 12 / 20) / 4) < 0.01, 'its player trims the rest: ' + s.vol.toFixed(3) + ' (+12 dB wanted, +12.04 in the copy)');
  { const L = await p.evaluate(()=> window.__log()); const made = L.map((l, i)=> /“Quiet” turned up 12\.0 dB in a copy/.test(l) ? i : -1).filter(i=> i >= 0), start = L.findIndex(l=> /start “Quiet”/.test(l));
    ok(made.length && start > made[made.length - 1], 'the playback log says so, made before the track started (ahead)'); }
  const up = await rmsDb(p, s.src);
  const orig = origUrl ? await rmsDb(p, origUrl) : await rmsDb(p, 'ten.mp3');
  ok(up.size === orig.size && Math.abs(up.db - orig.db - 12.04) < 0.1, 'the copy: the same size, decoded ' + (up.db - orig.db).toFixed(2) + ' dB louder than the original');
  // The Library's player, the same way.
  await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(400);
  await p.evaluate(()=> window.__conv.libPreview('q')); await sleep(1200);
  const lp = await p.evaluate(()=>{ const a = document.getElementById('libPreviewAudio'); return {gain: window.__mp3g.of(a), routed: window.__lvl().libRouted}; });
  ok(lp.gain && lp.gain.steps === 8 && !lp.routed, 'the Library\'s player turns the quiet MP3 up the same way, no Web Audio');
  await p.evaluate(()=>{ document.getElementById('libPreviewAudio').pause(); window.__dbg.setMode('playing'); }); await sleep(300);
  // "Play it at its own level": the big MP3 and the WAV.
  await p.evaluate(()=>{ window.__dbg.getRoot().settings.turnUpVia = 'own'; });
  await p.evaluate(()=> window.__play('ib')); await sleep(1500);
  s = await state(p);
  ok(!s.paused && !s.gain && Math.abs(s.vol - 1) < 0.01 && !s.routed, 'too big for a copy, set to play at its own level: its own file at full volume, no Web Audio');
  ok(await logHas(p, /“Quiet and big” is too big to turn up in a copy \(82 MB\): at its own level/), 'the log says why');
  await p.evaluate(()=> window.__play('iw')); await sleep(1500);
  s = await state(p);
  ok(!s.paused && !s.gain && Math.abs(s.vol - 1) < 0.01 && !s.routed, 'not an MP3, set to play at its own level: no Web Audio');
  ok((await p.evaluate(()=> window.__mp3g.copies())).length <= 2, 'copies don\'t pile up (' + (await p.evaluate(()=> window.__mp3g.copies())).join(', ') + ')');
  await p.close();
  // The default, "Turn it up through Web Audio": the WAV goes through Web Audio, as before.
  p = await open(b, false);
  await p.evaluate(()=> window.__play('iw')); await sleep(2500);
  s = await state(p);
  // (Whether it then plays at once depends on how soon the browser starts
  // the sound engine: in Firefox's run it wasn't within the 1.5 s allowed,
  // and the track waited for a click, as designed.)
  ok(await logHas(p, /player now turns tracks up through Web Audio \(until reloaded\), for “Quiet, not an MP3” \(WAV, not an MP3\)/), 'the log says which track went through Web Audio, and why');
  ok(!s.gain && s.routed, 'not an MP3, by default: turned up through Web Audio, as before' + (!s.gain && s.routed ? '' : ' (' + JSON.stringify(Object.assign(s, {log: (await p.evaluate(()=> window.__log())).slice(-6)})) + ')'));
  await p.close();
  // ---- as on an iPad
  p = await open(b, true);
  ok(await p.evaluate(()=> window.__mp3g.steps('l')) === -4 && await p.evaluate(()=> window.__mp3g.steps('q')) === 8, 'as on an iPad: the loud MP3 4 steps down, the quiet one 8 up');
  await p.evaluate(()=> window.__play('il')); await sleep(1500);
  s = await state(p);
  ok(!s.paused && !s.err && s.gain && s.gain.steps === -4 && /^blob:/.test(s.src) && !s.routed, 'the loud MP3 plays from a copy turned down 6 dB, no Web Audio');
  ok(await logHas(p, /“Loud” turned down 6\.0 dB in a copy/), 'and the log says so');
  await sleep(1200);
  await p.evaluate(()=> window.__play('iq')); await sleep(1500);
  s = await state(p);
  ok(!s.paused && s.gain && s.gain.steps === 8 && !s.routed, 'the quiet one from a copy turned up, no Web Audio');
  await p.evaluate(()=> window.__play('im')); await sleep(1500);
  s = await state(p);
  ok(!s.paused && !s.gain && !s.routed, 'loud and not an MP3: its own file, no copy, no Web Audio');
  ok(await logHas(p, /“Loud, not an MP3” can't be turned down on this device \(M4A, not an MP3\): it plays at its own level, 6 dB louder than wanted/), 'the log says it can\'t be turned down here');
  ok(await p.evaluate(()=> document.body.classList.contains('no-volume-control')), 'Playing\'s volume slider is hidden (no-volume-control)');
  await p.evaluate(()=>{ document.getElementById('audioEl').pause(); window.__dbg.setMode('library'); }); await sleep(500);
  const note = await p.evaluate(async()=>{ window.__editTrack('m'); await new Promise(r=> setTimeout(r, 800)); const e = document.getElementById('editVolumeLimited'); return e ? e.textContent : null; });
  ok(/only MP3s can be turned down/.test(note || ''), 'its details say so: ' + note);
  await p.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
