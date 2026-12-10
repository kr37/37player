// The Print dialog (2.9.025, 2.9.026; kr37 and kr62, 9 Dec 2026). Print on Edit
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
// playlist's, and it goes back afterwards; a folder is titled by the folder,
// its slashes made " - " so the name isn't read as folders (2.9.029).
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
    // Every frame's print() (the sheet's hidden frame), as Chrome on a Mac
    // does it: returns at once, afterprint soon after, while the dialog is
    // still open. The page redraws meanwhile (updateLibrarySwitch sets the
    // window's title), and the title is read at Save, a second later. With
    // top.__printHold, print() holds the page that long instead, as Chrome
    // on Linux does.
    window.print = function(){
      try{
        const top = window.top, rec = {html: document.documentElement.outerHTML};
        (top.__printed = top.__printed || []).push(rec);
        if(top.__printHold){ const until = Date.now() + top.__printHold; while(Date.now() < until){} }
        setTimeout(()=> window.dispatchEvent(new Event('afterprint')), 50);
        setTimeout(()=>{ top.__print.libSwitch(); }, 300);
        setTimeout(()=>{ rec.title = top.document.title; }, 1000);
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
    r.tree.push({kind: 'folder', id: 'fPrint', name: 'Weekend / Retreat', order: 9998, children: [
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
    label: document.getElementById('printSizeLabel').textContent, pages: document.getElementById('printPages').textContent,
    paper: (document.querySelector('input[name="printPaper"]:checked') || {}).value, lang: navigator.language}));
  ok(/Saturday Puja/.test(d0.h) && d0.size === '15' && !d0.fit && d0.numbers && d0.album && !d0.waves, 'the dialog: 15 pt, fit off, numbers and albums on, waveforms as the display setting (off) ' + JSON.stringify(d0));
  ok(d0.paper === (/-(US|CA)$/.test(d0.lang) ? 'letter' : d0.paper), 'paper guessed from the language: ' + d0.paper + ' for ' + d0.lang);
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

  // Paper: the preview takes the paper's shape and its page's width.
  const paperPick = v=> p.evaluate(v=>{ const r = document.querySelector('input[name="printPaper"][value="' + v + '"]'); r.checked = true; r.dispatchEvent(new Event('change')); }, v);
  const prevBox = ()=> p.evaluate(()=>{ const f = document.getElementById('printPreview'), b = document.getElementById('printPaperBox');
    return {w: f.contentDocument.documentElement.clientWidth, paperH: b.offsetHeight, paperW: b.offsetWidth}; });
  await paperPick('a4'); await sleep(700);
  const pa4 = await prevBox(), a4box = await p.evaluate(()=> window.__print.box('a4'));
  await paperPick('letter'); await sleep(700);
  const plet = await prevBox(), letbox = await p.evaluate(()=> window.__print.box('letter'));
  ok(pa4.w === a4box.w && plet.w === letbox.w && pa4.paperH > plet.paperH, 'the preview follows the paper: A4 ' + pa4.w + ' px wide, Letter ' + plet.w + '; A4 the taller');

  // Fit: the long playlist made smaller to fit, never larger.
  await set('printSize', '15'); await set('printAlbum', true); await set('printNumbers', true); await set('printWaves', false);
  await set('printFit', true); await sleep(900);
  const f = await p.evaluate(()=> ({label: document.getElementById('printSizeLabel').textContent, pages: document.getElementById('printPages').textContent,
    fs: document.getElementById('printPreview').contentDocument.querySelector('section.sheet').style.getPropertyValue('--fs').trim()}));
  const fitted = parseFloat(f.fs);
  ok(f.label === 'Largest text size' && fitted < 15 && fitted >= 7 && /^Fits on one page\nText made [\d.]+ pt to fit$/.test(f.pages), 'fit: ' + f.fs + ', "' + f.pages.replace('\n', ' / ') + '"');
  // Chrome's own PDF of the fitted sheet, on the paper the sheet asks for
  // (@page size): one page, Letter and A4 each fitted to its own.
  const opts = {size: 15, fit: true, numbers: true, waves: false, album: true, paper: 'letter'};
  const q = await b.newPage();
  const pdfOf = async (o, fit)=>{
    const m = fit ? await p.evaluate(o=> window.__print.measure('plLong', o), o) : null;
    await q.setContent(await p.evaluate((o, s)=> window.__print.html('plLong', o, s), o, m && m.sizes), {waitUntil: 'load'});
    const data = Buffer.from(await q.pdf({preferCSSPageSize: true}));
    return {pages: pdfPages(data), box: (data.toString('latin1').match(/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/) || []).slice(1).map(Math.round).join('x'), fs: m && m.sizes[0]};
  };
  const pl = await pdfOf(opts, true), pa = await pdfOf(Object.assign({}, opts, {paper: 'a4'}), true), pu = await pdfOf(Object.assign({}, opts, {fit: false}), false);
  await q.close();
  ok(pl.pages === 1 && pl.box === '612x792' && pa.pages === 1 && pa.box === '595x842' && pu.pages > 1 && pa.fs > pl.fs,
    'the fitted sheet prints on one page of its paper: Letter ' + pl.box + ' at ' + pl.fs + ' pt, A4 ' + pa.box + ' at ' + pa.fs + ' pt; unfitted ' + pu.pages + ' pages');
  // A short playlist keeps its size.
  const ms = await p.evaluate(o=> window.__print.measure('plShort', o), opts);
  ok(ms.sizes && ms.sizes[0] === 15 && ms.pages[0] === 1, 'a short playlist isn\'t made larger: ' + JSON.stringify(ms.sizes));

  // Print: kept, closed, printed with them, under the playlist's name.
  await p.evaluate(()=> document.getElementById('printGo').click());
  await sleep(150);
  const during = await p.evaluate(()=> ({modal: document.querySelector('.modal-backdrop.show, #modalBackdrop.show') ? 1 : 0, title: document.title, kept: window.__dbg.getRoot().settings.printSheet}));
  ok(during.kept && during.kept.fit === true && during.kept.size === 15 && during.kept.numbers === true && during.kept.album === true && during.kept.waves === false, 'Print keeps the choices: ' + JSON.stringify(during.kept));
  await sleep(1500);
  let printed = await p.evaluate(()=> window.__printed || []);
  ok(printed.length === 1 && printed[0].title === 'Saturday Puja', 'at Save, after afterprint and a redraw, the title (a PDF\'s name) is still the playlist\'s: "' + (printed[0] || {}).title + '"');
  ok(printed.length === 1 && new RegExp('--fs: ' + fitted + 'pt').test(printed[0].html) && /class="num"><span>28</.test(printed[0].html) && /size: letter/.test(printed[0].html), 'the sheet printed is the fitted one, numbered, asking for Letter');
  ok(!(await p.evaluate(()=> window.__log().some(l=> /print: the dialog closed/.test(l)))), 'the dialog isn\'t logged as closed while the person hasn\'t come back');
  await p.evaluate(()=> document.body.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true})));
  await sleep(100);
  ok(await p.evaluate(t=> document.title === t, titleBefore), 'back on the page: the title is the window\'s again ("' + titleBefore + '")');
  ok(await p.evaluate(()=> window.__log().some(l=> /print: the dialog closed after [1-9]\.\d s/.test(l))), 'and the dialog logged as closed, after more than a second');
  ok(!(await p.evaluate(()=> !!document.getElementById('printPreview'))), 'the dialog closed');
  // The next time: the kept choices; a folder is named by the folder.
  await p.evaluate(()=> window.__print.dlg('fPrint')); await sleep(900);
  const d1 = await p.evaluate(()=> ({h: document.querySelector('.modal h3').textContent, fit: document.getElementById('printFit').checked, pages: document.getElementById('printPages').textContent}));
  ok(d1.fit && /Print 2 playlists in “Weekend \/ Retreat”/.test(d1.h) && /^2 playlists, about 2 pages/.test(d1.pages), 'the next dialog has the kept choices; a folder: "' + d1.h + '", "' + d1.pages.replace('\n', ' / ') + '"');
  await p.evaluate(()=> document.getElementById('printGo').click()); await sleep(1500);
  printed = await p.evaluate(()=> window.__printed || []);
  ok(printed.length === 2 && printed[1].title === 'Weekend - Retreat' && (printed[1].html.match(/<section class="sheet/g) || []).length === 2, 'a folder prints each playlist, titled for a file: "Weekend / Retreat" as "' + (printed[1] || {}).title + '"');
  await p.evaluate(()=> document.body.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true})));
  // Print without the dialog (Print as before, with the kept choices) still
  // fits; a print() that holds the page (Chrome on Linux) is over when it returns.
  await p.evaluate(()=>{ window.__printHold = 1300; window.__print.pl('plLong'); }); await sleep(2000);
  printed = await p.evaluate(()=> window.__printed || []);
  ok(printed.length === 3 && new RegExp('--fs: ' + fitted + 'pt').test(printed[2].html), 'printing with the kept choices fits by itself');
  ok(await p.evaluate(t=> document.title === t, titleBefore), 'a print() that held the page: the title back without a press');
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.log('ERROR', e); process.exit(1); });
