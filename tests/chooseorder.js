// What's on this device keeps the shared library's order (2.8.025; kr37's
// Safari, 3 Dec 2026: playlists ticked a couple at a time "have been landing
// at the bottom of the organizer list, and so they've lost their correct
// order", and the shared library's order changed with them): a device
// holding P1 and P5 ticks P3, which lands between them, and the shared
// library's order is the same after both devices sync; the same inside a
// folder.
//   node chooseorder.js CODE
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
const findRow = (txt)=> [...document.querySelectorAll('.ch-row')].find(e=>{ const n = e.querySelector('.ch-name'); if(!n) return false; const c = n.querySelector('.ch-count'); return (n.textContent.slice(0, c ? n.textContent.length - c.textContent.length : undefined)).trim() === txt; });
const row = (p, txt)=> p.evaluate((src, txt)=>{ const findRow = eval(src); const r = findRow(txt); if(!r) return null; return {state: r.querySelector('.ch-box').className.replace('ch-box ', ''), isNew: !!r.querySelector('.ch-new')}; }, findRow.toString(), txt);
const tick = (p, txt)=> p.evaluate((src, txt)=>{ const findRow = eval(src); findRow(txt).querySelector('.ch-box').click(); }, findRow.toString(), txt);
const addPl = (p, name)=> p.evaluate(async(name)=>{ const r = window.__dbg.getRoot(); const t = r.library[0]; r.tree.push({id:'pl'+Math.random().toString(36).slice(2), kind:'playlist', name, order:r.tree.length, items:[{id:'it'+Math.random().toString(36).slice(2), kind:'track', refId:t.id, order:0}]}); await window.__dbg.saveState(); }, name);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'], protocolTimeout: 120000});
  const A = await device(b, 'A');
  await A.evaluate((files)=>{ const list = files.map(([rel,b64])=>{ const f = new File([Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], rel.split('/').pop()); Object.defineProperty(f,'webkitRelativePath',{value: rel}); return f; }); window.__dbg.bulkImportFolder(list); }, files);
  await sleep(2500); await A.evaluate(()=>{ const b=[...document.querySelectorAll('.modal .btn.primary')].pop(); b && b.click(); }); await sleep(4000);
  await A.evaluate(()=> document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(b=>b.click())); await sleep(500);
  await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); const t = r.library[0]; r.tree = ['P1','P2','P3','P4','P5'].map((n,k)=>({id:'pl'+n, kind:'playlist', name:n, order:k, items:[{id:'it'+n, kind:'track', refId:t.id, order:0}]})); await window.__dbg.saveState(); });
  await A.evaluate((c,u)=> window.__dbg3.join(u, c, 'Laptop'), CODE, URL_SYNC); await waitIdle(A);
  const order = p=> p.evaluate(()=> window.__dbg.getRoot().tree.slice().sort((a,b)=> (a.order||0)-(b.order||0)).map(n=> n.name + '@' + n.order).join(' '));
  const arr = p=> p.evaluate(()=> window.__dbg.getRoot().tree.map(n=> n.name).join(' '));
  const B = await device(b, 'B');
  await B.evaluate((c,u)=> window.__dbg3.join(u, c, 'Phone'), CODE, URL_SYNC); await waitIdle(B);
  // keep P1 and P5 only
  await B.evaluate(()=> window.__choose.open()); await sleep(1500);
  for(const n of ['P2','P3','P4']) await tick(B, n);
  await B.evaluate(()=> document.getElementById('chGo').click()); await sleep(400);
  await clickText(B, '.modal button', '^Switch and apply$'); await sleep(2500); await waitIdle(B);
  const before = await order(A);
  ok(await arr(B) === 'P1 P5', 'B holds P1 and P5: ' + await arr(B));
  // tick P3
  await B.evaluate(()=> window.__choose.open()); await sleep(1500);
  await tick(B, 'P3'); await sleep(200);
  await B.evaluate(()=> document.getElementById('chGo').click()); await sleep(3000); await waitIdle(B);
  ok(await arr(B) === 'P1 P3 P5', 'P3, ticked, lands between P1 and P5 as in the shared library: ' + await arr(B));
  await B.evaluate(()=> window.__dbg3.sync()); await sleep(3000); await waitIdle(B);
  await A.evaluate(()=> window.__dbg3.sync()); await sleep(3000); await waitIdle(A);
  ok(await arr(A) === 'P1 P2 P3 P4 P5', 'the shared library\'s order is unchanged, after both sync: ' + await arr(A));
  // inside a folder: A adds folder F with Q1 Q2 Q3; B ticks Q1 and Q3, then Q2
  await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); const t = r.library[0]; r.tree.push({id:'fF', kind:'folder', name:'F', order: 9, children: ['Q1','Q2','Q3'].map((n,k)=>({id:'pl'+n, kind:'playlist', name:n, order:k, items:[{id:'it'+n, kind:'track', refId:t.id, order:0}]}))}); await window.__dbg.saveState(); await window.__dbg3.sync(); });
  await sleep(3000); await waitIdle(A);
  await B.evaluate(()=> window.__dbg3.sync()); await sleep(2500); await waitIdle(B);
  const openF = async p=>{ await p.evaluate(()=>{ const t = document.querySelector('.ch-folder .ch-twist[data-twist="fF"]'); if(t && t.getAttribute('aria-expanded') !== 'true') t.click(); }); await sleep(400); };
  const inF = p=> p.evaluate(()=>{ const f = window.__dbg.getRoot().tree.find(n=> n.id === 'fF'); return f ? (f.children || []).slice().sort((a,b)=> a.order - b.order).map(n=> n.name).join(' ') : '(no F)'; });
  await B.evaluate(()=> window.__choose.open()); await sleep(1500);
  await openF(B);
  await tick(B, 'Q1'); await tick(B, 'Q3'); await sleep(200);
  await B.evaluate(()=> document.getElementById('chGo').click()); await sleep(3000); await waitIdle(B);
  await B.evaluate(()=> window.__choose.open()); await sleep(1500);
  await openF(B);
  await tick(B, 'Q2'); await sleep(200);
  await B.evaluate(()=> document.getElementById('chGo').click()); await sleep(3000); await waitIdle(B);
  ok(await inF(B) === 'Q1 Q2 Q3', 'inside a folder too: ' + await inF(B));
  await B.evaluate(()=> window.__dbg3.sync()); await sleep(3000); await waitIdle(B);
  await A.evaluate(()=> window.__dbg3.sync()); await sleep(3000); await waitIdle(A);
  ok(await inF(A) === 'Q1 Q2 Q3' && await arr(A) === 'P1 P2 P3 P4 P5 F', 'and the shared library\'s order there unchanged: ' + await inF(A) + ' / ' + await arr(A));
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close();
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
