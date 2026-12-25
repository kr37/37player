// Move into the library takes what it moves to the Trash (2.10.000 with
// shell 2.10.0; kr37, 17 Dec 2026): decided up front, the review says so;
// each original, the files identical to one the library has, and the
// folders that leaves empty go to the Trash, never deleted outright; nothing
// is asked after, and a summary says what went; a library's own folder
// inside the folder chosen is neither imported nor touched; where there's
// no Trash, a file stays where it is and the summary says so. Through the
// stand-in shell (its fs_trash).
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
const fs2 = require('fs');
const importReview = async (p, pick, mode)=>{
  await p.evaluate((pick)=>{ window.__fakeShellPick = pick; window.__disk.openImportChoice(); }, pick);
  await sleep(400);
  await clickText(p, '.modal button', '^Choose a folder');
  await waitModal(p, /How should PujaPlayer take these recordings/);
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
  await waitFor(p, ()=> window.__dbg.getRoot().library.length === 1, null, 30000);
  await waitFor(p, async()=> (await window.__disk.libStore().placeRefs()).size === 0, null, 30000); await sleep(1500); await closeModals(p);

  // A big folder of the person's: an identical copy of Tone, two new
  // recordings, their notes, and a library's own folder inside.
  const B = 'Users/Me/Music/Big';
  await putFile(p, B + '/Dup/Tone copy.mp3', TONE);
  await putFile(p, B + '/New/Starter.mp3', STARTER);
  await putFile(p, B + '/Keep/Other.mp3', TONE, 3072);
  await putFile(p, B + '/Keep/notes.txt', TONE.slice(0, 8));
  await putFile(p, B + '/37 Player Libraries/Lib/37 Player library.json', btoa('{"id":"x","name":"Lib"}'));
  await putFile(p, B + '/37 Player Libraries/Lib/music/Z.mp3', STARTER, 999);
  const review = await importReview(p, B, 'Move into the library');
  ok(/With Move, each recording goes to the Trash once it's copied into the library, and so do files identical to ones the library has already \(1\), and any folders left empty\./.test(review), 'the review says what Move will take to the Trash: ' + (review.match(/With Move[^\n]*/) || [''])[0]);
  ok(!/Z\.mp3/.test(review) && /3 audio files found/.test(review), 'a library\'s own folder inside isn\'t looked in: ' + review.slice(0, 120));
  const sum = await waitModal(p, /library's own now/, 40000);
  const one = sum.replace(/\s+/g, ' ');
  ok(/2 recordings from Users\/Me\/Music\/Big are the library's own now\./.test(one) && /Files gone to the Trash: 3\. Folders: 2\./.test(one) && /Of those, identical to tracks the library already had: 1\./.test(one) && /comes back once the Trash is emptied/.test(one), 'no question after, a summary: ' + one.slice(0, 300));
  ok(await p.evaluate(()=> document.querySelectorAll('.modal button').length) === 1 && /Import finished/.test(one), 'one dialog at the end: the import\'s own summary, with only OK');
  await clickText(p, '.modal button', '^OK$'); await sleep(500);
  ok(await p.evaluate(()=> window.__dbg.getRoot().library.length) === 3, 'the library has the two new tracks, not the identical one again');
  const tr = await trashed();
  ok(['/New/Starter.mp3', '/Keep/Other.mp3', '/Dup/Tone copy.mp3', '/Dup', '/New'].every(x=> tr.includes(B + x)) && tr.length === 5, 'to the Trash: the two originals, the identical copy, then the folders Dup and New left empty (' + tr.join(', ') + ')');
  ok(!(await exists(p, B + '/Dup')) && !(await exists(p, B + '/New')) && await fileSize(p, B + '/Keep/notes.txt') > 0, 'Keep stays with the person\'s notes');
  ok(await fileSize(p, B + '/37 Player Libraries/Lib/music/Z.mp3') > 0 && await fileSize(p, B + '/37 Player Libraries/Lib/37 Player library.json') > 0, 'the library\'s folder inside is untouched');
  ok(await p.evaluate(async()=> (await window.__disk.libStore().placeRefs()).size === 0), 'nothing points into the folder');

  // Only copies of what the library has (2.10.001: it said "0 recordings from
  // are the library's own now", kr37's Windows laptop, 17 Dec 2026).
  const A = 'Users/Me/Music/Again';
  await putFile(p, A + '/X/Tone again.mp3', TONE);
  await putFile(p, A + '/Y/Other again.mp3', TONE, 3072);
  await importReview(p, A, 'Move into the library');
  const sumA = (await waitModal(p, /Nothing new from/, 40000)).replace(/\s+/g, ' ');
  ok(/Nothing new from Users\/Me\/Music\/Again: every recording there was in the library already\./.test(sumA) && !/0 recordings/.test(sumA) && /Files gone to the Trash: 2\. Folders: 1\./.test(sumA) && /identical to tracks the library already had: 2\./.test(sumA), 'only copies: said as nothing new, with the folder\'s name, and they went: ' + sumA.slice(0, 320));
  ok((await trashed()).includes(A) && !(await exists(p, A)) && await p.evaluate(()=> window.__dbg.getRoot().library.length) === 3, 'the folder itself went, the library unchanged');
  await clickText(p, '.modal button', '^OK$'); await sleep(500);

  // A track used in place from another folder takes the moved copy as its
  // own (2.10.002; kr37: "the user's current wishes should supersede their
  // former wishes").
  await putFile(p, 'Users/Me/Music/Place/Talk.mp3', STARTER, 7777);
  await importReview(p, 'Users/Me/Music/Place', 'Use in place');
  await waitFor(p, ()=> window.__dbg.getRoot().library.length === 4, null, 30000); await sleep(1500); await closeModals(p);
  const talkId = await p.evaluate(()=> window.__dbg.getRoot().library.find(t=> /Talk/.test(t.filename)).id);
  ok(await p.evaluate(async (id)=> !!(await window.__disk.libStore().placeRefs()).get(id), talkId), 'Talk is used in place from Place');
  await putFile(p, 'Users/Me/Music/Q/Talk copy.mp3', STARTER, 7777);
  const revQ = await importReview(p, 'Users/Me/Music/Q', 'Move into the library');
  ok(/identical to ones the library has already \(1\)/.test(revQ), 'the review counts it as identical');
  const sumQ = (await waitModal(p, /Nothing new from/, 40000)).replace(/\s+/g, ' ');
  ok(/tracks the library had only as used in place from another folder, now the library's own from these copies: 1\./.test(sumQ) && /Files gone to the Trash: 1\./.test(sumQ), 'said: ' + sumQ.slice(0, 360));
  await clickText(p, '.modal button', '^OK$'); await sleep(500);
  const talk = await p.evaluate(async (id)=>{ const rec = await window.__disk.idbGet('audio', id); return {own: !!(rec && rec.blob && !rec.blob.inPlace), size: rec && rec.blob && rec.blob.size, ref: !!(await window.__disk.libStore().placeRefs()).get(id)}; }, talkId);
  ok(talk.own && !talk.ref && talk.size === await fileSize(p, 'Users/Me/Music/Place/Talk.mp3'), 'Talk is the library\'s own now, the reference dropped, the same size (' + JSON.stringify(talk) + ')');
  ok(await fileSize(p, 'Users/Me/Music/Place/Talk.mp3') > 0 && (await trashed()).includes('Users/Me/Music/Q/Talk copy.mp3'), 'the other folder\'s file stays; the moved copy went to the Trash');
  ok(await p.evaluate(()=> window.__dbg.getRoot().library.length) === 4, 'no new track');

  // An AIFF comes in as a WAV made from it, stored as the library's own at
  // once: its original goes too; a kind 37 Player doesn't take stays, and is
  // said (2.10.004, kr37's MacBook and a USB stick, 17 Dec 2026). (The .rf64
  // here holds the AIFF's bytes; taken by its name since 2.10.007.)
  const AIFF = fs2.readFileSync(path.join(__dirname, 'www', 'conv', 'song.aiff')).toString('base64');
  await putFile(p, 'Users/Me/Music/Mix/Song.aiff', AIFF);
  await putFile(p, 'Users/Me/Music/Mix/Song.rf64', AIFF);
  await putFile(p, 'Users/Me/Music/Mix/Song.aup4', TONE.slice(0, 8));
  await importReview(p, 'Users/Me/Music/Mix', 'Move into the library');
  const sumM = (await waitModal(p, /library's own now/, 40000)).replace(/\s+/g, ' ');
  ok(/2 recordings from Users\/Me\/Music\/Mix are the library's own now\./.test(sumM) && /Files gone to the Trash: 2\./.test(sumM) && /Still in the folder, not taken in: 1 \(“Song\.aup4”\)/.test(sumM), 'the AIFF\'s original goes too (and an RF64, taken since 2.10.007); what stays is said: ' + sumM.slice(0, 400));
  ok((await trashed()).includes('Users/Me/Music/Mix/Song.aiff') && (await trashed()).includes('Users/Me/Music/Mix/Song.rf64') && await fileSize(p, 'Users/Me/Music/Mix/Song.aup4') > 0, 'Song.aiff and Song.rf64 in the Trash, the Audacity project still there');
  await clickText(p, '.modal button', '^OK$'); await sleep(500);
  // (its WAV is then converted for this browser, which asks about keeping the original)
  for(let k = 0; k < 2; k++) if(/Keep the originals/.test(await waitModal(p, /Keep the originals/, 30000))) await clickText(p, '.modal button', '^Discard$');
  await sleep(800);

  // A video in the folder (2.10.007, kr37: "while we can import their audio,
  // we should otherwise treat them as non-audio files in the folder, in
  // terms of deletion"): read where it lies, its sound offered after the
  // summary, the video itself never moved; the folder held until then.
  const MP4 = fs2.readFileSync(path.join(__dirname, 'www', 'conv', 'teaching.mp4')).toString('base64');
  await putFile(p, 'Users/Me/Music/Vid/Teaching.mp4', MP4);
  await putFile(p, 'Users/Me/Music/Vid/Song.mp3', TONE, 6666);
  const before = await p.evaluate(()=> window.__dbg.getRoot().library.length);
  await importReview(p, 'Users/Me/Music/Vid', 'Move into the library');
  const sumV = (await waitModal(p, /library's own now/, 40000)).replace(/\s+/g, ' ');
  ok(/A video, left where it is\. PujaPlayer asks next whether to take its sound as a track; the video itself stays\./.test(sumV) && !/Still in the folder, not taken in/.test(sumV), 'the summary says the video stays, its sound asked about next: ' + sumV.slice(0, 360));
  await clickText(p, '.modal button', '^OK$');
  const qV = await waitModal(p, /video file\(s\) found/, 20000);
  ok(/Teaching\.mp4/.test(qV), 'then the video is offered: ' + qV.replace(/\s+/g, ' ').slice(0, 140));
  await clickText(p, '.modal button', '^Take the audio$');
  ok(await waitFor(p, (n)=> window.__dbg.getRoot().library.length === n + 2 && window.__dbg.getRoot().library.some(t=> /^Teaching\.m4a$/.test(t.filename || '')), before, 60000), 'its sound is a track (Teaching.m4a)');
  await sleep(1500); await closeModals(p);
  ok(await fileSize(p, 'Users/Me/Music/Vid/Teaching.mp4') > 0 && !(await trashed()).includes('Users/Me/Music/Vid/Teaching.mp4'), 'the video itself is still where it was, not in the Trash');
  ok(await p.evaluate(async()=> !(await window.__disk.placeFolders()).some(f=> /Vid$/.test(f.label || ''))), 'and the folder is forgotten once its video was dealt with');
  const vTrack = await p.evaluate(async()=>{ const t = window.__dbg.getRoot().library.find(x=> /^Teaching/.test(x.filename || '')); const rec = await window.__disk.idbGet('audio', t.id); return {own: !!(rec && rec.blob && !rec.blob.inPlace), ref: !!(await window.__disk.libStore().placeRefs()).get(t.id)}; });
  ok(vTrack.own && !vTrack.ref, 'the sound is the library\'s own, nothing points at the video');

  // A drive with no Trash: the original stays, and the summary says so.
  await p.evaluate(()=>{ window.__fakeNoTrash = ['Volumes/NAS']; });
  await putFile(p, 'Volumes/NAS/Talks/Lecture.mp3', STARTER, 4444);
  await importReview(p, 'Volumes/NAS/Talks', 'Move into the library');
  const sum2 = (await waitModal(p, /library's own now/, 40000)).replace(/\s+/g, ' ');
  ok(/One recording from Volumes\/NAS\/Talks is the library's own now\./.test(sum2) && /Left where they were, since that drive has no Trash: 1\./.test(sum2) && !/Files gone/.test(sum2), 'no Trash there: left where it was, and said: ' + sum2.slice(0, 260));
  await clickText(p, '.modal button', '^OK$'); await sleep(500);
  ok(await fileSize(p, 'Volumes/NAS/Talks/Lecture.mp3') > 0, 'the file is still there');
  const own = await p.evaluate(async()=>{ const tr = window.__dbg.getRoot().library.find(t=> /Lecture/.test(t.filename)); const rec = tr && await window.__disk.idbGet('audio', tr.id); return !!(rec && rec.blob && !rec.blob.inPlace && rec.blob.size); });
  ok(own, 'and the track is the library\'s own');

  // Everything moved and nothing else there: the folder itself goes.
  const W = 'Users/Me/Music/Whole';
  await putFile(p, W + '/A/B/01.mp3', TONE, 5555);
  await putFile(p, W + '/A/.DS_Store', TONE.slice(0, 8));
  await importReview(p, W, 'Move into the library');
  const sum3 = (await waitModal(p, /library's own now/, 40000)).replace(/\s+/g, ' ');
  ok(/Files gone to the Trash: 1\. Folders: 1\./.test(sum3) && (await trashed()).includes(W) && !(await exists(p, W)), 'a folder left with nothing of the person\'s: the folder itself to the Trash (' + sum3.slice(0, 200) + ')');
  ok(!alerts.length, 'no alert (' + alerts.join(' / ') + ')');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
