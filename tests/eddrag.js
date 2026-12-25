// A playlist or an album dragged from column C into a playlist, at any place,
// and onto column B with no playlist being edited (2.11.032; kr37, 19 Dec
// 2026), with one library and with another library chosen in C.
// - a playlist's row in C is a drag source: its entries, in order (tracks,
//   silences, stops); dropped on a row of the playlist in B they go in before
//   it, as a copy; below the rows, at the end; column A doesn't take it, and
//   the tree isn't changed;
// - an album's row the same (as before);
// - with no playlist in B, B says a drop makes a new one; dropped, a dialog
//   asks its name (the playlist's or album's to begin with); it's made at the
//   end of column A, opened in B, with the entries; Cancel makes nothing;
// - tracks dragged from D onto an empty B the same, with no name suggested;
// - another library's playlist dropped into a playlist copies its tracks in;
//   dropped on an empty B, a new playlist with them;
// - a touch screen: a long press on a playlist's or album's row in C picks
//   its entries up; dropped on a row of B they go in there; with no playlist
//   in B, the new playlist's name is asked.
//   node eddrag.js        (needs only the http server of serve.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), os = require('os'), {execFileSync} = require('child_process');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p37-eddrag-'));
const tone = (f, d)=>{ const out = path.join(tmp, f + '-' + d + '.mp3'); execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=' + f + ':d=' + d, '-c:a', 'libmp3lame', '-b:a', '64k', out]); return fs.readFileSync(out).toString('base64'); };
const A = tone(300, 3), B2 = tone(500, 3);
const settle = async p=>{ for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); } await sleep(200); };
async function reloading(p, fn, arg){ const nav = p.waitForNavigation({waitUntil: 'networkidle0', timeout: 20000}); p.evaluate(fn, arg).catch(()=>{}); await nav; await sleep(900); }
const until = async (p, fn, arg, tries = 60)=>{ for(let i = 0; i < tries; i++){ if(await p.evaluate(fn, arg)) return true; await sleep(250); } return false; };
const rowOf = `(col, name)=>{ const el = [...document.querySelectorAll('#' + col + ' .folder-head .fname, #' + col + ' .playlist-row .pname, #' + col + ' .item-row .tn')].find(e=> (e.firstChild ? e.firstChild.textContent : '') === name); return el ? el.closest('.folder-head, .playlist-row, .item-row') : null; }`;
const clickIn = (p, col, name)=> p.evaluate(new Function('col', 'name', `const row = (${rowOf})(col, name); if(row) row.click(); return !!row;`), col, name);
// A mouse drag: the source row's own dragstart, then dragover and drop on the target (a row, at this share of its height; or a column's own empty space).
const drag = (p, fromCol, from, toCol, onto, share)=> p.evaluate(new Function('fromCol', 'from', 'toCol', 'onto', 'share', `const src = (${rowOf})(fromCol, from); if(!src) return 'no source';
  src.dispatchEvent(new DragEvent('dragstart', {bubbles: true, cancelable: true, dataTransfer: new DataTransfer()}));
  const dst = onto === null ? document.getElementById(toCol) : (${rowOf})(toCol, onto); if(!dst){ src.dispatchEvent(new DragEvent('dragend', {bubbles: true})); return 'no target'; }
  const r = dst.getBoundingClientRect(), at = {bubbles: true, cancelable: true, dataTransfer: new DataTransfer(), clientX: r.left + 30, clientY: onto === null ? r.bottom - 8 : r.top + r.height * share};
  const over = new DragEvent('dragover', at); dst.dispatchEvent(over);
  if(over.defaultPrevented) dst.dispatchEvent(new DragEvent('drop', at));
  src.dispatchEvent(new DragEvent('dragend', {bubbles: true}));
  return over.defaultPrevented ? 'taken' : 'refused';`), fromCol, from, toCol, onto === undefined ? null : onto, share == null ? 0.3 : share);
const treeNow = p=> p.evaluate(()=>{ const R = window.__dbg.getRoot();
  const one = n=> n.kind === 'folder' ? n.name + '[' + n.children.slice().sort((a, b)=> a.order - b.order).map(one).join(' ') + ']' : n.name + '(' + n.items.slice().sort((a, b)=> a.order - b.order).map(it=> it.refId || it.kind).join(',') + ')';
  return R.tree.slice().sort((a, b)=> a.order - b.order).map(one).join(' '); });
const modal = p=> p.evaluate(()=>{ const m = document.querySelector('.show > #modalBody'); return m ? {title: (m.querySelector('h3') || {}).textContent || '', value: (m.querySelector('#renameInput') || {}).value} : null; });
const nameIt = async (p, name)=>{ await p.evaluate((name)=>{ const i = document.getElementById('renameInput'); if(name != null) i.value = name; document.getElementById('renameGo').click(); }, name); await sleep(400); };
const center = (p, col, name)=> p.evaluate(new Function('col', 'name', `const row = (${rowOf})(col, name); if(!row) return null; row.scrollIntoView({block: 'center'}); const r = row.getBoundingClientRect(); return {x: r.left + Math.min(120, r.width / 2), y: r.top + r.height / 2, top: r.top, h: r.height};`), col, name);
const errors = [];
const start = async (b, touch)=>{
  const p = await (await b.createBrowserContext()).newPage();
  await p.setViewport(touch ? {width: 1180, height: 820, isMobile: true, hasTouch: true, deviceScaleFactor: 1} : {width: 1400, height: 900});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); errors.push(e.message); });
  p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__playableCheckMs = 600000; window.__noAutoConverter = true; });
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800); await settle(p);
  return p;
};
const mk = async (p, tracks, tree)=> p.evaluate(async(tracks, tree)=>{
  const R = window.__dbg.getRoot(), now = Date.now();
  R.tree = tree; R.library = []; delete R.settings.starterPlaylistId;
  for(const x of tracks){
    R.library.push({id: x.id, name: x.name, album: x.album || 'Alb', artist: 'Art', trackNo: x.n || null, filename: x.id + '.mp3', duration: 3, peaks: new Array(60).fill(0.4), addedAt: now - 86400e3});
    if(x.b64) await window.__dbg3.put('audio', {id: x.id, blob: new File([Uint8Array.from(atob(x.b64), c=> c.charCodeAt(0))], x.id + '.mp3', {type: 'audio/mpeg'})});
  }
  await window.__dbg.saveState();
}, tracks, tree);
const MAIN_TRACKS = [{id: 'm1', name: 'One', b64: A, album: 'Red', n: 1}, {id: 'm2', name: 'Two', b64: A, album: 'Red', n: 2}, {id: 'm3', name: 'Three', b64: A, album: 'Blue', n: 1}];
const MAIN_TREE = ()=> [{id: 'plA', kind: 'playlist', name: 'Morning', order: 0, items: [{id: 'a1', kind: 'track', refId: 'm1', order: 1}, {id: 'a2', kind: 'track', refId: 'm3', order: 2}]},
  {id: 'plS', kind: 'playlist', name: 'Set', order: 1, items: [{id: 's1', kind: 'track', refId: 'm2', order: 1}, {id: 's2', kind: 'silence', seconds: 20, name: 'Sit', order: 2}, {id: 's3', kind: 'stop', name: 'Wait', order: 3}, {id: 's4', kind: 'track', refId: 'm1', order: 4}]}];
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', ...(process.env.CHROME_ARGS || '').split(' ').filter(Boolean)]});
  // ================= a mouse =================
  const p = await start(b, false);
  await mk(p, MAIN_TRACKS, MAIN_TREE());
  await p.evaluate(()=> window.__dbg.setMode('editing')); await sleep(400);
  // No playlist in B: it says what a drop does.
  ok(await p.evaluate(()=> /Choose a playlist to edit\./.test(document.getElementById('editorColB').textContent) && /drag tracks, an album or a playlist here to make a new one/.test((document.getElementById('edDropForNew') || {}).textContent || '')), 'with no playlist in B, B says a drop there makes a new one');
  await clickIn(p, 'editorColA', 'Morning'); await sleep(300);
  // A playlist's row in C, into the playlist in B, before its second entry.
  const d1 = await drag(p, 'editorColCList', 'Set', 'editorColB', 'Three', 0.3); await sleep(400);
  const t1 = await treeNow(p);
  ok(d1 === 'taken' && t1 === 'Morning(m1,m2,silence,stop,m1,m3) Set(m2,silence,stop,m1)', 'a playlist dragged from C onto a row of the playlist in B goes in before it, entries in order, silences and stops too: ' + t1);
  const ids = await p.evaluate(()=>{ const R = window.__dbg.getRoot(); return R.tree[0].items.map(i=> i.id).filter(id=> /^s\d$/.test(id)).length; });
  ok(ids === 0, 'as a copy: the entries are new ones');
  // Below the rows: at the end.
  const d2 = await drag(p, 'editorColCList', 'Set', 'editorColB', null); await sleep(400);
  const t2 = await treeNow(p);
  ok(d2 === 'taken' && /^Morning\(m1,m2,silence,stop,m1,m3,m2,silence,stop,m1\) /.test(t2), 'dropped below the rows, at the end: ' + t2);
  // Column A doesn't take it; the tree is as it was.
  const d3 = await drag(p, 'editorColCList', 'Set', 'editorColA', 'Morning', 0.3); await sleep(300);
  ok(d3 === 'refused' && (await treeNow(p)) === t2, 'column A doesn\'t take it, and the tree isn\'t changed (' + d3 + ')');
  // What the pointer carries (2.13.032): a small name tag beside it, not the row's own picture; the row is faded where it is, till the drag ends.
  const tag = await p.evaluate(async()=>{
    const real = DataTransfer.prototype.setDragImage; let got = null;
    DataTransfer.prototype.setDragImage = function(el, x, y){ const s = el.querySelector('span'), r = s.getBoundingClientRect(), o = el.getBoundingClientRect(); got = {x, y, cls: el.className, text: s.textContent, w: r.width, gapX: r.left - o.left, gapY: r.top - o.top, el}; };
    const go = async row=>{ got = null; row.dispatchEvent(new DragEvent('dragstart', {bubbles: true, cancelable: true, dataTransfer: new DataTransfer()})); const g = got; await new Promise(r=> setTimeout(r, 30));
      const faded = document.querySelectorAll('.touch-dragging').length, left = document.querySelectorAll('.drag-tag').length; row.dispatchEvent(new DragEvent('dragend', {bubbles: true}));
      return g && {x: g.x, y: g.y, text: g.text, w: g.w, gapX: g.gapX, gapY: g.gapY, faded, left, after: document.querySelectorAll('.touch-dragging').length}; };
    const rows = [...document.querySelectorAll('#editorColB .item-row')], colW = rows[0].getBoundingClientRect().width;
    const out = {colW, name: rows[0].querySelector('.tn').textContent, one: await go(rows[0]), tree: await go(document.querySelector('#editorColA .playlist-row')), c: await go(document.querySelector('#editorColCList .playlist-row'))};
    rows[0].click(); document.querySelectorAll('#editorColB .item-row')[2].dispatchEvent(new MouseEvent('click', {bubbles: true, shiftKey: true}));
    out.many = await go(document.querySelectorAll('#editorColB .item-row')[1]);
    // A picture of it as it looks over the rows.
    const r2 = document.querySelectorAll('#editorColB .item-row')[3], b = r2.getBoundingClientRect(), src = document.querySelector('#editorColB .item-row');
    let shown = null; DataTransfer.prototype.setDragImage = function(el){ shown = el.cloneNode(true); };
    src.dispatchEvent(new DragEvent('dragstart', {bubbles: true, cancelable: true, dataTransfer: new DataTransfer()}));
    r2.dispatchEvent(new DragEvent('dragover', {bubbles: true, cancelable: true, clientX: b.left + 120, clientY: b.top + 6, dataTransfer: new DataTransfer()}));
    shown.style.top = b.top + 6 + 'px'; shown.style.left = b.left + 120 + 'px'; shown.id = 'tagShot'; document.body.appendChild(shown);
    await new Promise(r=> setTimeout(r, 50));
    DataTransfer.prototype.setDragImage = real;
    return out;
  });
  await p.screenshot({path: 'shots/eddrag-tag.png'});
  await p.evaluate(()=>{ document.getElementById('tagShot').remove(); const r = document.querySelector('#editorColB .insert-hover'); r.dispatchEvent(new DragEvent('dragleave', {bubbles: true})); document.querySelector('#editorColB .item-row').dispatchEvent(new DragEvent('dragend', {bubbles: true})); });
  console.log(JSON.stringify(tag));
  ok([tag.one, tag.tree, tag.c].every(x=> x && x.x === 0 && x.y === 0 && x.gapX >= 15 && x.gapY >= 12 && x.w <= 210) && tag.one.w < tag.colW * 0.7, 'the pointer carries a small tag, below and right of it, not the whole row, from B, A and C alike');
  ok(tag.one.text === tag.name && tag.tree.text === 'Morning' && tag.many.text === '3 items', 'it says the name, or how many: ' + [tag.one.text, tag.tree.text, tag.many.text].join(' / '));
  ok(tag.one.faded === 1 && tag.many.faded === 3 && !tag.one.left && !tag.one.after && !tag.many.after, 'what is being moved is faded where it is, until the drag ends');
  await mk(p, MAIN_TRACKS, MAIN_TREE()); await p.evaluate(()=> window.__dbg.setMode('editing')); await sleep(300);
  // An album's row, into a place.
  await p.evaluate(()=> window.__edLib.tab('albums')); await sleep(300);
  await clickIn(p, 'editorColA', 'Morning'); await sleep(200);
  const d4 = await drag(p, 'editorColCList', 'Red', 'editorColB', 'One', 0.3); await sleep(400);
  const t4 = await treeNow(p);
  ok(d4 === 'taken' && /^Morning\(m1,m2,m1,/.test(t4), 'an album dragged onto the first row goes in before it, in track order: ' + t4);

  // No playlist in B: a drop makes one.
  await p.evaluate(()=> window.__edLib.setEditing(null)); await sleep(300);
  const d5 = await drag(p, 'editorColCList', 'Blue', 'editorColB', null); await sleep(500);
  const m5 = await modal(p);
  console.log(d5, JSON.stringify(m5));
  ok(d5 === 'taken' && m5 && m5.title === 'Name the new playlist' && m5.value === 'Blue', 'an album dropped on B with no playlist there: a dialog asks the new playlist\'s name, the album\'s to begin with');
  await nameIt(p, 'From Blue');
  const t5 = await treeNow(p);
  ok(/ From Blue\(m3\)$/.test(t5) && await p.evaluate(()=> window.__edLib.editing() === window.__dbg.getRoot().tree.slice().sort((a, b)=> a.order - b.order).pop().id), 'it\'s made at the end of column A, with the album\'s tracks, and opened in B: ' + t5);
  await p.evaluate(()=>{ window.__edLib.tab('playlists'); window.__edLib.setEditing(null); }); await sleep(300);
  await drag(p, 'editorColCList', 'Set', 'editorColB', null); await sleep(500);
  ok(((await modal(p)) || {}).value === 'Set', 'a playlist dropped there: its name to begin with');
  await p.evaluate(()=> document.querySelector('.show > #modalBody [data-close]').click()); await sleep(300);
  ok((await treeNow(p)) === t5, 'Cancel makes nothing');
  await clickIn(p, 'editorColCList', 'Set'); await sleep(300);
  const d6 = await drag(p, 'editorColD', 'Two', 'editorColB', null); await sleep(500);
  const m6 = await modal(p);
  ok(d6 === 'taken' && m6 && m6.value === '', 'a track dragged from D onto an empty B asks the name too, with none suggested');
  await nameIt(p, 'Just two');
  ok(/ Just two\(m2\)$/.test(await treeNow(p)), 'and makes it: ' + await treeNow(p));

  // Another library in C.
  await reloading(p, ()=> window.__lib.create('Two')); await settle(p);
  const two = await p.evaluate(()=> window.__lib.id());
  await mk(p, [{id: 't1', name: 'Far one', b64: B2, album: 'Far album', n: 1}, {id: 't2', name: 'Far two', b64: B2, album: 'Far album', n: 2}],
    [{id: 'plF', kind: 'playlist', name: 'Far set', order: 0, items: [{id: 'f1', kind: 'track', refId: 't1', order: 1}, {id: 'f2', kind: 'silence', seconds: 10, name: 'Sit', order: 2}, {id: 'f3', kind: 'track', refId: 't2', order: 3}]}]);
  await reloading(p, ()=> window.__lib.switchTo('main')); await settle(p);
  await p.evaluate(()=> window.__dbg.setMode('editing')); await sleep(500);
  await p.evaluate(()=>{ const sel = document.getElementById('edLibSelect'); sel.value = [...sel.options].find(o=> o.textContent === 'Two').value; sel.dispatchEvent(new Event('change', {bubbles: true})); });
  await until(p, ()=> !!document.querySelector('#editorColCList .playlist-row'));
  await clickIn(p, 'editorColA', 'Morning'); await sleep(300);
  const d7 = await drag(p, 'editorColCList', 'Far set', 'editorColB', 'One', 0.3);
  await until(p, ()=> !window.__edLib.jobs().length); await sleep(600);
  const t7 = await treeNow(p);
  const lib7 = await p.evaluate(()=> window.__dbg.getRoot().library.map(t=> t.id).sort().join());
  ok(d7 === 'taken' && /^Morning\(t1,silence,t2,m1,/.test(t7) && lib7 === 'm1,m2,m3,t1,t2', 'another library\'s playlist dropped into a playlist: its entries there, its tracks copied in: ' + t7.slice(0, 60));
  ok(!/Far set/.test(t7), 'and not the playlist itself');
  await p.evaluate(()=> window.__edLib.setEditing(null)); await sleep(300);
  await drag(p, 'editorColCList', 'Far set', 'editorColB', null); await sleep(500);
  ok(((await modal(p)) || {}).value === 'Far set', 'dropped on an empty B: the new playlist\'s name is asked');
  await nameIt(p, null); await until(p, ()=> !window.__edLib.jobs().length); await sleep(500);
  ok(/ Far set\(t1,silence,t2\)$/.test(await treeNow(p)), 'and it\'s made here with them: ' + (await treeNow(p)).slice(-40));
  const d8 = await drag(p, 'editorColCList', 'Far set', 'editorColA', 'Morning', 0.3);
  await until(p, ()=> /Already in this library/.test((document.querySelector('.show > #modalBody h3') || {}).textContent || '') || !window.__edLib.jobs().length); await sleep(300);
  ok(d8 === 'taken', 'dropped on column A it\'s still the whole playlist, copied in (2.11.027)');
  await p.evaluate(()=> window.__edLib.stop()); await sleep(300);
  await p.close();

  // ================= a touch screen =================
  // Chrome's only: the other engines' stand-in has no touch screen (as ipad, tabletouch, phonecols: topics.txt).
  if(process.env.ENGINE && process.env.ENGINE !== 'chromium') console.log('(the touch part is not run in ' + process.env.ENGINE + ')');
  else {
  const q = await start(b, true);
  await mk(q, MAIN_TRACKS, MAIN_TREE());
  await q.evaluate(()=> window.__dbg.setMode('editing')); await sleep(500);
  const longDrag = async (from, to)=>{ await q.touchscreen.touchStart(from.x, from.y); await sleep(650); const steps = 8; for(let i = 1; i <= steps; i++){ await q.touchscreen.touchMove(from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps); await sleep(40); } await sleep(150); await q.touchscreen.touchEnd(); await sleep(500); };
  ok(await q.evaluate(()=> window.__edLib.unlocked()), '(a touch screen, Edit Playlists open)');
  await q.touchscreen.tap(...Object.values(await center(q, 'editorColA', 'Morning')).slice(0, 2)); await sleep(500);
  const from1 = await center(q, 'editorColCList', 'Set'), to1 = await center(q, 'editorColB', 'Three');
  await longDrag(from1, {x: to1.x, y: to1.top + to1.h * 0.3});
  const tt1 = await treeNow(q);
  ok(/^Morning\(m1,m2,silence,stop,m1,m3\) /.test(tt1), 'a long press on a playlist\'s row in C, dragged onto a row of B: its entries go in before it: ' + tt1);
  await q.evaluate(()=> window.__edLib.tab('albums')); await sleep(400);
  const from2 = await center(q, 'editorColCList', 'Blue'), to2 = await center(q, 'editorColB', 'One');
  await longDrag(from2, {x: to2.x, y: to2.top + to2.h * 0.3});
  ok(/^Morning\(m3,m1,/.test(await treeNow(q)), 'an album\'s row the same: ' + (await treeNow(q)).slice(0, 40));
  await q.evaluate(()=> window.__edLib.setEditing(null)); await sleep(400);
  const from3 = await center(q, 'editorColCList', 'Red'), colB = await q.evaluate(()=>{ const r = document.getElementById('editorColB').getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; });
  await longDrag(from3, colB);
  const tm = await modal(q);
  ok(tm && tm.title === 'Name the new playlist' && tm.value === 'Red', 'with no playlist in B, dropped on B: the new playlist\'s name is asked');
  await q.evaluate(()=> document.getElementById('renameGo').click()); await sleep(500);
  ok(/ Red\(m1,m2\)$/.test(await treeNow(q)), 'and it\'s made: ' + (await treeNow(q)).slice(-20));
  // A tap still chooses; a short touch that moves still scrolls (no drag).
  await q.evaluate(()=> window.__edLib.tab('playlists')); await sleep(300);
  const tap1 = await center(q, 'editorColCList', 'Set'); await q.touchscreen.tap(tap1.x, tap1.y); await sleep(500);
  ok(await q.evaluate(()=> window.__edLib.browsing()) === 'plS', 'a tap on the row still chooses it for D');
  await q.screenshot({path: 'shots/eddrag-1.png'});
  }
  ok(errors.length === 0, 'no page errors: ' + errors.join(' | '));
  await b.close();
  try{ fs.rmSync(tmp, {recursive: true, force: true}); }catch(e){}
  console.log(fails ? 'FAILED: ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
