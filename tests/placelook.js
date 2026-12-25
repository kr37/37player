// Looking through a folder in the desktop app, before an import and for new
// files (2.11.029; kr37, 19 Dec 2026: a very large folder on a USB stick,
// whose dialog had no Stop and no progress, and seemed to give up when
// clicked away), through the stand-in shell (fake-shell.js) with a slow disk:
//  - the dialog names the folder (its path wrapping), counts folders and
//    files as it goes, and has Stop; the status bar says the same;
//  - clicked away, it goes on in the status bar; a click there brings the
//    dialog back, live; then the usual review, and the import;
//  - a dialog opened meanwhile isn't closed at its end: the review waits;
//  - Stop (in the bar) ends it at once: nothing imported, the folder
//    forgotten, and it says so;
//  - Look for new files the same;
//  - its end is always said (2.11.030): nothing to import, in a dialog of the
//    app's with the folders looked through and what couldn't be read (a
//    picture that can't be read doesn't end it); a folder that can't be
//    listed at all, with why.
//   node placelook.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
const SHELL = fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8');
const TONE = fs.readFileSync(path.join(__dirname, 'fixtures', 'tone.mp3')).toString('base64');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const waitFor = async (p, fn, arg, ms)=>{ for(let i = 0; i < (ms || 30000) / 200; i++){ if(await p.evaluate(fn, arg).catch(()=> false)) return true; await sleep(200); } return false; };
const putFile = (p, at, b64, extra)=> p.evaluate(async (at, b64, extra)=>{
  let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell', {create: true});
  const parts = at.split('/'), name = parts.pop();
  for(const x of parts) d = await d.getDirectoryHandle(x, {create: true});
  const bytes = Uint8Array.from(atob(b64), c=> c.charCodeAt(0));
  const w = await (await d.getFileHandle(name, {create: true})).createWritable(); await w.write(bytes); if(extra) await w.write(new Uint8Array(extra)); await w.close();
}, at, b64, extra || 0);
const roots = (p)=> p.evaluate(async()=>{ try{ return JSON.parse(await (await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell')).getFileHandle('roots.json')).getFile()).text()); }catch(e){ return {}; } });
// What's on screen: the look-through's dialog, the status bar, any other dialog.
const now = p=> p.evaluate(()=>{ const open = document.getElementById('modalBackdrop').classList.contains('show'), body = document.getElementById('modalBody');
  const pathEl = document.getElementById('placeLookingPath');
  return {dialog: open && !!body.querySelector('#placeLookingCount'), title: open ? (body.querySelector('h3') || {}).textContent || '' : '', path: open && pathEl ? pathEl.textContent : '', wraps: open && pathEl ? pathEl.scrollWidth <= pathEl.clientWidth + 1 : null,
    count: open && body.querySelector('#placeLookingCount') ? body.querySelector('#placeLookingCount').textContent : '', stop: open && !!body.querySelector('#placeLookingStop'),
    bar: [...document.querySelectorAll('#globalOperationBar .op-text')].map(x=> x.textContent).join(' | '), barStop: !!document.querySelector('#globalOperationBar .op-part button'),
    toast: (document.querySelector('#toast.show') || {}).textContent || '', tracks: window.__dbg.getRoot().library.length, review: !!document.getElementById('folderImportGo')}; });
const startImport = async (p, pick, mode)=>{
  await p.evaluate((pick)=>{ window.__fakeShellPick = pick; window.__disk.openImportChoice(); }, pick);
  await sleep(400);
  await clickText(p, '.modal button', '^Choose a folder');
  await waitFor(p, ()=> /How should PujaPlayer take these recordings/.test(document.getElementById('modalBody').textContent));
  await clickText(p, '.modal button', '^' + mode + '$');
};
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  const errors = []; p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); errors.push(e.message); });
  const alerts = []; p.on('dialog', async d=>{ alerts.push(d.message()); console.log('ALERT:', d.message()); await d.accept(); });
  await p.evaluateOnNewDocument((shell)=>{ window.__noAutoConverter = true; (0, eval)(shell); }, SHELL);
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  // A folder of six folders, a recording in each (each a little different), under a long path; and a second one.
  const T = 'Volumes/A stick with quite a long name/Publicity and other things kept for a rainy day/Talks';
  for(let i = 1; i <= 6; i++) await putFile(p, T + '/Set ' + i + '/0' + i + ' Tone.mp3', TONE, i * 100);
  const U = 'Users/Me/Music/More';
  for(let i = 1; i <= 4; i++) await putFile(p, U + '/Part ' + i + '/1' + i + ' Tone.mp3', TONE, 1000 + i * 100);
  await p.evaluate(()=>{ window.__fakeListDelay = 500; });

  // ---- The dialog and the bar count as it goes.
  await startImport(p, T, 'Use in place');
  await waitFor(p, ()=> !!document.getElementById('placeLookingCount'));
  const s1 = await now(p);
  console.log(JSON.stringify(s1));
  ok(s1.dialog && s1.title === 'Analyzing folder' && s1.path.includes(T) && s1.wraps, 'the dialog names the folder, its long path wrapping');
  ok(s1.stop && /Folders looked through: \d+\. Files found so far: \d+\./.test(s1.count), 'it has Stop, and counts folders and files: ' + s1.count);
  ok(/Looking through “Talks”… Folders: \d+\. Files found: \d+\./.test(s1.bar) && s1.barStop, 'the status bar says the same, with Stop: ' + s1.bar);
  await waitFor(p, ()=> /Files found so far: [1-9]/.test((document.getElementById('placeLookingCount') || {}).textContent || ''), null, 8000);
  const s2 = await now(p);
  ok(s2.count !== s1.count && /Folders looked through: [1-9]\d*\. Files found so far: [1-9]/.test(s2.count), 'the count moves as it goes: ' + s2.count);
  await p.screenshot({path: 'shots/placelook-1.png'});

  // ---- Clicked away: on in the status bar; a click there brings it back.
  await p.keyboard.press('Escape'); await sleep(300);
  const s3 = await now(p);
  ok(!s3.dialog && !s3.title && /Looking through “Talks”/.test(s3.bar), 'clicked away, the dialog goes and the status bar goes on: ' + s3.bar);
  await sleep(700);
  const s4 = await now(p);
  ok(s4.bar !== s3.bar && s4.tracks === 0, 'still counting there, nothing imported yet: ' + s4.bar);
  await p.evaluate(()=> document.querySelector('#globalOperationBar .op-text').click()); await sleep(300);
  const s5 = await now(p);
  ok(s5.dialog && /Files found so far: [1-9]/.test(s5.count) && s5.stop, 'a click on the bar brings the dialog back, live: ' + s5.count);
  await waitFor(p, ()=> !!document.getElementById('folderImportGo'), null, 30000);
  const s6 = await now(p);
  ok(s6.review && !/Looking through/.test(s6.bar), 'then the usual review; the bar\'s line is gone');
  await p.click('#folderImportGo');
  ok(await waitFor(p, ()=> window.__dbg.getRoot().library.length === 6, null, 30000), 'and the import: six recordings');
  await sleep(1200); await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await sleep(300);

  // ---- Stop, in the bar, with the dialog out of sight.
  const r0 = Object.keys(await roots(p)).filter(k=> k.startsWith('in-')).length;
  await startImport(p, U, 'Copy into the library');
  await waitFor(p, ()=> !!document.getElementById('placeLookingCount'));
  await p.keyboard.press('Escape'); await sleep(700);
  const t0 = Date.now();
  await p.evaluate(()=> document.querySelector('#globalOperationBar .op-part button').click()); await sleep(150);
  const s7 = await now(p);
  console.log(JSON.stringify(s7), Date.now() - t0);
  ok(!/Looking through/.test(s7.bar) && /Stopped\. Nothing was imported\./.test(s7.toast), 'Stop in the bar ends it at once, and says nothing was imported');
  await sleep(3500);
  const s8 = await now(p), r1 = Object.keys(await roots(p)).filter(k=> k.startsWith('in-')).length;
  ok(!s8.review && !s8.dialog && s8.tracks === 6 && r1 === r0, 'no review follows, nothing was imported, and the folder is forgotten (' + r0 + ' → ' + r1 + ' folders on the app\'s list)');

  // ---- A dialog opened meanwhile isn't closed at its end: the review waits for it.
  await startImport(p, U, 'Copy into the library');
  await waitFor(p, ()=> !!document.getElementById('placeLookingCount'));
  await p.keyboard.press('Escape'); await sleep(300);
  await p.evaluate(()=> window.__placeLook.other()); await sleep(300);
  ok(await waitFor(p, ()=> !/Looking through/.test((document.querySelector('#globalOperationBar .op-text') || {}).textContent || ''), null, 20000), 'the looking ends while another dialog is open');
  await sleep(1500);
  const s9 = await now(p);
  console.log(JSON.stringify(s9));
  ok(s9.title === 'Another dialog' && !s9.review, 'that dialog stays open; the review hasn\'t taken its place');
  await clickText(p, '.modal button', '^OK$');
  ok(await waitFor(p, ()=> !!document.getElementById('folderImportGo'), null, 20000), 'closed, the review comes');
  await p.click('#folderImportGo');
  ok(await waitFor(p, ()=> window.__dbg.getRoot().library.length === 10, null, 30000), 'and its import: four more recordings');
  await sleep(1200); await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await sleep(300);

  // ---- Look for new files: the same dialog; stopped, nothing more.
  await putFile(p, T + '/Set 7/07 Tone.mp3', TONE, 700);
  const root = await p.evaluate(async()=> (await window.__disk.placeFolders()).find(f=> /Talks$/.test(f.label)).root);
  await waitFor(p, ()=> !document.querySelector('#globalOperationBar .op-text'), null, 30000); // (the import before it has finished its own line and toasts)
  await sleep(600);
  p.evaluate((root)=> window.__disk.placeLookForNew(root), root).catch(()=>{});
  await waitFor(p, ()=> !!document.getElementById('placeLookingCount'));
  const s10 = await now(p);
  ok(s10.dialog && s10.stop && /Looking through “Talks”/.test(s10.bar), 'Look for new files shows the same dialog and line');
  await p.evaluate(()=> document.getElementById('placeLookingStop').click());
  const said = await waitFor(p, ()=> /Stopped/.test((document.querySelector('#toast.show') || {}).textContent || ''), null, 3000);
  const s11 = await now(p);
  console.log(JSON.stringify(s11));
  ok(!s11.dialog && !/Looking through/.test(s11.bar) && said, 'its Stop, in the dialog, ends it');
  await sleep(4500);
  ok(!(await now(p)).review && (await now(p)).tracks === 10 && !alerts.length, 'and nothing follows (no review, no "nothing new")');
  await p.evaluate(()=>{ window.__fakeListDelay = 0; });
  p.evaluate((root)=> window.__disk.placeLookForNew(root), root).catch(()=>{});
  ok(await waitFor(p, ()=> !!document.getElementById('folderImportGo'), null, 20000), 'not stopped, on a quick disk, it finds the new recording and offers it');

  await sleep(500); await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await sleep(700);

  // ---- Nothing to import: said, in a dialog of the app's (2.11.030).
  const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const D = 'Users/Me/Design';
  await putFile(p, D + '/Posters/poster one.png', PNG); await putFile(p, D + '/Posters/poster two.png', PNG, 10);
  await putFile(p, D + '/Flyers/Spring/flyer.jpg', PNG, 20); await putFile(p, D + '/Flyers/broken.png', PNG, 30); await putFile(p, D + '/notes.txt', PNG);
  await p.evaluate(()=>{ window.__fakeReadFail = /broken/; });
  const rn0 = Object.keys(await roots(p)).filter(k=> k.startsWith('in-')).length, alerts0 = alerts.length;
  await startImport(p, D, 'Use in place');
  ok(await waitFor(p, ()=> /Nothing to import/.test((document.querySelector('#modalBody h3') || {}).textContent || ''), null, 20000), 'a folder with nothing to import: a dialog says so');
  const n1 = await p.evaluate(()=> document.getElementById('modalBody').textContent.replace(/\s+/g, ' ').trim());
  console.log(n1);
  ok(/No audio files, playlists or videos were found in .*Users\/Me\/Design\./.test(n1) && /Folders looked through: 4\./.test(n1), 'naming the folder and how many folders were looked through');
  ok(/couldn't be read: 1\./.test(n1), 'a picture that couldn\'t be read is counted, and didn\'t end the look');
  ok(alerts.length === alerts0, 'not the system\'s alert()');
  await clickText(p, '.modal button', '^OK$'); await sleep(300);
  ok(Object.keys(await roots(p)).filter(k=> k.startsWith('in-')).length === rn0 && (await now(p)).tracks === 10, 'the folder is forgotten, nothing imported');

  // ---- A folder that can't be listed at all: said too.
  await p.evaluate(()=>{ window.__fakeReadFail = null; });
  await p.evaluate((pick)=>{ window.__fakeShellPick = pick; window.__disk.openImportChoice(); }, D);
  await sleep(400); await clickText(p, '.modal button', '^Choose a folder');
  await waitFor(p, ()=> /How should PujaPlayer take these recordings/.test(document.getElementById('modalBody').textContent));
  await p.evaluate(()=>{ window.__fakeListFail = 'the drive went away'; });
  await clickText(p, '.modal button', '^Use in place$');
  ok(await waitFor(p, ()=> /Couldn't look through the folder/.test((document.querySelector('#modalBody h3') || {}).textContent || ''), null, 20000), 'a folder that can\'t be listed: a dialog says so');
  const n2 = await p.evaluate(()=> document.getElementById('modalBody').textContent.replace(/\s+/g, ' ').trim());
  console.log(n2);
  ok(/the drive went away/.test(n2) && /Nothing was imported/.test(n2) && alerts.length === alerts0, 'with why, and that nothing was imported');
  await p.evaluate(()=>{ window.__fakeListFail = null; });
  await clickText(p, '.modal button', '^OK$'); await sleep(300);
  ok(Object.keys(await roots(p)).filter(k=> k.startsWith('in-')).length === rn0, 'and the folder is forgotten');

  ok(errors.length === 0, 'no page errors: ' + errors.join(' | '));
  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
