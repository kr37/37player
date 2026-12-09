// The Print dialog (2.9.025; kr37 and kr62, 9 Dec 2026). Print on Edit
// Playlists opens 37 Player's own dialog first: text size, fit each
// playlist on one page, row numbers, waveforms, albums, with a preview of
// the first page and a page count. Checks: the dialog's defaults (15 pt,
// fit off, numbers and albums on, waveforms as the display setting); the
// preview follows the choices; row numbers are each item's place in the
// playlist, stops and silences included; albums and numbers can be left
// out; fit makes a long playlist's text smaller until it fits one page,
// Letter and A4 both (Chrome's own PDF of the sheet), never larger than
// chosen, and says so; a short one keeps its size; Print keeps the choices
// for next time, closes the dialog, and the browser prints the sheet with
// them; while it prints, the page's title (a PDF's name) is the
// playlist's, and it goes back afterwards; a folder is titled by the folder.
//   node printopts.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
// Pages in a PDF Chrome made: its page tree's count (puppeteer hands the
// PDF over as a Uint8Array).
const pdfPages = data=> Math.max(0, ...(Buffer.from(data).toString('latin1').match(/\/Count \d+/g) || []).map(x=> Number(x.slice(7))));
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
  p.on('dialog', async d=>{ await d.accept(); });
  await p.evaluateOnNewDocument(()=>{
    window.__noAutoConverter = true;
    // Every frame's print() (the sheet's hidden frame): note what it would
    // print and the top page's title at that moment, then end as a dialog would.
    window.print = function(){
      try{
        const top = window.top;
        (top.__printed = top.__printed || []).push({title: top.document.title, html: document.documentElement.outerHTML});
        setTimeout(()=> window.dispatchEvent(new Event('afterprint')), 200);
      }catch(err){}
    };
  });
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700);
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await p.evaluate(()=>{
    const r = window.__dbg.getRoot(); const long = [];
    for(let i = 0; i < 26; i++){
      const id = 'tP' + i, peaks = []; for(let k = 0; k < 200; k++) peaks.push(0.2 + 0.6 * Math.abs(Math.sin(k / 5 + i)));
      r.library.push({id, name: 'Prayer number ' + i, artist: '', album: 'Album ' + (i % 4), trackNo: i, duration: 90 + i, peaks, hasArtwork: false, filename: id + '.mp3', fileSize: 1000});
      long.push({id: 'iL' + i, kind: 'track', refId: id, order: long.length + 1});
      if(i === 5) long.push({id: 'iS', kind: 'stop', name: 'Talk', order: long.length + 1});
      if(i === 2) long.push({id: 'iQ', kind: 'silence', name: '', seconds: 60, order: long.length + 1});
    }
    r.tree.push({kind: 'folder', id: 'fPrint', name: 'Weekend', order: 9998, children: [
      {kind: 'playlist', id: 'plLong', name: 'Saturday Puja', order: 1, items: long},
      {kind: 'playlist', id: 'plShort', name: 'Short', order: 2, items: long.slice(0, 4).map((x, n)=> Object.assign({}, x, {id: 'iX' + n}))}]});
    r.settings.showTrackWaveforms = false;
    delete r.settings.printSheet;
  });
  const titleBefore = await p.evaluate(()=> document.title);

  // The dialog and its defaults.
  await p.evaluate(()=> window.__print.dlg('plLong')); await sleep(900);
  const d0 = await p.evaluate(()=> ({h: document.querySelector('.modal h3').textContent, size: document.getElementById('printSize').value,
    fit: document.getElementById('printFit').checked, numbers: document.getElementById('printNumbers').checked,
    waves: document.getElementById('printWaves').checked, album: document.getElementById('printAlbum').checked,
    label: document.getElementById('printSizeLabel').textContent, pages: document.getElementById('printPages').textContent}));
  ok(/Saturday Puja/.test(d0.h) && d0.size === '15' && !d0.fit && d0.numbers && d0.album && !d0.waves, 'the dialog: 15 pt, fit off, numbers and albums on, waveforms as the display setting (off) ' + JSON.stringify(d0));
  ok(d0.label === 'Text size' && /^About \d+ pages$/.test(d0.pages), 'the preview counts pages: "' + d0.pages + '"');
  const prev = ()=> p.evaluate(()=>{
    const doc = document.getElementById('printPreview').contentDocument;
    const rows = [...doc.querySelectorAll('tbody tr:not(.totalrow)')];
    return {h1: getComputedStyle(doc.querySelector('h1')).fontSize, nums: rows.map(r=> (r.querySelector('td.num') || {}).textContent || ''),
      albums: doc.querySelectorAll('.album').length, waves: doc.querySelectorAll('img.wave').length, fs: doc.querySelector('section.sheet').style.getPropertyValue('--fs').trim()};
  });
  let pv = await prev();
  ok(pv.h1 === '26.6667px' && pv.albums === 26 && pv.waves === 0, 'the preview is the sheet as it was: 20 pt heading, albums, no waveforms (' + pv.h1 + ')');
  ok(pv.nums.length === 28 && pv.nums.join(',') === Array.from({length: 28}, (_, i)=> i + 1).join(','), 'every row numbered by its place, the stop and the silence included (' + pv.nums.slice(0, 8).join(',') + '…)');
  const set = (id, v)=> p.evaluate((id, v)=>{ const el = document.getElementById(id); if(el.type === 'checkbox') el.checked = v; else el.value = v; el.dispatchEvent(new Event('change')); }, id, v);
  await set('printSize', '10'); await set('printAlbum', false); await set('printNumbers', false); await set('printWaves', true); await sleep(700);
  pv = await prev();
  ok(pv.h1 === Math.round(10 * 20 / 15 * 4 / 3 * 10000) / 10000 + 'px' || /^17\.77/.test(pv.h1), 'the preview follows the size: 10 pt, heading ' + pv.h1);
  ok(pv.albums === 0 && pv.nums.every(n=> n === '') && pv.waves === 26, 'albums and numbers left out, waveforms in');

  // Fit: the long playlist made smaller to fit, never larger.
  await set('printSize', '15'); await set('printAlbum', true); await set('printNumbers', true); await set('printWaves', false);
  await set('printFit', true); await sleep(900);
  const f = await p.evaluate(()=> ({label: document.getElementById('printSizeLabel').textContent, pages: document.getElementById('printPages').textContent,
    fs: document.getElementById('printPreview').contentDocument.querySelector('section.sheet').style.getPropertyValue('--fs').trim()}));
  const fitted = parseFloat(f.fs);
  ok(f.label === 'Largest text size' && fitted < 15 && fitted >= 7 && /^Fits on one page\nText made [\d.]+ pt to fit$/.test(f.pages), 'fit: ' + f.fs + ', "' + f.pages.replace('\n', ' / ') + '"');
  // Chrome's own PDF of the fitted sheet: one page, on Letter and on A4.
  const opts = {size: 15, fit: true, numbers: true, waves: false, album: true};
  const m = await p.evaluate(o=> window.__print.measure('plLong', o), opts);
  const html = await p.evaluate((o, s)=> window.__print.html('plLong', o, s), opts, m.sizes);
  const plain = await p.evaluate(o=> window.__print.html('plLong', o, null), Object.assign({}, opts, {fit: false}));
  const q = await b.newPage();
  await q.setContent(html, {waitUntil: 'load'});
  const letter = pdfPages(await q.pdf({format: 'Letter'})), a4 = pdfPages(await q.pdf({format: 'A4'}));
  await q.setContent(plain, {waitUntil: 'load'});
  const unfitted = pdfPages(await q.pdf({format: 'Letter'}));
  await q.close();
  ok(letter === 1 && a4 === 1 && unfitted > 1, 'the fitted sheet prints on one page, Letter (' + letter + ') and A4 (' + a4 + '); unfitted it took ' + unfitted);
  // A short playlist keeps its size.
  const ms = await p.evaluate(o=> window.__print.measure('plShort', o), opts);
  ok(ms.sizes && ms.sizes[0] === 15 && ms.pages[0] === 1, 'a short playlist isn\'t made larger: ' + JSON.stringify(ms.sizes));

  // Print: kept, closed, printed with them, under the playlist's name.
  await p.evaluate(()=> document.getElementById('printGo').click());
  await sleep(150);
  const during = await p.evaluate(()=> ({modal: document.querySelector('.modal-backdrop.show, #modalBackdrop.show') ? 1 : 0, title: document.title, kept: window.__dbg.getRoot().settings.printSheet}));
  ok(during.kept && during.kept.fit === true && during.kept.size === 15 && during.kept.numbers === true && during.kept.album === true && during.kept.waves === false, 'Print keeps the choices: ' + JSON.stringify(during.kept));
  await sleep(1200);
  let printed = await p.evaluate(()=> window.__printed || []);
  ok(printed.length === 1 && printed[0].title === 'Saturday Puja', 'while printing, the title (a PDF\'s name) is the playlist\'s: "' + (printed[0] || {}).title + '"');
  ok(printed.length === 1 && new RegExp('--fs: ' + fitted + 'pt').test(printed[0].html) && /class="num"><span>28</.test(printed[0].html), 'the sheet printed is the fitted one, numbered');
  ok(await p.evaluate(t=> document.title === t, titleBefore), 'the title goes back afterwards ("' + titleBefore + '")');
  ok(!(await p.evaluate(()=> !!document.getElementById('printPreview'))), 'the dialog closed');
  // The next time: the kept choices; a folder is named by the folder.
  await p.evaluate(()=> window.__print.dlg('fPrint')); await sleep(900);
  const d1 = await p.evaluate(()=> ({h: document.querySelector('.modal h3').textContent, fit: document.getElementById('printFit').checked, pages: document.getElementById('printPages').textContent}));
  ok(d1.fit && /Print 2 playlists in “Weekend”/.test(d1.h) && /^2 playlists, about 2 pages/.test(d1.pages), 'the next dialog has the kept choices; a folder: "' + d1.h + '", "' + d1.pages.replace('\n', ' / ') + '"');
  await p.evaluate(()=> document.getElementById('printGo').click()); await sleep(1500);
  printed = await p.evaluate(()=> window.__printed || []);
  ok(printed.length === 2 && printed[1].title === 'Weekend' && (printed[1].html.match(/<section class="sheet/g) || []).length === 2, 'a folder prints each playlist, titled "' + (printed[1] || {}).title + '"');
  // Print without the dialog (Print as before, with the kept choices) still fits.
  await p.evaluate(()=> window.__print.pl('plLong')); await sleep(1500);
  printed = await p.evaluate(()=> window.__printed || []);
  ok(printed.length === 3 && new RegExp('--fs: ' + fitted + 'pt').test(printed[2].html), 'printing with the kept choices fits by itself');
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.log('ERROR', e); process.exit(1); });
