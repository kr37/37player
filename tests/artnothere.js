// The sync log names the artwork a send pass finds nothing here to send for
// (2.8.026, logging only: kr37's Safari logged "sending 188 files" every round
// and sent none, 3 Dec 2026): a track marked with artwork that isn't stored,
// in a version the shared library has no file for, is named once, with what
// is here and what the shared library has; not again while nothing changes.
//   node artnothere.js CODE
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php', APP = 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modal = p=> p.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') ? (document.querySelector('.modal')?.innerText || '') : '');
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer, pend: Object.keys((window.__dbg3.pending()||{audio:{}}).audio).length})); if(s.st!=='syncing' && !s.tr && s.pend===0) return; await sleep(200); } };
const names = p=> p.evaluate(()=>{ const out=[]; (function w(a){ (a||[]).forEach(n=>{ if(n.kind==='playlist') out.push(n.name); if(n.children) w(n.children); }); })(window.__dbg.getRoot().tree); return out.sort().join('|'); });
const base = 'www/ovt'; const files = [];
(function walk(d){ for(const n of fs.readdirSync(d)){ const f = path.join(d,n); if(fs.statSync(f).isDirectory()) walk(f); else files.push([path.relative(base,f), fs.readFileSync(f).toString('base64')]); } })(base);
async function device(b, name){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; });
  p.on('pageerror', e=> console.log(name, 'PAGE ERROR:', e.message));
  p.on('dialog', d=>{ console.log(name, 'ALERT:', d.message()); d.dismiss(); });
  await p.setRequestInterception(true); p.on('request', r=> r.url().startsWith('http://localhost') || r.url().startsWith('http://127.0.0.1') ? r.continue() : r.abort());
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700);
  for(const x of ['^English$', '^Start a library on this device$','^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  return p;
}
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'], protocolTimeout: 120000});
  const A = await device(b, 'A');
  await A.evaluate((files)=>{ const list = files.map(([rel,b64])=>{ const f = new File([Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], rel.split('/').pop()); Object.defineProperty(f,'webkitRelativePath',{value: rel}); return f; }); window.__dbg.bulkImportFolder(list); }, files);
  await sleep(2500); await A.evaluate(()=>{ const b=[...document.querySelectorAll('.modal .btn.primary')].pop(); b && b.click(); }); await sleep(4000);
  await A.evaluate(()=> document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(b=>b.click())); await sleep(500);
  await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); const t = r.library[0]; r.tree = [{id:'plP', kind:'playlist', name:'P', order:0, items:[{id:'itP', kind:'track', refId:t.id, order:0}]}]; await window.__dbg.saveState(); });
  await A.evaluate((c,u)=> window.__dbg3.join(u, c, 'Laptop'), CODE, URL_SYNC); await waitIdle(A);
  const said = ()=> A.evaluate(()=> window.__sharedLog().filter(l=> /artwork files to send aren't stored/.test(l)));
  ok((await said()).length === 0, 'nothing said while every file is here');
  // A track marked with artwork that isn't stored here, in a version the shared library has no file for
  const id = await A.evaluate(async()=>{ const t = window.__dbg.getRoot().library[0]; t.hasArtwork = true; t.artRev = 'zz1'; await window.__dbg.saveState(); return t.id; });
  await A.evaluate(()=> window.__dbg3.sync()); await sleep(3000); await waitIdle(A);
  let l = await said();
  ok(l.length === 1 && /^.*1 artwork files to send/.test(l[0]) && /0 with another version there, 1 with none/.test(l[0]) && new RegExp('#' + id.slice(0, 8) + ', artwork version zz1; the shared library has no version; nothing stored here').test(l[0]), 'named once, with what\'s here and in the shared library: ' + (l[0] || '').replace(/^.*?\s\s/, ''));
  await A.evaluate(()=> window.__dbg3.sync()); await sleep(3000); await waitIdle(A);
  ok((await said()).length === 1, 'not said again while nothing changes');
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close();
})().catch(e=>{ console.log('ERR', e); process.exit(1); });
