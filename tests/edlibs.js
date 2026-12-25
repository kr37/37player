// Another library in Edit Playlists' columns C and D, and copying in from it
// by dragging (2.11.026; TODO #14, step 2).
// - one library: no choice at C's top; two: the open one first and chosen,
//   nothing of the other read until it's chosen;
// - chosen, its folders and playlists are in C with no menu to change them, its tracks in
//   D, one with no recording here marked; a track of it can be previewed but
//   not edited; D takes no drop; nothing of it is offered to Export;
// - a double-click copies the track into the open library: its recording and
//   artwork, its ID kept, what belongs to the other library's device left
//   behind, the entry in the playlist; one Undo step takes all of it back;
// - while a recording is being copied its place shows "Copying…", nothing is
//   in the library yet, what's written is noted for a start that finds it
//   half done, and Playing plays on; then the entry is where it was dropped;
// - Stop ends it at once and what was written is taken out; a failure says
//   so in a dialog; either way nothing was added;
// - a track with no recording on this device asks first, the others come;
// - a track already here (the same ID) is used as it is, at once; one of
//   those with no recording on this device is given the other library's when
//   it's the same file, with no new version mark (2.11.031);
// - an album dragged from C, and Copy then Paste (even after C went back to
//   the open library), copy in the same way;
// - a library that can't be read says why in C; a library removed from this
//   device while chosen puts C back to the open one.
//   node edlibs.js        (needs only the http server of serve.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), os = require('os'), {execFileSync} = require('child_process');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p37-edlibs-'));
const tone = (f, d)=>{ const out = path.join(tmp, f + '-' + d + '.mp3'); execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=' + f + ':d=' + d, '-c:a', 'libmp3lame', '-b:a', '64k', out]); return fs.readFileSync(out).toString('base64'); };
const MAIN = tone(300, 30), T0 = tone(500, 8), T2 = tone(600, 6), T3 = tone(700, 5), T4 = tone(800, 4), S1 = tone(900, 3);
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const settle = async p=>{ for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); } await p.evaluate(()=> document.querySelectorAll('.backdrop.show [data-close]').forEach(b=> b.click())); await sleep(200); };
async function reloading(p, fn, arg){
  const nav = p.waitForNavigation({waitUntil: 'networkidle0', timeout: 20000});
  p.evaluate(fn, arg).catch(()=>{});
  await nav; await sleep(900);
}
const until = async (p, fn, arg, tries = 60)=>{ for(let i = 0; i < tries; i++){ if(await p.evaluate(fn, arg)) return true; await sleep(250); } return false; };
const errors = [];
// Edit Playlists as it's drawn.
const edNow = p=> p.evaluate(()=>{
  const pick = document.getElementById('edLibPick'), sel = document.getElementById('edLibSelect');
  const rowsOf = id=> [...document.querySelectorAll('#' + id + ' .item-row')].map(r=>({name: r.querySelector('.tn').firstChild ? r.querySelector('.tn').firstChild.textContent : '', note: (r.querySelector('.not-here-note, .newer-coming-note') || {}).textContent || '', copying: r.classList.contains('bringing-in'), menu: !!r.querySelector('[data-act="menu"]')}));
  return {pick: pick.style.display !== 'none' && !!sel, options: sel ? [...sel.options].map(o=> o.textContent) : [], chosen: sel ? sel.options[sel.selectedIndex].textContent : '', amber: !!pick.querySelector('.lib-show.filtering'),
    c: [...document.querySelectorAll('#editorColCList .folder-head .fname, #editorColCList .playlist-row .pname')].map(x=> x.firstChild ? x.firstChild.textContent : ''), cMenus: document.querySelectorAll('#editorColCList [data-act="menu"]').length,
    cNote: (document.querySelector('#editorColCList .rail-lib-note') || {}).textContent || '', b: rowsOf('editorColB'), d: rowsOf('editorColD'),
    opBar: (document.getElementById('globalOperationBar') || {}).textContent || '', toast: (document.querySelector('#toast.show') || {}).textContent || '',
    modal: document.querySelector('.modal-backdrop.show .modal, #modalBackdrop.show .modal, .show > #modalBody') ? document.querySelector('.modal-backdrop.show .modal, #modalBackdrop.show .modal, .show > #modalBody').textContent.replace(/\s+/g, ' ').trim() : ''};
});
const choose = (p, name)=> p.evaluate((name)=>{ const sel = document.getElementById('edLibSelect'); const o = [...sel.options].find(o=> o.textContent === name); sel.value = o.value; sel.dispatchEvent(new Event('change', {bubbles: true})); }, name);
const clickIn = (p, col, name, times)=> p.evaluate((col, name, times)=>{
  const el = [...document.querySelectorAll('#' + col + ' .folder-head .fname, #' + col + ' .playlist-row .pname, #' + col + ' .item-row .tn')].find(e=> (e.firstChild ? e.firstChild.textContent : '') === name);
  if(!el) return false;
  const row = el.closest('.folder-head, .playlist-row, .item-row');
  for(let i = 0; i < (times || 1); i++) row.click();
  return true;
}, col, name, times);
// The row's own dragstart, as a mouse drag begins it.
const dragStart = (p, col, name)=> p.evaluate((col, name)=>{
  const el = [...document.querySelectorAll('#' + col + ' .playlist-row .pname, #' + col + ' .item-row .tn')].find(e=> (e.firstChild ? e.firstChild.textContent : '') === name);
  if(!el) return null;
  el.closest('.playlist-row, .item-row').dispatchEvent(new DragEvent('dragstart', {bubbles: true, cancelable: true, dataTransfer: new DataTransfer()}));
  return window.__edLib.dragging();
}, col, name);
const libNow = p=> p.evaluate(()=>{ const R = window.__dbg.getRoot(); const pl = id=>{ let hit = null; (function w(a){ a.forEach(n=>{ if(n.id === id) hit = n; if(n.children) w(n.children); }); })(R.tree); return hit ? hit.items.slice().sort((a, b)=> a.order - b.order).map(it=> it.refId || it.kind) : null; };
  return {tracks: R.library.map(t=> t.id).filter(id=> id[0] !== 'f').sort(), plA: pl('plA'), plB: pl('plB'), jobs: window.__edLib.jobs().length}; });
const idle = p=> until(p, ()=> !window.__edLib.jobs().length);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', ...(process.env.CHROME_ARGS || '').split(' ').filter(Boolean)]});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1400, height: 900});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); errors.push(e.message); });
  p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__nextReadyMs = 300; window.__playableCheckMs = 600000; window.__noAutoConverter = true; try{ localStorage.setItem('37player.playingAutoHide', '0'); }catch(e){} });
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800); await settle(p);
  const mk = async (tracks, tree)=> p.evaluate(async(tracks, tree, PNG)=>{
    const R = window.__dbg.getRoot(), now = Date.now();
    R.tree = tree; R.library = []; delete R.settings.starterPlaylistId;
    const bytes = b64=> Uint8Array.from(atob(b64), c=> c.charCodeAt(0));
    for(const x of tracks){
      R.library.push(Object.assign({id: x.id, name: x.name, album: x.album || 'Alb', artist: 'Art', filename: x.id + '.mp3', duration: x.d, peaks: new Array(100).fill(0.4), addedAt: now - 86400e3}, x.more || {}));
      if(x.b64) await window.__dbg3.put('audio', {id: x.id, blob: new File([bytes(x.b64)], x.id + '.mp3', {type: 'audio/mpeg'})});
      if(x.more && x.more.hasArtwork) await window.__dbg3.put('artwork', {id: x.id, blob: new Blob([bytes(PNG)], {type: 'image/png'})});
    }
    await window.__dbg.saveState();
  }, tracks, tree, PNG);
  await mk([{id: 'm0', name: 'Main tone', d: 30, b64: MAIN}, {id: 's1', name: 'Shared, as main has it', d: 3, b64: S1}],
    [{id: 'plA', kind: 'playlist', name: 'Morning', order: 0, items: [{id: 'a1', kind: 'track', refId: 'm0', order: 1}]}, {id: 'plB', kind: 'playlist', name: 'Evening', order: 1, items: []}]);
  await p.evaluate(()=> window.__dbg.setMode('editing')); await sleep(400);
  const e0 = await edNow(p);
  ok(!e0.pick && e0.c.join() === 'Morning,Evening' && e0.cMenus === 2, 'one library: no choice at C\'s top, the playlists as always');

  // A second library.
  await reloading(p, ()=> window.__lib.create('Two')); await settle(p);
  const two = await p.evaluate(()=> window.__lib.id());
  await mk([{id: 't0', name: 'Two tone', d: 8, b64: T0, album: 'First album', more: {hasArtwork: true, audioRev: 'r1', artRev: 'r2', audioFrom: 'Another device', peaksTried: 3, nativeRateChecked: true, loudness: -18}},
            {id: 't1', name: 'Gone', d: 5, b64: null, album: 'First album'}, {id: 't2', name: 'Second', d: 6, b64: T2, album: 'Second album', more: {trackNo: 1}},
            {id: 't3', name: 'Third', d: 5, b64: T3, album: 'Second album', more: {trackNo: 2}}, {id: 't4', name: 'Fourth', d: 4, b64: T4, album: 'Third album'},
            {id: 's1', name: 'Shared, as two has it', d: 3, b64: S1, album: 'Third album'},
            {id: 'f1', name: 'Fill me', d: 4, b64: T4, album: 'Zed album', more: {fileSize: 4321, hasArtwork: true, audioRev: 'two-a', artRev: 'ar1'}}, {id: 'f2', name: 'Another file', d: 4, b64: T3, album: 'Zed album', more: {fileSize: 999}}],
    [{id: 'fT', kind: 'folder', name: 'Retreat', order: 0, children: [{id: 'plT', kind: 'playlist', name: 'Session one', order: 0, items: [{id: 'i1', kind: 'track', refId: 't0', order: 1}, {id: 'i2', kind: 'track', refId: 't1', order: 2}, {id: 'i3', kind: 'silence', seconds: 30, name: 'Sit', order: 3}, {id: 'i4', kind: 'track', refId: 's1', order: 4}]}]},
     {id: 'plU', kind: 'playlist', name: 'Loose', order: 1, items: [{id: 'u1', kind: 'track', refId: 't2', order: 1}, {id: 'u2', kind: 'track', refId: 't3', order: 2}, {id: 'u3', kind: 'track', refId: 't4', order: 3}]}]);
  await reloading(p, ()=> window.__lib.switchTo('main')); await settle(p);
  await p.evaluate(()=> window.__dbg.setMode('editing')); await sleep(500);
  const Q = id=> '~' + two + '~' + id;
  const e1 = await edNow(p);
  console.log(JSON.stringify(e1));
  ok(e1.pick && e1.options.join() === 'My library,Two,All libraries' && e1.chosen === 'My library' && !e1.amber, 'two libraries: a choice at C\'s top, the open library first and chosen');
  ok(e1.c.join() === 'Morning,Evening' && e1.cMenus === 2 && !(await p.evaluate(()=> window.__playLib.loaded())).length, 'C shows the open library; nothing of the other is read');

  // The other library chosen.
  await choose(p, 'Two'); await until(p, ()=> !!document.querySelector('#editorColCList .playlist-row'));
  const e2 = await edNow(p);
  console.log(JSON.stringify(e2));
  const otherMenu = await p.evaluate(()=>{ document.querySelector('#editorColCList [data-act="menu"]').click(); const l = [...document.querySelectorAll('#rowMenu .rm-item')].map(b=> b.textContent); document.body.click(); return l.join(); });
  ok(e2.chosen === 'Two' && e2.amber && e2.c.join() === 'Retreat,Loose' && otherMenu === 'Copy into this library', 'chosen, its folders and playlists are in C, with nothing in their menus but copying them in (edbring.js); the choice is marked: ' + otherMenu);
  ok((await p.evaluate(()=> window.__playLib.loaded())).join() === two, 'its read-only copy is read');
  await clickIn(p, 'editorColCList', 'Retreat'); await sleep(250);
  await clickIn(p, 'editorColCList', 'Session one'); await sleep(300);
  const e3 = await edNow(p);
  console.log(JSON.stringify(e3.d));
  ok(e3.d.map(r=> r.name).join() === 'Two tone,Gone,Sit,Shared, as two has it' && e3.d[1].note === 'Not on this device' && !e3.d.some(r=> r.menu), 'its playlist\'s entries are in D; the track with no recording on this device is marked');
  ok(await p.evaluate(()=> window.__edLib.browsing()) === Q('plT'), 'what D shows is named by its library');
  // The columns' filters (2.11.034) work on another library's rows too.
  const filt = async (col, text)=>{ await p.evaluate((col)=> document.querySelector('#editorScreen .col-head[data-col="' + col + '"] .col-find-btn').click(), col); if(text) await p.keyboard.type(text, {delay: 40}); await sleep(250); };
  await filt('D', 'tone'); await filt('C', 'loo');
  const ef = await edNow(p);
  ok(ef.d.map(r=> r.name).join() === 'Two tone' && ef.c.join() === 'Loose', 'the filters of C and D work on another library\'s rows: ' + ef.c.join() + ' / ' + ef.d.map(r=> r.name).join());
  await filt('D'); await filt('C');
  ok((await edNow(p)).d.length === 4, '(and closed, all four are back)');
  await clickIn(p, 'editorColD', 'Two tone'); await sleep(300);
  const sel = await p.evaluate(()=>({preview: window.__edLib.preview(), title: document.getElementById('edPreviewTitle').textContent, forEdit: window.__edLib.forEdit('D'),
    editBtn: (()=>{ const x = [...document.querySelectorAll('#edCtxBar button')].find(b=> /^Edit/.test(b.textContent.trim())); return x ? x.disabled : null; })(), scopes: window.__edLib.scopes().join(' ')}));
  console.log(JSON.stringify(sel));
  ok(sel.preview === Q('t0') && sel.title === 'Two tone', 'a track of it, selected, is in the preview player');
  ok(sel.forEdit === false && sel.editBtn === true, 'but Edit doesn\'t answer for it');
  ok(!/~/.test(sel.scopes), 'and nothing of it is offered to Export or Copy to another library');
  await p.evaluate(()=> document.getElementById('edPreviewPlay').click());
  ok(await until(p, ()=> !window.__edPrevPaused() && document.getElementById('edPreviewAudio').currentTime > 0.1), 'the preview plays it, from the other library');
  await p.evaluate(()=> document.getElementById('edPreviewAudio').pause());
  // D takes no drop while it shows another library.
  const dOver = await p.evaluate(()=>{ window.__edLib.drop; const ev = new DragEvent('dragover', {bubbles: true, cancelable: true, dataTransfer: new DataTransfer()});
    const row = document.querySelector('#editorColD .item-row'); row.dispatchEvent(new DragEvent('dragstart', {bubbles: true, cancelable: true, dataTransfer: new DataTransfer()}));
    document.getElementById('editorColD').dispatchEvent(ev); row.dispatchEvent(new DragEvent('dragend', {bubbles: true})); return ev.defaultPrevented; });
  ok(dOver === false, 'D takes no drop while it shows another library');
  await p.screenshot({path: 'shots/edlibs-1.png'});

  // A double-click copies the track in.
  await clickIn(p, 'editorColA', 'Morning'); await sleep(300);
  const stacks0 = await p.evaluate(()=> window.__undo.stacks().undo);
  await clickIn(p, 'editorColD', 'Two tone', 2);
  await idle(p); await sleep(700);
  const l1 = await libNow(p);
  const t0 = await p.evaluate(async()=>{ const tr = window.__dbg.getRoot().library.find(t=> t.id === 't0') || {}; const a = await window.__undo.get('audio', 't0'), art = await window.__undo.get('artwork', 't0');
    return {name: tr.name, album: tr.album, loudness: tr.loudness, hasArtwork: tr.hasArtwork, peaks: (tr.peaks || []).length, audioRev: tr.audioRev || null, artRev: tr.artRev || null, audioFrom: tr.audioFrom || null, peaksTried: tr.peaksTried || null, nativeRateChecked: tr.nativeRateChecked || null,
      added: Date.now() - (tr.addedAt || 0) < 60000, audio: a && a.blob ? a.blob.size : 0, art: art && art.blob ? art.blob.size : 0}; });
  console.log(JSON.stringify(l1), JSON.stringify(t0));
  ok(l1.tracks.join() === 'm0,s1,t0' && l1.plA.join() === 'm0,t0', 'a double-click in D copies the track into the open library, under its own ID, and adds it to the playlist');
  ok(t0.audio > 5000 && t0.art > 20 && t0.hasArtwork && t0.name === 'Two tone' && t0.album === 'First album' && t0.loudness === -18 && t0.peaks === 100, 'with its recording, its artwork and its details');
  ok(!t0.audioRev && !t0.artRev && !t0.audioFrom && !t0.peaksTried && !t0.nativeRateChecked && t0.added, 'without what belongs to the other library\'s device or shared library; Added is now');
  ok((await p.evaluate(()=> window.__undo.stacks().undo)) === stacks0 + 1, 'as one Undo step');
  ok(!(await p.evaluate(()=> window.__undo.get('state', 'copyPartial'))), 'the note of what was being written is gone');
  await p.evaluate(()=> window.__undo.undo()); await sleep(700);
  const l2 = await libNow(p);
  ok(l2.tracks.join() === 'm0,s1' && l2.plA.join() === 'm0', 'Undo takes the track and the entry back together');
  await clickIn(p, 'editorColD', 'Two tone', 2);
  await idle(p); await sleep(700);
  const l2b = await libNow(p);
  ok(l2b.tracks.join() === 'm0,s1,t0' && l2b.plA.join() === 'm0,t0' && (await p.evaluate(async()=>{ const a = await window.__undo.get('audio', 't0'); return !!(a && a.blob); })), 'and it can be copied in again');
  ok((await p.evaluate((two)=> window.__playLib.track('~' + two + '~t0').name, two)) === 'Two tone' && (await p.evaluate(()=> window.__playLib.here(window.__edLib.cur()).join())) === 'f1,f2,s1,t0,t2,t3,t4', 'the other library is as it was');

  // A slow copy: the row at its place, nothing in the library yet, Playing plays on.
  await p.evaluate(()=>{ window.__dbg.setMode('playing'); }); await sleep(300);
  await p.evaluate(()=> window.__playLib.play('a1'));
  await until(p, ()=> !window.__st().paused && window.__st().t > 0.2);
  await p.evaluate(()=> window.__dbg.setMode('editing')); await sleep(300);
  await p.evaluate(()=> window.__edLib.slow(2500));
  await clickIn(p, 'editorColCList', 'Loose'); await sleep(250);
  const drag = await dragStart(p, 'editorColD', 'Second');
  ok(drag && drag.join() === Q('t2'), 'a drag from D carries the track by its library: ' + drag);
  await p.evaluate(()=> window.__edLib.drop('plA', 0)); await sleep(150);
  const e4 = await edNow(p), l3 = await libNow(p);
  console.log(JSON.stringify(e4.b));
  ok(e4.b.length === 3 && e4.b[0].copying && e4.b[0].name === 'Second' && e4.b[0].note === 'Copying…' && !e4.b[1].copying, 'dropped, its place shows the track at once, marked "Copying…"');
  ok(l3.tracks.join() === 'm0,s1,t0' && l3.plA.join() === 'm0,t0' && l3.jobs === 1, 'nothing of it is in the library or the playlist yet');
  await sleep(900);
  const mid = await p.evaluate(async()=>({mark: ((await window.__undo.get('state', 'copyPartial')) || {value: {}}).value.ids || [], playing: !window.__st().paused, cur: window.__playLib.cur(),
    bar: /Copying from “Two”: 1 of 1/.test(document.getElementById('globalOperationBar').textContent), closing: window.__edLib.closing().join(' + ')}));
  console.log(JSON.stringify(mid));
  ok(mid.mark.join() === 't2', 'what\'s being written is noted, for a start that finds it half done');
  ok(mid.bar, 'the operation bar says what\'s being copied, once it has taken a moment');
  ok(mid.playing && mid.cur === 'a1', 'Playing plays on');
  ok(/copying from another library/.test(mid.closing), 'closing the window would ask first: ' + mid.closing);
  await p.screenshot({path: 'shots/edlibs-2.png'});
  await idle(p); await sleep(600);
  const e5 = await edNow(p), l4 = await libNow(p);
  ok(l4.tracks.join() === 'm0,s1,t0,t2' && l4.plA.join() === 't2,m0,t0' && !e5.b.some(r=> r.copying) && e5.b[0].name === 'Second', 'then the entry is where it was dropped, the track in the library');
  ok(await p.evaluate(()=> !window.__st().paused && window.__playLib.cur() === 'a1'), 'and Playing still plays');
  await p.evaluate(()=> document.getElementById('btnPlay') && window.__st().paused === false && document.getElementById('btnPlay').click()); await sleep(300);

  // Stop.
  await dragStart(p, 'editorColD', 'Third');
  await p.evaluate(()=> window.__edLib.drop('plA')); await sleep(700);
  const e6 = await edNow(p);
  ok(e6.b.length === 4 && e6.b[3].copying && e6.b[3].name === 'Third', 'dropped at the end, its row is at the end');
  const stopBtn = await p.evaluate(()=>{ const b = document.querySelector('#globalOperationBar .op-part button'); if(b) b.click(); return !!b && /^Stop$/.test(b.textContent.trim()); });
  await sleep(200);
  const e7 = await edNow(p), l5 = await libNow(p);
  console.log(stopBtn, JSON.stringify(e7.toast));
  ok(stopBtn && !e7.b.some(r=> r.copying) && l5.jobs === 0 && /Copying stopped/.test(e7.toast), 'Stop ends it at once: the row goes, and it says nothing was added');
  ok(l5.tracks.join() === 'm0,s1,t0,t2' && l5.plA.join() === 't2,m0,t0', 'nothing was added');
  await sleep(3200);
  ok(await p.evaluate(async()=>{ const a = await window.__undo.get('audio', 't3'); return !a; }) && !(await p.evaluate(()=> window.__undo.get('state', 'copyPartial'))), 'the recording that landed after Stop is taken out, and the note with it');
  await p.evaluate(()=> window.__edLib.fast());

  // A failure.
  await p.evaluate(()=> window.__edLib.slow(100, 'the disk said no'));
  await dragStart(p, 'editorColD', 'Third');
  await p.evaluate(()=> window.__edLib.drop('plA'));
  await until(p, ()=> !!document.querySelector('.modal-backdrop.show .modal, #modalBackdrop.show .modal, .show > #modalBody'));
  const e8 = await edNow(p), l6 = await libNow(p);
  console.log(e8.modal);
  ok(/Couldn't copy/.test(e8.modal) && /the disk said no/.test(e8.modal) && /Nothing was added to this library/.test(e8.modal), 'a failure says so, in a dialog of the app\'s');
  ok(l6.tracks.join() === 'm0,s1,t0,t2' && l6.plA.join() === 't2,m0,t0' && !e8.b.some(r=> r.copying), 'and nothing was added');
  await clickText(p, '.modal button', '^OK$'); await sleep(300);
  await p.evaluate(()=> window.__edLib.fast());

  // A track with no recording on this device: asked first.
  await clickIn(p, 'editorColCList', 'Session one'); await sleep(250);
  await p.evaluate((ids)=> window.__edLib.drop('plB', null, ids.map(id=> ({kind: 'track', refId: id}))), [Q('t1'), Q('t3')]);
  await until(p, ()=> !!document.querySelector('.modal-backdrop.show .modal, #modalBackdrop.show .modal, .show > #modalBody'));
  const e9 = await edNow(p);
  console.log(e9.modal);
  ok(/No audio on this device/.test(e9.modal) && /“Gone”/.test(e9.modal) && /Copy the others/.test(e9.modal), 'a track with no recording on this device is asked about first');
  await clickText(p, '.modal button', '^Copy the others$'); await idle(p); await sleep(600);
  const l7 = await libNow(p);
  ok(l7.tracks.join() === 'm0,s1,t0,t2,t3' && l7.plB.join() === 't3', 'the others come, without it');
  await dragStart(p, 'editorColD', 'Gone');
  await p.evaluate(()=> window.__edLib.drop('plB'));
  await until(p, ()=> !!document.querySelector('.modal-backdrop.show .modal, #modalBackdrop.show .modal, .show > #modalBody'));
  const e10 = await edNow(p);
  ok(/No audio on this device/.test(e10.modal) && !/Copy the others/.test(e10.modal), 'alone, it only says so');
  await clickText(p, '.modal button', '^OK$'); await idle(p); await sleep(300);
  ok((await libNow(p)).plB.join() === 't3', 'and nothing comes');

  // A track already here is used, at once; a silence comes along.
  await p.evaluate(()=> window.__edLib.slow(1500));
  await p.evaluate((ids)=> window.__edLib.drop('plB', null, [{kind: 'track', refId: ids[0]}, {kind: 'silence', seconds: 30, name: 'Sit'}, {kind: 'track', refId: ids[1]}]), [Q('s1'), Q('t0')]);
  const l8 = await libNow(p);
  const s1 = await p.evaluate(()=> window.__dbg.getRoot().library.filter(t=> t.id === 's1').map(t=> t.name).join('|'));
  ok(l8.plB.join() === 't3,s1,silence,t0' && l8.jobs === 0 && s1 === 'Shared, as main has it', 'tracks already here (the same IDs) are used as they are, at once, with nothing copied');
  await p.evaluate(()=> window.__edLib.fast());

  // A track already here with no recording on this device: given the other library's, when it's the same file (2.11.031).
  await p.evaluate(async(q)=>{ const R = window.__dbg.getRoot(), theirs = window.__edLib.otherTrack(q); // (its artwork's mark as the other library has it: the same artwork)
    R.library.push({id: 'f1', name: 'Fill me, here', album: 'Alb', artist: 'Art', filename: 'f1.mp3', duration: 4, fileSize: 4321, hasArtwork: true, audioRev: 'here-a', artRev: theirs.artRev, addedAt: 1});
    R.library.push({id: 'f2', name: 'Another file, here', album: 'Alb', artist: 'Art', filename: 'f2.mp3', duration: 4, fileSize: 555, addedAt: 1});
    await window.__dbg.saveState(); }, Q('f1'));
  await p.evaluate((ids)=> window.__edLib.drop('plB', null, ids.map(id=> ({kind: 'track', refId: id}))), [Q('f1'), Q('f2')]);
  const lf0 = await p.evaluate(()=> window.__dbg.getRoot().tree.find(n=> n.id === 'plB').items.map(it=> it.refId).slice(-2).join());
  await p.evaluate(()=> window.__edLib.settled()); await sleep(300);
  const lf = await p.evaluate(async()=>{ const g = async (s, id)=>{ const r = await window.__undo.get(s, id); return r && r.blob ? r.blob.size : 0; }; const tr = window.__dbg.getRoot().library.find(t=> t.id === 'f1');
    return {a1: await g('audio', 'f1'), art1: await g('artwork', 'f1'), a2: await g('audio', 'f2'), rev: tr.audioRev, name: tr.name, log: window.__playLib.bgEntries().map(e=> e.l).filter(l=> /given to tracks already here/.test(l)).join(' | ')}; });
  console.log(lf0, JSON.stringify(lf));
  ok(lf0 === 'f1,f2', 'tracks already here are used at once, recording or not');
  ok(lf.a1 > 1000 && lf.art1 > 20 && lf.rev === 'here-a' && lf.name === 'Fill me, here', 'one with no recording here is given the other library\'s (the same file, by its size), and its artwork, with no new version mark');
  ok(lf.a2 === 0, 'one whose file isn\'t the same (another size) is left as it is');
  ok(/1 recording and 1 artwork given to tracks already here, from another library: not downloaded/.test(lf.log), 'and the background log says so: ' + lf.log);
  await p.evaluate(async()=>{ const R = window.__dbg.getRoot(); R.library = R.library.filter(t=> t.id[0] !== 'f'); R.tree.forEach(n=>{ if(n.items) n.items = n.items.filter(it=> !/^f\d$/.test(it.refId || '')); }); await window.__dbg.saveState(); });

  // An album dragged from C.
  await p.evaluate(()=> window.__edLib.tab('albums')); await sleep(300);
  const e11 = await edNow(p);
  ok(e11.c.join() === 'First album,Second album,Third album,Zed album', 'Albums shows the other library\'s albums: ' + e11.c.join());
  const adrag = await dragStart(p, 'editorColCList', 'Third album');
  ok(adrag && adrag.join() === [Q('t4'), Q('s1')].join(), 'an album dragged carries its tracks: ' + adrag);
  await p.evaluate(()=> window.__edLib.drop('plB', 0)); await idle(p); await sleep(600);
  const l9 = await libNow(p);
  ok(l9.tracks.join() === 'm0,s1,t0,t2,t3,t4' && l9.plB.join() === 't4,s1,t3,s1,silence,t0', 'dropped, the new one is copied in and both entries added: ' + l9.plB.join());
  await clickIn(p, 'editorColCList', 'First album'); await sleep(300);
  const e12 = await edNow(p);
  ok(e12.d.map(r=> r.name).join() === 'Gone,Two tone' && e12.d[0].note === 'Not on this device', 'an album\'s tracks are in D: ' + e12.d.map(r=> r.name).join());

  // Copy, back to the open library, Paste.
  await p.evaluate(()=>{ const R = window.__dbg.getRoot(); R.library = R.library.filter(t=> t.id !== 't2'); (function w(a){ a.forEach(n=>{ if(n.items) n.items = n.items.filter(it=> it.refId !== 't2'); if(n.children) w(n.children); }); })(R.tree); return window.__dbg.saveState().then(()=> window.__undo.delRec('audio', 't2')); });
  await clickIn(p, 'editorColCList', 'Second album'); await sleep(300);
  await clickIn(p, 'editorColD', 'Second'); await sleep(200);
  await p.evaluate(()=> window.__edLib.copy()); await sleep(200);
  ok((await p.evaluate(()=> window.__edLib.clipboard().join())) === Q('t2'), 'Copy in D keeps the track by its library');
  await choose(p, 'My library'); await sleep(400);
  const e13 = await edNow(p);
  ok(e13.chosen === 'My library' && !e13.amber && !(await p.evaluate(()=> window.__playLib.loaded())).length && await p.evaluate(()=> window.__edLib.cur()) === null, 'C back on the open library: the other\'s copy is let go');
  await p.evaluate(()=> window.__edLib.tab('playlists')); await sleep(200);
  ok((await edNow(p)).cMenus === 2, 'and its own playlists have their menus');
  await clickIn(p, 'editorColA', 'Evening'); await sleep(300);
  await p.evaluate(()=> window.__edLib.paste());
  await sleep(300); await clickText(p, '.modal button', 'end|End|After|after'); // (where to paste, if asked)
  await idle(p); await sleep(700);
  const l10 = await libNow(p);
  console.log(JSON.stringify(l10));
  ok(l10.tracks.includes('t2') && l10.plB.includes('t2') && (await p.evaluate(async()=>{ const a = await window.__undo.get('audio', 't2'); return !!(a && a.blob); })), 'Paste copies it in, its library read again for it');

  // A library that can't be read; a library removed while chosen.
  await p.evaluate(()=>{ const reg = window.__lib.list(); reg.list.push({id: 'ghost1', name: 'Ghost'}); reg.deleted = (reg.deleted || []); localStorage.setItem('37player.libraries', JSON.stringify(reg)); window.__dbg.setMode('editing'); });
  await sleep(300);
  await choose(p, 'Ghost'); await until(p, ()=> !!window.__edLib.bad());
  const e14 = await edNow(p);
  console.log(JSON.stringify({c: e14.c, note: e14.cNote, d: e14.d}));
  ok(e14.chosen === 'Ghost' && /try again/.test(e14.cNote) && !e14.c.length && !e14.d.length, 'a library that can\'t be read says why in C: ' + e14.cNote);
  ok(!(await p.evaluate(()=> indexedDB.databases().then(l=> l.some(d=> /ghost1/.test(d.name))))), 'and no storage was made for it');

  // All libraries (2.13.031): each under its name, one filter through them all, what's chosen acting by its own library.
  const parts = ()=> p.evaluate(()=> [...document.querySelectorAll('#editorColCList .ed-lib-head')].map(h=> h.textContent + ': ' + ([...h.nextElementSibling.querySelectorAll('.folder-head .fname, .playlist-row .pname')].map(x=> x.firstChild.textContent).join() || h.nextElementSibling.textContent)));
  await p.evaluate(()=> document.dispatchEvent(new DragEvent('dragend', {bubbles: true}))); // (the drags begun above never ended: a redraw waits for that)
  await choose(p, 'All libraries');
  await until(p, ()=> /try again/.test((document.querySelector('#editorColCList .ed-lib-why') || {}).textContent || '') && [...document.querySelectorAll('#editorColCList .pname')].some(x=> x.textContent === 'Loose'));
  const a1 = await parts();
  console.log(JSON.stringify(a1));
  ok(a1.length === 3 && a1[0] === 'My library: Morning,Evening' && a1[1] === 'Two: Retreat,Session one,Loose' && /^Ghost: .*try again/.test(a1[2]) && (await edNow(p)).amber, 'All: every library\'s playlists under its name, the open one first, and why one can\'t be read');
  await p.screenshot({path: 'shots/edlibs-all.png'});
  await clickIn(p, 'editorColCList', 'Morning'); await sleep(250);
  await clickIn(p, 'editorColD', 'Main tone'); await sleep(250);
  ok(await p.evaluate(()=> window.__edLib.browsing() === 'plA' && window.__edLib.forEdit('D') === true), 'the open library\'s playlist there is its own: its track can be edited');
  await clickIn(p, 'editorColCList', 'Loose'); await sleep(250);
  await clickIn(p, 'editorColD', 'Second'); await sleep(250);
  ok(await p.evaluate(()=> window.__edLib.browsing()) === Q('plU') && await p.evaluate(()=> window.__edLib.forEdit('D')) === false && !/~/.test(await p.evaluate(()=> window.__edLib.scopes().join(' '))), 'another\'s isn\'t: not to edit, nor offered to Export');
  await filt('C', 'session');
  const a2 = await parts();
  ok(a2.filter(x=> !/^Ghost/.test(x)).join() === 'Two: Retreat,Session one', 'the filter goes through them all; a library with nothing that matches is left out: ' + a2.join(' | '));
  await filt('C');
  await p.evaluate(()=> window.__edLib.tab('albums')); await sleep(300);
  await filt('C', 'zed');
  const a3 = await parts();
  ok(a3.some(x=> x === 'Two: Zed album'), 'albums the same: ' + a3.join(' | '));
  await clickIn(p, 'editorColCList', 'Zed album'); await sleep(300);
  ok((await edNow(p)).d.map(r=> r.name).sort().join() === 'Another file,Fill me' && await p.evaluate(()=> window.__edLib.forEdit('D')) === false, 'an album found so shows its tracks in D');
  const alb = await dragStart(p, 'editorColCList', 'Zed album');
  ok(alb && alb.length === 2 && alb.every(x=> x.startsWith('~' + two + '~')), 'and drags as another library\'s: ' + alb);
  await filt('C');
  ok((await parts())[0].startsWith('My library: '), 'closed, every library is back');
  await p.evaluate(()=> window.__edLib.tab('playlists')); await sleep(200);
  await p.evaluate(()=>{ window.__dbg.setMode('playing'); window.__dbg.render(); window.__dbg.render(); }); await sleep(300);
  ok(!(await p.evaluate(()=> window.__playLib.loaded())).length, 'on Playing the copies are let go');
  await p.evaluate(()=> window.__dbg.setMode('editing')); await until(p, ()=> [...document.querySelectorAll('#editorColCList .pname')].some(x=> x.textContent === 'Loose'));
  ok((await parts()).length === 3, 'and read again back on Edit Playlists');
  await choose(p, 'Two'); await until(p, ()=> !!document.querySelector('#editorColCList .playlist-row'));
  await p.evaluate((two)=> window.__edLib.release(two), two); await p.evaluate(()=> window.__dbg.setMode('editing')); await sleep(300);
  ok(await p.evaluate(()=> window.__edLib.cur()) === null && (await edNow(p)).c.join() === 'Morning,Evening', 'a library let go of (removed from this device) while chosen puts C back to the open one');

  await p.screenshot({path: 'shots/edlibs-3.png'});
  ok(errors.length === 0, 'no page errors: ' + errors.join(' | '));
  await b.close();
  try{ fs.rmSync(tmp, {recursive: true, force: true}); }catch(e){}
  console.log(fails ? 'FAILED: ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
