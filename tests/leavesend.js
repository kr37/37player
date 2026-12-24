// Leaving the screen with a change not yet sent (2.11.010, the Android app):
// the round goes at once, under its own words in the busy notification,
// not 8 s later, when Android won't start the notification for an app off
// screen (kr37's Pixel 6a froze ~70 s after leaving, files unsent). Through
// the stand-in shell (__fakeBusy) and the test sync server:
//  - a change, then leaving at once: "Sending changes to the shared
//    library…" is said at once, and the server has the change long before
//    the round's 8 s;
//  - off screen, "nothing under way" waits 3 s (one job ending as the next
//    begins would stop the notification, which Android won't start again);
//  - a round's own saves are no change to send: leaving after it says
//    nothing; nor does leaving without `busy`.
//   tests/run-all.sh leavesend
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
const SHELL = fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modalText = (p)=> p.evaluate(()=> [...document.querySelectorAll('.modal')].filter(m=> m.offsetParent !== null).map(m=> m.innerText).join(' | '));
const waitModal = async (p, re, ms)=>{ for(let i = 0; i < (ms || 15000) / 200; i++){ const tx = await modalText(p).catch(()=> ''); if(re.test(tx)) return tx; await sleep(200); } return ''; };
async function start(b, busy){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
  p.on('dialog', async d=> d.accept());
  await p.evaluateOnNewDocument((shell, busy)=>{
    window.__noAutoConverter = true; window.__fakeShellNoPlace = true; window.__fakeShellSlowRoute = true; window.__fakeBusy = busy;
    window.__fakeBusySaid = []; window.__fakeBusyAt = [];
    (0, eval)(shell);
  }, SHELL, busy);
  await p.goto(APP, {waitUntil: 'domcontentloaded'});
  await waitModal(p, /Where should your libraries live/);
  await clickText(p, '.modal button', '^Use this place$'); await sleep(1500);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await sleep(1500);
  return p;
}
const hide = (p)=> p.evaluate(()=>{ Object.defineProperty(document, 'hidden', {get: ()=> true, configurable: true}); Object.defineProperty(document, 'visibilityState', {get: ()=> 'hidden', configurable: true}); window.__hiddenAt = Date.now(); document.dispatchEvent(new Event('visibilitychange')); });
const show = (p)=> p.evaluate(()=>{ delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); });
const record = (p)=> p.evaluate(()=>{ window.__fakeBusySaid = []; window.__fakeBusyAt = []; const real = window.__TAURI_INTERNALS__.invoke; if(real.__rec) return; const f = (cmd, args, o)=>{ if(cmd === 'p37_busy') window.__fakeBusyAt.push(Date.now()); return real(cmd, args, o); }; f.__rec = true; window.__TAURI_INTERNALS__.invoke = f; });
const serverVersion = ()=> fetch('http://127.0.0.1:8870/sync.php?op=state', {headers: {'X-Library': encodeURIComponent(process.argv[2])}}).then(r=> parseInt(r.headers.get('X-Version'), 10)).catch(()=> -1);
const change = (p, name)=> p.evaluate(async(name)=>{ const r = window.__dbg.getRoot(); r.tree.push({id: 'pl' + Date.now(), kind: 'playlist', name, items: []}); await window.__dbg.saveState(); }, name);
async function joined(b, busy){
  const p = await start(b, busy);
  await p.evaluate((u, c)=> window.__dbg3.join(u, c, 'Phone'), 'http://127.0.0.1:8870/sync.php', process.argv[2]); await sleep(1500);
  for(let k = 0; k < 60 && (await p.evaluate(()=> window.__dbg3.status().state)) === 'syncing'; k++) await sleep(250);
  await sleep(1000);
  return p;
}
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  // ---- With busy (the Android app): a change, then leaving at once
  let p = await joined(b, true);
  const v0 = await serverVersion();
  // (Version 0: since 2.12.018 a device with nothing but the starter prayer puts nothing up when it joins.)
  ok(v0 >= 0, 'joined the test shared library (version ' + v0 + ')');
  await record(p);
  await change(p, 'Made just before leaving');
  await sleep(200); await hide(p);
  await sleep(600);
  let said = await p.evaluate(()=> window.__fakeBusySaid.slice());
  ok(said.includes('Sending changes to the shared library…'), 'leaving with a change waiting: its own words are said at once (' + JSON.stringify(said) + ')');
  await sleep(2200);
  const v1 = await serverVersion();
  ok(v1 === v0 + 1, 'the server has the change within 3 s of leaving, not 8 (version ' + v0 + ' → ' + v1 + ')');
  await sleep(2500);
  said = await p.evaluate(()=> window.__fakeBusySaid.slice());
  const at = await p.evaluate(()=> window.__fakeBusyAt.slice());
  const hiddenAt = await p.evaluate(()=> window.__hiddenAt);
  ok(said[said.length - 1] === null, 'once sent, nothing under way is said (' + JSON.stringify(said) + ')');
  const iNull = said.lastIndexOf(null), iWords = said.lastIndexOf('Sending changes to the shared library…');
  ok(iNull > iWords && at[iNull] - at[iNull - 1] >= 2900, 'off screen, that waits 3 s after the work ends (' + (at[iNull] - at[iNull - 1]) + ' ms)');
  ok(await p.evaluate(()=> window.__dbgLeave.waiting()) === false, 'the round\'s own saves leave no change waiting');
  // ---- Leaving with nothing waiting
  await show(p); await sleep(500); await record(p);
  await hide(p); await sleep(1500);
  said = await p.evaluate(()=> window.__fakeBusySaid.slice());
  ok(said.length === 0, 'leaving with nothing waiting says nothing (' + JSON.stringify(said) + ')');
  await show(p);
  // ---- Without busy (every other app): the round waits its 8 s as before
  p = await joined(b, false);
  const w0 = await serverVersion();
  await change(p, 'Made just before leaving, elsewhere');
  await sleep(200); await hide(p); await sleep(2500);
  ok(await serverVersion() === w0, 'without busy, leaving doesn\'t hurry the round');
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
