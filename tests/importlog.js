// Import's pickers write what happened to the playback log (2.7.039; report
// 2026-11-29-145201-828c22, where Import → Files seemed to do nothing):
// - Import → Files, a file chosen: "the picker for files opened", then
//   "1 file chosen (files)", and the import goes on as before (its review);
// - the same picker cancelled: "nothing chosen (files)";
// - Import → A zip file, cancelled: its own lines.
//   node importlog.js     (needs only the page server, ./serve.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const path = require('path');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; window.__playableCheckMs = 600000; window.__noHeadsUp = true; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(400);
  const importLines = async ()=> (await p.evaluate(()=> window.__bglog())).filter(l=> /import: /.test(l)).map(l=> l.replace(/^.*?import: /, '').replace(/  \[\d+ MB\]$/, ''));
  // Opens Import, chooses an entry, and answers the picker that follows.
  const choose = async (entry, files)=>{
    await p.evaluate(()=> document.getElementById('btnImportExport').click()); await sleep(400);
    await p.evaluate(()=> document.getElementById('ieImport').click()); await sleep(400);
    const [chooser] = await Promise.all([p.waitForFileChooser({timeout: 5000}).catch(()=> null), clickText(p, '.modal button', entry)]);
    if(!chooser) return false;
    if(files) await chooser.accept(files); else await chooser.cancel();
    await sleep(800);
    return true;
  };
  const before = (await importLines()).length;
  let got = await choose('^Choose audio files', [path.join(__dirname, 'fixtures', 'tone.mp3')]);
  let lines = (await importLines()).slice(before);
  ok(got && lines[0] === 'the picker for files opened' && lines[1] === '1 file chosen (files)', 'Import → Files, a file chosen: ' + JSON.stringify(lines));
  const review = await p.evaluate(()=> [...document.querySelectorAll('.modal')].filter(m=> m.offsetParent).map(m=> m.innerText.slice(0, 60)).join(' | '));
  ok(review.length > 0, 'and the import goes on: ' + JSON.stringify(review.slice(0, 80)));
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await p.keyboard.press('Escape'); await sleep(600);
  await p.evaluate(()=>{ document.querySelectorAll('.modal').forEach(m=>{ const c = [...m.querySelectorAll('button')].find(b=> /^Cancel$/.test(b.textContent.trim())); if(c && m.offsetParent) c.click(); }); }); await sleep(600);
  let n = (await importLines()).length;
  got = await choose('^Choose audio files', null);
  lines = (await importLines()).slice(n);
  ok(got && lines[0] === 'the picker for files opened' && lines[1] === 'nothing chosen (files)', 'Import → Files, cancelled: ' + JSON.stringify(lines));
  n = (await importLines()).length;
  got = await choose('zip', null);
  lines = (await importLines()).slice(n);
  ok(got && lines[0] === 'the picker for a zip file opened' && lines[1] === 'nothing chosen (a zip file)', 'Import → a zip file, cancelled: ' + JSON.stringify(lines));
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
