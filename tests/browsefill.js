// Library → Browse fills only the rows near the view (2.7.034;
// desktop/PLAN-redraws.md). Every track still has its row element, so
// whatever finds a row by its ID works as before; a row away from the view
// is an empty shell (.lib-shell) of a filled row's exact height.
// A made-up library of 2,800 tracks, no audio:
// - far fewer rows are filled than there are tracks, and a shell is exactly
//   as tall as a filled row (with a picture, without, with the loudness
//   column);
// - scrolling fills what comes into view without the list changing height;
//   the place is kept across a redraw;
// - click, Shift-click across rows not yet filled, Ctrl-A, arrow keys past
//   the filled rows, a filled row's buttons and dragging;
// - a list of 200 or fewer (one artist's tracks) is drawn whole;
// - Wrap names: every row is measured at the first draw, and waits as a
//   shell of its own height from the second; switching it off, or a
//   narrower window, gives the unfilled rows their heights again.
//   node browsefill.js     (needs only the page server, ./serve.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const N = 2800;
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; window.__playableCheckMs = 600000; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await p.evaluate(async(N)=>{
    const r = window.__dbg.getRoot(); const lib = [];
    for(let i=0;i<N;i++) lib.push({id:'t'+i, name: i % 9 === 4 ? 'A much longer name for track '+i+', long enough that it has to break onto a second line when names are allowed to wrap in a column this wide, and perhaps a third' : 'Track '+i, artist:'Artist '+String(i%40).padStart(2,'0'), album:'Album '+String(i%180).padStart(3,'0'), trackNo:(i%14)+1, duration:120+(i%400), peaks:[0.15,0.15,0.15], hasArtwork: i<180, filename:'t'+i+'.mp3', fileSize:4e6+i, sampleRate:44100, channels:2});
    r.library = lib;
    r.tree = [{id:'pl1', kind:'playlist', name:'P', order:0, items: lib.slice(0,50).map((t,k)=>({id:'e'+k, kind:'track', refId:t.id}))}];
    delete r.settings.starterPlaylistId; r.settings.wrapNames = false; r.settings.showLoudness = false;
    const c = document.createElement('canvas'); c.width = c.height = 64; c.getContext('2d').fillRect(8,8,48,48);
    const blob = await new Promise(res=> c.toBlob(res, 'image/png'));
    for(let i=0;i<180;i+=36) await window.__dbg3.put('artwork', {id:'t'+i, blob});
  }, N);
  const redraw = ()=> p.evaluate(()=>{ const t0 = performance.now(); window.__dbg.setMode('library'); void document.body.offsetHeight; return Math.round(performance.now() - t0); });
  const st = ()=> p.evaluate(()=>{ const c = document.getElementById('libColTracks'); const rows = [...c.querySelectorAll('.lib-row')]; return {rows: rows.length, shells: c.querySelectorAll('.lib-shell').length, top: c.scrollTop, height: c.scrollHeight, sel: rows.filter(r=> r.classList.contains('selected')).map(r=> r.dataset.id)}; });
  await redraw(); await sleep(600);
  const ms = []; for(let i=0;i<5;i++) ms.push(await redraw()); ms.sort((a,b)=>a-b);
  let s = await st();
  console.log('     a redraw of the Library, script and layout: ' + ms[2] + ' ms; ' + (s.rows - s.shells) + ' of ' + s.rows + ' rows filled');
  ok(s.rows === N, 'every track has its row (' + s.rows + ')');
  ok(s.shells > N * 0.9, 'nearly all of them are shells (' + s.shells + ')');
  // heights
  await sleep(500); // the pictures
  const hs = await p.evaluate(()=>{ const c = document.getElementById('libColTracks'); const h = sel=> [...new Set([...c.querySelectorAll(sel)].map(r=> r.getBoundingClientRect().height.toFixed(2)))]; return {filled: h('.lib-row:not(.lib-shell)'), shell: h('.lib-shell'), pics: c.querySelectorAll('.lib-row img.thumb').length}; });
  const same = h=> [...h.filled, ...h.shell].every(x=> Math.abs(x - h.filled[0]) < 0.02); // far down the list a position is only good to 1/100 px
  ok(hs.filled.length && hs.shell.length && same(hs), 'a shell is exactly as tall as a filled row (' + hs.filled.join(',') + ' / ' + hs.shell.join(',') + '), ' + hs.pics + ' with a picture');
  // scrolling fills, and nothing moves
  const h0 = s.height;
  const filledAt = (top)=> p.evaluate(async(top)=>{ const c = document.getElementById('libColTracks'); c.scrollTop = top; await new Promise(r=> requestAnimationFrame(()=> requestAnimationFrame(r))); const cr = c.getBoundingClientRect(); const inView = [...c.querySelectorAll('.lib-row')].filter(r=>{ const b = r.getBoundingClientRect(); return b.bottom > cr.top && b.top < cr.bottom; }); return {n: inView.length, shells: inView.filter(r=> r.classList.contains('lib-shell')).length, top: c.scrollTop, height: c.scrollHeight, words: inView.every(r=> r.querySelector('.ln') && r.querySelector('.ln').textContent)}; }, top);
  let v = await filledAt(40000);
  ok(v.n > 5 && v.shells === 0 && v.words, 'scrolled to the middle: the ' + v.n + ' rows in view are filled');
  ok(v.height === h0, 'the list is as tall as before (' + v.height + ')');
  v = await filledAt(9e6);
  const last = await p.evaluate(()=>{ const r = [...document.querySelectorAll('#libColTracks .lib-row')].pop(); return !r.classList.contains('lib-shell') && !!r.querySelector('.ln').textContent; });
  ok(last && v.shells === 0 && v.height === h0, 'scrolled to the end: the last row is filled, the height the same');
  v = await filledAt(25000); await redraw(); s = await st();
  ok(Math.abs(s.top - 25000) < 2, 'the place is kept across a redraw (' + s.top + ')');
  v = await filledAt(25000);
  ok(v.shells === 0 && v.words, 'and the rows in view are filled after it');
  // click, Shift-click, Ctrl-A, arrows
  await filledAt(0);
  const ids = await p.evaluate(()=> [...document.querySelectorAll('#libColTracks .lib-row')].map(r=> r.dataset.id));
  const rowBox = (id)=> p.evaluate((id)=>{ const r = document.querySelector('#libColTracks .lib-row[data-id="'+id+'"]'); r.scrollIntoView({block:'center'}); const b = r.getBoundingClientRect(); return {x: b.left + 200, y: b.top + b.height/2}; }, id);
  let c = await rowBox(ids[3]); await p.mouse.click(c.x, c.y); await sleep(450);
  s = await st(); ok(s.sel.length === 1 && s.sel[0] === ids[3], 'a click selects the row');
  const one = await p.evaluate((id)=>{ const r = document.querySelector('#libColTracks .lib-row[data-id="'+id+'"]'); return {full: r.classList.contains('name-full'), shell: r.classList.contains('lib-shell'), drag: r.draggable, title: !!r.title, btns: r.querySelectorAll('[data-act]').length}; }, ids[3]);
  ok(one.full && !one.shell && one.drag && one.title && one.btns === 3, 'the selected row is filled: its buttons, its tooltip, draggable');
  c = await rowBox(ids[1500]); await sleep(100); c = await rowBox(ids[1500]);
  const pre = await p.evaluate((id, c)=>{ const r = document.querySelector('#libColTracks .lib-row[data-id="'+id+'"]'); const at = document.elementFromPoint(c.x, c.y); return 'target ' + (r.classList.contains('lib-shell') ? 'a shell' : 'filled') + ', under the pointer ' + (at && at.closest('.lib-row') ? at.closest('.lib-row').dataset.id : at && at.tagName) + ', wanted ' + id; }, ids[1500], c);
  await p.keyboard.down('Shift'); await p.mouse.click(c.x, c.y); await p.keyboard.up('Shift'); await sleep(450);
  s = await st(); if(s.sel.length !== 1498) console.log('     ' + pre + '; selected now: ' + s.sel.slice(0, 3).join(',') + (s.sel.length > 3 ? ',…' : ''));
  ok(s.sel.length === 1498 && s.sel[0] === ids[3] && s.sel[1497] === ids[1500], 'Shift-click far down selects the whole range, rows not yet filled included (' + s.sel.length + ')');
  ok(s.shells > N * 0.9, 'and they stay shells, with their highlight');
  await p.keyboard.down('Control'); await p.keyboard.press('a'); await p.keyboard.up('Control'); await sleep(200);
  s = await st(); ok(s.sel.length === N, 'Ctrl-A selects every track');
  c = await rowBox(ids[10]); await sleep(100); c = await rowBox(ids[10]); await p.mouse.click(c.x, c.y); await sleep(450);
  for(let i=0;i<60;i++){ await p.keyboard.press('ArrowDown'); }
  await sleep(300);
  const arrow = await p.evaluate((id)=>{ const c = document.getElementById('libColTracks'), r = c.querySelector('.lib-row[data-id="'+id+'"]'); const b = r.getBoundingClientRect(), cr = c.getBoundingClientRect(); return {sel: r.classList.contains('selected'), shell: r.classList.contains('lib-shell'), seen: b.top >= cr.top - 1 && b.bottom <= cr.bottom + 1, words: r.querySelector('.ln') ? r.querySelector('.ln').textContent : ''}; }, ids[70]);
  if(!(arrow.sel && !arrow.shell && arrow.seen && arrow.words)){ const s2 = await st(); console.log('     ' + JSON.stringify(arrow) + '; selected: ' + s2.sel.slice(0, 3).map(id=> id + ' (row ' + ids.indexOf(id) + ')').join(', ') + ' of ' + s2.sel.length + '; scrolled to ' + s2.top); }
  ok(arrow.sel && !arrow.shell && arrow.seen && arrow.words, '60 presses of the down arrow: the 70th row is selected, in view and filled');
  // one artist's tracks: drawn whole
  await p.evaluate(()=> document.querySelector('#libColArtists .lib-row-artist:nth-child(3)').click()); await sleep(600);
  s = await st(); ok(s.rows > 0 && s.rows <= 200 && s.shells === 0, 'one artist (' + s.rows + ' tracks): drawn whole, no shells');
  await p.evaluate(()=> document.querySelector('#libColArtists .lib-row-artist.selected').dispatchEvent(new MouseEvent('click', {bubbles: true, ctrlKey: true}))); await sleep(600); // Ctrl-click: no artist chosen again
  // the loudness column
  await p.evaluate(()=>{ window.__dbg.getRoot().settings.showLoudness = true; }); await redraw(); await sleep(200);
  const hl = await p.evaluate(()=>{ const c = document.getElementById('libColTracks'); const h = sel=> [...new Set([...c.querySelectorAll(sel)].filter(r=> !r.classList.contains('name-full')).map(r=> r.getBoundingClientRect().height.toFixed(2)))]; return {filled: h('.lib-row:not(.lib-shell)'), shell: h('.lib-shell'), n: c.querySelectorAll('.lib-row').length}; });
  ok(hl.n === N && hl.shell.length && same(hl), 'with the loudness column: the same height again (' + hl.filled.join(',') + ' / ' + hl.shell.join(',') + ')');
  // Wrap names
  await p.evaluate(()=>{ const r = window.__dbg.getRoot(); r.settings.showLoudness = false; r.settings.wrapNames = true; window.__dbg.disp(r.settings.theme, r.settings.moreContrast); });
  s = await st(); // switching it drew the list again (applyDisplaySettings)
  ok(s.shells === 0, 'Wrap names, first draw: every row is filled and measured');
  const hw = s.height;
  const w2 = await redraw(); s = await st();
  ok(s.shells > N * 0.9 && s.height === hw, 'second draw: shells of their own heights, the list exactly as tall (' + s.height + ' / ' + hw + '; ' + w2 + ' ms)');
  const tall = await p.evaluate(()=> new Set([...document.querySelectorAll('#libColTracks .lib-shell')].map(r=> r.style.height)).size);
  ok(tall > 1, 'rows of ' + tall + ' different heights among them');
  v = await filledAt(30000);
  ok(v.shells === 0 && v.height === hw && Math.abs(v.top - 30000) < 2, 'scrolled: filled, and nothing moved');
  // the Wrap names switch itself, and the column's width: unfilled rows are given their heights again
  await p.evaluate(()=>{ window.__draws = 0; new MutationObserver(m=>{ if(m.some(x=> x.removedNodes.length > 100)) window.__draws++; }).observe(document.getElementById('libColTracks'), {childList: true}); });
  await p.evaluate(()=>{ const c = document.getElementById('wrapNamesToggle'); c.checked = false; c.dispatchEvent(new Event('change', {bubbles: true})); }); await sleep(200);
  s = await st();
  const plain = await p.evaluate(()=> [...new Set([...document.querySelectorAll('#libColTracks .lib-shell')].map(r=> r.style.height))]);
  ok(s.shells > N * 0.9 && plain.length === 1 && s.height < hw, 'Wrap names switched off: drawn again, every shell one line high (' + plain.join(',') + ')');
  await p.setViewport({width: 820, height: 900}); await sleep(900);
  const narrow = await p.evaluate(()=>{ const c = document.getElementById('libColTracks'); const f = [...c.querySelectorAll('.lib-row:not(.lib-shell):not(.name-full)')][1], sh = c.querySelector('.lib-shell'); return {f: f.getBoundingClientRect().height, s: sh.getBoundingClientRect().height, was: sh.style.height}; });
  ok(await p.evaluate(()=> window.__draws) === 2, 'the list was drawn again for each (' + await p.evaluate(()=> window.__draws) + ')');
  ok(Math.abs(narrow.f - narrow.s) < 0.02, 'a narrower window: shells as tall as the rows (' + narrow.was + ')');
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
