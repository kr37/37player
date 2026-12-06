// The record of slow presses and a busy page (2.8.029; the timing audit's
// fix 3, finding 2.9): two lines for the playback log, only when slow.
// - a real click on Play, Pause and Next, the page free: nothing logged;
// - a click on Next while the page's thread is held 1.6 s: logged, with how
//   long before 37 Player saw it;
// - a press counted from 1.5 s before (as a busy page would): "took 1.5 s
//   (playing)", what was under way; a Pause the same, "(paused)";
// - a second press ends the first ("another press came first");
// - the busy watch: a 2.5 s hold of the page's thread is logged once,
//   "busy for 2.5 s"; a second within the minute isn't, until the minute is
//   up; the watch doesn't run while the window is hidden.
//   node presslog.js     (needs only the page server; www/ten.mp3 from make-fixtures.sh)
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
    const tr = (id, name)=> ({id, name, filename: id + '.mp3', fileType: 'mp3', fileSize: blob.size, duration: 600, peaks});
    r.library = [tr('a', 'Alpha'), tr('b', 'Beta'), tr('c', 'Gamma'), tr('d', 'Delta')];
    for(const t of r.library) await window.__dbg3.put('audio', {id: t.id, blob});
    r.tree = [{id: 'pl', kind: 'playlist', name: 'P', items: ['a', 'b', 'c', 'd'].map((x, k)=> ({id: 'i' + x, kind: 'track', refId: x, order: k}))}];
    r.settings.levelMode = 'off';
    await window.__dbg.saveState();
    window.__dbg.setMode('playing');
  });
  await sleep(600);
  const lines = (re)=> p.evaluate((src)=> window.__log().filter(l=> new RegExp(src).test(l)).map(l=> l.replace(/^.*?(AM|PM)  /, '')), re.source);
  const paused = ()=> p.evaluate(()=> document.getElementById('audioEl').paused);
  const click = async(id)=>{ await p.click('#' + id); await sleep(1200); };

  // Real clicks, the page free: nothing logged.
  await p.evaluate(()=> window.__play('ia')); await sleep(1500);
  await p.evaluate(()=> window.__presslog.toggle()); await sleep(500);
  ok(await paused(), 'paused, to start from');
  await click('btnPlay'); const playing1 = !await paused();
  await click('btnPlay'); const paused1 = await paused();
  await click('btnNext'); await sleep(500);
  ok(playing1 && paused1, 'Play and Pause by click work as before');
  ok((await lines(/a press of/)).length === 0, 'quick presses: nothing logged (' + JSON.stringify(await lines(/a press of/)) + ')');

  // A click on Next while the page's thread is held 1.6 s.
  await click('btnPlay'); ok(!await paused(), 'playing again');
  const box = await (await p.$('#btnNext')).boundingBox();
  await p.evaluate(()=> setTimeout(()=>{ const t = performance.now(); while(performance.now() - t < 1600); }, 50));
  await sleep(150);
  await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await sleep(2500);
  let l = await lines(/a press of Next/);
  ok(l.length === 1 && /^a press of Next took [12]\.\d s \(playing\); 37 Player saw it 1\.\d s after the press/.test(l[0]), 'Next pressed while the page was busy: logged, and when it was seen (' + JSON.stringify(l) + ')');

  // A press counted from 1.5 s before: Play, then Pause.
  await p.evaluate(()=> window.__presslog.toggle()); await sleep(600);
  await p.evaluate(()=> window.__presslog.timed(1500, 'Play', 'playing', ()=> window.__presslog.toggle())); await sleep(1500);
  l = await lines(/a press of Play/);
  ok(l.length === 1 && /^a press of Play took 1\.\d s \(playing\); 37 Player saw it 1\.5 s after the press.*; under way now: .*playing/.test(l[0]), 'Play: how long, when seen, what was under way (' + JSON.stringify(l) + ')');
  await p.evaluate(()=> window.__presslog.timed(1500, 'Pause', 'paused', ()=> window.__presslog.toggle())); await sleep(800);
  l = await lines(/a press of Pause/);
  ok(l.length === 1 && /took 1\.\d s \(paused\)/.test(l[0]) && await paused(), 'Pause the same, "(paused)" (' + JSON.stringify(l) + ')');

  // A second press ends the first.
  await p.evaluate(()=>{ window.__presslog.timed(2000, 'Next', 'playing', ()=> new Promise(()=>{})); }); await sleep(200);
  ok(await p.evaluate(()=> window.__presslog.pending()) === 'Next', 'a press waiting');
  await p.evaluate(()=> window.__presslog.timed(0, 'Previous', 'done', ()=> null)); await sleep(300);
  l = await lines(/a press of Next took 2\.\d s \(another press came first\)/);
  ok(l.length === 1 && !(await lines(/a press of Previous/)).length, 'a second press ends the first, and a quick one says nothing (' + JSON.stringify(l) + ')');

  // The busy watch.
  ok(await p.evaluate(()=> window.__presslog.watchOn()), 'the busy watch runs while on screen');
  await p.evaluate(()=> window.__presslog.busyFlush());
  await p.evaluate(()=> setTimeout(()=>{ const t = performance.now(); while(performance.now() - t < 2500); }, 10)); await sleep(4000);
  l = await lines(/the page was busy/);
  ok(l.length === 1 && /^the page was busy for [12]\.\d s \(a once-a-second watch ran that late; under way: /.test(l[0]), 'a 2.5 s hold: logged once (' + JSON.stringify(l) + ')');
  await p.evaluate(()=> setTimeout(()=>{ const t = performance.now(); while(performance.now() - t < 3000); }, 10)); await sleep(4500);
  ok((await lines(/the page was busy/)).length === 1, 'a second within the minute: not yet');
  await p.evaluate(()=> window.__presslog.busyFlush()); await sleep(1500);
  l = await lines(/the page was busy/);
  ok(l.length === 2 && /busy for [23]\.\d s/.test(l[1]), 'the next line has it (' + JSON.stringify(l.slice(1)) + ')');
  // Hidden: no watch.
  await p.evaluate(()=>{ Object.defineProperty(document, 'hidden', {configurable: true, get: ()=> true}); document.dispatchEvent(new Event('visibilitychange')); });
  ok(!await p.evaluate(()=> window.__presslog.watchOn()), 'hidden: the watch stops');
  await p.evaluate(()=>{ Object.defineProperty(document, 'hidden', {configurable: true, get: ()=> false}); document.dispatchEvent(new Event('visibilitychange')); });
  ok(await p.evaluate(()=> window.__presslog.watchOn()), 'shown: it runs again');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
