// A backup folder written only when Back up now is pressed, and this
// library's own backup folder taken back without the Restore/Replace
// question (2.9.030; kr62, 9 Dec 2026: she wanted her backups in her
// folder, but not automatic; "Stop automatic backups" sent the next one to
// Downloads, and choosing her folder again asked Restore or Replace).
// The folder is a stand-in in the browser's private file system (OPFS);
// showDirectoryPicker hands it out.
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path');
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const APP = 'http://localhost:8861/37-player.html';
const b64 = f=> fs.readFileSync(path.join(__dirname, 'fixtures', f)).toString('base64');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const settle = async p=>{ for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); } await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(200); };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const p = await b.newPage(); await p.setViewport({width:1300,height:900});
  p.on('dialog', async d=>{ console.log('ALERT:', d.message()); await d.accept(); });
  p.on('pageerror', e=>console.log('PAGE ERROR:', e.message));
  await p.evaluateOnNewDocument(()=>{ window.showDirectoryPicker = async ()=> (await navigator.storage.getDirectory()).getDirectoryHandle('bk', {create: true}); });
  await p.goto(APP, {waitUntil:'networkidle0'}); await sleep(800);
  await settle(p);

  // Two tracks of the library's own (the starter prayer alone makes no backups).
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  await p.evaluate((a, c)=>{
    const mk = (b64, name)=>{ const f = new File([Uint8Array.from(atob(b64), x=>x.charCodeAt(0))], name, {type:'audio/mpeg'}); Object.defineProperty(f, 'webkitRelativePath', {value: 'Set/' + name}); return f; };
    window.__dbg.bulkImportFolder([mk(a, 'tone.mp3'), mk(c, 'starter.mp3')]);
  }, b64('tone.mp3'), b64('starter.mp3'));
  for(let i=0; i<60; i++){ await sleep(250); if(await p.$('#folderImportGo')) break; }
  await p.click('#folderImportGo').catch(()=>{});
  for(let i=0; i<160; i++){ await sleep(250); if(await p.evaluate(()=> window.__dbg.getRoot().library.length === 2 && !document.getElementById('bulkImportStatus'))) break; }
  await sleep(1500);
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()).catch(()=>{});
  ok(await p.evaluate(()=> window.__dbg.getRoot().library.length === 2), 'two tracks imported');

  // The folder, through Settings → Backups → Choose folder… (empty, so no question).
  await p.evaluate(async()=>{ await (await navigator.storage.getDirectory()).removeEntry('bk', {recursive: true}).catch(()=>{}); });
  await p.evaluate(()=>{ window.__dbg4.settings(); window.__dbg4.section('backups'); }); await sleep(600);
  await p.evaluate(()=> document.getElementById('setBackupFolderBtn').click());
  for(let i=0; i<40; i++){ await sleep(250); if(await p.evaluate(()=> !!window.__bk.info().handle && !!window.__bk.info().lastBackupAt)) break; }
  const meta = ()=> p.evaluate(async()=>{
    try{ const dir = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('bk')).getDirectoryHandle('Library - do not touch');
      const f = await (await dir.getFileHandle('meta.json')).getFile(); return {t: f.lastModified, m: JSON.parse(await f.text())}; }catch(e){ return null; }
  });
  const m0 = await meta();
  ok(m0 && m0.m.library.length === 2, 'choosing the folder backed up both tracks');
  const status = ()=> p.evaluate(()=> document.getElementById('bkStatus')?.textContent || '');
  ok(/backing up automatically/.test(await status()), 'the status says automatically');
  ok(await p.evaluate(()=> document.querySelector('input[name="bkWhen"][value="auto"]')?.checked === true), 'When to back up: Automatically is chosen');

  // Only when pressed.
  await p.evaluate(()=>{ const r = document.querySelector('input[name="bkWhen"][value="manual"]'); r.checked = true; r.dispatchEvent(new Event('change')); }); await sleep(600);
  ok(await p.evaluate(()=> window.__bk.info().manualOnly === true), 'the choice is kept');
  ok(/only when you press Back up now/.test(await status()), 'the status says only when pressed (' + (await status()).replace(/\n/g, ' / ') + ')');
  ok((await p.evaluate(()=> window.__idbGet('state', 'backup')))?.manualOnly === true, 'and stored');
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.library[0].name += ' (renamed)'; await window.__dbg.saveState(); });
  await sleep(6000);
  const m1 = await meta();
  ok(m1.t === m0.t, 'a change is not written to the folder by itself');
  const ind = ()=> p.evaluate(()=>{ const e = document.getElementById('btnBackup'); return e.textContent + ' [' + e.className + ']'; });
  ok(/urgent/.test(await ind()) && !/Resume/.test(await ind()), 'the top-bar button is red, not "Resume backups" (' + await ind() + ')');
  await p.evaluate(()=> document.getElementById('btnBackup').click());
  for(let i=0; i<40; i++){ await sleep(250); const m = await meta(); if(m && m.t !== m0.t) break; }
  const m2 = await meta();
  ok(m2.t !== m0.t && m2.m.library.some(t=> /\(renamed\)/.test(t.name)), 'pressing the button writes the change to the folder');
  ok(!/urgent/.test(await ind()), 'and the button says backed up (' + await ind() + ')');
  ok(!(await p.$('.modal.show, #backdrop.show')) || !(await p.evaluate(()=> document.getElementById('backdrop')?.classList.contains('show'))), 'without asking anything');

  // Back to automatic: catches up at once.
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.library[0].name += '!'; await window.__dbg.saveState(); });
  await p.evaluate(()=>{ window.__dbg4.settings(); window.__dbg4.section('backups'); }); await sleep(600);
  await p.evaluate(()=>{ const r = document.querySelector('input[name="bkWhen"][value="auto"]'); r.checked = true; r.dispatchEvent(new Event('change')); });
  for(let i=0; i<40; i++){ await sleep(250); const m = await meta(); if(m && m.m.library.some(t=> /!$/.test(t.name))) break; }
  ok((await meta()).m.library.some(t=> /!$/.test(t.name)), 'switching back to automatic writes the waiting change');
  ok(/backing up automatically/.test(await status()), 'and the status says automatically again');

  // Stop using it, then choose it again: taken back without a question.
  await p.evaluate(()=>{ const r = document.querySelector('input[name="bkWhen"][value="manual"]'); r.checked = true; r.dispatchEvent(new Event('change')); }); await sleep(500);
  await p.evaluate(()=> document.getElementById('setStopBackupFolderBtn').click()); await sleep(400);
  await clickText(p, '.modal button', '^Stop using this folder$'); await sleep(800);
  ok(await p.evaluate(()=> !window.__bk.info().handle && !window.__bk.info().manualOnly), 'Stop using this folder forgets it, and "only when pressed" with it');
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.library[1].name += ' (after)'; await window.__dbg.saveState(); });
  await p.evaluate(()=> document.getElementById('setBackupFolderBtn').click());
  let asked = false;
  for(let i=0; i<40; i++){ await sleep(250); if(await p.evaluate(()=> document.getElementById('backdrop')?.classList.contains('show'))){ asked = true; break; } if((await meta()).m.library.some(t=> /\(after\)/.test(t.name))) break; }
  ok(!asked, 'choosing its own folder again asks nothing (' + (asked ? await p.evaluate(()=> document.querySelector('.modal')?.textContent.slice(0, 120)) : '') + ')');
  ok(await p.evaluate(()=> !!window.__bk.info().handle), 'the folder is back');
  ok((await meta()).m.library.some(t=> /\(after\)/.test(t.name)), 'and brought up to date');
  await sleep(500);
  const logged = await p.evaluate(()=> JSON.parse(localStorage.getItem('37player.backgroundLog') || '[]').map(e=> e.l || e).filter(l=> /backup:/.test(l)).slice(-6));
  ok(logged.some(l=> /took back this library's own folder/.test(l)), 'the log says so (' + logged.join(' | ') + ')');

  // A track gone from the library since: asked, naming how many.
  await p.evaluate(()=> document.getElementById('setStopBackupFolderBtn').click()); await sleep(400);
  await clickText(p, '.modal button', '^Stop using this folder$'); await sleep(800);
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.library.splice(1, 1); await window.__dbg.saveState(); });
  await p.evaluate(()=> document.getElementById('setBackupFolderBtn').click());
  for(let i=0; i<20; i++){ await sleep(250); if(await p.evaluate(()=> document.getElementById('backdrop')?.classList.contains('show'))) break; }
  const q = await p.evaluate(()=> document.querySelector('.modal')?.textContent || '');
  ok(/Update this backup folder\?/.test(q) && /1 track/.test(q), 'with a track the library no longer has, it asks first');
  await clickText(p, '.modal button', '^Cancel$'); await sleep(500);
  ok(await p.evaluate(()=> !window.__bk.info().handle), 'Cancel leaves the folder unchosen');
  ok((await meta()).m.library.length === 2, 'and the folder as it was');
  await p.evaluate(()=> document.getElementById('setBackupFolderBtn').click());
  for(let i=0; i<20; i++){ await sleep(250); if(await p.evaluate(()=> document.getElementById('backdrop')?.classList.contains('show'))) break; }
  await clickText(p, '.modal button', '^Update the folder$');
  for(let i=0; i<40; i++){ await sleep(250); const m = await meta(); if(m && m.m.library.length === 1) break; }
  ok((await meta()).m.library.length === 1 && await p.evaluate(()=> !!window.__bk.info().handle), 'Update the folder takes it back and brings it level');

  // Choose backup files… starts in the backup folder (2.9.031), or in
  // Downloads without one; the picker stands in, answering Cancel.
  const startIn = ()=> p.evaluate(async()=>{
    let got = null;
    window.showOpenFilePicker = async (o)=>{ got = o.startIn; throw new DOMException('cancelled', 'AbortError'); };
    document.getElementById('bkCheckFilesBtn').click();
    for(let i=0; i<20 && got === null; i++) await new Promise(r=> setTimeout(r, 100));
    return got && typeof got === 'object' ? 'folder:' + got.name : String(got);
  });
  ok(await startIn() === 'folder:bk', 'Choose backup files… starts in the backup folder');
  ok(await p.evaluate(()=>{ const t = [...document.querySelectorAll('.bk-step strong')].map(e=> e.textContent); return t.indexOf('Where to back up') === 0 && t.indexOf('When to back up') === 1; }), 'with a folder: [1] Where to back up, then [2] When to back up');

  // Another copy's folder: still the Restore/Replace question.
  await p.evaluate(()=> document.getElementById('setStopBackupFolderBtn').click()); await sleep(400);
  await clickText(p, '.modal button', '^Stop using this folder$'); await sleep(800);
  await p.evaluate(async()=>{
    const dir = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('bk')).getDirectoryHandle('Library - do not touch');
    const fh = await dir.getFileHandle('meta.json'); const m = JSON.parse(await (await fh.getFile()).text()); m.ownerCopyId = 'someone-else';
    const w = await fh.createWritable(); await w.write(JSON.stringify(m)); await w.close();
  });
  await p.evaluate(()=> document.getElementById('setBackupFolderBtn').click());
  for(let i=0; i<20; i++){ await sleep(250); if(await p.evaluate(()=> document.getElementById('backdrop')?.classList.contains('show'))) break; }
  ok(/Restore this backup/.test(await p.evaluate(()=> document.querySelector('.modal')?.textContent || '')), "another copy's folder still asks Restore or Replace");
  await clickText(p, '.modal button', '^Cancel$'); await sleep(400);
  ok(await p.evaluate(()=> !window.__bk.info().handle), 'Cancel leaves it unchosen');
  ok(await startIn() === 'downloads', 'without a folder, Choose backup files… starts in Downloads');

  // The layout (2.9.031): buttons, Status in a box, the two steps, the headings.
  const order = await p.evaluate(()=>{
    const body = document.getElementById('bkStatus').closest('.bk-status').parentElement;
    return [...body.querySelectorAll('#bkHistoryBtn, #setBackupNowBtn, #setRunSetupBtn, .bk-status, .bk-step strong, #autoRestoreHolder, strong')].map(e=> e.id || e.className || e.textContent).filter((x, i, a)=> a.indexOf(x) === i).join(' > ');
  });
  ok(/^bkHistoryBtn > setBackupNowBtn > setRunSetupBtn > bk-status > Status > Where to back up > autoRestoreHolder > Check my backup files$/.test(order), 'Backups without a folder: ' + order);

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
