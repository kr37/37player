// The background scans (the sample rates read again, and the loudness and
// waveform made for a track without them) run by events, not on a clock
// (2.9.038; the timing audit's fix 12, finding 2.15):
// - after the start, with nothing to do, nothing is left waiting or timed;
// - a track entry with no loudness but no new recording: nothing happens;
// - a recording written while on Playing, nothing playing: measured there
//   (2.9.039, kr37), then idle again;
// - while the Library's preview plays: wanted, with no timer at all, waiting
//   on the notice board (2.9.055; a look every 30 s before); the preview
//   stopped, the board wakes it 2 s later and it measures it;
// - a recording written while off screen: wanted, no timer at all; back on
//   screen, measured;
// - an old track's sample rate isn't read again in the background any more,
//   but by Check library (2.9.040), which also gives back conversion
//   attempts an old browser's missing AAC encoder used up.
//   node scanevents.js     (needs only the page server; www/ten.mp3 from make-fixtures.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; }); p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; window.__startJobsMs = 2000; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(700);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = [{id: 'pl1', kind: 'playlist', name: 'Session', items: []}]; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); window.__dbg.setMode('library'); });
  const scans = ()=> p.evaluate(()=> window.__scans());
  const idle = async (ms)=>{ for(let i=0; i<ms/250; i++){ const s = await scans(); if(!s.wanted && !s.running && !s.timer) return true; await sleep(250); } return false; };
  const track = (id)=> p.evaluate((id)=> (window.__dbg.getRoot().library.find(t=> t.id === id) || {}).loudness || null, id);
  const add = (id)=> p.evaluate(async(id)=>{ window.__dbg.getRoot().library.push({id, name: id, duration: 600, peaks: new Array(720).fill(0.15), nativeRateChecked: 1}); await window.__dbg.saveState(); }, id);
  const write = (id)=> p.evaluate(async(id)=>{ const blob = await (await fetch('ten.mp3')).blob(); await window.__dbg3.put('audio', {id, blob}); }, id);
  const measured = async (id, ms)=>{ for(let i=0; i<ms/250; i++){ if(await track(id)) return true; await sleep(250); } return false; };

  ok(await idle(10000), 'after the start, nothing to do: no scan wanted, none timed');
  await add('a'); await sleep(4000);
  ok(!(await track('a')) && await idle(500), 'a track entry with no loudness and no recording written: nothing runs');

  await p.evaluate(()=> window.__dbg.setMode('playing'));
  await write('a');
  ok(await measured('a', 30000), 'a recording written on Playing, nothing playing: measured there (2.9.039)');
  ok(await idle(15000), 'then nothing is left waiting or timed');
  await p.evaluate(()=> window.__dbg.setMode('library'));
  let s;

  // Held by something playing (the Library's preview): no timer, on the notice board.
  await add('c');
  // From a blob, as every recording plays: WebKit on GitHub refused the
  // file's own address (NotSupportedError), 18 Dec 2026.
  await p.evaluate(async()=>{ const a = document.getElementById('libPreviewAudio'); a.src = URL.createObjectURL(await (await fetch('ten.mp3')).blob()); a.muted = true; await a.play(); });
  await write('c'); await sleep(4000);
  s = await scans();
  ok(!(await track('c')) && s.wanted && !s.timer && s.onBoard && !s.running, 'held by the preview playing: wanted, no timer, waiting on the notice board (' + JSON.stringify(s) + ')');
  ok((await p.evaluate(()=> window.__board.list())).some(e=> e.what === 'the background scans' && e.facts.join() === 'nothingPlaying'), 'the board has it, waiting for nothing playing');
  await p.evaluate(()=> document.getElementById('libPreviewAudio').pause());
  ok(await measured('c', 12000), 'the preview stopped: woken by the board, and measured');
  ok(!(await p.evaluate(()=> window.__board.list())).length, 'and off the board');
  ok(await idle(15000), 'and idle again');

  await add('b');
  await p.evaluate(()=>{ Object.defineProperty(document, 'hidden', {configurable: true, get: ()=> true}); Object.defineProperty(document, 'visibilityState', {configurable: true, get: ()=> 'hidden'}); document.dispatchEvent(new Event('visibilitychange')); });
  await write('b'); await sleep(4000);
  s = await scans();
  ok(!(await track('b')) && s.wanted && !s.timer && !s.running, 'written off screen: wanted, and no timer at all (' + JSON.stringify(s) + ')');
  await p.evaluate(()=>{ Object.defineProperty(document, 'hidden', {configurable: true, get: ()=> false}); Object.defineProperty(document, 'visibilityState', {configurable: true, get: ()=> 'visible'}); document.dispatchEvent(new Event('visibilitychange')); });
  ok(await measured('b', 30000), 'back on screen: measured');
  ok(await idle(15000), 'and idle again');
  // Old tracks' sample rates: Check library's now, not the background's.
  await p.evaluate(async()=>{ window.__dbg.getRoot().library.push({id: 'r', name: 'r', duration: 600, peaks: new Array(720).fill(0.5), loudness: {i: -20}, sampleRate: 12345, nativeRateChecked: undefined, standardizeAttempts: 3, standardizeLastError: "This browser can't encode AAC"}); await window.__dbg.saveState(); });
  await write('r'); await sleep(6000);
  const rate = ()=> p.evaluate(()=>{ const t = window.__dbg.getRoot().library.find(t=> t.id === 'r'); return {rate: t.sampleRate, checked: t.nativeRateChecked, attempts: t.standardizeAttempts, err: t.standardizeLastError || null}; });
  let r = await rate();
  ok(r.rate === 12345 && !r.checked && await idle(1000), 'a recording written: its old sample rate isn\'t read again in the background (' + JSON.stringify(r) + ')');
  await p.evaluate(()=> window.__check.run());
  r = await rate();
  ok(r.rate !== 12345 && r.rate > 0 && r.checked === 1, 'Check library reads it from the file (' + JSON.stringify(r) + ')');
  ok(r.attempts === 0 && !r.err, 'and gives back the attempts an old missing AAC encoder used up');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
