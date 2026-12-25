// Copy into the library while the converter reads one of the folder's files
// (kr37's iPad, 16 Dec 2026: a WMA's conversion failed with "reading the
// file: HTTP 404", the folder forgotten under it), through the stand-in
// shell (fake-shell.js):
//  - a conversion under way for one of the folder's tracks: the files are
//    copied, but the folder isn't forgotten;
//  - the conversion done (its result stored, its original kept, read from
//    the folder): the copy goes on, takes the kept original in too, and only
//    then forgets the folder; nothing points into it any more;
//  - an import with Copy into the library of a folder holding a WMA
//    (2.9.076): converted only once copied, from the library's own file,
//    with the folder already forgotten; it becomes an MP3, its original kept
//    as the library's own.
//   (needs www/ffmpeg/ and www/conv/talk.wma: make-fixtures.sh)
//   node placeconv.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
const SHELL = fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8');
const STARTER = fs.readFileSync(path.join(__dirname, 'fixtures', 'starter.mp3')).toString('base64');
const TONE = fs.readFileSync(path.join(__dirname, 'fixtures', 'tone.mp3')).toString('base64');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modalText = (p)=> p.evaluate(()=> [...document.querySelectorAll('.modal')].filter(m=> m.offsetParent !== null).map(m=> m.textContent).join(' | '));
const waitModal = async (p, re, ms)=>{ for(let i = 0; i < (ms || 15000) / 200; i++){ const tx = await modalText(p).catch(()=> ''); if(re.test(tx)) return tx; await sleep(200); } return await modalText(p).catch(()=> ''); };
const waitFor = async (p, fn, arg, ms)=>{ for(let i = 0; i < (ms || 30000) / 250; i++){ if(await p.evaluate(fn, arg).catch(()=> false)) return true; await sleep(250); } return false; };
const putFile = (p, at, b64)=> p.evaluate(async (at, b64)=>{
  let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell', {create: true});
  const parts = at.split('/'), name = parts.pop();
  for(const x of parts) d = await d.getDirectoryHandle(x, {create: true});
  const bytes = Uint8Array.from(atob(b64), c=> c.charCodeAt(0));
  const w = await (await d.getFileHandle(name, {create: true})).createWritable(); await w.write(bytes); await w.close();
}, at, b64);
const roots = (p)=> p.evaluate(async()=>{ try{ return JSON.parse(await (await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell')).getFileHandle('roots.json')).getFile()).text()); }catch(e){ return {}; } });
const closeModals = (p)=> p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); if(process.env.LOGC) p.on('console', m=> console.log('CONSOLE:', m.text().slice(0, 200)));
  p.on('dialog', async d=>{ console.log('ALERT:', d.message()); await d.accept(); });
  await p.evaluateOnNewDocument((shell)=>{ window.__noAutoConverter = true; (0, eval)(shell); }, SHELL);
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await closeModals(p);
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  const T = 'Users/Me/Music/Talks';
  await putFile(p, T + '/A/01 Starter.mp3', STARTER);
  await putFile(p, T + '/A/02 Tone.mp3', TONE);

  // Used in place first, then Copy into the library from Manage libraries.
  await p.evaluate((pick)=>{ window.__fakeShellPick = pick; window.__disk.openImportChoice(); }, T);
  await sleep(400);
  await clickText(p, '.modal button', '^Choose a folder');
  await waitModal(p, /How should PujaPlayer take these recordings/);
  await clickText(p, '.modal button', '^Use in place$');
  for(let i = 0; i < 60; i++){ await sleep(250); if(await p.$('#folderImportGo')) break; }
  await p.click('#folderImportGo').catch(()=>{});
  await waitFor(p, async()=> window.__dbg.getRoot().library.length === 2 && (await window.__disk.libStore().placeRefs()).size === 2, null, 30000);
  await sleep(800); await closeModals(p);
  const rid = await p.evaluate(async()=> ((await window.__disk.placeFolders())[0] || {}).root);
  ok(!!rid, 'the folder is used in place (' + rid + ')');
  await p.evaluate(()=> window.__dbg.setMode('editing')); await sleep(300);
  await p.evaluate(()=> document.getElementById('btnLibrary').click()); await sleep(300);
  await clickText(p, '.library-pop-item', 'Manage|Libraries'); await sleep(1200);
  await waitFor(p, ()=> /Copy into the library/.test((document.getElementById('placeFolders') || {}).textContent || ''), null, 8000);

  // A conversion of Starter under way: it has read the file where it lies.
  const sz = await p.evaluate(async()=>{
    const tr = window.__dbg.getRoot().library.find(t=> /Starter/.test(t.filename));
    window.__pc = {id: tr.id, rec: await window.__disk.idbGet('audio', tr.id)};
    window.__placeConv.reading(tr.id);
    return window.__pc.rec.blob.size;
  });
  await clickText(p, '#placeFolders button', '^Copy into the library$');
  await sleep(2500);
  const mid = await p.evaluate(async()=> ({places: (await window.__disk.placeFolders()).length, refs: (await window.__disk.libStore().placeRefs()).size}));
  ok(mid.places === 1 && rid in (await roots(p)), 'while the converter reads one of its files, the folder is kept (' + JSON.stringify(mid) + ')');

  // The conversion ends: its result stored, the original kept (read from the folder).
  const applied = await p.evaluate(async(b64)=>{
    const c = window.__pc, H = window.__placeConv;
    const bytes = Uint8Array.from(atob(b64), x=> x.charCodeAt(0));
    try{ await H.apply(c.id, new Blob([bytes], {type: 'audio/mpeg'}), c.rec.blob, H.mp3()); }catch(err){ return 'failed: ' + err.message; }
    H.reading(null);
    return 'ok';
  }, TONE);
  ok(applied === 'ok', 'the conversion\'s result is stored (' + applied + ')');
  const t0 = Date.now();
  await waitFor(p, async()=> (await window.__disk.libStore().placeRefs()).size === 0 && (await window.__disk.placeFolders()).length === 0, null, 30000);
  const took = Date.now() - t0;
  ok(took < 5000, 'told the conversion is over, the copy goes on at once (' + took + ' ms; the board\'s safety net would take 30 s)');
  await sleep(800);
  const end = await p.evaluate(async()=>{
    const D = window.__disk, c = window.__pc;
    const orig = await D.idbGet('audio', window.__placeConv.origKey(c.id));
    let readable = -1; try{ readable = (await orig.blob.arrayBuffer()).byteLength; }catch(err){}
    return {refs: (await D.libStore().placeRefs()).size, places: (await D.placeFolders()).length, orig: !!(orig && orig.blob), origInPlace: !!(orig && orig.blob && orig.blob.inPlace), readable};
  });
  ok(end.refs === 0 && end.places === 0 && !(rid in (await roots(p))), 'then the copy finishes and forgets the folder; nothing points into it (' + JSON.stringify(end) + ')');
  ok(end.orig && !end.origInPlace && end.readable === sz, 'the kept original, made meanwhile, is the library\'s own and reads whole (' + end.readable + ' of ' + sz + ' bytes)');

  // ---- An import that copies in converts afterwards (2.9.076).
  await closeModals(p); await sleep(300);
  await p.evaluate(()=> window.__pieces.getConverter());
  const wma = await p.evaluate(async()=> btoa(String.fromCharCode(...new Uint8Array(await (await fetch('conv/talk.wma')).arrayBuffer()))));
  const C = 'Users/Me/Music/Odd';
  await putFile(p, C + '/talk.wma', wma);
  await putFile(p, C + '/tone.mp3', TONE);
  await p.evaluate(()=>{ window.__placeConv.inputs.length = 0; });
  await p.evaluate((pick)=>{ window.__fakeShellPick = pick; window.__disk.openImportChoice(); }, C);
  await sleep(400);
  await clickText(p, '.modal button', '^Choose a folder');
  await waitModal(p, /How should PujaPlayer take these recordings/);
  await clickText(p, '.modal button', '^Copy into the library$');
  for(let i = 0; i < 60; i++){ await sleep(250); if(await p.$('#folderImportGo')) break; }
  await p.click('#folderImportGo').catch(()=>{});
  const converted = await waitFor(p, ()=>{ const tr = window.__dbg.getRoot().library.find(t=> /^talk\./.test(t.filename || '')); return !!tr && /\.mp3$/.test(tr.filename) && !window.__conv.state().running; }, null, 90000);
  await sleep(1000);
  const imp = await p.evaluate(async()=>{
    const D = window.__disk, tr = window.__dbg.getRoot().library.find(t=> /^talk\./.test(t.filename || ''));
    const rec = tr && await D.idbGet('audio', tr.id), orig = tr && await D.idbGet('audio', window.__placeConv.origKey(tr.id));
    return {file: tr && tr.filename, inputs: window.__placeConv.inputs, inPlace: !!(rec && rec.blob && rec.blob.inPlace), orig: !!(orig && orig.blob), origInPlace: !!(orig && orig.blob && orig.blob.inPlace), refs: (await D.libStore().placeRefs()).size, places: (await D.placeFolders()).length};
  });
  ok(converted && imp.file === 'talk.mp3' && !imp.inPlace, 'the WMA imported with Copy into the library becomes an MP3, the library\'s own (' + JSON.stringify({file: imp.file, inPlace: imp.inPlace}) + ')');
  ok(imp.inputs.length >= 1 && imp.inputs.every(x=> !x.inPlace && x.places === 0), 'converted only once copied: the converter was given the library\'s own file, the folder already forgotten (' + JSON.stringify(imp.inputs) + ')');
  ok(imp.orig && !imp.origInPlace && imp.refs === 0 && imp.places === 0, 'its original is kept as the library\'s own; nothing points into the folder (' + JSON.stringify({orig: imp.orig, origInPlace: imp.origInPlace, refs: imp.refs, places: imp.places}) + ')');

  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
