// A file the import can't read is not a file it can't play (2.12.031; report
// 2026-12-14-184619-fd1c4f: 105 MP3s used in place from a folder the desktop
// app could list but not read came in named by their file names, marked as
// needing conversion and queued for the converter). Through the stand-in
// shell (fake-shell.js), whose reads of some files fail (`__fakeReadFail`):
//  - used in place, the files that can't be read aren't imported: no track,
//    no reference, nothing marked "needs converting", nothing queued;
//  - the summary counts them as skipped and names the folder; on a Mac it
//    says where macOS keeps an app out of a folder;
//  - the background log has the line;
//  - the folder's playlist holds a Stop for each, flagged;
//  - readable again, importing from the folder once more takes in just
//    those, each in its Stop's place in the playlist (2.12.032);
//  - Library cleanup's Check again leaves a track whose file can't be read
//    just now as it is;
//  - Copy into the library skips them the same way.
//   node unreadimport.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
const SHELL = fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8');
const STARTER = fs.readFileSync(path.join(__dirname, 'fixtures', 'starter.mp3')).toString('base64');
const TONE = fs.readFileSync(path.join(__dirname, 'fixtures', 'tone.mp3')).toString('base64');
// This browser's own user agent, as a Mac's and as a Windows PC's.
const uaAs = (ua, os)=> ua.replace(/\([^)]*\)/, '(' + os + ')');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modalText = (p)=> p.evaluate(()=> [...document.querySelectorAll('.modal')].filter(m=> m.offsetParent !== null).map(m=> m.innerText).join(' | '));
const waitModal = async (p, re, ms)=>{ for(let i = 0; i < (ms || 15000) / 200; i++){ const tx = await modalText(p).catch(()=> ''); if(re.test(tx)) return tx; await sleep(200); } return await modalText(p).catch(()=> ''); };
const putFile = (p, at, b64, extra)=> p.evaluate(async (at, b64, extra)=>{
  let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell', {create: true});
  const parts = at.split('/'), name = parts.pop();
  for(const x of parts) d = await d.getDirectoryHandle(x, {create: true});
  const bytes = Uint8Array.from(atob(b64), c=> c.charCodeAt(0));
  const w = await (await d.getFileHandle(name, {create: true})).createWritable(); await w.write(bytes); if(extra) await w.write(new Uint8Array(extra)); await w.close();
}, at, b64, extra || 0);
// Import → Choose a folder… → the mode (none when the folder is known: Look for new files) → the review → Go.
const importFolder = async (p, pick, mode)=>{
  await p.evaluate((pick)=>{ window.__fakeShellPick = pick; window.__disk.openImportChoice(); }, pick);
  await sleep(400);
  await clickText(p, '.modal button', '^Choose a folder');
  if(mode){ await waitModal(p, /How should PujaPlayer take these recordings/); await clickText(p, '.modal button', '^' + mode + '$'); }
  for(let i = 0; i < 80; i++){ await sleep(250); if(await p.$('#folderImportGo')) break; }
  await p.click('#folderImportGo').catch(()=>{});
  return (await waitModal(p, /Import finished/, 40000)).replace(/\n+/g, ' | ');
};
const closeModals = (p)=> p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
// The folder's playlist, as file names and "stop"s, and whether it's flagged.
const playlistOf = (p, name)=> p.evaluate((name)=>{
  const find = (ns)=>{ for(const n of ns){ if(n.kind === 'playlist' && n.name === name) return n; if(n.children){ const f = find(n.children); if(f) return f; } } return null; };
  const pl = find(window.__dbg.getRoot().tree), l = window.__dbg.getRoot().library;
  return pl ? {items: [...pl.items].sort((a, b)=> a.order - b.order).map(it=> it.kind === 'track' ? (l.find(t=> t.id === it.refId) || {}).filename : it.kind + ':' + (it.name || '')), flagged: !!pl.needsAttention} : null;
}, name);
const lib = (p)=> p.evaluate(async()=>{
  const D = window.__disk, l = window.__dbg.getRoot().library;
  return {n: l.length, files: l.map(t=> t.filename).sort(), marked: l.filter(t=> t.needsConvert).length, silent: l.filter(t=> !(t.duration > 0)).length,
    refs: (await D.libStore().placeRefs()).size, queue: window.__conv.state().queue.length, converting: window.__conv.state().running};
});
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  try{
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  const ua0 = await p.evaluate(()=> navigator.userAgent), MAC_UA = uaAs(ua0, 'Macintosh; Intel Mac OS X 10_15_7'), WIN_UA = uaAs(ua0, 'Windows NT 10.0; Win64; x64');
  await p.setUserAgent(MAC_UA);
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
  const alerts = []; p.on('dialog', async d=>{ alerts.push(d.message()); console.log('ALERT:', d.message()); await d.accept(); });
  await p.evaluateOnNewDocument((shell)=>{ window.__noAutoConverter = true; (0, eval)(shell); }, SHELL);
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await closeModals(p);
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });

  // ---- Used in place: two of three recordings can't be read
  const T = 'Users/Me/Downloads/Talks';
  await putFile(p, T + '/Retreat/001 open.mp3', STARTER);
  await putFile(p, T + '/Retreat/002 locked.mp3', TONE);
  await putFile(p, T + '/Retreat/003 locked.mp3', TONE, 2000);
  await p.evaluate(()=>{ window.__fakeReadFail = /locked/; });
  let sum = await importFolder(p, T, 'Use in place');
  await sleep(1500);
  let s = await lib(p);
  ok(s.n === 1 && s.files[0] === '001 open.mp3' && s.silent === 0, 'the recording that can be read is imported, and the two that can\'t are not: ' + JSON.stringify(s.files));
  ok(s.marked === 0 && s.queue === 0 && !s.converting, 'nothing is marked "needs converting" and nothing is queued for the converter: ' + JSON.stringify([s.marked, s.queue, s.converting]));
  ok(s.refs === 1, 'the library points at the one file, not at the two it couldn\'t read (' + s.refs + ')');
  ok(/1 track added/.test(sum) && /2 file\(s\) couldn't be read and were skipped\./.test(sum), 'the summary counts them as skipped: ' + sum.slice(0, 200));
  ok(sum.includes('They are in ' + T + '.') || sum.includes('They are in /' + T + '.'), 'and names the folder');
  ok(/macOS may be keeping PujaPlayer out of that folder: System Settings → Privacy & Security → Files & Folders\./.test(sum) && /import from that folder again: what the library already has is skipped\./.test(sum), 'on a Mac it says where macOS keeps an app out, and to import from the folder again: ' + sum.slice(-260));
  await p.screenshot({path: 'shots/unreadimport.png'});
  ok(await p.evaluate(()=> window.__dlogs.bg().some(e=> /import: 2 files couldn't be read and were skipped/.test(e.l))), 'the background log notes them');
  ok(!alerts.length, 'no alert');
  let pl = await playlistOf(p, 'Retreat');
  ok(pl && pl.items.length === 3 && pl.items[0] === '001 open.mp3' && /^stop:MISSING TRACK: 002 locked/.test(pl.items[1]) && /^stop:MISSING TRACK: 003 locked/.test(pl.items[2]) && pl.flagged, 'the folder\'s playlist holds a Stop where each skipped file belongs, and is flagged: ' + JSON.stringify(pl));
  await closeModals(p); await sleep(300);
  // elsewhere than a Mac, the same without macOS's settings
  const other = await p.evaluate((ua)=>{ Object.defineProperty(navigator, 'userAgent', {value: ua, configurable: true}); return window.__conv.unreadLine(2, 'D:/Talks'); }, WIN_UA);
  ok(/They are in D:\/Talks\./.test(other) && !/macOS/.test(other) && /import from that folder again/.test(other), 'not on a Mac: the folder and what to do, no word of macOS: ' + other);
  ok(await p.evaluate(()=> window.__conv.unreadLine(2, '')) === '', 'with no folder to name (a browser), only the count is said');
  await p.evaluate((ua)=>{ Object.defineProperty(navigator, 'userAgent', {value: ua, configurable: true}); }, MAC_UA);

  // ---- Readable again: the folder chosen once more takes in just those two
  await p.evaluate(()=>{ window.__fakeReadFail = null; });
  sum = await importFolder(p, T, null);
  await sleep(1500);
  s = await lib(p);
  ok(s.n === 3 && s.silent === 0 && s.marked === 0 && s.refs === 3 && /2 tracks added/.test(sum) && !/couldn't be read/.test(sum), 'once they can be read, choosing the folder again imports just those two, whole: ' + JSON.stringify(s.files) + ' ' + sum.slice(0, 90));
  // (2.12.032: the playlist was replaced by one of only the two new files)
  pl = await playlistOf(p, 'Retreat');
  ok(pl && JSON.stringify(pl.items) === JSON.stringify(['001 open.mp3', '002 locked.mp3', '003 locked.mp3']) && !pl.flagged, 'and they take their Stops\' places in the folder\'s playlist, which keeps what it had and is no longer flagged: ' + JSON.stringify(pl));
  ok(/1 existing playlist\(s\) had the new tracks added\./.test(sum), 'the summary says the playlist had the new tracks added');
  await closeModals(p); await sleep(300);

  // ---- Library cleanup's Check again: a file that can't be read just now isn't marked
  await p.evaluate(()=>{ window.__fakeReadFail = /002/; });
  const chk = await p.evaluate(async()=>{
    const tr = window.__dbg.getRoot().library.find(t=> /^002/.test(t.filename)), was = tr.duration;
    const r = await window.__conv.recheck([tr.id]);
    return {noFile: r.noFile, left: r.left, fixed: r.fixed, marked: tr.needsConvert || '', same: tr.duration === was && was > 0};
  });
  ok(chk.noFile === 1 && chk.left === 0 && !chk.marked && chk.same, 'Check again on a track whose file can\'t be read just now leaves it as it is, not marked "needs converting": ' + JSON.stringify(chk));
  await p.evaluate(()=>{ window.__fakeReadFail = null; });

  // ---- Copy into the library: skipped the same way
  const C = 'Users/Me/Downloads/More';
  await putFile(p, C + '/004 open.mp3', TONE, 5000);
  await putFile(p, C + '/005 locked.mp3', TONE, 9000);
  await p.evaluate(()=>{ window.__fakeReadFail = /locked/; });
  sum = await importFolder(p, C, 'Copy into the library');
  await sleep(2000);
  s = await lib(p);
  ok(s.n === 4 && s.marked === 0 && s.silent === 0 && s.queue === 0 && /1 file\(s\) couldn't be read and were skipped\./.test(sum) && /They are in \/?Users\/Me\/Downloads\/More\./.test(sum), 'Copy into the library skips one it can\'t read and says so: ' + JSON.stringify(s.files) + ' ' + sum.slice(0, 160));
  }catch(err){ console.log('FAIL the test stopped: ' + (err && err.stack || err)); fails++; }
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})();
