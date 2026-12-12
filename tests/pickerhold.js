// File pickers (2.8.015; reports 2026-12-02-224444-927573, -224846-577645,
// -225234-c74da6: Add audio files' choice lost during a catch-up):
// - a picker made in code has its input in the page while it's open, and
//   gone once it answers or is cancelled (Import → Files; Edit Playlists'
//   Choose files…);
// - sending and receiving are held ("picker") while it's open, and let go
//   at the answer, at a cancel, and when the window has focus again;
// - focus back with no answer: taken as cancelled after a moment, and a
//   choice that comes later still goes on to the import;
// - Replace audio file finishes on Cancel;
// - a folder chooser that isn't an input (pickerHeld) holds until it answers;
// - a hold by name ends at its time limit, and says so in the sync log;
// - in a shared library, a transfer waiting for the picker shows it in the
//   status bar and carries on after.
//   node pickerhold.js "$(./new-library.sh)"   (needs ./serve.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const path = require('path');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const tone = path.join(__dirname, 'fixtures', 'tone.mp3');
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; window.__playableCheckMs = 600000; window.__noHeadsUp = true; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(400);
  const lines = async (re)=> (await p.evaluate(()=> window.__bglog())).filter(l=> re.test(l)).map(l=> l.replace(/^.*?(import|picker): /, '').replace(/  \[\d+ MB\]$/, ''));
  const inputsInPage = ()=> p.evaluate(()=> [...document.body.querySelectorAll('input[type=file]')].filter(i=> !i.id).map(i=> i.dataset.what));
  const closeAll = async ()=>{ await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await p.keyboard.press('Escape'); await sleep(400);
    await p.evaluate(()=>{ document.querySelectorAll('.modal').forEach(m=>{ const c = [...m.querySelectorAll('button')].find(b=> /^Cancel$/.test(b.textContent.trim())); if(c && m.offsetParent) c.click(); }); }); await sleep(400); };
  const openImportFiles = async ()=>{
    await p.evaluate(()=> document.getElementById('btnImportExport').click()); await sleep(400);
    await p.evaluate(()=> document.getElementById('ieImport').click()); await sleep(400);
    const [chooser] = await Promise.all([p.waitForFileChooser({timeout: 5000}).catch(()=> null), clickText(p, '.modal button', '^Choose audio files')]);
    return chooser;
  };

  // 1. Import → Files: in the page and held while open; cancelled: gone and let go
  let ch = await openImportFiles();
  ok(!!ch, 'Import → Files opens a picker');
  ok(JSON.stringify(await inputsInPage()) === '["files"]', 'its input is in the page while it\'s open: ' + JSON.stringify(await inputsInPage()));
  ok(await p.evaluate(()=> window.__hold()) === 'picker', 'sending and receiving are held while it\'s open: ' + await p.evaluate(()=> window.__hold()));
  let n = (await lines(/import: /)).length;
  await ch.cancel(); await sleep(500);
  ok((await inputsInPage()).length === 0 && await p.evaluate(()=> window.__hold()) === null, 'cancelled: the input is gone and the hold let go');
  ok((await lines(/import: /)).slice(n).join(' | ') === 'nothing chosen (files)', 'and the log says nothing was chosen');

  // 2. A file chosen: the same, and the import goes on
  ch = await openImportFiles(); n = (await lines(/import: /)).length;
  await ch.accept([tone]); await sleep(800);
  ok((await inputsInPage()).length === 0 && await p.evaluate(()=> window.__hold()) === null, 'chosen: the input is gone and the hold let go');
  ok((await lines(/import: /)).slice(n).join(' | ') === '1 file chosen (files)', 'the log says what was chosen');
  ok(await p.evaluate(()=> [...document.querySelectorAll('.modal')].some(m=> m.offsetParent)), 'and the import goes on to its review');
  await closeAll();

  // 3. The window has focus again with no answer: let go at once, taken as
  //    cancelled a moment later; a choice that comes after still imports
  ch = await openImportFiles(); n = (await lines(/import: /)).length;
  await p.evaluate(()=>{ window.dispatchEvent(new Event('blur')); window.dispatchEvent(new Event('focus')); });
  ok(await p.evaluate(()=> window.__hold()) === null && await p.evaluate(()=> window.__pick.open()) === 0, 'focus back: the hold is let go at once');
  await sleep(2600);
  let got = (await lines(/import: /)).slice(n);
  ok(got.join(' | ') === 'nothing chosen (files), taken as cancelled: the window had focus again', 'a moment later it\'s taken as cancelled: ' + JSON.stringify(got));
  ok(JSON.stringify(await inputsInPage()) === '["files"]', 'its input stays in the page for a late answer');
  await ch.accept([tone]); await sleep(800);
  got = (await lines(/import: /)).slice(n);
  ok(got[1] === '1 file chosen (files), after the picker was taken as cancelled' && await p.evaluate(()=> [...document.querySelectorAll('.modal')].some(m=> m.offsetParent)), 'the late choice still goes on to the import: ' + JSON.stringify(got));
  ok((await inputsInPage()).length === 0, 'and then the input is gone');
  await closeAll();

  // 4. A press in the page means the picker has closed
  ch = await openImportFiles();
  await p.mouse.click(5, 450); await sleep(200);
  ok(await p.evaluate(()=> window.__hold()) === null, 'a press in the page lets the hold go');
  await ch.cancel(); await sleep(400);
  ok((await inputsInPage()).length === 0, 'its cancel still tidies the input');
  await closeAll();

  // 5. Edit Playlists' Choose files…
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree.push({id: 'pl', kind: 'playlist', name: 'P', items: []}); r.library.push({id: 'tk', name: 'Ten', duration: 600}); await window.__dbg.saveState(); });
  await p.evaluate(()=>{ window.__dbg.setMode('editing'); window.__dbg.editPl('pl'); }); await sleep(600);
  [ch] = await Promise.all([p.waitForFileChooser({timeout: 5000}).catch(()=> null), p.evaluate(()=>{ const a = document.getElementById('dzChooseFiles'); if(a) a.click(); return !!a; })]);
  ok(!!ch && JSON.stringify(await inputsInPage()) === '["files for a playlist"]' && await p.evaluate(()=> window.__hold()) === 'picker', 'Edit Playlists\' Choose files…: in the page and held');
  await ch.cancel(); await sleep(400);
  ok((await inputsInPage()).length === 0 && await p.evaluate(()=> window.__hold()) === null, 'and let go when cancelled');

  // 6. Replace audio file finishes on Cancel
  await p.evaluate(()=>{ window.__rdone = false; });
  [ch] = await Promise.all([p.waitForFileChooser({timeout: 5000}).catch(()=> null), p.evaluate(()=>{ window.__pick.replace('tk').then(()=>{ window.__rdone = true; }); })]);
  ok(!!ch && await p.evaluate(()=> window.__hold()) === 'picker', 'Replace audio file: held while its picker is open');
  await ch.cancel(); await sleep(400);
  ok(await p.evaluate(()=> window.__rdone) === true, 'and it finishes when cancelled');

  // 7. A chooser that isn't an input (Chrome's folder chooser, the app's own)
  await p.evaluate(()=>{ window.__hd = null; window.__pick.held(800).then(v=> window.__hd = v); });
  ok(await p.evaluate(()=> window.__hold()) === 'picker', 'a folder chooser holds while it\'s open');
  await sleep(1000);
  ok(await p.evaluate(()=> window.__hd) === 'chosen' && await p.evaluate(()=> window.__hold()) === null, 'and lets go when it answers');

  // 8. A hold by name ends at its time limit
  await p.evaluate(()=> window.__pick.set('picker', 300, 'a test'));
  ok(await p.evaluate(()=> window.__hold()) === 'picker', 'a hold by name');
  await sleep(400);
  ok(await p.evaluate(()=> window.__hold()) === null && (await p.evaluate(()=> window.__pick.holds())).length === 0, 'ends at its time limit');
  ok((await p.evaluate(()=> window.__sharedLog())).some(l=> /held while a test for as long as it may be/.test(l)), 'and the sync log says so');

  // 9. In a shared library: a transfer waits for the picker, the status bar says so, then it goes on
  await p.evaluate((u,c)=> window.__dbg3.join(u, c, 'Mac'), 'http://127.0.0.1:8870/sync.php', process.argv[2]); await sleep(2500);
  await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(400);
  ch = await openImportFiles();
  await p.evaluate(()=>{ window.__fakeSending(); window.__wdone = false; window.__pick.wait().then(()=>{ window.__wdone = true; }); });
  await sleep(600);
  const bar = await p.evaluate(()=> (document.getElementById('globalOperationBar') || {}).innerText || '');
  ok(await p.evaluate(()=> window.__pick.status()) === 'picker' && /choose a file or folder/.test(bar), 'a transfer waits, and the bar says why: ' + JSON.stringify(bar));
  ok(await p.evaluate(()=> window.__wdone) === false, 'it\'s still waiting while the picker is open');
  await ch.cancel(); await sleep(2600);
  ok(await p.evaluate(()=> window.__wdone) === true && await p.evaluate(()=> window.__pick.status()) === null, 'it carries on once the picker is cancelled');

  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
