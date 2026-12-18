// Failed sync rounds in a row share one line in the sync log, counted, as
// quiet rounds do (2.9.020; the timing audit's fix 11, kr37, 8 Dec 2026:
// the Pixel wrote "sync failed: token.php unreachable" every 3 minutes for
// 8 hours, report 2026-12-08-212838). Other words start a new line: another
// error, or a quiet round once the shared library answers again; over 10
// minutes since the last count, a line of its own. "still running" isn't
// written while the failed line is being counted.
//   node failline.js <code>
const puppeteer = require('puppeteer-core');
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer})); if(s.st!=='syncing' && !s.tr) return; await sleep(200); } };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width:1300,height:900});
  p.on('pageerror', e=>console.log('PAGE ERROR:', e.message));
  p.on('dialog', d=> d.dismiss());
  await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  await p.evaluate((c,u)=> window.__dbg3.join(u, c, 'Laptop'), CODE, URL_SYNC); await waitIdle(p); await sleep(1500); await waitIdle(p);
  await p.evaluate(()=> window.__early.cancelTimer());
  const round = async ()=>{ await p.evaluate(()=> window.__early.round()); await waitIdle(p); await p.evaluate(()=> window.__early.cancelTimer()); return p.evaluate(()=> window.__early.log().slice(-1)[0] || ''); };
  const len = ()=> p.evaluate(()=> window.__early.logLen());

  // The shared library out of reach: every request to it refused.
  let mode = 'up';
  await p.setRequestInterception(true);
  p.on('request', r=>{
    if(!/sync\.php/.test(r.url()) || mode === 'up') return r.continue();
    if(mode === 'down') return r.abort('connectionrefused');
    const cors = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*', 'Access-Control-Expose-Headers': '*'};
    if(r.method() === 'OPTIONS') return r.respond({status: 204, headers: cors, body: ''});
    r.respond({status: 500, contentType: 'text/plain', headers: cors, body: 'oops'});
  });
  mode = 'down';
  const n0 = await len();
  let last = await round();
  ok(/sync failed: /.test(last) && !/times/.test(last), 'a failed round: its line (' + last.slice(0, 90) + ')');
  const n1 = await len();
  ok(n1 === n0 + 1, 'one new line');
  for(let i = 0; i < 3; i++) last = await round();
  const n2 = await len();
  ok(n2 === n1 && /sync failed: .*, 4 times, the last at /.test(last), 'three more failed with the same words: no new line, counted (' + last.slice(0, 120) + ')');
  ok(await p.evaluate(()=> window.__early.counting()), 'while counted, "still running" isn\'t written (the counted line says it)');

  // Another error: a line of its own.
  mode = 'error';
  last = await round();
  const n3 = await len();
  ok(n3 === n2 + 1 && /sync failed: /.test(last) && !/times/.test(last), 'another error: a new line (' + last.slice(0, 90) + ')');
  last = await round();
  ok((await len()) === n3 && /, 2 times, /.test(last), 'and it counts in turn');

  // Over 10 minutes since the last count: a line of its own, so a gap shows.
  await p.evaluate(()=> window.__early.quietAgo(11 * 60 * 1000));
  last = await round();
  const n4 = await len();
  ok(n4 === n3 + 1 && !/times/.test(last), 'over 10 minutes after the last count: a new line');

  // Reachable again: the quiet round starts its own line.
  mode = 'up';
  last = await round();
  if(!/checked: nothing new/.test(last)) last = await round();
  ok(/checked: nothing new|received|saved version/.test(last) && !/sync failed/.test(last), 'reachable again: its own line (' + last.slice(0, 90) + ')');
  const st = await p.evaluate(()=> window.__dbg3.status().state);
  ok(st === 'idle', 'and the status is back to idle (' + st + ')');

  console.log(fails ? fails+' FAILED' : 'ALL OK'); await b.close();
})().catch(e=>{ console.error(e); process.exit(1); });
