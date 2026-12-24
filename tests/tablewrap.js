// Library → Table with Wrap on (2.12.035; kr37, 23 Dec 2026, of his Pixel:
// "maybe most columns could word-wrap when that's turned on").
// Before, only the text columns wrapped, and anywhere: on a phone with six
// columns the number columns kept their width and Name and Path had a few
// letters each ("Bring / ing", "bro / wse / r's"). Now every column wraps
// at its words, headings too, so "In playlists" and "−17.5 LUFS" give
// their width; a column of words is never narrower than its longest word;
// a file's name, which has no words, still breaks anywhere; one word
// longer than a column's widest breaks; with Wrap off, and where there's
// room, nothing wraps.
//   node tablewrap.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const closeModals = (p)=> p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
const settle = async (p)=>{ for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); } await closeModals(p); await sleep(300); };
const ALL = ['trackNo', 'artist', 'album', 'length', 'used', 'type', 'size', 'kbps', 'rate', 'ch', 'loud', 'file', 'path', 'added', 'changed'];
const view = (p, shown, width)=> p.evaluate((hidden, width)=>{ localStorage.setItem('37player.libTable', JSON.stringify({v: 4, on: true, key: 'trackNo', up: true, width: width || 'scroll', hidden})); }, ALL.filter(k=> !shown.includes(k)), width);
const open = async (p)=>{ await p.reload({waitUntil: 'networkidle0'}); await sleep(800); await closeModals(p); await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(1500); };
// What the Table looks like: for a column, the words broken inside
// themselves, how many lines its heading and its first cell take, its width.
const look = (p, keys)=> p.evaluate((keys)=>{
  const wrap = document.getElementById('libTableWrap'), out = {over: wrap.scrollWidth - wrap.clientWidth, wide: wrap.clientWidth, cols: {}};
  // The lines a piece of text stands on: one rect for each line it's on.
  const linesOf = (node, from, to)=>{ const r = document.createRange(); r.setStart(node, from); r.setEnd(node, to); const tops = new Set(); [...r.getClientRects()].forEach(x=>{ if(x.width > 0.5) tops.add(Math.round(x.top)); }); return tops.size; };
  const texts = el=>{ const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), list = []; let n; while((n = w.nextNode())) if(n.nodeValue.trim()) list.push(n); return list; };
  const broken = el=>{ const bad = []; texts(el).forEach(n=>{ const re = /\S+/g; let m; while((m = re.exec(n.nodeValue))) if(linesOf(n, m.index, m.index + m[0].length) > 1) bad.push(m[0]); }); return bad; };
  const lines = el=>{ const tops = new Set(); texts(el).forEach(n=>{ const r = document.createRange(); r.selectNodeContents(n); [...r.getClientRects()].forEach(x=>{ if(x.width > 0.5) tops.add(Math.round(x.top)); }); }); return tops.size; };
  keys.forEach(k=>{
    const th = wrap.querySelector('th.c-' + k), tds = [...wrap.querySelectorAll('td.c-' + k)];
    if(!th) return;
    const bad = []; tds.forEach(td=> broken(td).forEach(w=>{ if(!bad.includes(w)) bad.push(w); }));
    out.cols[k] = {w: Math.round(th.getBoundingClientRect().width), head: lines(th), headBroken: broken(th), cell: tds.length ? Math.max(...tds.map(lines)) : 0, broken: bad, ws: tds.length ? getComputedStyle(tds[0]).whiteSpace : '', ow: tds.length ? getComputedStyle(tds[0]).overflowWrap : ''};
  });
  return out;
}, keys);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  try{
    const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 411, height: 820, deviceScaleFactor: 1});
    p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
    await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700); await settle(p);
    await p.evaluate(async()=>{
      const R = window.__dbg.getRoot(), now = Date.now();
      const names = ['14a First Bringing the Mind Toward Dharma', '14b Second Bringing', '14c Third Bringing and Dedication', 'Liberating Prayer', 'Prayers for Meditation with the Mandala', 'Heart Jewel'];
      R.library = names.map((name, i)=> ({id: 't' + i, name, artist: 'A Kadampa Choir', album: 'Prayers for Daily Practice', trackNo: 18 + i, filename: (i === 3 ? 'a_very_long_file_name_without_any_spaces_in_it_at_all_' : 'file ') + i + '.mp3', duration: 32 + 17 * i, fileSize: 1200000 + i, loudness: {i: -17.5 + i / 10}, peaks: new Array(100).fill(0.4), addedAt: now}));
      R.tree = [{id: 'pl', kind: 'playlist', name: 'Morning', order: 0, items: names.map((n, i)=> ({id: 'i' + i, kind: 'track', refId: 't' + i, order: i}))}];
      R.settings.wrapNames = true;
      delete R.settings.starterPlaylistId;
      await window.__dbg.saveState();
    });
    const SIX = ['trackNo', 'length', 'used', 'loud', 'path'], KEYS = ['trackNo', 'name', 'length', 'used', 'loud', 'path'];

    // ---- A phone, six columns, Wrap on (kr37's picture)
    await view(p, SIX); await open(p);
    ok(await p.evaluate(()=> document.body.classList.contains('wrap-names')), 'Wrap is on');
    let t = await look(p, KEYS);
    await p.screenshot({path: 'shots/tablewrap-phone.png'});
    console.log('   ', JSON.stringify(t));
    ok(Object.keys(t.cols).length === 6, 'the Table shows #, Name, Length, In playlists, Loudness and Path on a phone ' + t.wide + ' px wide');
    ok(t.cols.name && !t.cols.name.broken.length, 'no name is broken inside a word' + (t.cols.name && t.cols.name.broken.length ? ': ' + t.cols.name.broken.join(', ') : ''));
    ok(t.cols.path && !t.cols.path.broken.length && t.cols.path.ow === 'break-word', '"In this browser\'s storage" wraps at its words' + (t.cols.path && t.cols.path.broken.length ? ': broken ' + t.cols.path.broken.join(', ') : ''));
    ok(t.cols.name.cell > 1 && t.cols.path.cell > 1, 'names and the Path sentence take more than one line (' + t.cols.name.cell + ' and ' + t.cols.path.cell + ' at most)');
    ok(t.cols.used.head === 2 && !t.cols.used.headBroken.length, 'the heading "In playlists" stands on two lines, giving its width: ' + JSON.stringify(t.cols.used));
    ok(t.cols.loud.cell === 2 && !t.cols.loud.broken.length, '"−17.5 LUFS" on two lines, the number over its unit: ' + JSON.stringify(t.cols.loud));
    ok(KEYS.every(k=> !t.cols[k].headBroken.length), 'no heading is broken inside a word');
    ok(t.cols.length.cell === 1 && t.cols.trackNo.cell === 1, 'a length and a track number, having no space in them, stay on one line');
    const six = t;

    // ---- The same with a file's name: no words in it
    await view(p, ['trackNo', 'length', 'file']); await open(p);
    t = await look(p, ['name', 'file']);
    ok(t.cols.file && t.cols.file.ow === 'anywhere' && t.cols.file.broken.some(w=> /a_very_long_file_name/.test(w)), 'a file\'s name with no spaces breaks where it must');
    ok(t.cols.file.w >= 140 && t.cols.file.cell <= 5, 'in a column that keeps a least width (2.12.036), so it takes ' + t.cols.file.cell + ' lines, not one for every few letters: ' + t.cols.file.w + ' px');
    await view(p, ['trackNo', 'length', 'file'], 'fit'); await open(p);
    t = await look(p, ['name', 'file']);
    ok(!t.over, 'with Fit that least width isn\'t asked for: the table keeps to the window (File name ' + t.cols.file.w + ' px)');
    await view(p, ['trackNo', 'length', 'file']); await open(p);
    t = await look(p, ['name', 'file']);
    ok(!t.cols.name.broken.length, 'beside it no name is broken inside a word');

    // ---- One word longer than the column may be
    await p.evaluate(async()=>{ const R = window.__dbg.getRoot(); R.library[5].name = 'Supercalifragilisticexpialidocious' + 'pneumonoultramicroscopicsilicovolcanoconiosis_and_then_some'; await window.__dbg.saveState(); });
    await view(p, SIX); await open(p);
    t = await look(p, ['name']);
    ok(t.cols.name.w < six.cols.name.w * 2.2 && t.cols.name.cell >= 4, 'a name of one run of 93 letters is given places to break, so it doesn\'t hold Name (which stays in view) as wide as the phone: ' + t.cols.name.w + ' px, where ' + six.cols.name.w + ' px held the longest word before');
    await p.evaluate(async()=>{ const R = window.__dbg.getRoot(); R.library[5].name = 'Heart Jewel'; await window.__dbg.saveState(); });

    // ---- The width that squeezes (Fit)
    await view(p, SIX, 'fit'); await open(p);
    t = await look(p, KEYS);
    ok(!t.over && t.cols.used.head >= 2, 'with Fit the table keeps to the window, its headings wrapping too: ' + JSON.stringify({over: t.over, used: t.cols.used.head}));

    // ---- Wrap off: as before
    await p.evaluate(()=> document.getElementById('wrapNamesToggle').click()); await sleep(400);
    await view(p, SIX); await open(p);
    ok(await p.evaluate(()=> !document.body.classList.contains('wrap-names')), 'Wrap turned off');
    t = await look(p, KEYS);
    ok(KEYS.every(k=> t.cols[k].ws === 'nowrap' && t.cols[k].cell === 1 && t.cols[k].head === 1), 'with Wrap off every heading and cell is on one line, as before');
    ok(t.over > 0, 'and the table scrolls sideways (' + t.over + ' px more than the phone shows)');
    await p.evaluate(()=> document.getElementById('wrapNamesToggle').click()); await sleep(400);

    // ---- A computer, Wrap on: room for everything, so nothing wraps
    await p.setViewport({width: 1300, height: 900, deviceScaleFactor: 1});
    await view(p, SIX); await open(p);
    t = await look(p, KEYS);
    ok(await p.evaluate(()=> document.body.classList.contains('wrap-names')) && KEYS.every(k=> t.cols[k].cell === 1 && t.cols[k].head === 1) && !t.over, 'on a computer, with Wrap on, there is room: nothing wraps');
    console.log('    six columns on the phone: Name ' + six.cols.name.w + ' px, Path ' + six.cols.path.w + ' px, ' + six.over + ' px to scroll sideways');
  }catch(err){ console.log('ERROR', err && err.stack || err); fails++; }
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
