// Library → Table's Path column (2.12.033; kr37, 23 Dec 2026: "the place on
// disk"; a recording kept in the browser's storage says so):
//  - in a browser, a library in the browser's storage: Path is in Columns,
//    not shown until chosen, and says "In this browser's storage";
//  - a device with a Table view saved before the column existed doesn't get
//    it shown;
//  - in the desktop app (the stand-in shell, fake-shell.js): a recording of
//    the library's own shows its file's whole path, which is a file there; one
//    used in place shows where it lies; the column sorts; the whole path is
//    the cell's tooltip.
//   node tablepath.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
const SHELL = fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8');
const STARTER = fs.readFileSync(path.join(__dirname, 'fixtures', 'starter.mp3')).toString('base64');
const TONE = fs.readFileSync(path.join(__dirname, 'fixtures', 'tone.mp3')).toString('base64');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const closeModals = (p)=> p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
const settle = async (p)=>{ for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); } await closeModals(p); await sleep(300); };
const heads = p=> p.evaluate(()=> [...document.querySelectorAll('#libTableWrap th[data-key]')].map(th=> th.dataset.key));
// The Path cells, by the track's file name: {text, title}.
const paths = p=> p.evaluate(()=>{
  const lib = window.__dbg.getRoot().library, out = {};
  document.querySelectorAll('#libTableWrap tr.lt-row').forEach(r=>{ const tr = lib.find(t=> t.id === r.dataset.id), td = r.querySelector('td.c-path'); if(tr && td) out[tr.filename] = {text: td.textContent, title: td.title}; });
  return out;
});
// With Wrap on, how a Path cell breaks (2.12.035): a sentence at its words, a path anywhere.
const pathWrap = async (p)=>{
  await p.evaluate(()=> document.getElementById('wrapNamesToggle').click()); await sleep(400);
  const r = await p.evaluate(()=>{ const td = document.querySelector('#libTableWrap td.c-path'); return td ? getComputedStyle(td).overflowWrap + '/' + getComputedStyle(td).whiteSpace + '/' + document.body.classList.contains('wrap-names') : ''; });
  await p.evaluate(()=> document.getElementById('wrapNamesToggle').click()); await sleep(400);
  return r;
};
// On a phone with Wrap on: how wide the Path column is, and how many lines its tallest cell takes.
const pathOnPhone = async (p)=>{
  const was = p.viewport();
  await p.setViewport({width: 411, height: 820}); await sleep(500);
  await p.evaluate(()=> document.getElementById('wrapNamesToggle').click()); await sleep(600);
  const r = await p.evaluate(()=>{
    const tds = [...document.querySelectorAll('#libTableWrap td.c-path')];
    const lines = td=>{ const tops = new Set(), w = document.createTreeWalker(td, NodeFilter.SHOW_TEXT); let n; while((n = w.nextNode())){ const g = document.createRange(); g.selectNodeContents(n); [...g.getClientRects()].forEach(x=>{ if(x.width > 0.5) tops.add(Math.round(x.top)); }); } return tops.size; };
    return tds.length ? {w: Math.round(tds[0].getBoundingClientRect().width), lines: Math.max(...tds.map(lines)), longest: Math.max(...tds.map(td=> td.textContent.length))} : null;
  });
  await p.evaluate(()=> document.getElementById('wrapNamesToggle').click()); await sleep(300);
  await p.setViewport(was); await sleep(500);
  return r;
};
const showPath = async (p)=>{
  await p.click('#libColumnsBtn'); await sleep(300);
  const there = await p.evaluate(()=>{ const cb = document.querySelector('#libColsList input[data-key="path"]'); if(!cb) return null; const label = cb.parentElement.textContent.trim(), was = cb.checked; if(!was) cb.click(); return {label, was}; });
  await sleep(300); await closeModals(p); await sleep(500);
  return there;
};
// Files dropped in: the library's own recordings.
const drop = async (p, list)=>{
  await p.evaluate((list)=> window.__conv.importFiles(list.map(([name, b64, extra])=> new File([Uint8Array.from(atob(b64), c=> c.charCodeAt(0)), new Uint8Array(extra || 0)], name, {type: 'audio/mpeg'}))), list);
  for(let i = 0; i < 120; i++){ await sleep(250); if(await p.evaluate((n)=> window.__dbg.getRoot().library.length >= n && !document.getElementById('importFilesStatus'), list.length)) break; }
  await sleep(800); await closeModals(p); await sleep(300);
};
const putFile = (p, at, b64, extra)=> p.evaluate(async (at, b64, extra)=>{
  let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell', {create: true});
  const parts = at.split('/'), name = parts.pop();
  for(const x of parts) d = await d.getDirectoryHandle(x, {create: true});
  const bytes = Uint8Array.from(atob(b64), c=> c.charCodeAt(0));
  const w = await (await d.getFileHandle(name, {create: true})).createWritable(); await w.write(bytes); if(extra) await w.write(new Uint8Array(extra)); await w.close();
}, at, b64, extra || 0);
const fileSize = (p, at)=> p.evaluate(async (at)=>{
  try{ let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell'); const parts = at.replace(/^\/+/, '').split('/'), name = parts.pop(); for(const x of parts) d = await d.getDirectoryHandle(x); return (await (await d.getFileHandle(name)).getFile()).size; }catch(e){ return -1; }
}, at);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  try{
  // ---- In a browser, the library in the browser's storage
  {
    const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
    p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
    // (a Table view saved before the column existed: File name showing)
    await p.evaluateOnNewDocument(()=>{ try{ if(!localStorage.getItem('37player.libTable')) localStorage.setItem('37player.libTable', JSON.stringify({v: 3, on: true, key: 'album', up: true, width: 'scroll', hidden: ['trackNo', 'type', 'size', 'kbps', 'rate', 'ch', 'added']})); }catch(e){} });
    await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700); await settle(p);
    await drop(p, [['Evening.mp3', STARTER], ['Night.mp3', TONE, 1000]]);
    await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(600);
    let h = await heads(p);
    ok(h.includes('file') && !h.includes('path'), 'a Table view saved before the column existed keeps its columns, Path not among them: ' + h.join(', '));
    const c = await showPath(p);
    ok(c && c.label === 'Path' && !c.was, 'Columns has Path, not ticked');
    h = await heads(p);
    ok(h.includes('path') && h.indexOf('path') === h.indexOf('file') + 1, 'ticked, it comes right after File name: ' + h.join(', '));
    const ps = await paths(p), vals = Object.values(ps);
    ok(vals.length > 0 && vals.every(v=> v.text === 'In this browser\'s storage'), 'a recording kept in the browser\'s storage says so: ' + JSON.stringify(vals[0]));
    ok(await pathWrap(p) === 'break-word/normal/true', 'with Wrap on, that sentence wraps at its words: ' + await pathWrap(p));
    await p.reload({waitUntil: 'networkidle0'}); await sleep(800); await closeModals(p);
    await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(600);
    ok((await heads(p)).includes('path'), 'and it\'s still showing after a reload');
    await p.close();
  }

  // ---- In the desktop app: the file's place on disk
  {
    const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1500, height: 900});
    p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
    p.on('dialog', async d=>{ console.log('ALERT:', d.message()); await d.accept(); });
    await p.evaluateOnNewDocument((shell)=>{ window.__noAutoConverter = true; (0, eval)(shell); }, SHELL);
    await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700); await settle(p);
    await drop(p, [['Evening.mp3', STARTER], ['Night.mp3', TONE, 1000]]);
    // a folder used in place
    const T = 'Users/Me/Music/Talks';
    await putFile(p, T + '/Retreat/01 Morning.mp3', TONE, 3000);
    await p.evaluate((pick)=>{ window.__fakeShellPick = pick; window.__disk.openImportChoice(); }, T);
    await sleep(400); await clickText(p, '.modal button', '^Choose a folder');
    for(let i = 0; i < 40; i++){ await sleep(250); if(await clickText(p, '.modal button', '^Use in place$')) break; }
    for(let i = 0; i < 80; i++){ await sleep(250); if(await p.$('#folderImportGo')) break; }
    await p.click('#folderImportGo').catch(()=>{});
    for(let i = 0; i < 120; i++){ await sleep(250); if(await p.evaluate(()=> window.__dbg.getRoot().library.some(t=> /Morning/.test(t.filename)) && !document.getElementById('bulkImportStatus'))) break; }
    await sleep(1500); await closeModals(p); await sleep(300);
    await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(500);
    await p.evaluate(()=>{ const bt = document.querySelector('.lib-view-toggle button[data-view="table"]'); if(bt) bt.click(); }); await sleep(600);
    ok(!(await heads(p)).includes('path'), 'the desktop app: Path isn\'t shown until chosen');
    await showPath(p);
    // (the library's own recordings get their readable names a moment after a save, and the Table follows)
    for(let i = 0; i < 60; i++){ await sleep(250); const v = Object.values(await paths(p)); if(v.length === 3 && v.every(x=> x.text !== '…' && !/\/audio\//.test(x.text))) break; }
    const ps = await paths(p), names = Object.keys(ps);
    console.log(JSON.stringify(ps));
    const place = ps['01 Morning.mp3'], own = names.filter(n=> n !== '01 Morning.mp3');
    ok(place && place.text.replace(/^\//, '') === T + '/Retreat/01 Morning.mp3', 'a recording used in place shows where it lies: ' + (place && place.text));
    ok(own.length > 0 && own.every(n=> /37 Player Libraries\/[^/]+\/(music|audio)\/.+\.[a-z0-9]+$/i.test(ps[n].text)), 'a recording of the library\'s own shows its file\'s whole path in the library\'s folder: ' + (own[0] && ps[own[0]].text));
    const sizes = []; for(const n of own) sizes.push(await fileSize(p, ps[n].text));
    ok(sizes.length > 0 && sizes.every(x=> x > 0), 'and that file is there (' + sizes.join(', ') + ' bytes)');
    ok(names.every(n=> ps[n].title === ps[n].text), 'the whole path is the cell\'s tooltip');
    ok(await pathWrap(p) === 'anywhere/normal/true', 'with Wrap on, a path, which has no words, breaks anywhere: ' + await pathWrap(p));
    const ph = await pathOnPhone(p);
    ok(ph && ph.w >= 160 && ph.lines <= 8, // 12em: 168 px at Size 100%, a new device's since 2.14.004
       'on a phone it keeps a least width (2.12.036): a path of ' + (ph && ph.longest) + ' characters takes ' + (ph && ph.lines) + ' lines in ' + (ph && ph.w) + ' px, not a line for every four letters');
    // sorting by it
    const order = ()=> p.evaluate(()=> [...document.querySelectorAll('#libTableWrap tr.lt-row td.c-path')].map(td=> td.textContent));
    await p.click('#libTableWrap th[data-key="path"]'); await sleep(500);
    const up = await order();
    await p.click('#libTableWrap th[data-key="path"]'); await sleep(500);
    const down = await order();
    const sorted = up.slice().sort((x, y)=> x.localeCompare(y, undefined, {numeric: true, sensitivity: 'base'}));
    ok(up.length > 1 && JSON.stringify(up) === JSON.stringify(sorted) && JSON.stringify(down) === JSON.stringify(sorted.slice().reverse()), 'the column sorts, both ways');
    await p.screenshot({path: 'shots/tablepath.png'});
    await p.close();
  }
  }catch(err){ console.log('FAIL the test stopped: ' + (err && err.stack || err)); fails++; }
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})();
