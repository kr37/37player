// Edit Playlists: Select all at the top of column D, and a filter in the heads
// of columns A, C and D (2.11.034; kr37, 19 Dec 2026).
// - each of the three heads has a magnifier; pressed, the head's words give
//   way to a box with the caret in it; typing keeps its focus while the
//   column is drawn again, and the app's keys don't hear it;
// - A: playlists and folders by name; a folder shown for what's inside it is
//   open with only that; one whose own name matches shows all it holds;
//   nothing matching says so; ✕ or Escape empties and closes it;
// - C: the same for its playlists, and its albums by name or artist;
// - D: entries by their track's name, artist or album, under their own
//   numbers; Select all, Ctrl+A and Shift take only what's shown;
// - Select all with no filter selects every row of D; B is left alone.
//   node edfilter.js        (needs only the http server of serve.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', ...(process.env.CHROME_ARGS || '').split(' ').filter(Boolean)]});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1400, height: 900});
  const errors = []; p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); errors.push(e.message); });
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; });
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); }
  await p.evaluate(async()=>{ const R = window.__dbg.getRoot(), tr = (id, name, artist, album, n)=> ({id, name, artist, album, trackNo: n, duration: 60, peaks: [0.3, 0.5]});
    R.library = [tr('m1', 'Liberating Prayer', 'Choir', 'Prayers', 1), tr('m2', 'Heart Jewel', 'Choir', 'Prayers', 2), tr('m3', 'Migtsema', 'Sangha', 'Prayers', 3), tr('m4', 'Intro talk', 'Teacher', 'Talks', 1), tr('m5', 'Evening talk', 'Teacher', 'Talks', 2)];
    const it = (id, ref)=> ({id, kind: 'track', refId: ref, order: 0});
    R.tree = [{id: 'p1', kind: 'playlist', name: 'Morning', order: 0, items: [it('a1', 'm1'), {id: 'a2', kind: 'silence', seconds: 60, name: 'Sit quietly', order: 1}, it('a3', 'm2'), it('a4', 'm4'), {id: 'a5', kind: 'stop', name: 'Wait here', order: 4}, it('a6', 'm5')].map((x, i)=> Object.assign(x, {order: i}))},
      {id: 'f1', kind: 'folder', name: 'Retreat', order: 1, children: [{id: 'p2', kind: 'playlist', name: 'Day one', order: 0, items: []}, {id: 'p3', kind: 'playlist', name: 'Day two', order: 1, items: []}]},
      {id: 'f2', kind: 'folder', name: 'Classes', order: 2, children: [{id: 'p4', kind: 'playlist', name: 'Secret mantra', order: 0, items: []}, {id: 'p5', kind: 'playlist', name: 'Lamrim', order: 1, items: []}]},
      {id: 'p6', kind: 'playlist', name: 'Evening', order: 3, items: [it('e1', 'm3')]}];
    delete R.settings.starterPlaylistId; await window.__dbg.saveState(); window.__dbg.setMode('editing'); });
  await sleep(500);
  const col = (id)=> p.evaluate((id)=> [...document.querySelectorAll('#' + id + ' .folder-head, #' + id + ' .playlist-row')].map(r=>{ const n = r.querySelector('.fname, .pname'); return (r.classList.contains('folder-head') ? (r.classList.contains('open') ? '▾' : '▸') : '') + (n.firstChild ? n.firstChild.textContent : ''); }).join(','), id);
  const dRows = ()=> p.evaluate(()=> [...document.querySelectorAll('#editorColD .item-row')].map(r=> r.querySelector('.idx').textContent + ':' + r.querySelector('.tn').firstChild.textContent + (r.classList.contains('selected') ? '*' : '')).join(','));
  const head = (c)=> p.evaluate((c)=>{ const h = document.querySelector('#editorScreen .col-head[data-col="' + c + '"]'); if(!h) return null; const i = h.querySelector('.col-find-input'), t = h.querySelector('.col-head-text');
    return {text: t.textContent, textShown: getComputedStyle(t).display !== 'none', box: getComputedStyle(i).display !== 'none', value: i.value, focused: document.activeElement === i, btn: h.querySelector('.col-find-btn').title, finding: h.classList.contains('finding')}; }, c);
  const press = (c)=> p.evaluate((c)=> document.querySelector('#editorScreen .col-head[data-col="' + c + '"] .col-find-btn').click(), c);
  const note = (id)=> p.evaluate((id)=> (document.querySelector('#' + id + ' .ed-no-match') || {}).textContent || '', id);

  // ---- the heads
  const hA = await head('A'), hC = await head('C'), hD = await head('D');
  ok(hA && hC && hD && hA.text === 'Organize playlists here' && hA.textShown && !hA.box && hA.btn === 'Filter this list' && /Choose songs here/.test(hC.text) && hD.text === 'and here', 'each of the three heads has its words and a magnifier');
  ok((await col('editorColA')) === 'Morning,▸Retreat,▸Classes,Evening', '(column A as it is)');
  await p.screenshot({path: 'shots/edfilter-0.png'});
  // ---- A
  await press('A'); await sleep(200);
  const hA2 = await head('A');
  ok(hA2.box && !hA2.textShown && hA2.focused && hA2.btn === 'Clear the filter', 'pressed, the words give way to a box with the caret in it; the magnifier is now ✕');
  await p.keyboard.type('ret', {delay: 60}); await sleep(200);
  const hA3 = await head('A');
  ok(hA3.value === 'ret' && hA3.focused, 'typing keeps the box\'s focus while the column is drawn again under it: “' + hA3.value + '”');
  const a1 = await col('editorColA');
  ok(a1 === '▸Retreat,▾Classes,Secret mantra', 'A shows what matches: the folder of that name as it was, and a folder open on the one playlist inside it that matches: ' + a1);
  ok(!(await p.evaluate(()=> document.querySelector('.modal-backdrop.show'))) && await p.evaluate(()=> document.getElementById('audioEl').paused), 'and the app\'s own keys didn\'t hear it (no dialog, nothing playing)');
  await p.evaluate(()=> [...document.querySelectorAll('#editorColA .folder-head .fname')].find(x=> x.textContent === 'Retreat').closest('.folder-head').click()); await sleep(200);
  ok((await col('editorColA')) === '▾Retreat,Day one,Day two,▾Classes,Secret mantra', 'a folder whose own name matches shows all it holds when opened: ' + await col('editorColA'));
  await p.keyboard.type('zzz', {delay: 40}); await sleep(200);
  ok((await col('editorColA')) === '' && /Nothing here matches/.test(await note('editorColA')), 'nothing matching says so');
  ok(await p.evaluate(()=> !!document.querySelector('#editorColA .rail-root-actions')), 'New folder and New playlist are still there');
  await p.keyboard.press('Escape'); await sleep(200);
  const hA4 = await head('A');
  ok(!hA4.box && hA4.textShown && hA4.value === '' && (await col('editorColA')) === 'Morning,▾Retreat,Day one,Day two,▸Classes,Evening', 'Escape empties and closes it: everything is back');
  await press('A'); await p.keyboard.type('Day', {delay: 40}); await sleep(200); await press('A'); await sleep(200);
  ok(!(await head('A')).box && /Morning/.test(await col('editorColA')), 'and so does ✕');
  // ---- C
  await press('C'); await p.keyboard.type('lam', {delay: 40}); await sleep(200);
  ok((await col('editorColCList')) === '▾Classes,Lamrim' && /Retreat/.test(await col('editorColA')), 'C\'s filter is its own: ' + await col('editorColCList'));
  await p.evaluate(()=> window.__edLib.tab('albums')); await sleep(200);
  ok((await col('editorColCList')) === '' && /Nothing here matches/.test(await note('editorColCList')), 'on Albums the same box filters the albums');
  await p.evaluate(()=>{ const i = document.querySelector('.col-head[data-col="C"] .col-find-input'); i.focus(); i.value = ''; i.dispatchEvent(new Event('input', {bubbles: true})); }); await p.keyboard.type('sang', {delay: 40}); await sleep(200);
  ok((await col('editorColCList')) === 'Prayers', 'by an album\'s artist too: ' + await col('editorColCList'));
  await press('C'); await sleep(200);
  await p.evaluate(()=> window.__edLib.tab('playlists')); await sleep(200);
  // ---- D
  await p.evaluate(()=> [...document.querySelectorAll('#editorColCList .playlist-row .pname')].find(x=> x.textContent === 'Morning').closest('.playlist-row').click()); await sleep(300);
  ok((await dRows()) === '1:Liberating Prayer,2:Sit quietly,3:Heart Jewel,4:Intro talk,5:Wait here,6:Evening talk', '(D shows the playlist)');
  ok(await p.evaluate(()=> (document.getElementById('edSelectAllD') || {}).textContent) === 'Select all', 'D has Select all at its top');
  await p.evaluate(()=> document.getElementById('edSelectAllD').click()); await sleep(200);
  ok(((await dRows()).match(/\*/g) || []).length === 6 && /6 selected/.test(await p.evaluate(()=> document.getElementById('editorColD').textContent)), 'pressed, every row of D is selected');
  await press('D'); await p.keyboard.type('talk', {delay: 40}); await sleep(200);
  ok((await dRows()) === '4:Intro talk,6:Evening talk', 'D\'s filter shows the entries that match, under their own numbers, the selection let go: ' + await dRows());
  await p.evaluate(()=> document.getElementById('edSelectAllD').click()); await sleep(200);
  ok((await dRows()) === '4:Intro talk*,6:Evening talk*', 'Select all takes only what\'s shown');
  await p.evaluate(()=>{ const i = document.querySelector('.col-head[data-col="D"] .col-find-input'); i.focus(); i.value = ''; i.dispatchEvent(new Event('input', {bubbles: true})); }); await p.keyboard.type('choir', {delay: 40}); await sleep(200);
  ok((await dRows()) === '1:Liberating Prayer,3:Heart Jewel', 'by the track\'s artist too: ' + await dRows());
  await p.evaluate(()=>{ const i = document.querySelector('.col-head[data-col="D"] .col-find-input'); i.value = 'quiet'; i.dispatchEvent(new Event('input', {bubbles: true})); }); await sleep(200);
  ok((await dRows()) === '2:Sit quietly', 'a silence by its name: ' + await dRows());
  await press('D'); await sleep(200);
  ok((await dRows()).split(',').length === 6 && !(await head('D')).box, '✕: all six again');
  // Ctrl+A in D with a filter.
  await press('D'); await p.keyboard.type('prayer', {delay: 40}); await sleep(200);
  await p.evaluate(()=> document.querySelector('#editorColD .item-row').click()); await sleep(200);
  await p.evaluate(()=> document.activeElement && document.activeElement.blur());
  await p.keyboard.down('Control'); await p.keyboard.press('a'); await p.keyboard.up('Control'); await sleep(200);
  ok((await dRows()) === '1:Liberating Prayer*,3:Heart Jewel*', 'Ctrl+A in D takes what the filter shows (one by its name, one by its album): ' + await dRows());
  await press('D'); await sleep(200);
  // B is left alone.
  await p.evaluate(()=> window.__edLib.setEditing('p1')); await sleep(200);
  await press('D'); await p.keyboard.type('talk', {delay: 40}); await sleep(200);
  ok(await p.evaluate(()=> document.querySelectorAll('#editorColB .item-row').length) === 6 && (await dRows()).split(',').length === 2, 'column B shows the whole playlist whatever D\'s filter says');
  await p.screenshot({path: 'shots/edfilter-1.png'});
  ok(errors.length === 0, 'no page errors: ' + errors.join(' | '));
  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
