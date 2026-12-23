// One recording analysed at a time (2.12.027). A recording that arrives
// with no waveform is given one here (sharedQueuePeaks), and the
// background scan measures the loudness of any track without it
// (measureMissingLoudness): the two ran side by side and on the same
// recording, each decoding it whole (a Pixel taking an offering, 19 Dec
// 2026: pairs of analyses, 400 to 670 MB for a minute).
// - three recordings arrive with no waveform and no loudness: never two
//   analyses at once, and each recording is analysed once, its loudness
//   kept from the analysis that made its waveform;
// - a track with a waveform and no loudness is still measured by the scan,
//   in its turn;
// - Duplicates' measuring takes its turn too.
//   node anaturn.js     (needs only the page server; www/ten.mp3 from make-fixtures.sh)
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
  const idle = async (ms)=>{ for(let i=0; i<ms/250; i++){ const s = await p.evaluate(()=> Object.assign(window.__scans(), {now: window.__ana.now})); if(!s.wanted && !s.running && !s.timer && !s.now) return true; await sleep(250); } return false; };
  await idle(10000);
  const lib = ()=> p.evaluate(()=> window.__dbg.getRoot().library.map(t=> ({id: t.id, peaks: (t.peaks || []).length, flat: !t.peaks || t.peaks.every(v=> v === 0.15), loud: t.loudness ? (t.loudness.failed ? 'failed' : 'ok') : null})));
  const ana = ()=> p.evaluate(()=> ({max: window.__ana.max, calls: window.__ana.calls.slice()}));
  const done = async (test, ms)=>{ for(let i=0; i<ms/250; i++){ if(test(await lib())) return true; await sleep(250); } return false; };

  // ---- Three recordings arrive with no waveform and no loudness. Each
  // analysis is held a second and a half, so the scan (2.5 s after a
  // recording is written) comes while the queue is at work.
  await p.evaluate(async()=>{
    window.__ana.on = true; window.__ana.slow = 1500;
    const blob = await (await fetch('ten.mp3')).blob(), r = window.__dbg.getRoot();
    for(const id of ['a', 'b', 'c']){ r.library.push({id, name: id, duration: 600, nativeRateChecked: 1}); }
    await window.__dbg.saveState();
    for(const id of ['a', 'b', 'c']){ await window.__dbg3.put('audio', {id, blob}); window.__queuePeaks(id); }
  });
  ok(await done(l=> l.every(t=> t.peaks > 2 && !t.flat && t.loud), 90000), 'the three have their waveforms and loudness: ' + JSON.stringify(await lib()));
  ok(await idle(20000), 'and nothing is left waiting or running');
  let a = await ana();
  ok(a.max === 1, 'never two analyses at once (the most at once: ' + a.max + ')');
  ok(a.calls.length === 3 && a.calls.every(c=> c === 'waveform'), 'each recording analysed once, by the analysis that made its waveform: ' + JSON.stringify(a.calls));
  ok((await lib()).every(t=> t.loud === 'ok'), 'its loudness kept from that analysis, not measured again');

  // ---- A track with a waveform and no loudness: the scan's own work, in turn
  await p.evaluate(async()=>{
    window.__ana.calls.length = 0; window.__ana.max = 0;
    const blob = await (await fetch('ten.mp3')).blob(), r = window.__dbg.getRoot();
    r.library.push({id: 'd', name: 'd', duration: 600, peaks: r.library[0].peaks.slice(), nativeRateChecked: 1});
    r.library.push({id: 'e', name: 'e', duration: 600, nativeRateChecked: 1});
    await window.__dbg.saveState();
    await window.__dbg3.put('audio', {id: 'd', blob}); await window.__dbg3.put('audio', {id: 'e', blob});
    await new Promise(res=> setTimeout(res, 2700)); // the scan has taken up d
    window.__queuePeaks('e');
  });
  ok(await done(l=> l.every(t=> t.peaks > 2 && !t.flat && t.loud), 90000), 'a track with a waveform and no loudness is measured by the scan, and one arriving meanwhile gets its waveform');
  await idle(20000);
  a = await ana();
  ok(a.max === 1, 'the scan and the arriving recording one after the other (the most at once: ' + a.max + ')');
  ok(a.calls.filter(c=> c === 'loudness:d').length === 1 && a.calls.filter(c=> c === 'waveform').length === 1 && a.calls.length === 2, 'each once: ' + JSON.stringify(a.calls));

  // ---- Duplicates' measuring takes its turn
  await p.evaluate(async()=>{
    window.__ana.calls.length = 0; window.__ana.max = 0;
    const blob = await (await fetch('ten.mp3')).blob(), r = window.__dbg.getRoot();
    r.library.push({id: 'f', name: 'f', duration: 600, nativeRateChecked: 1});
    await window.__dbg.saveState();
    await window.__dbg3.put('audio', {id: 'f', blob});
    window.__queuePeaks('f');
    await new Promise(res=> setTimeout(res, 300));
    window.__dupMeasure([r.library.find(t=> t.id === 'a')]);
  });
  await sleep(1000);
  ok(await idle(40000), 'Duplicates measuring a track while a waveform is being made: both finish');
  a = await ana();
  ok(a.max === 1 && a.calls.includes('loudness:a') && a.calls.includes('waveform'), 'one after the other (the most at once: ' + a.max + '; ' + JSON.stringify(a.calls) + ')');

  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
