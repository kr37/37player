// The playback log's lines for folder backups and for printing (2.9.014;
// kr62's MacBook, report 2026-12-08-222218: the page restarted six times
// in 45 minutes, with "busy for 27.6 s, nothing named" before one, and the
// log couldn't say whether a backup or the print dialog was under way).
// The backup folder is a stand-in in the browser's private file system
// (OPFS). The print dialog is a stand-in too: in every frame, print() holds
// the page for 1.5 s, as Chrome's does while its dialog is open, and then
// fires afterprint.
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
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
  await p.evaluateOnNewDocument(()=>{
    if(window === window.top) return;
    window.print = function(){
      try{ window.top.__lineSavedBeforePrint = (localStorage.getItem('37player.playLog') || '').includes("print dialog opened"); }catch(err){}
      const until = Date.now() + 1500; while(Date.now() < until){} // the dialog holds the page
      window.dispatchEvent(new Event('afterprint'));
    };
  });
  await p.goto(APP, {waitUntil:'networkidle0'}); await sleep(800);
  await settle(p);
  const backupLines = ()=> p.evaluate(()=> window.__bglog().filter(l=> /  backup/.test(l)));
  const saved = ()=> p.evaluate(()=> JSON.parse(localStorage.getItem('37player.backgroundLog') || '[]').map(e=> e.l || e));

  // Two tracks, imported as a folder.
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  await p.evaluate((a, c)=>{
    const mk = (b64, name)=>{ const f = new File([Uint8Array.from(atob(b64), x=>x.charCodeAt(0))], name, {type:'audio/mpeg'}); Object.defineProperty(f, 'webkitRelativePath', {value: 'Set/' + name}); return f; };
    window.__dbg.bulkImportFolder([mk(a, 'starter.mp3'), mk(c, 'tone.mp3')]);
  }, b64('starter.mp3'), b64('tone.mp3'));
  for(let i=0; i<60; i++){ await sleep(250); if(await p.$('#folderImportGo')) break; }
  await p.click('#folderImportGo').catch(()=>{});
  for(let i=0; i<120; i++){ await sleep(250); if(await p.evaluate(()=> window.__dbg.getRoot().library.length === 2 && !document.getElementById('bulkImportStatus'))) break; }
  await sleep(1500);
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()).catch(()=>{});
  ok(await p.evaluate(()=> window.__dbg.getRoot().library.length === 2), 'two tracks imported');

  // A backup folder for this library.
  await p.evaluate(async()=>{
    const root = await navigator.storage.getDirectory();
    await root.removeEntry('bklog', {recursive: true}).catch(()=>{});
    const info = window.__bk.info();
    info.handle = await root.getDirectoryHandle('bklog', {create: true});
    info.copyId = info.copyId || 'test-copy'; info.setupDone = true;
  });

  // The first run in this window says it started, and how it ended.
  const running = p.evaluate(()=> window.__bk.run());
  const busy = await p.evaluate(()=> window.__bk.busyWhat());
  ok(/a backup to its folder/.test(busy), 'the busy watch names a backup under way (' + busy + ')');
  await running;
  let lines = await backupLines();
  ok(lines.some(l=> /backup: looking through 2 tracks in the backup folder(  \[\d+ MB\])?$/.test(l)), 'the first run says it started (' + lines.join(' | ') + ')');
  ok(lines.some(l=> /backup: done in [\d.]+ s: 2 files written \([^)]+\), 2 of 2 tracks looked at/.test(l)), 'and that it finished, with the files written');
  ok((await saved()).some(l=> /backup: looking through/.test(l)), 'the start line is in storage already');

  // A run with nothing to do says nothing.
  const n = lines.length;
  await p.evaluate(()=> window.__bk.run());
  ok((await backupLines()).length === n, 'a run with nothing new adds no line');

  // A failure is said; the next run says it looked again, and finished.
  await p.evaluate(async()=>{ await (await navigator.storage.getDirectory()).removeEntry('bklog', {recursive: true}); window.__bk.fullScan(); });
  await p.evaluate(()=> window.__bk.run());
  lines = await backupLines();
  ok(/backup failed after [\d.]+ s, 0 files written: /.test(lines[lines.length - 1] || ''), 'a failure is said (' + lines[lines.length - 1] + ')');
  await p.evaluate(async()=>{ const info = window.__bk.info(); info.handle = await (await navigator.storage.getDirectory()).getDirectoryHandle('bklog', {create: true}); info.lastError = null; });
  await p.evaluate(()=> window.__bk.run());
  lines = await backupLines();
  ok(lines.some(l=> /backup: looking through 2 tracks in the backup folder after a failure(  \[\d+ MB\])?$/.test(l)), 'the next run says it looked again after the failure');
  ok(/backup: done in [\d.]+ s: 2 files written/.test(lines[lines.length - 1] || ''), 'and that it wrote both files again (' + lines[lines.length - 1] + ')');

  // Printing from a browser.
  await p.evaluate(()=>{
    const r = window.__dbg.getRoot();
    r.tree.push({kind: 'playlist', id: 'plLog', name: 'Morning Puja', order: 9999, items: [
      {id: 'i1', kind: 'track', refId: r.library[0].id, order: 1}, {id: 'i2', kind: 'stop', name: 'Talk', order: 2}]});
  });
  await p.evaluate(()=> window.__print.pl('plLog'));
  for(let i = 0; i < 40; i++){ await sleep(100); if(await p.evaluate(()=> window.__log().some(l=> /print: the dialog closed/.test(l)))) break; }
  const printLines = await p.evaluate(()=> window.__log().filter(l=> /  print: /.test(l)));
  ok(printLines.length === 2, 'two print lines: opened, closed (' + printLines.join(' | ') + ')');
  ok(/print: the browser's print dialog opened for 1 playlist \(2 rows\)/.test(printLines[0] || ''), 'the dialog opening, with what it prints');
  ok(await p.evaluate(()=> window.__lineSavedBeforePrint === true), 'the opening line was in storage before print() held the page');
  ok(/print: the dialog closed after (1\.[5-9]|[2-9]\.\d) s/.test(printLines[1] || ''), 'its closing, with how long the page waited');
  ok(/the print dialog/.test(await p.evaluate(()=> window.__bk.busyWhat())), 'the busy watch names the print dialog just after');
  await sleep(3200);
  ok(!/the print dialog/.test(await p.evaluate(()=> window.__bk.busyWhat())), 'and not a few seconds later');
  ok(await p.evaluate(()=> !document.querySelector('iframe[aria-hidden]')), 'the print frame is gone');

  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
