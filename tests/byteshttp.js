// Android's file bytes by the shell's file server (2.11.004; the android
// branch's shell, fileserver.rs): with p37_shell_info's bytes_http, the
// page's writes are PUTs and its reads GETs there, never fs_write or fs_read
// themselves. Through the stand-in shell (__fakeBytesHttp):
//  - a small file and one of 3 MB (read back in pieces) go in and come back
//    the same, all by the file server;
//  - a write the server refuses fails with the shell's reason;
//  - a read of a file that isn't there is asked of fs_read, and answers as
//    it did before;
//  - without bytes_http (every other app) nothing changes: fs_write, fs_read.
//   node byteshttp.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
const SHELL = fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modalText = (p)=> p.evaluate(()=> [...document.querySelectorAll('.modal')].filter(m=> m.offsetParent !== null).map(m=> m.innerText).join(' | '));
const waitModal = async (p, re, ms)=>{ for(let i = 0; i < (ms || 15000) / 200; i++){ const tx = await modalText(p).catch(()=> ''); if(re.test(tx)) return tx; await sleep(200); } return ''; };
async function start(b, fast){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
  p.on('dialog', async d=> d.accept());
  await p.evaluateOnNewDocument((shell, fast)=>{
    window.__noAutoConverter = true; window.__fakeShellNoPlace = true; window.__diskBlobMin = 1048576;
    window.__fakeShellSlowRoute = true; window.__fakeBytesHttp = fast;
    (0, eval)(shell);
  }, SHELL, fast);
  await p.goto(APP, {waitUntil: 'domcontentloaded'});
  await waitModal(p, /Where should your libraries live/);
  await clickText(p, '.modal button', '^Use this place$'); await sleep(1500);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await sleep(1500);
  return p;
}
const roundTrip = (p, id, n)=> p.evaluate(async(id, n)=>{
  const d = await window.__disk.storageOpen(window.__disk.id());
  const u = new Uint8Array(n); for(let i = 0; i < n; i++) u[i] = (i * 7 + 3) & 255;
  try{ await d.put('audio', {id, blob: new File([u], id + '.wav', {type: 'audio/wav'})}); }catch(err){ return {error: String(err && err.message || err)}; }
  const r = await d.get('audio', id); if(!r || !r.blob) return {error: 'not read back'};
  const back = new Uint8Array(await r.blob.arrayBuffer());
  let same = back.length === n; for(let i = 0; same && i < n; i++) if(back[i] !== u[i]) same = false;
  return {same, size: back.length};
}, id, n);
const counts = (p)=> p.evaluate(()=> ({puts: window.__fakeBytesPuts || 0, gets: window.__fakeBytesGets || 0, direct: window.__fakeDirectBytes || 0}));
const zero = (p)=> p.evaluate(()=>{ window.__fakeBytesPuts = 0; window.__fakeBytesGets = 0; window.__fakeDirectBytes = 0; });
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  // ---- With bytes_http (the Android app)
  let p = await start(b, true);
  await zero(p);
  let r = await roundTrip(p, 'small', 3000);
  ok(r.same, 'a small file goes in and comes back the same (' + JSON.stringify(r) + ')');
  r = await roundTrip(p, 'big', 3 * 1048576 + 17);
  ok(r.same, 'a 3 MB file goes in and comes back the same (' + JSON.stringify(r) + ')');
  let c = await counts(p);
  ok(c.puts >= 2 && c.gets >= 2 && c.direct === 0, 'all by the file server: no fs_write or fs_read asked directly (' + JSON.stringify(c) + ')');
  // A write the server refuses: the shell's reason.
  const refused = await p.evaluate(async()=>{
    const was = window.fetch;
    window.fetch = async (u, i)=> (i && i.method === 'PUT') ? new Response('no space left on the device', {status: 500}) : was(u, i);
    try{ const d = await window.__disk.storageOpen(window.__disk.id()); await d.put('audio', {id: 'refused', blob: new File([new Uint8Array(10)], 'r.wav')}); return 'written'; }
    catch(err){ return String(err && err.message || err); }
    finally{ window.fetch = was; }
  });
  ok(/no space left on the device/.test(refused), 'a refused write fails with the shell\'s reason (' + refused + ')');
  // A file that isn't there: asked of fs_read, as before.
  await zero(p);
  const missing = await p.evaluate(async()=>{ try{ const d = await window.__disk.storageOpen(window.__disk.id()); const r = await d.get('audio', 'not-there'); return r ? 'found?' : 'none'; }catch(err){ return 'error: ' + String(err && err.message || err); } });
  ok(missing === 'none', 'a file that isn\'t there reads as none (' + missing + ')');
  ok(!/slower route/.test(await p.evaluate(()=> window.__log().join('\n'))), 'Tauri\'s slower route never noticed');
  // ---- Without (every other app): as before.
  p = await start(b, false);
  await zero(p);
  r = await roundTrip(p, 'plain', 3000);
  c = await counts(p);
  ok(r.same && c.puts === 0 && c.gets === 0 && c.direct > 0, 'without bytes_http: fs_write and fs_read, as before (' + JSON.stringify(c) + ')');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
