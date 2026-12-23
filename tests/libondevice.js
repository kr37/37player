// What's on this device, from Library (2.12.024; kr37's iPad, report
// 2026-12-17-152044-cf914e): a device that holds only what's chosen has an
// "On this device" button on Library's bar, in Browse and in Table, opening
// the same page as Settings does. A device that holds everything has none.
// It appears when the device switches, without leaving Library.
//   node libondevice.js CODE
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
  const B = await device(b, 'B');
  await B.evaluate((c,u)=> window.__dbg3.join(u, c, 'Tablet'), CODE, URL_SYNC); await waitIdle(B);
  const btn = p=> p.evaluate(()=>{ const e = document.getElementById('libOnDevice'); return e && e.offsetParent !== null ? {label: e.textContent.trim(), tip: e.title, inBar: !!e.closest('#libCtxActions')} : null; });
  await B.evaluate(()=> window.__dbg.setMode('library')); await sleep(600);
  ok(await btn(B) === null, 'a device that holds everything has no "On this device" on Library\'s bar');
  // It switches to Only what I choose, staying on Library.
  await B.evaluate(()=> window.__choose.open()); await sleep(1500);
  for(const n of ['P2','P3','P4']) await tick(B, n);
  await B.evaluate(()=> document.getElementById('chGo').click()); await sleep(400);
  await clickText(B, '.modal button', '^Switch and apply$'); await sleep(2500); await waitIdle(B); await sleep(800);
  let r = await btn(B);
  ok(r && r.label === 'On this device' && r.tip === "What's on this device" && r.inBar, 'once it holds only what\'s chosen, the button is on Library\'s bar, without leaving Library: ' + JSON.stringify(r));
  await B.screenshot({path: 'shots/libondevice-browse.png'});
  await B.evaluate(()=> document.getElementById('libOnDevice').click()); await sleep(1500);
  ok(await B.evaluate(()=> !!document.querySelector('.choose-page') && /What's on this device/.test(document.querySelector('.choose-page').innerText)), 'it opens What\'s on this device');
  ok((await row(B, 'P1') || {}).state !== undefined && (await row(B, 'P3') || {}).state !== (await row(B, 'P1') || {}).state, 'with what this device holds ticked (P1 ' + JSON.stringify(await row(B, 'P1')) + ', P3 ' + JSON.stringify(await row(B, 'P3')) + ')');
  await clickText(B, '.choose-page #rvFoot button', '^(Cancel|Close)$'); await sleep(800);
  ok(await B.evaluate(()=> !document.querySelector('.choose-page')), 'and closes back to Library');
  // Table
  await B.evaluate(()=>{ const t = [...document.querySelectorAll('#libViewToggle button')].find(x=> /Table/.test(x.textContent)); t && t.click(); }); await sleep(800);
  r = await btn(B);
  ok(await B.evaluate(()=> document.getElementById('libraryScreen').classList.contains('lib-table-mode')) && r && r.inBar, 'in Table too: ' + JSON.stringify(r));
  // An iPad's width and a phone's: the search field gives way, nothing overflows.
  for(const [w, h, name] of [[820, 1180, 'ipad'], [412, 800, 'phone']]){
    await B.setViewport({width: w, height: h}); await sleep(600);
    for(const view of ['Browse', 'Table']){
      await B.evaluate((v)=>{ const t = [...document.querySelectorAll('#libViewToggle button')].find(x=> new RegExp(v).test(x.textContent)); t && t.click(); }, view); await sleep(600);
      const g = await B.evaluate(()=>{ const e = document.getElementById('libOnDevice'), h = document.querySelector('.library-header'), s = document.getElementById('libSearchInput'); if(!e) return null; const a = e.getBoundingClientRect(), hb = h.getBoundingClientRect(), sb = s.getBoundingClientRect(); return {left: Math.round(a.left), right: Math.round(a.right), width: innerWidth, headerScroll: h.scrollWidth - h.clientWidth, search: Math.round(sb.width), inside: a.top >= hb.top - 1 && a.bottom <= hb.bottom + 1}; });
      ok(g && g.left >= 0 && g.right <= g.width && g.headerScroll <= 1 && g.search >= 90 && g.inside, name + ', ' + view + ': the button is on the bar, in view, with the search field still usable ' + JSON.stringify(g));
      await B.screenshot({path: 'shots/libondevice-' + name + '-' + view.toLowerCase() + '.png'});
    }
  }
  // A holds everything still.
  await A.evaluate(()=> window.__dbg.setMode('library')); await sleep(600);
  ok(await btn(A) === null, 'the device that holds everything still has none');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
