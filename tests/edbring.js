// Whole playlists and folders copied in from another library, on Edit
// Playlists (2.11.027; TODO #14, step 2): a row of column C, another
// library's, dragged into column A, or its "Copy into this library".
// - another library's rows in C have a menu with that one thing; the
//   playlist D shows has the button too;
// - a folder by its menu, with a track that has no recording here: asked
//   what goes in its place (leave out those playlists: only the others
//   come); it lands in the folder of the same name, its row "Copying…" at
//   column A's end meanwhile; one Undo step;
// - a playlist by D's button, a Stop for the missing track: its entries and
//   IDs as the other library has them, a track already here used;
// - again: it's here already, so asked; Make new gives one beside it with
//   IDs of its own; Update puts the first back as the other library has it,
//   where it stands, while it plays, and it plays on;
// - dragged: onto a folder's row it goes into the folder, onto a playlist's
//   row before it, onto the bar under the list to the end;
//   (onto column B it's its entries, for a playlist: eddrag.js);
// - Stop adds nothing.
//   node edbring.js        (needs only the http server of serve.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), os = require('os'), {execFileSync} = require('child_process');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p37-edbring-'));
const tone = (f, d)=>{ const out = path.join(tmp, f + '-' + d + '.mp3'); execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=' + f + ':d=' + d, '-c:a', 'libmp3lame', '-b:a', '64k', out]); return fs.readFileSync(out).toString('base64'); };
const MAIN = tone(300, 30), T0 = tone(500, 20), T2 = tone(600, 6), T3 = tone(700, 5), T4 = tone(800, 4), S1 = tone(900, 3);
const settle = async p=>{ for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); } await sleep(200); };
async function reloading(p, fn, arg){
  const nav = p.waitForNavigation({waitUntil: 'networkidle0', timeout: 20000});
  p.evaluate(fn, arg).catch(()=>{});
  await nav; await sleep(900);
}
const until = async (p, fn, arg, tries = 60)=>{ for(let i = 0; i < tries; i++){ if(await p.evaluate(fn, arg)) return true; await sleep(250); } return false; };
const errors = [];
const modal = p=> p.evaluate(()=>{ const m = document.querySelector('.show > #modalBody'); return m ? m.textContent.replace(/\s+/g, ' ').trim() : ''; });
const waitModal = (p)=> until(p, ()=> !!document.querySelector('.show > #modalBody'));
const choose = (p, name)=> p.evaluate((name)=>{ const sel = document.getElementById('edLibSelect'); const o = [...sel.options].find(o=> o.textContent === name); sel.value = o.value; sel.dispatchEvent(new Event('change', {bubbles: true})); }, name);
const rowOf = `(col, name)=>{ const el = [...document.querySelectorAll('#' + col + ' .folder-head .fname, #' + col + ' .playlist-row .pname')].find(e=> (e.firstChild ? e.firstChild.textContent : '') === name); return el ? el.closest('.folder-head, .playlist-row') : null; }`;
const clickIn = (p, col, name)=> p.evaluate(new Function('col', 'name', `const row = (${rowOf})(col, name); if(row) row.click(); return !!row;`), col, name);
// The row's ⋯ menu: its items; pressed, the one named.
const menuOf = (p, col, name, press)=> p.evaluate(new Function('col', 'name', 'press', `const row = (${rowOf})(col, name); if(!row) return null; row.querySelector('[data-act="menu"]').click();
  const items = [...document.querySelectorAll('#rowMenu .rm-item')]; const labels = items.map(b=> b.textContent);
  const hit = press && items.find(b=> b.textContent === press); if(hit) hit.click(); else document.body.click(); return labels;`), col, name, press || null);
// A drag of a row of column C onto a row of column A (at this share of its height), or onto the bar under A's list.
const dragTo = (p, from, onto, share)=> p.evaluate(new Function('from', 'onto', 'share', `const src = (${rowOf})('editorColCList', from); if(!src) return 'no source';
  src.dispatchEvent(new DragEvent('dragstart', {bubbles: true, cancelable: true, dataTransfer: new DataTransfer()}));
  const dst = onto === null ? document.querySelector('#editorColA .rail-root-actions') : (${rowOf})('editorColA', onto); if(!dst) return 'no target';
  const r = dst.getBoundingClientRect(), at = {bubbles: true, cancelable: true, dataTransfer: new DataTransfer(), clientX: r.left + 20, clientY: r.top + r.height * share};
  const over = new DragEvent('dragover', at); dst.dispatchEvent(over);
  dst.dispatchEvent(new DragEvent('drop', at)); src.dispatchEvent(new DragEvent('dragend', {bubbles: true}));
  return over.defaultPrevented ? 'taken' : 'refused';`), from, onto, share == null ? 0.5 : share);
// The open library's tree, as names: folders with their children, playlists with their entries.
const treeNow = p=> p.evaluate(()=>{ const R = window.__dbg.getRoot();
  const one = n=> n.kind === 'folder' ? n.name + '[' + n.children.slice().sort((a, b)=> a.order - b.order).map(one).join(' ') + ']' : n.name + '(' + n.items.slice().sort((a, b)=> a.order - b.order).map(it=> it.refId || it.kind).join(',') + ')';
  return {tree: R.tree.slice().sort((a, b)=> a.order - b.order).map(one).join(' '), tracks: R.library.map(t=> t.id).sort().join(), jobs: window.__edLib.jobs().length}; });
const aRows = p=> p.evaluate(()=> [...document.querySelectorAll('#editorColA .folder-head, #editorColA .playlist-row')].map(r=>{ const n = r.querySelector('.fname, .pname'); return (n.firstChild ? n.firstChild.textContent : '') + (r.classList.contains('bringing-in') ? ' <' + (r.querySelector('.newer-coming-note') || {}).textContent + '>' : ''); }));
const idle = p=> until(p, ()=> !window.__edLib.jobs().length);
const toast = p=> p.evaluate(()=> (document.querySelector('#toast.show') || {}).textContent || '');
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', ...(process.env.CHROME_ARGS || '').split(' ').filter(Boolean)]});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1400, height: 900});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); errors.push(e.message); });
  p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__nextReadyMs = 300; window.__playableCheckMs = 600000; window.__noAutoConverter = true; try{ localStorage.setItem('37player.playingAutoHide', '0'); }catch(e){} });
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800); await settle(p);
  const mk = async (tracks, tree)=> p.evaluate(async(tracks, tree)=>{
    const R = window.__dbg.getRoot(), now = Date.now();
    R.tree = tree; R.library = []; delete R.settings.starterPlaylistId;
    for(const x of tracks){
      R.library.push({id: x.id, name: x.name, album: 'Alb', artist: 'Art', filename: x.id + '.mp3', duration: x.d, peaks: new Array(100).fill(0.4), addedAt: now - 86400e3});
      if(x.b64) await window.__dbg3.put('audio', {id: x.id, blob: new File([Uint8Array.from(atob(x.b64), c=> c.charCodeAt(0))], x.id + '.mp3', {type: 'audio/mpeg'})});
    }
    await window.__dbg.saveState();
  }, tracks, tree);
  await mk([{id: 'm0', name: 'Main tone', d: 30, b64: MAIN}, {id: 's1', name: 'Shared, as main has it', d: 3, b64: S1}],
    [{id: 'plA', kind: 'playlist', name: 'Morning', order: 0, items: [{id: 'a1', kind: 'track', refId: 'm0', order: 1}]},
     {id: 'fM', kind: 'folder', name: 'Retreat', order: 1, children: [{id: 'plX', kind: 'playlist', name: 'Own', order: 0, items: [{id: 'x1', kind: 'track', refId: 'm0', order: 1}]}]}]);
  await reloading(p, ()=> window.__lib.create('Two')); await settle(p);
  const two = await p.evaluate(()=> window.__lib.id());
  await mk([{id: 't0', name: 'Two tone', d: 20, b64: T0}, {id: 't1', name: 'Gone', d: 5, b64: null}, {id: 't2', name: 'Second', d: 6, b64: T2}, {id: 't3', name: 'Third', d: 5, b64: T3}, {id: 't4', name: 'Fourth', d: 4, b64: T4}, {id: 's1', name: 'Shared, as two has it', d: 3, b64: S1}],
    [{id: 'fT', kind: 'folder', name: 'Retreat', order: 0, children: [
        {id: 'plT', kind: 'playlist', name: 'Session one', order: 0, items: [{id: 'i1', kind: 'track', refId: 't0', order: 1}, {id: 'i2', kind: 'track', refId: 't1', order: 2}, {id: 'i3', kind: 'silence', seconds: 30, name: 'Sit', order: 3}, {id: 'i4', kind: 'track', refId: 's1', order: 4}]},
        {id: 'plV', kind: 'playlist', name: 'Session two', order: 1, items: [{id: 'v1', kind: 'track', refId: 't2', order: 1}]}]},
     {id: 'plU', kind: 'playlist', name: 'Loose', order: 1, items: [{id: 'u1', kind: 'track', refId: 't3', order: 1}, {id: 'u2', kind: 'track', refId: 't4', order: 2}]}]);
  await reloading(p, ()=> window.__lib.switchTo('main')); await settle(p);
  await p.evaluate(()=> window.__dbg.setMode('editing')); await sleep(500);
  await choose(p, 'Two'); await until(p, ()=> !!document.querySelector('#editorColCList .playlist-row'));
  await clickIn(p, 'editorColCList', 'Retreat'); await sleep(300);

  // The menu, and D's button.
  const m1 = await menuOf(p, 'editorColCList', 'Loose'), m2 = await menuOf(p, 'editorColCList', 'Retreat');
  ok(m1 && m1.join() === 'Copy into this library' && m2 && m2.join() === 'Copy into this library', 'another library\'s rows in C have a menu with the one thing: ' + m1 + ' / ' + m2);
  await clickIn(p, 'editorColCList', 'Session one'); await sleep(300);
  ok(await p.evaluate(()=>{ const x = document.getElementById('edBringPlaylist'); return !!x && x.textContent === 'Copy into this library'; }), 'the playlist D shows has the button too');
  await choose(p, 'My library'); await sleep(300); await clickIn(p, 'editorColCList', 'Morning'); await sleep(300);
  ok(await p.evaluate(()=> !document.getElementById('edBringPlaylist') && document.querySelectorAll('#editorColD .item-row').length === 1), '(only another library\'s playlist has it)');
  await choose(p, 'Two'); await until(p, ()=> !!document.querySelector('#editorColCList .playlist-row'));

  // A folder by its menu; a track with no recording here: leave out those playlists.
  const t0 = await treeNow(p), stacks0 = await p.evaluate(()=> window.__undo.stacks().undo);
  await p.evaluate(()=> window.__edLib.slow(1500));
  await menuOf(p, 'editorColCList', 'Retreat', 'Copy into this library');
  await sleep(150);
  const a1 = await aRows(p);
  ok(a1[a1.length - 1] === 'Retreat <Copying…>', 'its row shows at column A\'s end at once, marked "Copying…": ' + a1.join(' | '));
  await waitModal(p);
  const q1 = await modal(p);
  console.log(q1);
  ok(/No audio on this device/.test(q1) && /“Gone”/.test(q1) && /Session one/.test(q1) && /A Stop for each/.test(q1) && /Leave out those playlists/.test(q1), 'a track with no recording on this device: asked what goes in its place');
  await p.evaluate(()=> window.__radio('Leave out those playlists'));
  await sleep(700);
  const midA = await treeNow(p);
  ok(midA.tree === t0.tree && midA.tracks === t0.tracks && midA.jobs === 1 && /Copying from “Two”: 1 of 1/.test(await p.evaluate(()=> document.getElementById('globalOperationBar').textContent)), 'while it copies, nothing is in the library yet, and the bar says so');
  await idle(p); await sleep(500);
  const t1 = await treeNow(p);
  console.log(JSON.stringify(t1), await toast(p));
  ok(t1.tree === 'Morning(m0) Retreat[Own(m0) Session two(t2)]' && t1.tracks === 'm0,s1,t2', 'the playlists with all their tracks come, into the folder of the same name; the one left out doesn\'t: ' + t1.tree);
  ok(/Copied in from “Two”\. Tracks: 1\. Playlists: 1\./.test(await toast(p)), 'and it says what came');
  ok((await aRows(p)).join(' | ') === 'Morning | Retreat | Own | Session two', 'its folder is open in column A, the row gone: ' + (await aRows(p)).join(' | '));
  ok((await p.evaluate(()=> window.__undo.stacks().undo)) === stacks0 + 1, 'one Undo step');
  await p.evaluate(()=> window.__undo.undo()); await sleep(700);
  const t1u = await treeNow(p);
  ok(t1u.tree === t0.tree && t1u.tracks === t0.tracks, 'which takes all of it back');
  await p.evaluate(()=> window.__edLib.fast());

  // A playlist by D's button; a Stop for the missing track.
  await clickIn(p, 'editorColCList', 'Session one'); await sleep(300);
  await p.evaluate(()=> document.getElementById('edBringPlaylist').click());
  await waitModal(p); await p.evaluate(()=> window.__radio('A Stop for each'));
  await idle(p); await sleep(500);
  const t2 = await treeNow(p);
  const plT = await p.evaluate(()=>{ const f = window.__dbg.getRoot().tree.find(n=> n.id === 'fM'); const pl = f && f.children.find(n=> n.id === 'plT'); return pl ? pl.items.slice().sort((a, b)=> a.order - b.order).map(it=> it.id + ':' + (it.name || '')).join() : null; });
  console.log(JSON.stringify(t2), plT);
  ok(t2.tree === 'Morning(m0) Retreat[Own(m0) Session one(t0,stop,silence,s1)]' && t2.tracks === 'm0,s1,t0', 'the playlist D shows, by its button: in the folder of the same name, a Stop where the missing track was: ' + t2.tree);
  ok(plT === 'i1:,i2:Not copied: Gone,i3:Sit,i4:', 'under its own ID, its entries under theirs: ' + plT);
  ok((await p.evaluate(()=> window.__dbg.getRoot().library.find(t=> t.id === 's1').name)) === 'Shared, as main has it', 'a track already here is used as it is');

  // Again: it's here already. Make new.
  await p.evaluate(()=> document.getElementById('edBringPlaylist').click());
  await waitModal(p); await p.evaluate(()=> window.__radio('Take them out'));
  await until(p, ()=> /Already in this library/.test((document.querySelector('.show > #modalBody') || {}).textContent || ''));
  const q2 = await modal(p);
  console.log(q2);
  ok(/Already in this library/.test(q2) && /“Session one”/.test(q2) && /Update/.test(q2) && /Make new/.test(q2) && /Undo takes it back/.test(q2), 'brought again, it\'s here already: update that one or make a new one?');
  await clickText(p, '.modal button', '^Make new$'); await idle(p); await sleep(500);
  const t3 = await treeNow(p);
  const newIds = await p.evaluate(()=>{ const f = window.__dbg.getRoot().tree.find(n=> n.id === 'fM'); const pl = f.children.find(n=> n.name === 'Session one (Two)'); return pl ? {id: pl.id, items: pl.items.map(it=> it.id)} : null; });
  console.log(JSON.stringify(t3), JSON.stringify(newIds));
  ok(t3.tree === 'Morning(m0) Retreat[Own(m0) Session one(t0,stop,silence,s1) Session one (Two)(t0,silence,s1)]', 'Make new: a playlist beside it, named for the library it came from: ' + t3.tree);
  ok(newIds && newIds.id !== 'plT' && !newIds.items.some(id=> /^i\d$/.test(id)) && t3.tracks === 'm0,s1,t0', 'with IDs of its own, and no track copied twice');

  // Update, while it plays.
  await p.evaluate(()=>{ const R = window.__dbg.getRoot(); const pl = R.tree.find(n=> n.id === 'fM').children.find(n=> n.id === 'plT'); pl.items = pl.items.filter(it=> it.id === 'i1'); pl.name = 'Renamed here'; return window.__dbg.saveState(); });
  await p.evaluate(()=> window.__dbg.setMode('playing')); await sleep(300);
  await p.evaluate(()=> window.__playLib.play('i1'));
  await until(p, ()=> !window.__st().paused && window.__st().t > 0.2);
  await p.evaluate(()=> window.__dbg.setMode('editing')); await sleep(300);
  await p.evaluate(()=> document.getElementById('edBringPlaylist').click());
  await waitModal(p); await p.evaluate(()=> window.__radio('A Stop for each'));
  await until(p, ()=> /Already in this library/.test((document.querySelector('.show > #modalBody') || {}).textContent || ''));
  await clickText(p, '.modal button', '^Update$'); await idle(p); await sleep(500);
  const t4 = await treeNow(p);
  console.log(JSON.stringify(t4));
  ok(t4.tree === 'Morning(m0) Retreat[Own(m0) Session one(t0,stop,silence,s1) Session one (Two)(t0,silence,s1)]', 'Update: the one that\'s here is as the other library has it again, name and entries, where it stands: ' + t4.tree);
  ok(await p.evaluate(()=> !window.__st().paused && window.__playLib.cur() === 'i1'), 'and it plays on while it\'s updated');
  await p.evaluate(()=> document.getElementById('btnPlay').click()); await sleep(300);

  // Dragged into column A.
  const d1 = await dragTo(p, 'Loose', 'Retreat', 0.5);
  await idle(p); await sleep(500);
  const t5 = await treeNow(p);
  console.log(d1, JSON.stringify(t5));
  ok(d1 === 'taken' && / Loose\(t3,t4\)\]$/.test(t5.tree) && t5.tracks === 'm0,s1,t0,t3,t4', 'dragged onto a folder\'s row, it goes into the folder: ' + t5.tree);
  const d2 = await dragTo(p, 'Session two', 'Morning', 0.2);
  await idle(p); await sleep(500);
  const t6 = await treeNow(p);
  console.log(d2, JSON.stringify(t6));
  ok(d2 === 'taken' && /^Session two\(t2\) Morning\(m0\) Retreat\[/.test(t6.tree) && t6.tracks === 'm0,s1,t0,t2,t3,t4', 'dragged onto a playlist\'s row, it goes before it: ' + t6.tree);
  const d3 = await dragTo(p, 'Loose', null, 0.5);
  await until(p, ()=> /Already in this library/.test((document.querySelector('.show > #modalBody') || {}).textContent || ''));
  await clickText(p, '.modal button', '^Make new$'); await idle(p); await sleep(500);
  const t7 = await treeNow(p);
  console.log(d3, JSON.stringify(t7));
  ok(d3 === 'taken' && / Loose\(t3,t4\)$/.test(t7.tree), 'dragged onto the bar under the list, it goes to the end (a new one, as asked; no other "Loose" at that level, so its name is its own): ' + t7.tree);
  const d4 = await p.evaluate(()=>{ const src = [...document.querySelectorAll('#editorColCList .playlist-row')][0]; src.dispatchEvent(new DragEvent('dragstart', {bubbles: true, cancelable: true, dataTransfer: new DataTransfer()}));
    const ev = new DragEvent('dragover', {bubbles: true, cancelable: true, dataTransfer: new DataTransfer()}); document.getElementById('editorColB').dispatchEvent(ev); src.dispatchEvent(new DragEvent('dragend', {bubbles: true})); return ev.defaultPrevented; });
  ok(d4 === true, 'column B takes it too, as its entries for a playlist (2.11.032: eddrag.js)');

  // Stop.
  await p.evaluate(()=>{ const R = window.__dbg.getRoot(); R.library = R.library.filter(t=> t.id !== 't2'); R.tree = R.tree.filter(n=> n.name !== 'Session two'); return window.__dbg.saveState().then(()=> window.__undo.delRec('audio', 't2')); });
  await p.evaluate(()=> window.__dbg.setMode('editing')); await sleep(300);
  const t8 = await treeNow(p);
  await p.evaluate(()=> window.__edLib.slow(2500));
  await menuOf(p, 'editorColCList', 'Session two', 'Copy into this library'); await sleep(800);
  ok((await aRows(p)).some(r=> r === 'Session two <Copying…>'), 'copying again, its row shows');
  await p.evaluate(()=> document.querySelector('#globalOperationBar .op-part button').click()); await sleep(250);
  const t9 = await treeNow(p);
  ok(t9.tree === t8.tree && t9.tracks === t8.tracks && t9.jobs === 0 && !(await aRows(p)).some(r=> /Copying/.test(r)) && /Copying stopped/.test(await toast(p)), 'Stop: the row goes, nothing was added');
  await sleep(2800);
  ok(await p.evaluate(async()=> !(await window.__undo.get('audio', 't2'))), 'and the recording that landed afterwards is taken out');
  await p.evaluate(()=> window.__edLib.fast());

  // Column A's empty space (2.13.001): it takes the drag as the bar does, to the end, and the bar shows it.
  const d5 = await p.evaluate(new Function(`const src = (${rowOf})('editorColCList', 'Session two'); if(!src) return {no: 'source'};
    src.dispatchEvent(new DragEvent('dragstart', {bubbles: true, cancelable: true, dataTransfer: new DataTransfer()}));
    const col = document.getElementById('editorColA'), r = col.getBoundingClientRect(), at = {bubbles: true, cancelable: true, dataTransfer: new DataTransfer(), clientX: r.left + 20, clientY: r.bottom - 10};
    const over = new DragEvent('dragover', at); col.dispatchEvent(over);
    const lit = col.querySelector('.rail-root-actions').classList.contains('insert-end-hover');
    const row = col.querySelector('.folder-head, .playlist-row'), onRow = new DragEvent('dragover', at); row.dispatchEvent(onRow);
    const rowLit = col.querySelector('.rail-root-actions').classList.contains('insert-end-hover');
    col.dispatchEvent(new DragEvent('dragover', at)); col.dispatchEvent(new DragEvent('drop', at)); src.dispatchEvent(new DragEvent('dragend', {bubbles: true}));
    return {taken: over.defaultPrevented, lit, rowLit, after: col.querySelector('.rail-root-actions').classList.contains('insert-end-hover')};`));
  await idle(p); await sleep(500);
  const t10 = await treeNow(p);
  console.log(JSON.stringify(d5), JSON.stringify(t10));
  ok(d5.taken === true && d5.lit === true && d5.rowLit === false && d5.after === false, 'column A\'s empty space takes the drag, lighting the bar under the list (not while over a row, nor after the drop): ' + JSON.stringify(d5));
  ok(/ Session two\(t2\)$/.test(t10.tree) && t10.jobs === 0, 'and dropped there it goes to the end: ' + t10.tree);

  await p.screenshot({path: 'shots/edbring-1.png'});
  ok(errors.length === 0, 'no page errors: ' + errors.join(' | '));
  await b.close();
  try{ fs.rmSync(tmp, {recursive: true, force: true}); }catch(e){}
  console.log(fails ? 'FAILED: ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
