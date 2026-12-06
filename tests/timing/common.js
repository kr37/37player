// Shared by idle.js and joined.js (the timing audit's measurements; desktop/AUDIT-timing.md).
const puppeteer = require('puppeteer-core');
const sleep = ms=> new Promise(r=> setTimeout(r, ms));
const PAGE = process.env.PAGE_URL || 'http://localhost:8862/37-player.html';
const clickText = (p, sel, src)=> p.evaluate((sel, src)=>{ const re = new RegExp(src); const el = [...document.querySelectorAll(sel)].find(e=> e.offsetParent !== null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
async function open(){
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  const p = await b.newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
  p.on('dialog', d=>{ console.log('ALERT:', d.message().slice(0, 100)); d.dismiss(); });
  const cdp = await p.createCDPSession();
  await cdp.send('Performance.enable');
  // Seconds the page's main thread has spent in tasks so far (Chrome's own count).
  const busy = async ()=> (await cdp.send('Performance.getMetrics')).metrics.find(x=> x.name === 'TaskDuration').value;
  const start = async ()=>{
    await p.goto(PAGE, {waitUntil: 'load'}); await sleep(1500);
    for(const x of ['^English$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
    await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  };
  return {b, p, cdp, busy, start};
}
// A made-up library: n tracks with waveforms, 144 playlists of 25 in 12 folders.
// withAudio: a small recording stored for every track but the last `waiting`.
async function seed(p, n, withAudio, waiting){
  await p.evaluate(async (n, withAudio, waiting)=>{
    const r = window.__dbg.getRoot(), uid = ()=> Math.random().toString(36).slice(2, 12), lib = [];
    for(let i = 0; i < n; i++) lib.push({id: uid(), name: "Track number " + i + " of the prayers", artist: "Artist " + (i % 40), album: "Album " + (i % 230), trackNo: i % 20 + 1, duration: 180 + i % 900,
      peaks: Array.from({length: 720}, ()=> Math.round(Math.random() * 1000) / 1000), hasArtwork: false, filename: "track-" + i + ".mp3", fileSize: 2000 + i, fileModified: 1700000000000 + i,
      sampleRate: 44100, channels: 2, nativeRateChecked: 1, loudness: {i: -18.2, tp: -1.1, lra: 6.3}, addedAt: 1760000000000 + i, changedAt: 1760000000000 + i});
    const tree = [];
    for(let f = 0; f < 12; f++){
      const folder = {id: uid(), kind: "folder", name: "Folder " + f, order: f, children: []};
      for(let k = 0; k < 12; k++){
        const pl = {id: uid(), kind: "playlist", name: "Playlist " + f + "-" + k, order: k, items: []};
        for(let j = 0; j < 25; j++) pl.items.push(j % 9 === 8 ? {id: uid(), kind: "silence", seconds: 120, name: "Silence", order: j} : {id: uid(), kind: "track", refId: lib[(f * 300 + k * 25 + j) % n].id, order: j});
        folder.children.push(pl);
      }
      tree.push(folder);
    }
    r.library = lib; r.tree = tree; delete r.settings.starterPlaylistId;
    await window.__dbg.saveState();
    if(withAudio){
      for(let i = 0; i < n - waiting; i++){ const bytes = new Uint8Array(2000 + i); bytes[0] = 0xff; bytes[1] = 0xfb; await window.__dbg3.put("audio", {id: lib[i].id, blob: new Blob([bytes], {type: "audio/mpeg"})}); }
      await window.__dbg.saveState();
    }
  }, n, !!withAudio, waiting || 0);
}
// The page left alone for `ms`: timers fired, the main thread's time, long tasks.
async function idle(s, label, ms, rate){
  await s.p.evaluate(()=> window.__timersReset());
  const b0 = await s.busy(), t0 = Date.now();
  await sleep(ms);
  const b1 = await s.busy(), secs = (Date.now() - t0) / 1000;
  const r = await s.p.evaluate(()=> ({t: window.__timers.byKey, long: window.__long}));
  const rows = Object.entries(r.t).map(([k, v])=> ({k, ...v})).filter(x=> x.fired).sort((a, b)=> b.ms - a.ms || b.fired - a.fired);
  const fired = rows.reduce((a, x)=> a + x.fired, 0), inThem = rows.reduce((a, x)=> a + x.ms, 0);
  console.log(`\n== ${label}: left alone for ${secs.toFixed(0)} s, CPU x${rate}`);
  console.log(`   timers and frames fired: ${(fired / secs * 60).toFixed(0)} a minute, ${(inThem / secs * 60).toFixed(0)} ms of work a minute in them`);
  console.log(`   the main thread was busy ${((b1 - b0) / secs * 60).toFixed(2)} s a minute` + (r.long.length ? `; ${r.long.length} tasks over 50 ms, the longest ${Math.max(...r.long)} ms` : '; no task over 50 ms'));
  for(const x of rows.slice(0, 10)) console.log(`     ${String(x.fired).padStart(5)} times ${x.ms.toFixed(1).padStart(8)} ms, longest ${x.max.toFixed(1).padStart(6)}  ${x.k}`);
}
// One call of the page's own code, five times: the middle time.
async function call(s, label, code, rate){
  const v = await s.p.evaluate(async (code)=>{ const out = []; for(let i = 0; i < 5; i++){ const t0 = performance.now(); await window.__ev(code); out.push(performance.now() - t0); } return out.sort((a, b)=> a - b); }, code);
  console.log(`   x${rate}  ${label.padEnd(66)} ${v[2].toFixed(0).padStart(6)} ms`);
}
module.exports = {sleep, open, seed, idle, call};
