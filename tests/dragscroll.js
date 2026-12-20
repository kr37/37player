// Edit Playlists' columns A and B scroll while a row is dragged near their
// top or bottom with a mouse (2.11.033; kr37, 19 Dec 2026, the Mac app, where
// WebKit scrolls nothing for a drag):
// - a row of column A dragged, the pointer just above the list (over its
//   heading, or the bar above it): the list scrolls up; near its bottom, down;
//   in the middle, not at all;
// - only while one of 37 Player's own drags is under way; it stops when the
//   drag ends, and by itself when the pointer's place stops being heard;
// - column B the same for a long playlist.
//   node dragscroll.js        (needs only the http server of serve.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', ...(process.env.CHROME_ARGS || '').split(' ').filter(Boolean)]});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1400, height: 800});
  const errors = []; p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); errors.push(e.message); });
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; });
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); }
  await p.evaluate(async()=>{ const R = window.__dbg.getRoot(); R.library = [{id: 'm1', name: 'One', duration: 3, peaks: [0.3, 0.4]}]; R.tree = [];
    for(let i = 0; i < 80; i++) R.tree.push({id: 'pl' + i, kind: 'playlist', name: 'Playlist ' + i, order: i, items: i === 0 ? Array.from({length: 90}, (_, k)=> ({id: 'it' + k, kind: 'track', refId: 'm1', order: k})) : []});
    delete R.settings.starterPlaylistId; await window.__dbg.saveState(); window.__dbg.setMode('editing'); });
  await sleep(500);
  // The pointer's place kept being heard for a while, as a drag held still is: dragover at (x, y) every 50 ms.
  const hover = (col, where, ms, drag)=> p.evaluate(async (col, where, ms, drag)=>{
    const el = document.getElementById(col), r = el.getBoundingClientRect(), head = el.querySelector(':scope > .col-head');
    const y = where === 'above' ? r.top - 25 : where === 'heading' ? r.top + (head ? head.offsetHeight / 2 : 4) : where === 'bottom' ? r.bottom - 12 : (r.top + r.bottom) / 2, x = r.left + r.width / 2;
    const row = el.querySelector(col === 'editorColA' ? '.playlist-row' : '.item-row');
    if(drag) row.dispatchEvent(new DragEvent('dragstart', {bubbles: true, cancelable: true, dataTransfer: new DataTransfer()}));
    const before = el.scrollTop;
    for(let t = 0; t < ms; t += 50){ document.body.dispatchEvent(new DragEvent('dragover', {bubbles: true, cancelable: true, clientX: x, clientY: y, dataTransfer: new DataTransfer()})); await new Promise(r=> setTimeout(r, 50)); }
    const during = el.scrollTop;
    let after = during;
    if(drag === 'keep'){ await new Promise(r=> setTimeout(r, 900)); after = el.scrollTop; }
    if(drag) row.dispatchEvent(new DragEvent('dragend', {bubbles: true}));
    return {before, during, after};
  }, col, where, ms, drag === undefined ? true : drag);
  const setTop = (col, v)=> p.evaluate((col, v)=>{ document.getElementById(col).scrollTop = v; }, col, v);

  ok(await p.evaluate(()=>{ const a = document.getElementById('editorColA'); return a.scrollHeight > a.clientHeight + 500; }), '(column A is long enough to scroll)');
  await setTop('editorColA', 900);
  const up = await hover('editorColA', 'above', 600);
  ok(up.during < up.before - 60, 'a row dragged, the pointer just above the list: the list scrolls up (' + up.before + ' → ' + up.during + ')');
  await setTop('editorColA', 900);
  const head = await hover('editorColA', 'heading', 600);
  ok(head.during < head.before - 40, 'over the column\'s own heading too (' + head.before + ' → ' + head.during + ')');
  await setTop('editorColA', 300);
  const down = await hover('editorColA', 'bottom', 600);
  ok(down.during > down.before + 30, 'near the bottom, down (' + down.before + ' → ' + down.during + ')');
  await setTop('editorColA', 300);
  const mid = await hover('editorColA', 'middle', 500);
  ok(mid.during === mid.before, 'in the middle, not at all');
  await setTop('editorColA', 900);
  const none = await hover('editorColA', 'above', 500, false);
  ok(none.during === none.before, 'nothing of 37 Player\'s being dragged (a file from outside, say): not at all');
  await setTop('editorColA', 2000);
  const keep = await hover('editorColA', 'above', 300, 'keep');
  ok(keep.during < keep.before && keep.before - keep.after < 700 && keep.after > 0, 'once the pointer\'s place stops being heard it stops by itself within a moment (' + keep.before + ' → ' + keep.during + ' → ' + keep.after + ')');
  const after = await p.evaluate(async()=>{ const el = document.getElementById('editorColA'), a = el.scrollTop; await new Promise(r=> setTimeout(r, 500)); return el.scrollTop === a; });
  ok(after, 'and it\'s still after the drag has ended');
  // Column B, a long playlist.
  await p.evaluate(()=>{ document.getElementById('editorColA').scrollTop = 0; [...document.querySelectorAll('#editorColA .playlist-row .pname')].find(x=> x.textContent === 'Playlist 0').closest('.playlist-row').click(); }); await sleep(400);
  ok(await p.evaluate(()=>{ const a = document.getElementById('editorColB'); return a.scrollHeight > a.clientHeight + 500; }), '(column B is long enough to scroll)');
  await setTop('editorColB', 800);
  const bup = await hover('editorColB', 'above', 600);
  ok(bup.during < bup.before - 60, 'column B the same, an entry dragged above its list (' + bup.before + ' → ' + bup.during + ')');
  ok(errors.length === 0, 'no page errors: ' + errors.join(' | '));
  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
