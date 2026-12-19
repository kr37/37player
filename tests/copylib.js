// Copy to another library (1.4.126): Import/Export → Copy to another library,
// into one that isn't open (arrives when it's opened: with one window of 37
// Player at a time, 2.11.015, the library copied into is never open
// elsewhere, 2.11.018); copying again finds what's there.
//   node copylib.js        (needs only the http server of serve.sh)
// The starter track is what these tests play with: put in place for this
// test only (other tests, share.js for one, expect a library without it).
const fs = require('fs'), path = require('path');
const STARTER = path.join(__dirname, 'www', 'libraries', 'starter.mp3');
fs.mkdirSync(path.dirname(STARTER), {recursive: true});
const hadStarter = fs.existsSync(STARTER);
if(!hadStarter) fs.copyFileSync(path.join(__dirname, 'fixtures', 'starter.mp3'), STARTER);
process.on('exit', ()=>{ if(!hadStarter) try{ fs.unlinkSync(STARTER); }catch(e){} });
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const APP = 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const alerts = [];
async function page(ctx, name, lib){
  const p = await ctx.newPage(); await p.setViewport({width:1300,height:900});
  p.on('pageerror', e=>{ console.log(name,'PAGE ERROR:', e.message); fails++; });
  p.on('dialog', d=>{ alerts.push(name+': '+d.message()); d.dismiss(); });
  // Two pages at once in one browser: one keeps the first library open while
  // another looks into the library copied into, so the test copy's warn mode
  // lets the second open its library too (one window at a time, 2.11.015;
  // onewindow.js tests the guard itself).
  await p.evaluateOnNewDocument(()=>{ window.__p37WindowGuard = 'warn'; });
  // Opens `lib`: the library last used on the device (the list's "last"; each
  // window kept its own in sessionStorage until 2.11.018). Once per page, so
  // a switch in it and its reload aren't undone.
  if(lib) await p.evaluateOnNewDocument(id=>{ if(sessionStorage.getItem('__testLib')) return; sessionStorage.setItem('__testLib', '1'); try{ const reg = JSON.parse(localStorage.getItem('37player.libraries') || 'null'); if(reg && Array.isArray(reg.list) && reg.list.some(l=> l.id === id)){ reg.last = id; localStorage.setItem('37player.libraries', JSON.stringify(reg)); } }catch(e){} }, lib);
  return p;
}
const settle = async p=>{ for(const x of ['^English$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(250); } await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); };
async function reloading(p, fn, arg){
  const nav = p.waitForNavigation({waitUntil:'networkidle0', timeout: 20000});
  p.evaluate(fn, arg).catch(()=>{});
  await nav; await sleep(900);
}
const R = p=> p.evaluate(()=>{ const r = window.__dbg.getRoot(); return {tree: r.tree, lib: r.library.map(t=> ({id: t.id, name: t.name, addedAt: t.addedAt}))}; });
const names = (nodes, pre='')=> nodes.flatMap(n=> [pre + n.name].concat(n.children ? names(n.children, pre + n.name + '/') : []));
async function copy(p, whatRe, toName){
  await p.evaluate(()=> window.__copyLib.ie()); await sleep(200);
  const row = await p.evaluate(()=> !!document.getElementById('ieCopyLib'));
  await p.evaluate(()=> document.getElementById('ieCopyLib').click()); await sleep(200);
  const st = await p.evaluate((whatRe, toName)=>{
    const w = document.getElementById('copyWhat'), to = document.getElementById('copyTo'), go = document.getElementById('copyGo');
    const first = to.options[to.selectedIndex].textContent, disabledFirst = go.disabled;
    const wi = [...w.options].findIndex(o=> new RegExp(whatRe).test(o.textContent)); if(wi >= 0) w.selectedIndex = wi;
    const ti = [...to.options].findIndex(o=> o.textContent === toName); to.selectedIndex = ti; to.dispatchEvent(new Event('change'));
    return {first, disabledFirst, what: wi >= 0 ? w.options[wi].textContent.trim() : null, enabled: !go.disabled, toOptions: [...to.options].map(o=> o.textContent)};
  }, whatRe, toName);
  await p.screenshot({path: 'shots/copylib-dialog.png'});
  await p.evaluate(()=> document.getElementById('copyGo').click());
  let body = '';
  for(let i = 0; i < 50 && !/Copied to/.test(body); i++){ await sleep(200); body = await p.evaluate(()=> document.querySelector('.modal')?.innerText || ''); }
  await clickText(p, '.modal button', '^OK$'); await sleep(300);
  return Object.assign(st, {row, body});
}
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox', '--autoplay-policy=no-user-gesture-required', ...(process.env.CHROME_ARGS||'').split(' ').filter(Boolean)]});
  const ctx = await b.createBrowserContext();
  const A = await page(ctx, 'A');
  await A.goto(APP, {waitUntil:'networkidle0'}); await sleep(800); await settle(A);
  // the starter track, with its audio
  let starter = null;
  for(let i = 0; i < 40 && !starter; i++){ await sleep(250); starter = await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); const t = r.library[0]; return t && await window.__copyLib.audioIn('main', t.id) ? t.id : null; }); }
  ok(!!starter, 'the first library has the starter track and its audio');
  await A.evaluate(()=> window.__copyLib.ie()); await sleep(200);
  ok(!(await A.evaluate(()=> !!document.getElementById('ieCopyLib'))), 'with one library, Import/Export has no Copy to another library');
  await A.evaluate(()=> document.querySelector('.modal [data-close]')?.click());

  // a second library, "Two", made in A, then closed; the first library in B
  await reloading(A, ()=> window.__lib.create('Two')); await settle(A);
  const idTwo = await A.evaluate(()=> window.__lib.id());
  // something of its own in Two: a different playlist called "Acoustic" in a folder "Archive"
  await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree.push({id: 'twoArchive', kind: 'folder', name: 'Archive', order: 0, children: [{id: 'twoAcoustic', kind: 'playlist', name: 'Acoustic', order: 0, items: []}]}); await window.__dbg.saveState(); });
  await A.close();
  const B = await page(ctx, 'B', 'main');
  await B.goto(APP, {waitUntil:'networkidle0'}); await sleep(900); await settle(B);
  ok(await B.evaluate(()=> window.__lib.id()) === 'main', 'B has the first library open');

  // whole library, into Two (not open): arrives when Two is opened
  const c1 = await copy(B, 'Entire library', 'Two');
  ok(c1.row, 'with two libraries, Import/Export offers Copy to another library');
  ok(c1.first === 'Choose a library…' && c1.disabledFirst, 'the library starts at "Choose a library…", Copy greyed out: ' + c1.first);
  ok(c1.toOptions.length === 2 && !c1.toOptions.includes('My library'), 'only the other library is offered: ' + c1.toOptions.join(' | '));
  ok(c1.enabled, 'Copy is enabled once a library is chosen');
  ok(/Tracks: 1\. Playlists: 1\./.test(c1.body), 'done: says what was copied: ' + c1.body.replace(/\n/g, ' / '));
  const A1 = await page(ctx, 'A1', idTwo);
  await A1.goto(APP, {waitUntil:'networkidle0'}); await sleep(1500); await settle(A1);
  let two = await R(A1);
  ok(two.lib.some(t=> t.id === starter), 'opening Two, the track arrived, with the same ID');
  ok(two.lib.find(t=> t.id === starter)?.addedAt > 0, 'Added is stamped there');
  ok(await A1.evaluate(id=> window.__copyLib.audioIn(window.__lib.id(), id), starter), 'its audio is in Two\'s storage');
  ok(names(two.tree).join('|') === 'Archive|Archive/Acoustic|Archive/Acoustic (My library)', 'into the folder of the same name; a different playlist of the same name gets the library\'s name: ' + names(two.tree).join('|'));

  // again, after renaming the playlist in the first library, with Two closed
  await B.evaluate(async()=>{ const r = window.__dbg.getRoot(); const pl = r.tree[0].children[0]; pl.name = 'Acoustic prayers'; await window.__dbg.saveState(); });
  await A1.close();
  const c2 = await copy(B, 'All playlists', 'Two');
  ok(/Tracks already in that library, left as they are: 1\./.test(c2.body), 'copying again: the track already there is said and left alone: ' + c2.body.replace(/\n/g, ' / '));
  const A2 = await page(ctx, 'A2', idTwo);
  await A2.goto(APP, {waitUntil:'networkidle0'}); await sleep(1500); await settle(A2);
  two = await R(A2);
  ok(two.lib.length === 1, 'still one track in Two: ' + two.lib.length);
  ok(names(two.tree).join('|') === 'Archive|Archive/Acoustic|Archive/Acoustic prayers', 'opening Two brings the copy in: the same playlist updated, not doubled: ' + names(two.tree).join('|'));

  // the copy is one Undo step: undoing it takes the update back
  await A2.evaluate(()=> window.__undo.undo()); await sleep(600);
  two = await R(A2);
  ok(names(two.tree).join('|') === 'Archive|Archive/Acoustic|Archive/Acoustic (My library)', 'Undo takes the copy back in one step: ' + names(two.tree).join('|'));
  // a copy that died part-way (page closed): Two takes its files back when it next opens
  await B.evaluate((lib)=> window.__copyLib.fakeDeadCopy(lib, 'deadtrack'), idTwo);
  ok(await B.evaluate((lib)=> window.__copyLib.audioIn(lib, 'deadtrack'), idTwo), 'a dead copy\'s file is in Two, with its note');
  await A2.reload({waitUntil: 'networkidle0'}); await sleep(1500);
  ok(!(await B.evaluate((lib)=> window.__copyLib.audioIn(lib, 'deadtrack'), idTwo)), 'opening Two takes the dead copy\'s file out');
  ok(!(await B.evaluate((lib)=> window.__copyLib.partialMark(lib), idTwo)), 'and its note');
  ok(await B.evaluate((lib)=> window.__copyLib.audioIn(lib, window.__dbg.getRoot().library[0].id), idTwo), 'the copied track\'s audio stays');
  // Two has the track's details but not yet its recording (a shared library's
  // details come first: report 2026-12-06-042753-82e043): copying again gives
  // it this library's, if it's the same revision, and Two stops waiting for it.
  await A2.close();
  // (2.9.003: the same recording by its size, whatever the version marks,
  // which are each shared library's own.)
  await B.evaluate((lib, id)=> window.__copyLib.awaiting(lib, id, 'their-rev', 12345), idTwo, starter);
  const c3 = await copy(B, 'Entire library', 'Two');
  ok(!/given their audio/.test(c3.body), 'another recording there (another size): not given this one: ' + c3.body.replace(/\n/g, ' / '));
  ok(!(await B.evaluate((lib, id)=> window.__copyLib.audioIn(lib, id), idTwo, starter)), 'so Two still has no recording for it');
  const size = await B.evaluate((id)=> window.__dbg.getRoot().library.find(t=> t.id === id).fileSize, starter);
  await B.evaluate((lib, id, size)=> window.__copyLib.awaiting(lib, id, 'their-rev', size), idTwo, starter, size);
  const c4 = await copy(B, 'Entire library', 'Two');
  ok(/Tracks already in that library, left as they are: 1\./.test(c4.body) && /Of those, given their audio or artwork from here, as it hadn't arrived there yet: 1\./.test(c4.body), 'the same size, another version mark: said, and given it: ' + c4.body.replace(/\n/g, ' / '));
  ok(await B.evaluate((lib, id)=> window.__copyLib.audioIn(lib, id), idTwo, starter), 'Two has the recording now');
  const A3 = await page(ctx, 'A3', idTwo);
  await A3.goto(APP, {waitUntil:'networkidle0'}); await sleep(1500); await settle(A3);
  const pend = await B.evaluate((lib)=> window.__copyLib.pendingIn(lib), idTwo);
  ok(pend && !(starter in pend.audio) && pend.audio.other === '0', 'opening Two takes it off the files to fetch, and leaves the rest: ' + JSON.stringify(pend));
  const fc = await B.evaluate(()=> window.__copyLib.forCopy({id: 'x', name: 'n', audioRev: 'r1', artRev: 'r2', fileSize: 5}));
  ok(!('audioRev' in fc) && !('artRev' in fc) && fc.fileSize === 5 && fc.name === 'n', 'a track copied goes without its version marks: ' + JSON.stringify(fc));
  ok((await R(A3)).lib.length === 1, 'still one track in Two');
  const c5 = await copy(B, 'Entire library', 'Two');
  ok(!/given their audio/.test(c5.body), 'once it has it, nothing more is given');
  console.log('alerts:', alerts.length ? alerts.join(' || ') : 'none');
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
