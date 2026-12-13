// Review changes and What's on this device open at once (2.8.032; the
// timing audit's fix 8, finding 2.6: a press waited for a sync round under
// way, up to 10 s, before anything was shown).
// - with a round under way, each page is there at once, saying Checking…,
//   and fills once the round has ended;
// - What's on this device holds sending and receiving from the moment it
//   opens, Review changes once it has loaded; closed (by Escape too), the
//   hold is gone and the notice board carries a waiting file on (2.9.056);
// - closed while it waits: nothing more happens.
//   node rvopen.js <code>
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php', APP = process.env.APP || 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer})); if(s.st!=='syncing' && !s.tr) return; await sleep(250); } };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.accept());
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await p.evaluate(async()=>{
    const r = window.__dbg.getRoot(), blob = await (await fetch('/ten.mp3')).blob();
    r.library = [{id: 't1', name: 'One', filename: 't1.mp3', fileType: 'mp3', duration: 1, fileSize: blob.size, audioRev: 'r1'}];
    await window.__dbg3.put('audio', {id: 't1', blob});
    r.tree = [{id: 'pl1', kind: 'playlist', name: 'P1', items: [{id: 'i1', kind: 'track', refId: 't1'}]}];
    delete r.settings.starterPlaylistId; await window.__dbg.saveState();
  });
  await p.evaluate((c,u)=> window.__dbg3.join(u,c,'MacBook'), CODE, URL_SYNC); await waitIdle(p); await sleep(2500); await waitIdle(p);
  const shown = ()=> p.evaluate(()=>{ const el = document.getElementById('reviewPage'); return el ? el.innerText.replace(/\s+/g, ' ').slice(0, 80) : ''; });
  for(const [what, open, state] of [["What's on this device", 'choose', 'chooseState'], ['Review changes', 'review', 'rvState']]){
    await p.evaluate(()=> window.__rvwait.running(true));
    const t0 = Date.now();
    p.evaluate((o)=>{ window.__rvwait[o](); }, open);
    await sleep(150);
    const at = await shown();
    ok(/Checking/.test(at), what + ': shown at once with a round under way, saying Checking… (' + at + ', ' + (Date.now() - t0) + ' ms)');
    // What's on this device holds sending and receiving from the moment it opens (2.9.056).
    if(open === 'choose') ok(await p.evaluate(()=> window.__hold()) === 'choose', what + ': sending and receiving are held from the moment it opens, still Checking…');
    await sleep(1000);
    ok(!await p.evaluate((s)=> window.__rvwait[s](), state), what + ': still waiting for the round');
    await p.evaluate(()=> window.__rvwait.running(false));
    let filled = false;
    for(let i = 0; i < 40 && !filled; i++){ await sleep(200); filled = await p.evaluate((s)=> window.__rvwait[s](), state); }
    ok(filled && !/^Checking/.test(await shown()), what + ': filled once the round ended (' + (await shown()) + ')');
    const held = await p.evaluate(()=> window.__hold());
    ok(held === (open === 'choose' ? 'choose' : 'review'), what + ': sending and receiving held while it\'s open (' + held + ')');
    const w = await p.evaluate((f)=> window.__board.until(f, 'a file waiting to go'), open === 'choose' ? 'noChoose' : 'noReview');
    await sleep(300);
    ok((await p.evaluate((i)=> window.__board.rec(i), w)).called === 0, what + ': a file that waits isn\'t carried on while it\'s open');
    // Closed as the Escape key closes it (closeSharedReview, not the page's own Close).
    await p.evaluate((o)=>{ if(o === 'choose') document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'})); else window.__rvwait.close(); }, open); await sleep(300);
    ok(await p.evaluate(()=> window.__hold()) === null && !(await shown()), what + ': closed, the hold is gone');
    ok((await p.evaluate((i)=> window.__board.rec(i), w)).called === 1, what + ': and the notice board carries the file on');
  }
  // Closed while waiting: nothing more.
  await p.evaluate(()=> window.__rvwait.running(true));
  p.evaluate(()=>{ window.__rvwait.choose(); }); await sleep(200);
  await p.evaluate(()=> window.__rvwait.close()); await sleep(200);
  await p.evaluate(()=> window.__rvwait.running(false)); await sleep(1500);
  ok(!(await shown()) && !await p.evaluate(()=> window.__rvwait.chooseState()), 'closed while waiting: nothing opens after');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
