// After a Move into the library, the folders it emptied (2.9.079, TODO
// Next #6; kr37, 15 Nov 2026): when the folder chosen can't go (something
// of the person's is still in it), the folders inside it that the move left
// with nothing but the system's leftovers are offered for removal (Remove
// them / Keep them), never one with anything of the person's in it, nor
// one that was empty before; a folder left with nothing at all still gets
// the one question about the whole folder. Through the stand-in shell.
//   node moveempty.js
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
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); if(process.env.LOGC) p.on('console', m=> console.log('CONSOLE:', m.text().slice(0, 200)));
  const alerts = []; p.on('dialog', async d=>{ alerts.push(d.message()); console.log('ALERT:', d.message()); await d.accept(); });
  await p.evaluateOnNewDocument((shell)=>{ window.__noAutoConverter = true; window.__fakeShellTrashFiles = false; (0, eval)(shell); }, SHELL);
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await closeModals(p);
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  const exists = (p, at)=> p.evaluate(async (at)=>{ try{ let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell'); for(const x of at.split('/')) d = await d.getDirectoryHandle(x); return true; }catch(e){ return false; } }, at);
  const mkdir = (p, at)=> p.evaluate(async (at)=>{ let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell', {create: true}); for(const x of at.split('/')) d = await d.getDirectoryHandle(x, {create: true}); }, at);

  // A folder of the person's: two albums moved in, a cover and a text file
  // of theirs kept, an empty folder of theirs, the Mac's leftovers.
  const T = 'Users/Me/Music/Chants';
  await putFile(p, T + '/Geshe-la/Heart Jewel/01 Starter.mp3', STARTER);
  await putFile(p, T + '/Geshe-la/Heart Jewel/.DS_Store', TONE.slice(0, 8));
  await putFile(p, T + '/Geshe-la/Heart Jewel/._01 Starter.mp3', TONE.slice(0, 8));
  await putFile(p, T + '/Geshe-la/Joyful Path/02 Tone.mp3', TONE);
  await putFile(p, T + '/Prayers/Migtsema.mp3', TONE, 2048);
  await putFile(p, T + '/Prayers/notes.txt', TONE.slice(0, 8));       // the person's: Prayers stays
  await putFile(p, T + '/Covers/front.jpg', TONE.slice(0, 8));        // never touched
  await mkdir(p, T + '/Geshe-la/Empty of theirs');                     // empty before: Geshe-la stays
  await putFile(p, T + '/readme.txt', TONE.slice(0, 8));              // so the top folder can't go

  await importFolder(p, T, 'Move into the library');
  await waitFor(p, ()=> window.__dbg.getRoot().library.length === 3, null, 30000);
  const q = await waitModal(p, /Folders left empty/, 30000);
  ok(/Folders left empty/.test(q) && /The move left 2 folders in Users\/Me\/Music\/Chants/.test(q) && /Geshe-la\/Heart Jewel/.test(q) && /Geshe-la\/Joyful Path/.test(q) && !/The folder is empty now/.test(q),
    'the top folder can\'t go (the person\'s files), so the two album folders the move emptied are offered: ' + q.replace(/\s+/g, ' ').slice(0, 220));
  await clickText(p, '.modal button', '^Remove them$');
  await waitFor(p, async()=> (await window.__disk.libStore().placeRefs()).size === 0, null, 30000); await sleep(1200);
  ok(!(await exists(p, T + '/Geshe-la/Heart Jewel')) && !(await exists(p, T + '/Geshe-la/Joyful Path')), 'Remove them removes both, the Mac\'s leftovers with them');
  ok(await exists(p, T + '/Geshe-la') && await exists(p, T + '/Geshe-la/Empty of theirs'), 'Geshe-la stays: an empty folder of the person\'s is in it');
  ok(await exists(p, T + '/Prayers') && await fileSize(p, T + '/Prayers/notes.txt') > 0 && await fileSize(p, T + '/Prayers/Migtsema.mp3') === -1, 'Prayers stays, with the person\'s notes; its recording moved');
  ok(await fileSize(p, T + '/Covers/front.jpg') > 0 && await fileSize(p, T + '/readme.txt') > 0, 'the cover and the readme are untouched');
  ok(!alerts.length, 'no alert (' + alerts.join(' / ') + ')');
  await closeModals(p);

  // Keep them keeps them.
  const U = 'Users/Me/Music/Keep';
  await putFile(p, U + '/Album/01 Starter.mp3', STARTER, 1024);
  await putFile(p, U + '/cover.jpg', TONE.slice(0, 8));
  await importFolder(p, U, 'Move into the library');
  const q2 = await waitModal(p, /Folders left empty/, 30000);
  ok(/The move left a folder in Users\/Me\/Music\/Keep with nothing in it \(Album\)/.test(q2), 'one folder: said as one (' + q2.replace(/\s+/g, ' ').slice(0, 160) + ')');
  await clickText(p, '.modal button', '^Keep it$'); await sleep(1500);
  ok(await exists(p, U + '/Album') && await fileSize(p, U + '/Album/01 Starter.mp3') === -1, 'Keep it: the empty folder stays, its recording moved');

  // Everything moved and nothing else there: still the one question about the whole folder.
  const V = 'Users/Me/Music/Whole';
  await putFile(p, V + '/A/B/01 Tone.mp3', TONE, 3072);
  await importFolder(p, V, 'Move into the library');
  const q3 = await waitModal(p, /The folder is empty now|Folders left empty/, 30000);
  ok(/The folder is empty now/.test(q3) && !/Folders left empty/.test(q3), 'a folder left with nothing at all: the question about the whole folder, as before');
  await clickText(p, '.modal button', '^Remove it$'); await sleep(1200);
  ok(!(await exists(p, V)), 'and it goes');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
