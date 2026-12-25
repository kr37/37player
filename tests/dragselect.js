// Rows selected by dragging the mouse over them, in Library (2.13.033; kr37,
// 25 Dec 2026: rows the mouse was dragged over looked selected and weren't).
// - Browse's Artists and Albums, and Table: from the row pressed to the one
//   the pointer reaches, in the selection's own colour, back again as the
//   mouse comes back; no row that isn't selected is coloured meanwhile;
// - what's selected on screen is what the columns and bars go by after;
// - Ctrl adds to what was selected; a plain click still selects one, and a
//   Shift-click goes on from where the drag began;
// - past Table's bottom it scrolls, and selects what comes into view.
//   node dragselect.js     (needs only the page server, ./serve.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; }); p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; window.__playableCheckMs = 600000; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await p.evaluate(()=>{
    const r = window.__dbg.getRoot(); r.library = []; r.tree = []; delete r.settings.starterPlaylistId;
    for(let i = 0; i < 120; i++) r.library.push({id: 't' + i, name: 'Track ' + String(i).padStart(3, '0'), artist: 'Artist ' + (i % 6), album: 'Album ' + (i % 12 + 10), trackNo: 1, duration: 100, peaks: [0.1], filename: 't' + i + '.mp3', fileSize: 1000});
    window.__dbg.setMode('library');
  });
  await sleep(500);
  const mid = (sel, k)=> p.evaluate((sel, k)=>{ const r = document.querySelectorAll(sel)[k].getBoundingClientRect(); return {x: r.left + 60, y: r.top + r.height / 2}; }, sel, k);
  const picked = sel=> p.evaluate(sel=> [...document.querySelectorAll(sel)].map((r, i)=> r.classList.contains('selected') ? i : -1).filter(i=> i >= 0).join(), sel);
  // The rows whose colour isn't that of a row at rest, by place in the list.
  const coloured = (sel, cell)=> p.evaluate((sel, cell)=>{ const rows = [...document.querySelectorAll(sel)], c = r=>{ const s = getComputedStyle(cell ? r.querySelector(cell) : r); return s.backgroundImage + s.backgroundColor; }, rest = c(rows[rows.length - 1]); return rows.map((r, i)=> c(r) !== rest ? i : -1).filter(i=> i >= 0).join(); }, sel, cell);
  const drag = async (sel, from, to, opts = {})=>{ const a = await mid(sel, from), z = await mid(sel, to); await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(a.x, (a.y + z.y) / 2, {steps: 6}); await p.mouse.move(z.x, z.y, {steps: 6}); if(opts.back != null){ const k = await mid(sel, opts.back); await p.mouse.move(k.x, k.y, {steps: 6}); } await sleep(80); };
  const AL = '#libColAlbums .lib-row-album', AR = '#libColArtists .lib-row-artist', TR = '#libTableWrap tr.lt-row';

  await drag(AL, 2, 5);
  ok(await picked(AL) === '2,3,4,5' && await coloured(AL) === '2,3,4,5', 'dragged over four albums: those four are selected as the mouse goes, and only they are coloured: ' + await picked(AL) + ' / ' + await coloured(AL));
  console.log('     rows the browser says the mouse is over: ' + await p.evaluate(AL=> [...document.querySelectorAll(AL)].filter(r=> r.matches(':hover')).length, AL)); // (WebKit: every one passed)
  await p.screenshot({path: 'shots/dragselect.png'});
  await p.mouse.up(); await sleep(400);
  ok(await picked(AL) === '2,3,4,5' && await p.evaluate(()=> document.querySelectorAll('#libColTracks .lib-row').length) === 40, 'let go: still selected, and Tracks shows theirs');
  ok(await p.evaluate(()=> !document.querySelector('.drag-selecting') && String(getSelection()) === ''), 'no text selected, nothing left behind');
  await drag(AL, 7, 10, {back: 8}); await p.mouse.up(); await sleep(400);
  ok(await picked(AL) === '7,8', 'coming back takes rows out again; without Ctrl the earlier ones go: ' + await picked(AL));
  await p.keyboard.down('Control'); await drag(AL, 1, 2); await p.mouse.up(); await p.keyboard.up('Control'); await sleep(400);
  ok(await picked(AL) === '1,2,7,8', 'with Ctrl, added to what was selected: ' + await picked(AL));
  let at = await mid(AL, 4); await p.keyboard.down('Shift'); await p.mouse.click(at.x, at.y); await p.keyboard.up('Shift'); await sleep(400);
  ok(await picked(AL) === '1,2,3,4', 'a Shift-click goes on from where the drag began: ' + await picked(AL));
  await p.mouse.click(at.x, at.y); await sleep(400);
  ok(await picked(AL) === '4', 'a plain click selects one');
  await drag(AR, 3, 1); await p.mouse.up(); await sleep(400);
  ok(await picked(AR) === '1,2,3' && await picked(AL) === '', 'Artists the same, upwards; the albums chosen before are let go: ' + await picked(AR));

  await p.evaluate(()=> document.querySelector('.lib-view-toggle button[data-view="table"]').click()); await sleep(500);
  await p.keyboard.press('Escape');
  at = await mid(TR, 0); await p.mouse.click(at.x, at.y); await sleep(500);
  await drag(TR, 2, 6);
  ok(await picked(TR) === '2,3,4,5,6' && await coloured(TR, 'td:nth-child(3)') === '2,3,4,5,6', 'Table the same, and only those are coloured: ' + await picked(TR) + ' / ' + await coloured(TR, 'td:nth-child(3)'));
  await p.mouse.up(); await sleep(400);
  ok(/^5 /.test(await p.evaluate(()=> document.getElementById('libTableSelCount').textContent)), 'and the bar counts them');
  await drag(TR, 2, 6);
  const box = await p.evaluate(()=>{ const r = document.getElementById('libTableWrap').getBoundingClientRect(); return {x: r.left + 200, y: r.bottom + 30}; });
  await p.mouse.move(box.x, box.y, {steps: 4}); await sleep(900);
  await p.mouse.up(); await sleep(400);
  const far = await p.evaluate(()=>({top: document.getElementById('libTableWrap').scrollTop, n: parseInt(document.getElementById('libTableSelCount').textContent, 10)}));
  ok(far.top > 100 && far.n > 20, 'held past the bottom it scrolls, selecting on: ' + JSON.stringify(far));
  const still = await p.evaluate(async()=>{ const w = document.getElementById('libTableWrap'), a = w.scrollTop; await new Promise(r=> setTimeout(r, 300)); return w.scrollTop === a; });
  ok(still, 'let go, it stops');
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
