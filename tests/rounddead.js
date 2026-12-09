// A sync round with no progress is given up (2.9.024; the timing audit's
// fix 11, the first report's 2.9), its limit 3 s here (10 minutes in
// use). With the base's read held for good, a full round: given up at the
// limit, its line naming the step ("reading the base"), the status an
// error, the round's lock let go, the next round set up. When the held read
// answers later, the round given up does nothing more (no line, no
// version). The next round goes through. A round slower than the limit
// that keeps making progress (each step under it) isn't given up.
//   node rounddead.js <code>
const puppeteer = require('puppeteer-core');
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer})); if(s.st!=='syncing' && !s.tr) return; await sleep(200); } };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width:1300,height:900});
  let errors = []; p.on('pageerror', e=>{ errors.push(e.message); console.log('PAGE ERROR:', e.message); });
  p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__roundStuckMs = 3000; });
  await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = [{kind: 'playlist', id: 'p1', name: 'Evening', items: []}]; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  await p.evaluate((c,u)=> window.__dbg3.join(u, c, 'Laptop'), CODE, URL_SYNC); await waitIdle(p); await sleep(1500); await waitIdle(p);
  await p.evaluate(()=> window.__early.cancelTimer());
  const log = ()=> p.evaluate(()=> window.__early.log());

  // The base's read held for good: a full round (Sync now's kind).
  await p.evaluate(()=> window.__rdead.hold());
  const n0 = await p.evaluate(()=> window.__early.logLen());
  const t0 = Date.now();
  await p.evaluate(()=>{ window.__done = false; window.__early.full(); });
  let running = true;
  for(let i = 0; i < 60 && running; i++){ await sleep(200); running = await p.evaluate(()=> window.__rdead.running()); }
  const ms = Date.now() - t0;
  ok(!running && ms >= 2800 && ms < 8000, 'the round with no progress is given up at the limit (' + ms + ' ms)');
  let l = (await log()).join('\n');
  ok(/a sync round made no progress for 3 s \(at: reading the base; under way: [^)]*\): given up, the next one in 3 minutes/.test(l), 'its line names the step (' + ((l.match(/a sync round made[^\n]*/) || [''])[0]).slice(0, 140) + ')');
  const st = await p.evaluate(()=> window.__dbg3.status());
  ok(st.state === 'error' && /no progress/.test(st.message), 'the status says it failed (' + st.state + ': ' + st.message + ')');
  const locks = await p.evaluate(()=> window.__rdead.locks());
  ok(!locks.some(n=> /sharedsync/.test(n)), 'its lock is let go (' + locks.join(', ') + ')');
  ok(await p.evaluate(()=> window.__rdead.timer()), 'the next round is set up');
  ok(!(await p.evaluate(()=> window.__rdead.round())), 'and no round counts as under way');

  // The held read answers now: the round given up does nothing more.
  const n1 = await p.evaluate(()=> window.__early.logLen());
  await p.evaluate(()=> window.__rdead.go());
  await sleep(2000);
  const n2 = await p.evaluate(()=> window.__early.logLen());
  l = (await log()).join('\n');
  ok(n2 === n1 && !/sync failed|saved version|received changes/.test((await log()).slice(-(n2 - n0 + 1)).join('\n')), 'the read answering later: the round given up writes nothing more (' + (n2 - n1) + ' new lines)');
  ok(!errors.length, 'no page errors (' + errors.join(' | ') + ')');

  // The next round goes through.
  await p.evaluate(()=> window.__early.cancelTimer());
  await p.evaluate(()=> window.__early.round()); await waitIdle(p);
  await p.evaluate(()=> window.__early.cancelTimer());
  const st2 = await p.evaluate(()=> window.__dbg3.status());
  ok(st2.state === 'idle', 'the next round goes through (' + st2.state + '; ' + (await log()).slice(-1)[0].slice(0, 80) + ')');

  // Slower than the limit in all, but each step under it: not given up.
  await p.evaluate(()=> window.__rdead.slow(1800));
  const gaveUp = async ()=> (await p.evaluate(()=> window.__early.log())).filter(x=> /no progress/.test(x)).length;
  const g0 = await gaveUp();
  await p.evaluate(()=> window.__early.full()); await waitIdle(p);
  await p.evaluate(()=> window.__early.cancelTimer());
  await p.evaluate(()=> window.__rdead.fast());
  l = (await log()).join('\n');
  const st3 = await p.evaluate(()=> window.__dbg3.status());
  const g1 = await gaveUp();
  ok(st3.state === 'idle' && g1 === g0, 'a round that keeps making progress, longer than the limit in all, isn\'t given up (' + st3.state + ', ' + (g1 - g0) + ' lines)');

  console.log(fails ? fails+' FAILED' : 'ALL OK'); await b.close();
})().catch(e=>{ console.error(e); process.exit(1); });
