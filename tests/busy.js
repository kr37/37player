// The Android app's busy notification (2.11.006; the android branch's
// shell, p37_busy): the page tells the app what its operation bar says, or
// that nothing is under way, so the app keeps going off screen with a
// notification saying what. Through the stand-in shell (__fakeBusy):
//  - at the start, nothing under way is said once (a notification left by
//    an earlier page goes);
//  - an import says what it's doing, its words at most every 2 s, and
//    nothing once it's done;
//  - without `busy` (every other app), nothing is asked.
//   node busy.js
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
async function importSome(p){
  await p.evaluate(async()=>{
    // The imported WAV stays as it is: converting it next is work under way too,
    // and takes over a minute in WebKit on GitHub (24 Dec 2026). This test is
    // the import's words.
    { const r = window.__dbg.getRoot(); r.formatPolicy = {preset: 'standard', when: 'untouched', noAsk: true}; await window.__dbg.saveState(); }
    const files = [];
    for(const [from, as] of [['ten.mp3', 'One.mp3'], ['w_mono48.wav', 'Two.wav'], ['ten.mp3', 'Three.mp3']]){ const blob = await (await fetch('/' + from)).blob(); files.push(new File([blob], as, {type: blob.type || 'audio/mpeg'})); }
    window.__dbg.bulkImportFolder(files);
  });
  for(let k = 0; k < 150; k++){ const h = await p.evaluate(()=> document.querySelector('.modal h3')?.textContent || ''); if(/Review/.test(h)) await clickText(p, '.modal button', '^Import$'); if(/Import finished/.test(h)){ await p.evaluate(()=> document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(x=>x.click())); return true; } await sleep(200); }
  return false;
}
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  // ---- With busy (the Android app)
  let p = await start(b, true);
  let said = await p.evaluate(()=> window.__fakeBusySaid.slice());
  ok(said.length === 1 && said[0] === null, 'at the start, nothing under way is said once (' + JSON.stringify(said) + ')');
  await p.evaluate(()=>{ window.__fakeBusySaid = []; const real = window.__TAURI_INTERNALS__.invoke; window.__TAURI_INTERNALS__.invoke = (cmd, args, o)=>{ if(cmd === 'p37_busy') (window.__fakeBusyAt = window.__fakeBusyAt || []).push(Date.now()); return real(cmd, args, o); }; });
  ok(await importSome(p), 'an import of three recordings finished');
  // (off screen, as a headless WebKit page may be, "nothing" waits 3 s: 2.11.010)
  // (the converter, should anything be queued for it all the same, is waited for too)
  for(let k = 0; k < 300 && (await p.evaluate(()=>{ const c = window.__conv && window.__conv.state(); return window.__fakeBusySaid.slice(-1)[0] !== null || !!(c && (c.running || c.queue.length)); })); k++) await sleep(200);
  await sleep(500);
  said = await p.evaluate(()=> window.__fakeBusySaid.slice());
  const at = await p.evaluate(()=> window.__fakeBusyAt.slice());
  const words = said.filter(x=> x !== null);
  ok(words.length >= 1 && words.every(x=> typeof x === 'string' && x.length > 0), 'while importing, what it is doing is said (' + JSON.stringify(words.slice(0, 3)) + ')');
  ok(said[said.length - 1] === null, 'once done, nothing under way is said');
  let tooClose = 0; for(let i = 1; i < said.length; i++) if(said[i] !== null && said[i - 1] !== null && at[i] - at[i - 1] < 1900) tooClose++;
  ok(tooClose === 0, 'its words go at most every 2 s (' + said.length + ' said)');
  // ---- Without busy (every other app)
  p = await start(b, false);
  await importSome(p);
  said = await p.evaluate(()=> window.__fakeBusySaid.slice());
  ok(said.length === 0, 'without busy, nothing is asked (' + said.length + ')');
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
