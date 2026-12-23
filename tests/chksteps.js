// Check library's steps chosen one by one (2.9.078, TODO Next #8, kr37
// 16 Dec 2026): Settings → Library cleanup's Check library box lists every
// step with its switch, its name, when it last ran on this device and
// "(recommended)"; the recommended ones start switched on; the button runs
// only those switched on (and is off with none), and each step's last run
// is kept for that step alone; a record of the old kind (one date for the
// whole check) counts for every step.
//   node chksteps.js CODE
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const APP = 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modal = p=> p.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') ? (document.querySelector('.modal')?.innerText || '') : '');
const base = 'www/ovt'; const files = [];
(function walk(d){ for(const n of fs.readdirSync(d)){ const f = path.join(d,n); if(fs.statSync(f).isDirectory()) walk(f); else files.push([path.relative(base,f), fs.readFileSync(f).toString('base64')]); } })(base);
const rows = p=> p.evaluate(()=> [...document.querySelectorAll('#chkSteps .chk-step')].map(r=>({
  step: r.querySelector('input').dataset.step, on: r.querySelector('input').checked,
  first: r.firstElementChild.classList.contains('switch'),
  name: r.querySelector('.chk-step-name').textContent, when: r.querySelector('.chk-step-when').textContent,
  rec: !!r.querySelector('.chk-step-rec') })));
const waitRows = async p=>{ for(let k=0;k<50;k++){ if((await rows(p)).length) return; await sleep(100); } };
const openCleanup = async p=>{ await p.evaluate(()=>{ window.__dbg.setMode('editing'); window.__dbg4.settings(); window.__dbg4.section('cleanup'); }); await sleep(400); await waitRows(p); };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'], protocolTimeout: 120000});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; });
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
  p.on('dialog', d=>{ console.log('ALERT:', d.message()); d.dismiss(); });
  await p.setRequestInterception(true); p.on('request', r=> r.url().startsWith('http://localhost') || r.url().startsWith('http://127.0.0.1') ? r.continue() : r.abort());
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700);
  for(const x of ['^English$', '^Start a library on this device$','^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  await p.evaluate((files)=>{ const list = files.map(([rel,b64])=>{ const f = new File([Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], rel.split('/').pop()); Object.defineProperty(f,'webkitRelativePath',{value: rel}); return f; }); window.__dbg.bulkImportFolder(list); }, files);
  await sleep(2500); await p.evaluate(()=>{ const b=[...document.querySelectorAll('.modal .btn.primary')].pop(); b && b.click(); }); await sleep(4000);
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(b=>b.click())); await sleep(500);
  // One track without a date added, so "dates" is recommended.
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); delete r.library[0].addedAt; await window.__dbg.saveState(); });

  await openCleanup(p);
  let r = await rows(p);
  ok(r.length === 10 && r.every(x=> x.first && x.name), 'ten steps (2.12.019 added the lengths), each line beginning with its switch: ' + r.map(x=> x.step).join(','));
  ok(r.every(x=> /not yet run on this device/.test(x.when)), 'none run yet on this device');
  const rec = Object.fromEntries(r.map(x=> [x.step, x.rec]));
  ok(rec.dates && rec.files && rec.playable && rec.sizes && rec.bigart, 'recommended: a track without a date, and what has never run: ' + r.filter(x=> x.rec).map(x=> x.step).join(','));
  ok(r.every(x=> x.on === x.rec), 'the recommended ones are switched on to begin with');
  ok(await p.evaluate(()=> !!document.querySelector('section.settings-box#cleanupCheck #chkSteps') && !!document.querySelector('#cleanupCheck #chkLibraryBtn')), 'the steps and the button are in one box');
  await p.screenshot({path: 'shots/chksteps-box.png', clip: await p.evaluate(()=>{ const e = document.getElementById('cleanupCheck').getBoundingClientRect(); return {x: e.x, y: e.y, width: e.width, height: e.height}; })});

  // None chosen: the button is off and says why.
  await p.evaluate(()=> document.querySelectorAll('#chkSteps input:checked').forEach(i=> i.click()));
  ok(await p.evaluate(()=> document.getElementById('chkLibraryBtn').disabled && /at least one/.test(document.getElementById('chkNoneNote').textContent)), 'with none chosen the button is off: "Choose at least one check."');

  // Only two: dates and sizes, counted as 1 of 2 and 2 of 2.
  await p.evaluate(()=>{ document.getElementById('chkStep-dates').click(); document.getElementById('chkStep-sizes').click(); });
  ok(await p.evaluate(()=> !document.getElementById('chkLibraryBtn').disabled), 'two chosen, the button is on');
  await p.evaluate(()=>{ window.__stages = []; const o = window.__dbg.statusText || null; const el = document.body; window.__obs = new MutationObserver(()=>{ const m = /(\d+) of (\d+) –/.exec(document.body.innerText); if(m) window.__stages.push(m[0]); }); window.__obs.observe(el, {subtree: true, childList: true, characterData: true}); });
  await p.evaluate(()=> document.getElementById('chkLibraryBtn').click());
  let txt = ''; for(let k = 0; k < 60 && !/Library checked/.test(txt); k++){ await sleep(300); txt = await modal(p); }
  ok(/Library checked/.test(txt) && /Given today's date.*: 1/.test(txt), 'Check library ran, and dated the one track');
  const stages = await p.evaluate(()=> [...new Set(window.__stages)]);
  ok(stages.length && stages.every(s=> / of 2 –/.test(s)), 'the status counts the two chosen: ' + stages.join(' '));
  const record = await p.evaluate(async()=> (await window.__idbGet('state', 'checkLibrary')).value);
  ok(record.version === 2 && record.runs.dates && record.runs.sizes && Object.keys(record.runs).length === 2, 'only those two noted as run: ' + Object.keys(record.runs).join(','));
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(300);
  await openCleanup(p);
  r = await rows(p);
  const by = Object.fromEntries(r.map(x=> [x.step, x]));
  ok(/^last run /.test(by.dates.when) && /^last run /.test(by.sizes.when) && /not yet/.test(by.files.when), 'their lines say when they last ran; the others still not yet');
  ok(!by.dates.rec && !by.dates.on && by.files.rec && by.files.on, 'dates no longer recommended (all have one); files still are');

  // A record of the old kind: one date counts for every step.
  await p.evaluate(async()=>{ await window.__idbPut('state', {key: 'checkLibrary', value: {at: Date.UTC(2026, 10, 20, 12), version: 1}}); });
  await openCleanup(p);
  r = await rows(p);
  ok(r.every(x=> /^last run /.test(x.when)) && !r.find(x=> x.step === 'files').rec, 'an old record counts for every step, so files is no longer recommended');

  // Called with nothing (as the tests do), every step runs.
  await p.evaluate(()=>{ window.__stages = []; });
  await p.evaluate(()=>{ window.__check.run(); });
  txt = ''; for(let k = 0; k < 60 && !/Library checked/.test(txt); k++){ await sleep(300); txt = await modal(p); }
  const all = await p.evaluate(async()=> (await window.__idbGet('state', 'checkLibrary')).value);
  ok(Object.keys(all.runs).length === 10 && (await p.evaluate(()=> [...new Set(window.__stages)])).some(s=> / of 10 –/.test(s)), 'checkLibrary() with nothing runs all ten');
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close();
})().catch(e=>{ console.log('ERR', e); process.exit(1); });
