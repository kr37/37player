// A folder used in place that can't be reached, in a shared library
// (2.9.080, TODO Next #5; agreed 11 Nov 2026): at the start, 37 Player asks
// once whether to fetch its tracks from the shared library (how many, how
// big); "Not now" isn't asked again, and Settings → Library's line for the
// folder offers it after; fetched, each track's recording becomes the
// library's own, the same size, and plays without the folder.
//   node placefetch.js CODE
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php';
const SHELL = fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8');
const STARTER = fs.readFileSync(path.join(__dirname, 'fixtures', 'starter.mp3')).toString('base64');
const TONE = fs.readFileSync(path.join(__dirname, 'fixtures', 'tone.mp3')).toString('base64');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modalText = (p)=> p.evaluate(()=> [...document.querySelectorAll('.modal')].filter(m=> m.offsetParent !== null).map(m=> m.textContent).join(' | '));
const waitModal = async (p, re, ms)=>{ for(let i = 0; i < (ms || 15000) / 200; i++){ const tx = await modalText(p).catch(()=> ''); if(re.test(tx)) return tx; await sleep(200); } return await modalText(p).catch(()=> ''); };
const toastText = (p)=> p.evaluate(()=> [...document.querySelectorAll('.toast')].map(t=> t.textContent).join(' | '));
const waitFor = async (p, fn, arg, ms)=>{ for(let i = 0; i < (ms || 30000) / 250; i++){ if(await p.evaluate(fn, arg).catch(()=> false)) return true; await sleep(250); } return false; };
// Files in the stand-in shell's "disk" (OPFS under fake-shell/).
const putFile = (p, at, b64, extra)=> p.evaluate(async (at, b64, extra)=>{
  let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell', {create: true});
  const parts = at.split('/'), name = parts.pop();
  for(const x of parts) d = await d.getDirectoryHandle(x, {create: true});
  const bytes = Uint8Array.from(atob(b64), c=> c.charCodeAt(0));
  const w = await (await d.getFileHandle(name, {create: true})).createWritable(); await w.write(bytes); if(extra) await w.write(new Uint8Array(extra)); await w.close();
}, at, b64, extra || 0);
const fileSize = (p, at)=> p.evaluate(async (at)=>{
  try{ let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell'); const parts = at.split('/'), name = parts.pop(); for(const x of parts) d = await d.getDirectoryHandle(x); return (await (await d.getFileHandle(name)).getFile()).size; }catch(e){ return -1; }
}, at);
const shellFiles = (p)=> p.evaluate(async()=>{
  const out = []; let top; try{ top = await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell'); }catch(e){ return out; }
  const walk = async (d, at)=>{ for await (const [n, h] of d.entries()){ if(h.kind === 'directory') await walk(h, at + n + '/'); else out.push(at + n); } };
  await walk(top, ''); return out;
});
const roots = (p)=> p.evaluate(async()=>{ try{ return JSON.parse(await (await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell')).getFileHandle('roots.json')).getFile()).text()); }catch(e){ return {}; } });
// Import → Choose a folder… → the mode → the review → Go.
const importFolder = async (p, pick, mode)=>{
  await p.evaluate((pick)=>{ window.__fakeShellPick = pick; window.__disk.openImportChoice(); }, pick);
  await sleep(400);
  await clickText(p, '.modal button', '^Choose a folder');
  const q = await waitModal(p, /How should PujaPlayer take these recordings/);
  if(!mode) return q;
  await clickText(p, '.modal button', '^' + mode + '$');
  for(let i = 0; i < 60; i++){ await sleep(250); if(await p.$('#folderImportGo')) break; }
  await p.click('#folderImportGo').catch(()=>{});
  return q;
};
const closeModals = (p)=> p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'], protocolTimeout: 120000});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); if(process.env.LOGC) p.on('console', m=> console.log('CONSOLE:', m.text().slice(0, 200)));
  const alerts = []; p.on('dialog', async d=>{ alerts.push(d.message()); console.log('ALERT:', d.message()); await d.accept(); });
  await p.evaluateOnNewDocument((shell)=>{ window.__noAutoConverter = true; window.__startJobsMs = 2000; (0, eval)(shell); }, SHELL);
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await closeModals(p);
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  const T = 'Users/Me/Music/Talks';
  await putFile(p, T + '/Geshe-la/01 Starter.mp3', STARTER);
  await putFile(p, T + '/Geshe-la/02 Tone.mp3', TONE);
  const sizes = [await fileSize(p, T + '/Geshe-la/01 Starter.mp3'), await fileSize(p, T + '/Geshe-la/02 Tone.mp3')].sort((a, c)=> a - c);
  await importFolder(p, T, 'Use in place');
  await waitFor(p, ()=> window.__dbg.getRoot().library.length === 2, null, 30000); await sleep(1500); await closeModals(p);
  const waitIdle = async ()=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer, pend: Object.keys((window.__dbg3.pending()||{audio:{}}).audio).length})); if(s.st!=='syncing' && !s.tr && s.pend===0) return; await sleep(200); } };
  await p.evaluate((c,u)=> window.__dbg3.join(u, c, 'Laptop'), CODE, URL_SYNC); await sleep(3000); await waitIdle(); await sleep(2000);
  await p.evaluate(()=> window.__dbg3.sync()); await sleep(3000); await waitIdle();
  const inPlace = ()=> p.evaluate(async()=>{ const D = window.__disk; const out = []; for(const tr of window.__dbg.getRoot().library){ const rec = await D.idbGet('audio', tr.id); out.push({inPlace: !!(rec && rec.blob && rec.blob.inPlace), size: rec && rec.blob ? rec.blob.size : -1}); } return out; });
  ok((await inPlace()).every(x=> x.inPlace), 'two tracks used in place, in a shared library');

  // The drive unplugged: the folder can't be reached at the next start.
  await p.evaluate(async()=>{ let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell'); for(const x of ['Users', 'Me', 'Music']) d = await d.getDirectoryHandle(x); await d.removeEntry('Talks', {recursive: true}); });
  await p.reload({waitUntil: 'networkidle0'});
  let q = await waitModal(p, /can't be reached/, 30000);
  ok(/A folder used in place can't be reached/.test(q) && /Users\/Me\/Music\/Talks/.test(q) && /has 2 of its tracks/.test(q) && /KB|MB/.test(q), 'at the start: asked whether to fetch its 2 tracks from the shared library, with their size: ' + q.replace(/\s+/g, ' ').slice(0, 200));
  await clickText(p, '.modal button', '^Not now$'); await sleep(800);
  ok(await p.evaluate(()=> Object.keys(window.__dbg3.pending().audio).length === 0) && (await inPlace()).every(x=> x.size === -1), 'Not now: nothing fetched (the recordings can\'t be read, the folder gone)');
  await p.reload({waitUntil: 'networkidle0'}); await sleep(9000);
  ok(!/can't be reached/.test(await modalText(p)), 'asked once: not asked again at the next start');

  // Settings → Library's line for the folder offers it.
  await closeModals(p);
  await p.evaluate(()=> window.__dbg.setMode('editing')); await sleep(300);
  await p.evaluate(()=> document.getElementById('btnLibrary').click()); await sleep(300);
  await clickText(p, '.library-pop-item', 'Manage|Libraries'); await sleep(1200);
  ok(await waitFor(p, ()=> /Fetch from the shared library/.test((document.getElementById('placeFolders') || {}).textContent || ''), null, 8000), 'Settings → Library: the folder, not connected, offers Fetch from the shared library…');
  await clickText(p, '#placeFolders button', '^Fetch from the shared library');
  q = await waitModal(p, /can't be reached/, 15000);
  ok(/has 2 of its tracks/.test(q), 'which asks the same question');
  await clickText(p, '.modal button', '^Fetch them$');
  ok(await waitFor(p, async()=>{ const D = window.__disk; for(const tr of window.__dbg.getRoot().library){ const rec = await D.idbGet('audio', tr.id); if(!rec || !rec.blob || rec.blob.inPlace) return false; } return Object.keys(window.__dbg3.pending().audio).length === 0; }, null, 60000), 'fetched: both recordings are the library\'s own now');
  const after = (await inPlace()).map(x=> x.size).sort((a, c)=> a - c);
  ok(JSON.stringify(after) === JSON.stringify(sizes), 'the same sizes as the files in the folder: ' + after.join(', '));
  ok(await p.evaluate(async()=> (await window.__disk.libStore().placeRefs()).size === 0), 'nothing points into the folder any more');
  ok(!alerts.length, 'no alert (' + alerts.join(' / ') + ')');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})().catch(e=>{ console.log('ERR', e); process.exit(1); });
