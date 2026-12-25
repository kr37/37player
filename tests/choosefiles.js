// Import → Choose files… in the desktop app (2.11.000 with shell 2.11.0;
// kr37, 18 Dec 2026): the app's own file dialog gives the files by path;
// Copy or Move, never Use in place; Move takes only the files chosen to the
// Trash (an identical one too), leaves the folder and everything else in it,
// and the folder isn't kept on any list after; a video among them is
// offered for its sound and never moved; a file in a library's own folder
// is never taken; a shell without the command still uses the page's file
// input. Through the stand-in shell (fs_files_choose).
//   node choosefiles.js
//   node movetrash.js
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
const closeModals = (p)=> p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
const importReview = async (p, pick, mode)=>{
  await p.evaluate((pick)=>{ window.__fakeShellPick = pick; window.__disk.openImportChoice(); }, pick);
  await sleep(400);
  await clickText(p, '.modal button', '^Choose a folder');
  await waitModal(p, /How should PujaPlayer take these recordings/);
  await clickText(p, '.modal button', '^' + mode + '$');
  for(let i = 0; i < 60; i++){ await sleep(250); if(await p.$('#folderImportGo')) break; }
  await p.click('#folderImportGo').catch(()=>{});
};
const chooseFiles = async (p, pick)=>{
  await p.evaluate((pick)=>{ window.__fakeShellPickFiles = pick; window.__disk.openImportChoice(); }, pick);
  await sleep(400);
  await clickText(p, '.modal button', '^Choose audio files');
  return waitModal(p, /How should PujaPlayer take these recordings|video file|library's own folder|No audio/);
};
const goReview = async (p, mode)=>{
  await clickText(p, '.modal button', '^' + mode + '$');
  for(let i = 0; i < 60; i++){ await sleep(250); if(await p.$('#folderImportGo')) break; }
  const review = await modalText(p);
  await p.click('#folderImportGo').catch(()=>{});
  return review;
};
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); if(process.env.LOGC) p.on('console', m=> console.log('CONSOLE:', m.text().slice(0, 200)));
  const alerts = []; p.on('dialog', async d=>{ alerts.push(d.message()); console.log('ALERT:', d.message()); await d.accept(); });
  await p.evaluateOnNewDocument((shell)=>{ window.__noAutoConverter = true; (0, eval)(shell); }, SHELL);
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await closeModals(p);
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  const exists = (p, at)=> p.evaluate(async (at)=>{ try{ let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell'); for(const x of at.split('/')) d = await d.getDirectoryHandle(x); return true; }catch(e){ return false; } }, at);
  const trashed = ()=> p.evaluate(()=> window.__fakeTrashed || []);

  // The library has Tone already (copied in from another folder).
  await putFile(p, 'Users/Me/Music/Old/Tone.mp3', TONE);
  await importReview(p, 'Users/Me/Music/Old', 'Copy into the library');
  ok(await waitFor(p, ()=> window.__dbg.getRoot().library.length === 1, null, 30000), 'Tone is in the library');
  await sleep(1500); await closeModals(p);

  // Downloads: two new recordings (one in a folder inside), Tone again, a video, and a note.
  await putFile(p, 'Users/Me/Downloads/Talk.mp3', STARTER);
  await putFile(p, 'Users/Me/Downloads/talks/Two.mp3', TONE, 4096);
  await putFile(p, 'Users/Me/Downloads/Tone.mp3', TONE);
  await putFile(p, 'Users/Me/Downloads/clip.mp4', TONE);
  await putFile(p, 'Users/Me/Downloads/notes.txt', STARTER);
  const q = await chooseFiles(p, ['Users/Me/Downloads/Talk.mp3', 'Users/Me/Downloads/talks/Two.mp3', 'Users/Me/Downloads/Tone.mp3', 'Users/Me/Downloads/clip.mp4']);
  const args = await p.evaluate(()=> window.__fakeFilesChooseArgs);
  ok(!!args && /^in-/.test(args.id) && args.exts.includes('mp3') && args.exts.includes('mp4'), 'the app\'s file dialog was asked, offering recordings and videos (' + (args && args.id) + ')');
  ok(/The files you chose \(3\), from Users\/Me\/Downloads/.test(q), 'the question names the files chosen and their folder (' + q.slice(0, 120) + ')');
  ok(!/Use in place/.test(q.replace(/choose their folder instead \(Use in place\)/, '')) && /choose their folder instead/.test(q), 'no Use in place for files, and a note says to choose the folder');
  ok(/Its folder, and anything else in it, stays as it is/.test(q), 'Move for files says the folder stays');
  const review = await goReview(p, 'Move into the library');
  ok(/Trash/.test(review), 'the review says Move takes them to the Trash');
  ok(await waitFor(p, ()=> window.__dbg.getRoot().library.length === 3, null, 40000), 'the two new recordings came in (3 tracks)');
  const sum = await waitModal(p, /Trash/, 20000);
  const tr = await trashed();
  ok(tr.some(x=> /Downloads\/Talk\.mp3$/.test(x)) && tr.some(x=> /Downloads\/talks\/Two\.mp3$/.test(x)), 'the originals went to the Trash (' + tr.join(', ') + ')');
  ok(tr.some(x=> /Downloads\/Tone\.mp3$/.test(x)), 'the file identical to the library\'s went too');
  ok(!tr.some(x=> /clip\.mp4|notes\.txt|talks$/.test(x)), 'not the video, the note, or the folder left empty');
  ok(await exists(p, 'Users/Me/Downloads/talks'), 'the emptied folder inside is still there');
  ok(await fileSize(p, 'Users/Me/Downloads/notes.txt') > 0 && await fileSize(p, 'Users/Me/Downloads/clip.mp4') > 0, 'the note and the video are where they were');
  ok(!/Still in the folder/.test(sum), 'the summary doesn\'t count the folder\'s other files (' + sum.slice(0, 200) + ')');
  await closeModals(p);
  const vq = await waitModal(p, /video file/, 20000);
  ok(/1 video file/.test(vq) && /clip\.mp4/.test(vq), 'then the video is offered for its sound');
  await clickText(p, '.modal button', '^Skip them$'); await sleep(800);
  const r1 = await roots(p);
  ok(!Object.keys(r1).some(k=> k === args.id), 'the folder is forgotten afterwards');
  const refs = await p.evaluate(async()=> [...(await window.__disk.libStore().placeRefs()).values()].length).catch(()=> -1);
  ok(refs === 0, 'nothing points into the folder (' + refs + ')');

  // Copy: the original stays.
  await putFile(p, 'Users/Me/Downloads/Three.mp3', TONE, 8192);
  const q2 = await chooseFiles(p, ['Users/Me/Downloads/Three.mp3']);
  ok(/The files you chose \(1\)/.test(q2), 'one file chosen');
  await goReview(p, 'Copy into the library');
  ok(await waitFor(p, ()=> window.__dbg.getRoot().library.length === 4, null, 30000), 'copied in');
  await sleep(1500); await closeModals(p);
  ok(await fileSize(p, 'Users/Me/Downloads/Three.mp3') > 0 && !(await trashed()).some(x=> /Three/.test(x)), 'with Copy the original stays');
  const own = await p.evaluate(async()=>{ const t = window.__dbg.getRoot().library.find(x=> /Three/.test(x.name || x.filename || '')); if(!t) return 'no track'; const rec = await window.__disk.libStore().get('audio', t.id); return rec && rec.blob && !rec.blob.inPlace ? 'own' : 'ref'; }).catch(e=> String(e));
  ok(own === 'own', 'the copy is the library\'s own (' + own + ')');

  // A file in the library's own folder isn't taken.
  const libFile = (await shellFiles(p)).find(f=> /My library\/music\/.*\.mp3$/.test(f));
  alerts.length = 0;
  await chooseFiles(p, [libFile]); await sleep(800);
  ok(alerts.some(a=> /library's own folder/.test(a)), 'a file in the library\'s folder: told, nothing taken (' + alerts.join(' | ') + ')');
  ok(await fileSize(p, libFile) > 0, 'the library\'s file is still there');

  // A shell without the command: the page's own file input, as before.
  ok(await p.evaluate(()=> window.__disk.desktopCanChooseFiles()) === true, 'this shell can choose files');
  await p.evaluate(()=>{ window.__disk.shell().files_choose = false; });
  ok(await p.evaluate(()=> window.__disk.desktopCanChooseFiles()) === false, 'a shell without it: the page\'s file input (desktopCanChooseFiles false)');
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
