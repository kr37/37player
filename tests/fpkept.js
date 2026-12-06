// The library's fingerprint, made once for each change (2.8.031; the
// timing audit's fix 7, finding 2.5: the backup indicator made up to five
// at each change in the sync's status, each file and each piece).
// - ten indicator updates with nothing changed: none made afresh;
// - a track renamed and saved: the fingerprint changes at once (while the
//   save waits too), and the backup button asks again;
// - a recording stored (storageRev): it changes;
// - each time it's the same as one made from scratch.
//   node fpkept.js     (needs only the page server; www/ten.mp3 from make-fixtures.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await p.evaluate(async()=>{
    const r = window.__dbg.getRoot(); const blob = await (await fetch('ten.mp3')).blob();
    r.library = ['a', 'b', 'c'].map(id=> ({id, name: 'Track ' + id, filename: id + '.mp3', fileType: 'mp3', fileSize: blob.size, duration: 600}));
    for(const t of r.library) await window.__dbg3.put('audio', {id: t.id, blob});
    r.tree = [{id: 'pl', kind: 'playlist', name: 'P', items: ['a', 'b', 'c'].map((x, k)=> ({id: 'i' + x, kind: 'track', refId: x, order: k}))}];
    await window.__dbg.saveState();
  });
  await sleep(1500);
  const same = ()=> p.evaluate(()=> window.__fp.now() === window.__fp.of());
  const fp0 = await p.evaluate(()=> window.__fp.now());
  const m0 = await p.evaluate(()=> window.__fp.made());
  await p.evaluate(()=>{ for(let i = 0; i < 10; i++) window.__fp.indicator(); });
  const m1 = await p.evaluate(()=> window.__fp.made());
  ok(m1 === m0 && await same(), 'ten indicator updates, nothing changed: none made afresh (' + m0 + ' → ' + m1 + ')');
  // A rename, while its save waits, and after.
  const during = await p.evaluate(()=>{ const r = window.__dbg.getRoot(); r.library[0].name = 'Renamed'; const pr = window.__dbg.saveState(); const fp = window.__fp.now(); return pr.then(()=> fp); });
  ok(during !== fp0, 'a rename: a new fingerprint while its save waits');
  await sleep(300);
  const fp1 = await p.evaluate(()=> window.__fp.now());
  ok(fp1 === during && await same(), 'and the same once saved, as one made from scratch');
  const m2 = await p.evaluate(()=>{ const a = window.__fp.made(); for(let i = 0; i < 10; i++) window.__fp.indicator(); return window.__fp.made() - a; });
  ok(m2 <= 1, 'then kept again (' + m2 + ' made in ten updates)');
  // A recording stored: storageRev
  await p.evaluate(async()=>{ const blob = await (await fetch('ten.mp3')).blob(); await window.__dbg3.put('audio', {id: 'b', blob}); });
  const fp2 = await p.evaluate(()=> window.__fp.now());
  ok(fp2 !== fp1 && await same(), 'a recording stored: a new fingerprint');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
