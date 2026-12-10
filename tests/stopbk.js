// Settings → Backups → Stop using this folder (2.9.013 as "Stop automatic backups"; kr62, 8 Dec 2026:
// "Is there any way to change the mode from 'backing up automatically' to
// 'manual'?"). A folder, once chosen, could only be swapped for another.
// Stopping forgets the folder without touching it: no more writes there,
// the status says backups are manual, another window of the library hears
// it, and Choose folder… is still there to take one up again.
// The folder is a stand-in in the browser's private file system (OPFS).
const puppeteer = require('puppeteer-core');
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const APP = 'http://localhost:8861/37-player.html';
const b64 = f=> fs.readFileSync(path.join(__dirname, 'fixtures', f)).toString('base64');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const settle = async p=>{ for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); } await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(200); };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const p = await b.newPage(); await p.setViewport({width:1300,height:900});
  p.on('dialog', async d=>{ await d.accept(); });
  p.on('pageerror', e=>console.log('PAGE ERROR:', e.message));
  await p.goto(APP, {waitUntil:'networkidle0'}); await sleep(800);
  await settle(p);
  // A track of its own (a library that's only the starter prayer makes no backups).
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  await p.evaluate((a)=>{
    const f = new File([Uint8Array.from(atob(a), x=>x.charCodeAt(0))], 'tone.mp3', {type:'audio/mpeg'}); Object.defineProperty(f, 'webkitRelativePath', {value: 'Set/tone.mp3'});
    window.__dbg.bulkImportFolder([f]);
  }, b64('tone.mp3'));
  for(let i=0; i<60; i++){ await sleep(250); if(await p.$('#folderImportGo')) break; }
  await p.click('#folderImportGo').catch(()=>{});
  for(let i=0; i<120; i++){ await sleep(250); if(await p.evaluate(()=> window.__dbg.getRoot().library.length === 1 && !document.getElementById('bulkImportStatus'))) break; }
  await sleep(1500);
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()).catch(()=>{});
  ok(await p.evaluate(()=> window.__dbg.getRoot().library.length === 1), 'a track imported');

  // A backup folder for this library, and a first backup into it.
  await p.evaluate(async()=>{
    const root = await navigator.storage.getDirectory();
    await root.removeEntry('bk', {recursive: true}).catch(()=>{});
    const info = window.__bk.info();
    info.handle = await root.getDirectoryHandle('bk', {create: true});
    info.folderName = 'bk'; info.copyId = info.copyId || 'test-copy'; info.setupDone = true;
    await window.__idbPut('state', info);
    return window.__bk.perm();
  });
  await p.evaluate(()=> window.__bk.run());
  const metaTime = ()=> p.evaluate(async()=>{
    const dir = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('bk')).getDirectoryHandle('Library - do not touch');
    return (await (await dir.getFileHandle('meta.json')).getFile()).lastModified;
  }).catch(()=> 0);
  const t0 = await metaTime();
  ok(t0 > 0, 'the first backup wrote meta.json');

  // A second window of the same library, to hear the change.
  const q = await b.newPage();
  q.on('pageerror', e=>console.log('PAGE ERROR (2):', e.message));
  await q.goto(APP, {waitUntil:'networkidle0'}); await sleep(1200);
  await q.evaluate(()=> document.querySelector('.modal [data-close]')?.click()).catch(()=>{});
  ok(await q.evaluate(()=> !!window.__bk.info().handle), 'the second window has the folder too');

  // Settings → Backups.
  await p.evaluate(()=>{ window.__dbg4.settings(); window.__dbg4.section('backups'); }); await sleep(600);
  const status = ()=> p.evaluate(()=> document.getElementById('bkStatus')?.textContent || '');
  ok(/backing up automatically/.test(await status()), 'the status says "backing up automatically"');
  ok(await p.$('#setStopBackupFolderBtn') !== null, 'Stop using this folder is offered');

  // Cancel changes nothing.
  await p.evaluate(()=> document.getElementById('setStopBackupFolderBtn').click()); await sleep(400);
  ok(await p.evaluate(()=> /Stop using this backup folder\?/.test(document.querySelector('.modal')?.textContent || '') && /“bk”/.test(document.querySelector('.modal')?.textContent || '')), 'it asks first, naming the folder');
  await clickText(p, '.modal button', '^Cancel$'); await sleep(500);
  ok(await p.evaluate(()=> !!window.__bk.info().handle), 'Cancel keeps the folder');

  // Stop.
  await p.evaluate(()=> document.getElementById('setStopBackupFolderBtn').click()); await sleep(400);
  await clickText(p, '.modal button', '^Stop using this folder$'); await sleep(800);
  ok(await p.evaluate(()=> !window.__bk.info().handle && !window.__bk.info().folderName), 'the folder is forgotten');
  ok(/manual/.test(await status()), 'the status says backups are manual (' + (await status()).replace(/\n/g, ' / ') + ')');
  ok(await p.$('#setStopBackupFolderBtn') === null, 'Stop using this folder is gone');
  ok(await p.$('#setBackupFolderBtn') !== null, 'Choose folder… is still there');
  const stored = await p.evaluate(async()=>{ const r = await window.__idbGet('state', 'backup'); return r ? !!r.handle : 'none'; });
  ok(stored === false, 'the stored record has no folder (' + stored + ')');
  await sleep(500);
  ok(await q.evaluate(()=> !window.__bk.info().handle), 'the other window has let the folder go too');

  // A change: nothing written to the folder any more, in either window.
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.library[0].name = r.library[0].name + ' (renamed)'; await window.__dbg.saveState(); });
  await sleep(6000);
  await p.evaluate(()=> window.__bk.run()); await q.evaluate(()=> window.__bk.run());
  ok(await metaTime() === t0, 'a change afterwards writes nothing to the folder');
  ok(await p.evaluate(async()=>{ const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('bk'); let n = 0; for await (const _ of d.entries()) n++; return n > 0; }), 'the folder and its backup are left as they were');

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
  process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
