// The 10-minute return to Playing and a folder import (2.9.043; report
// 2026-12-10-204037: 18 long teachings took about ten minutes to look
// through, and kr37 came back to no review and nothing imported).
// While the folder is looked through, the clock doesn't run; the review gets
// a full 10 minutes from when it opens; if they run out, the review is put
// aside (a line in the status bar, with Open), not closed, and comes back
// with its choices when Library or Edit Playlists opens again, after the
// PIN. The 10 minutes are shortened here (__p37IdleMs), the looking-through
// slowed (__p37SlowAnalyze). Fixture tests/www/stopimp (make-fixtures.sh):
// 25 tracks in two folders.
//   node idleimport.js
const puppeteer = require('puppeteer-core'); const path = require('path'); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const DIR = path.join(__dirname, 'www', 'stopimp', 'Set');
const IDLE = 3000;
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const p = await b.newPage(); p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
  await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(300);
  await p.evaluate((ms)=>{ window.__p37IdleMs = ms; window.__p37SlowAnalyze = 250; }, IDLE);
  const mode = ()=> p.evaluate(()=> (document.querySelector('.mode-tab.active') || {}).dataset?.mode || '');
  const bar = ()=> p.evaluate(()=>{ const b = document.getElementById('globalOperationBar'); return b && b.style.display !== 'none' ? b.textContent : ''; });
  const modal = ()=> p.evaluate(()=> document.querySelector('.modal-backdrop.show .modal')?.innerText || '');
  const log = ()=> p.evaluate(()=> window.__bglog().join('\n'));
  const count = ()=> p.evaluate(()=> window.__dbg.getRoot().library.length);
  const pick = async ()=>{
    const cdp = await p.target().createCDPSession();
    const {root} = await cdp.send('DOM.getDocument');
    const {nodeId} = await cdp.send('DOM.querySelector', {nodeId: root.nodeId, selector: '#bulkFolderInput'});
    await cdp.send('DOM.setFileInputFiles', {nodeId, files: [DIR]});
    for(let i=0; i<80; i++){ await sleep(100); if(await p.$('#analyzingFolderFile')) return true; }
    return false;
  };
  const waitReview = async ()=>{ for(let i=0; i<120; i++){ await sleep(150); if(/Review before importing/i.test(await modal())) return true; } return false; };
  const before = await count();

  // 1. Looking through for longer than the 10 minutes: no return to Playing.
  await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(200);
  ok(await pick(), 'the folder import starts by looking through the folder');
  const t0 = Date.now();
  await sleep(IDLE + 1500);
  const mid = {mode: await mode(), modal: await modal()};
  ok(mid.mode === 'library' && /Analyzing folder/.test(mid.modal), 'still on Library, still looking through, after the 10 minutes (' + mid.mode + ', ' + mid.modal.replace(/\n/g, ' | ').slice(0, 50) + ')');
  ok(await waitReview(), 'the review opens when it\'s done (' + Math.round((Date.now() - t0) / 1000) + ' s in)');
  // A choice made in the review, to see it kept.
  const folders = await p.evaluate(()=>{ const c = document.getElementById('reviewFolderPlaylists'); if(!c) return null; c.checked = !c.checked; c.dispatchEvent(new Event('change')); return c.checked; });
  const opened = Date.now();
  await sleep(IDLE - 1200);
  ok(/Review before importing/i.test(await modal()) && await mode() === 'library', 'the review gets its own full 10 minutes, not what was left');

  // 2. The 10 minutes run out with the review open: put aside, not closed.
  for(let i=0; i<60 && await mode() !== 'playing'; i++) await sleep(150);
  await sleep(300);
  const aside = {mode: await mode(), modal: await modal(), bar: await bar(), log: await log()};
  ok(aside.mode === 'playing' && Date.now() - opened >= IDLE - 200, 'back to Playing when they run out (' + aside.mode + ')');
  ok(!aside.modal, 'no dialog over Playing (' + aside.modal.slice(0, 40) + ')');
  ok(/Review before importing: waiting for you/.test(aside.bar) && /Open/.test(aside.bar), 'the status bar says the review is waiting, with Open (' + aside.bar + ')');
  ok(/import: its review put aside by the 10-minute return to Playing/.test(aside.log), 'the playback log says so');
  ok(await count() === before, 'nothing imported meanwhile');

  // 3. Library opened again: the review comes back as it was.
  await p.evaluate(()=> document.querySelector('.mode-tab[data-mode="library"]').click());
  ok(await waitReview(), 'opening Library brings the review back');
  const kept = await p.evaluate(()=>{ const c = document.getElementById('reviewFolderPlaylists'); return c ? c.checked : null; });
  ok(kept === folders, 'with the choice made before (folders as playlists: ' + kept + ')');
  ok(!/waiting for you/.test(await bar()), 'and gone from the status bar');
  ok(/import: its review brought back/.test(await log()), 'the playback log says it came back');

  // 4. Aside again, with a PIN: Open in the bar asks for it first.
  await p.evaluate(()=>{ window.__dbg.getRoot().settings.pin = '4321'; });
  for(let i=0; i<60 && await mode() !== 'playing'; i++) await sleep(150);
  await sleep(300);
  ok(await mode() === 'playing' && /waiting for you/.test(await bar()), 'put aside a second time');
  await p.evaluate(()=>{ const btn = [...document.querySelectorAll('#globalOperationBar button')].find(x=> /Open/.test(x.textContent)); btn && btn.click(); });
  await sleep(400);
  ok(/Enter PIN/.test(await modal()) && !/Review before importing/i.test(await modal()), 'Open asks for the PIN first');
  await p.evaluate(()=>{ document.getElementById('pinInput').value = '4321'; document.getElementById('pinGo').click(); });
  ok(await waitReview(), 'the PIN given, the review comes back');
  ok(await mode() === 'library', 'on Library');

  // 5. Import from the review brought back.
  await p.evaluate(()=> document.getElementById('folderImportGo').click());
  for(let i=0; i<200 && await count() < before + 25; i++) await sleep(150);
  ok(await count() === before + 25, 'Import brings in the 25 tracks (' + (await count() - before) + ')');
  ok(!/waiting for you/.test(await bar()), 'nothing left waiting in the bar');

  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
