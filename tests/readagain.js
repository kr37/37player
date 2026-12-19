// A track that won't load, read again (2.8.016; report
// 2026-12-03-224745-559cfb: a recording that had just arrived refused by
// Safari, and Play refused for 25 s after):
// - a track that fails as it starts is read again once and plays, the log
//   saying so with the stored file's and the copy's sizes;
// - failing again: said, with the dialog;
// - Play on a failed track reads it again, and it plays;
// - a track queued (not playing) that fails is read again but not played;
// - a track with no copy (no turning up) the same.
//   node readagain.js     (needs only the page server; www/ten.mp3 from make-fixtures.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; window.__playableCheckMs = 600000; window.__nextReadyMs = 600000; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await p.evaluate(async()=>{
    const r = window.__dbg.getRoot(); const blob = await (await fetch('ten.mp3')).blob();
    const peaks = Array.from({length: 720}, (_, i)=> 0.2 + (i % 5) / 10);
    const tr = (id, name, i)=> ({id, name, filename: id + '.mp3', fileType: 'mp3', fileSize: blob.size, duration: 600, peaks, loudness: {i, peak: 0.3}});
    r.library = [tr('q', 'Quiet', -30), tr('l', 'Loud', -12), tr('m', 'Middle', -30)];
    for(const t of r.library) await window.__dbg3.put('audio', {id: t.id, blob});
    r.tree = [{id: 'pl', kind: 'playlist', name: 'P', items: ['q', 'l', 'm'].map((x, k)=> ({id: 'i' + x, kind: 'track', refId: x, order: k}))}];
    r.settings.levelMode = 'track';
    await window.__dbg.saveState();
    window.__dbg.setMode('playing');
  });
  await sleep(600);
  const st = ()=> p.evaluate(()=>{ const a = document.getElementById('audioEl'); return {paused: a.paused, err: a.error && a.error.code, t: a.currentTime}; });
  const lines = (re)=> p.evaluate((src)=> window.__log().filter(l=> new RegExp(src).test(l)).map(l=> l.replace(/^.*?(AM|PM)  /, '')), re.source);
  const dialog = ()=> p.evaluate(()=> !!document.getElementById('audioMissingBody') && document.getElementById('audioMissingBody').offsetParent !== null);
  const closeDialog = ()=> p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  // Waits up to 8 s for a state (WebKit on GitHub takes a while to start a player).
  const stUntil = async (want)=>{ let s; for(let k = 0; k < 32; k++){ s = await st(); if(want(s)) break; await sleep(250); } return s; };
  const playingOk = s=> !s.paused && !s.err && s.t > 0.5;
  // What the playback log said, to see why when a check fails.
  const said = async (re)=> JSON.stringify((await lines(re)).slice(-6));

  // 1. Fails as it starts (a copy turned up): read again once, and plays
  await p.evaluate(()=> window.__badSource.set('q', 1));
  await p.evaluate(()=> window.__play('iq')); await sleep(1500);
  let s = await stUntil(playingOk), l = await lines(/Quiet/);
  ok(playingOk(s), 'a track that fails as it starts is read again and plays: ' + JSON.stringify(s) + (playingOk(s) ? '' : ' ' + await said(/./)));
  ok(l.some(x=> /^“Quiet” wouldn't load \(code 4\): as it started, read again from this device \(the stored file [\d.]+ MB, the copy turned up [\d.]+ MB\)$/.test(x)), 'the log says so, with the sizes: ' + JSON.stringify(l.filter(x=> /load/.test(x))));
  ok(!await dialog(), 'and no dialog');
  await p.evaluate(()=> window.__pause()); await sleep(300);

  // 2. Fails twice: said, with the dialog; Play then reads it again and it plays
  await p.evaluate(()=> window.__badSource.set('m', 2));
  await p.evaluate(()=> window.__play('im')); await sleep(2500);
  s = await st(); l = await lines(/Middle/);
  ok(!!s.err && s.paused, 'failing again, it stays stopped: ' + JSON.stringify(s));
  ok(l.some(x=> /^“Middle” still wouldn't load after reading it again \(code 4\)$/.test(x)), 'the log says it still wouldn\'t load');
  ok(await dialog(), 'and the dialog says it can\'t be played');
  await closeDialog(); await sleep(300);
  await p.evaluate(()=> window.__pause()); await sleep(1500);
  s = await stUntil(playingOk); l = await lines(/Middle/);
  ok(playingOk(s), 'Play on the failed track reads it again, and it plays: ' + JSON.stringify(s) + (playingOk(s) ? '' : ' ' + await said(/./)));
  ok(l.some(x=> /^“Middle” wouldn't load \(code 4\): Play pressed, read again/.test(x)), 'the log says Play read it again');
  await p.evaluate(()=> window.__pause()); await sleep(300);

  // 3. Queued, not playing: read again, not played
  await p.evaluate(()=> window.__badSource.set('q', 1));
  await p.evaluate(()=> window.__queueItem('iq')); await sleep(2000);
  s = await st(); l = await lines(/Quiet/);
  ok(s.paused && !s.err && l.filter(x=> /wouldn't load/.test(x)).length === 2, 'a queued track that fails is read again, and stays queued: ' + JSON.stringify(s));
  await p.evaluate(()=> window.__pause()); await sleep(1500);
  s = await st();
  ok(!s.paused && !s.err, 'and Play then plays it');
  await p.evaluate(()=> window.__pause()); await sleep(300);

  // 4. A track with no copy (the loud one: its own file)
  await p.evaluate(()=> window.__badSource.set('l', 1));
  await p.evaluate(()=> window.__play('il')); await sleep(1500);
  s = await stUntil(x=> !x.paused && !x.err && x.t > 0); l = await lines(/Loud/);
  ok(!s.paused && !s.err && l.some(x=> /^“Loud” wouldn't load \(code 4\): as it started, read again from this device \(the stored file [\d.]+ MB\)$/.test(x)), 'a track with no copy: read again and plays: ' + JSON.stringify(l.filter(x=> /load/.test(x))));

  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
