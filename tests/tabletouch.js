// Library → Table by touch (2.9.074; kr37, 16 Dec 2026: on an iPad there
// was no way to select several tracks in the Table). As in Browse's Tracks:
// a tap selects one; hold, then slide selects a run (the Table scrolling,
// and drawing the rows it reaches, near its bottom edge); while a selection
// is under way a tap adds or takes away one; Done clears it. A swipe that
// starts moving at once still scrolls.
//   node tabletouch.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await b.newPage(); p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
  await p.setViewport({width: 1180, height: 820, isMobile: true, hasTouch: true, deviceScaleFactor: 1});
  await p.evaluateOnNewDocument(()=>{ window.__playableCheckMs = 600000; window.__noAutoConverter = true; });
  const settle = async()=>{ for(let i=0;i<4;i++){ await p.evaluate(()=>{ const m=document.querySelector('.modal'); if(!m) return; const b=[...m.querySelectorAll('button')].find(b=>/English|No, just start|Start a library|Skip|Finish|Close|OK|Not now/.test(b.textContent)) || m.querySelector('[data-close]'); b && b.click(); }); await sleep(300); } };
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(1000); await settle();
  // 300 tracks, "Track 001" to "Track 300", so the Table draws only some of them
  await p.evaluate(async()=>{
    const r = window.__dbg.getRoot();
    r.library = Array.from({length: 300}, (_, i)=> ({id: 't' + (i + 1), name: 'Track ' + String(i + 1).padStart(3, '0'), album: 'A', artist: 'X', duration: 60, peaks: [], trackNo: i + 1}));
    r.tree = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState();
  });
  await p.reload({waitUntil: 'networkidle0'}); await sleep(1200); await settle();
  await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(500);
  await p.evaluate(()=> document.querySelector('.lib-view-toggle button[data-view="table"]').click()); await sleep(600);
  await p.evaluate(()=>{ const th = [...document.querySelectorAll('#libTableWrap th[data-key]')].find(t=> t.dataset.key === 'name'); if(th && !th.classList.contains('sorted')) th.click(); }); await sleep(300);
  const row = (name)=> p.evaluate((name)=>{ const r = [...document.querySelectorAll('#libTableWrap tr.lt-row')].find(x=> x.querySelector('.c-name') && x.querySelector('.c-name').textContent.trim().startsWith(name)); if(!r) return null; const b = r.getBoundingClientRect(); return {x: b.left + 80, y: b.top + b.height / 2}; }, name);
  const sel = ()=> p.evaluate(()=> window.__libSel());
  const tap = async (pt)=>{ await p.touchscreen.tap(pt.x, pt.y); await sleep(450); };
  const order = await p.evaluate(()=> [...document.querySelectorAll('#libTableWrap tr.lt-row .c-name')].slice(0, 3).map(e=> e.textContent.trim()));
  console.log('first rows:', JSON.stringify(order));
  // a tap selects one
  await tap(await row('Track 002'));
  let s = await sel();
  ok(s.length === 1 && s[0] === 't2', 'a tap selects one track: ' + JSON.stringify(s));
  // hold, then slide: Track 003 to Track 006
  const a = await row('Track 003'), c = await row('Track 006');
  await p.touchscreen.touchStart(a.x, a.y); await sleep(650);
  for(let i = 1; i <= 8; i++){ await p.touchscreen.touchMove(a.x, a.y + (c.y - a.y) * i / 8); await sleep(40); }
  s = await sel();
  ok(JSON.stringify(s) === JSON.stringify(['t3','t4','t5','t6']), 'hold, then slide selects the run, as the finger moves: ' + JSON.stringify(s));
  await p.touchscreen.touchEnd(); await sleep(600);
  s = await sel();
  ok(JSON.stringify(s) === JSON.stringify(['t3','t4','t5','t6']), 'lifting keeps it (and the lift is no tap): ' + JSON.stringify(s));
  ok(await p.evaluate(()=> [...document.querySelectorAll('button')].some(b=> b.offsetParent && b.textContent.trim() === 'Done')), 'Done is offered');
  await p.screenshot({path: 'shots/tabletouch.png'});
  // a tap now adds one, and another takes one away
  await tap(await row('Track 009'));
  await tap(await row('Track 004'));
  s = await sel();
  ok(JSON.stringify(s) === JSON.stringify(['t3','t5','t6','t9']), 'then a tap adds Track 009 and another takes Track 004 away: ' + JSON.stringify(s));
  // Done clears it; a tap selects one again
  await p.evaluate(()=> [...document.querySelectorAll('button')].find(b=> b.offsetParent && b.textContent.trim() === 'Done').click()); await sleep(400);
  ok((await sel()).length === 0, 'Done clears the selection');
  await tap(await row('Track 007'));
  s = await sel();
  ok(s.length === 1 && s[0] === 't7', 'and a tap selects just one again: ' + JSON.stringify(s));
  // hold on Track 010 and rest the finger near the bottom: the Table scrolls and the run goes past what was drawn
  const d = await row('Track 010');
  const bottom = await p.evaluate(()=> document.getElementById('libTableWrap').getBoundingClientRect().bottom);
  await p.touchscreen.touchStart(d.x, d.y); await sleep(650);
  for(let i = 1; i <= 6; i++){ await p.touchscreen.touchMove(d.x, d.y + (bottom - 10 - d.y) * i / 6); await sleep(40); }
  await sleep(2500);
  await p.touchscreen.touchMove(d.x, bottom - 12); await sleep(200);
  await p.touchscreen.touchEnd(); await sleep(600);
  s = await sel();
  const top1 = await p.evaluate(()=> document.getElementById('libTableWrap').scrollTop);
  await sleep(1500);
  ok((await sel()).length === s.length && await p.evaluate(()=> document.getElementById('libTableWrap').scrollTop) === top1, 'once the finger lifts, it stops: no more scrolling, no more selected (' + s.length + ')');
  ok(await p.evaluate(()=> [...document.querySelectorAll('button')].some(b=> b.offsetParent && b.textContent.trim() === 'Done')), 'and Done is offered');
  const scrolled = await p.evaluate(()=> document.getElementById('libTableWrap').scrollTop);
  const n = s.length, last = s.map(x=> +x.slice(1)).sort((x, y)=> x - y);
  ok(scrolled > 200 && n >= 30 && last[0] === 10 && last.every((v, i)=> v === 10 + i), 'resting near the bottom scrolls the Table, and the run carries on unbroken past the rows first drawn: ' + n + ' tracks, 10 to ' + last[last.length - 1] + ', scrolled ' + scrolled);
  await p.screenshot({path: 'shots/tabletouch-long.png'});
  // a swipe that moves at once scrolls, and selects nothing new
  await p.evaluate(()=> [...document.querySelectorAll('button')].find(b=> b.offsetParent && b.textContent.trim() === 'Done').click()); await sleep(400);
  const top0 = await p.evaluate(()=> document.getElementById('libTableWrap').scrollTop);
  await p.touchscreen.touchStart(300, 500); for(let i = 1; i <= 6; i++){ await p.touchscreen.touchMove(300, 500 - i * 40); await sleep(20); } await p.touchscreen.touchEnd(); await sleep(600);
  ok((await sel()).length === 0, 'a quick swipe selects nothing');
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
})();
