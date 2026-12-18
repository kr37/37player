// Files named like tracks already here (2.9.045, report 2026-12-10-231334).
// The looking-through reads their tags and their length from the header,
// and decodes nothing: the waveform and loudness are made after Import, only
// for the files that come in. Uses tests/www/samename (make-fixtures.sh):
// First/{Session 5:00, Talk 5:00}, then Second/{Session 6:00, Talk 0:30}.
const puppeteer = require('puppeteer-core'); const path = require('path'); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const DIR = n=> path.join(__dirname, 'www', 'samename', n);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  const p = await b.newPage(); p.on('pageerror', e=>console.log('PAGE ERROR:', e.message));
  await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(300);

  const pick = async (dir)=>{
    const cdp = await p.target().createCDPSession();
    const {root} = await cdp.send('DOM.getDocument');
    const {nodeId} = await cdp.send('DOM.querySelector', {nodeId: root.nodeId, selector: '#bulkFolderInput'});
    await cdp.send('DOM.setFileInputFiles', {nodeId, files: [dir]});
    for(let i=0; i<120; i++){ await sleep(250); if(await p.$('#folderImportGo')) return true; }
    return false;
  };
  const go = async ()=>{
    await p.click('#folderImportGo');
    for(let i=0; i<240; i++){ await sleep(250); const done = await p.evaluate(()=> [...document.querySelectorAll('.modal h3')].some(h=> /import/i.test(h.textContent) && !document.getElementById('bulkImportStatus'))); if(done) break; }
    await sleep(800);
    await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(300);
  };
  const lib = ()=> p.evaluate(()=> window.__dbg.getRoot().library.map(t=> ({id: t.id, file: t.filename, d: Math.round(t.duration || 0), peaks: (t.peaks || []).length, flat: (t.peaks || []).every(x=> x === (t.peaks || [])[0]), lufs: t.loudness && t.loudness.i})));

  // First: two new files. Nothing to ask; each measured once, after Import.
  await p.evaluate(()=>{ window.__aaCalls = 0; });
  ok(await pick(DIR('First')), 'first folder: review appears');
  ok(await p.evaluate(()=> window.__aaCalls) === 0, 'nothing decoded before the review (new files)');
  await go();
  let L = await lib();
  ok(L.length === 2 && L.every(t=> t.d === 300 && t.peaks > 0 && !t.flat), 'two tracks of 5:00 with waveforms: ' + JSON.stringify(L.map(t=> [t.file, t.d, t.peaks, t.flat])));
  ok(L.every(t=> t.lufs != null), 'loudness measured for both');
  const firstSession = L.find(t=> t.file === 'Session.mp3').id;

  // Second: the same two names. Session (6:00 against 5:00) is asked about;
  // Talk (0:30 against 5:00) is another track, imported as new unasked.
  await p.evaluate(()=>{ window.__aaCalls = 0; });
  const began = Date.now();
  ok(await pick(DIR('Second')), 'second folder: review appears');
  console.log('      looking-through took ' + ((Date.now() - began) / 1000).toFixed(1) + ' s');
  ok(await p.evaluate(()=> window.__aaCalls) === 0, 'nothing decoded before the review (files named like tracks here)');
  const rows = await p.evaluate(()=> [...document.querySelectorAll('#folderImportCollisionsList > div')].map(r=> ({name: r.querySelector('.collision-name') && r.querySelector('.collision-name').textContent, old: (r.querySelector('.cmp-len-old') || {}).textContent, nu: (r.querySelector('.cmp-len-new') || {}).textContent})));
  console.log('      ' + JSON.stringify(rows));
  ok(rows.length === 1 && rows[0].name === 'Session.mp3', 'one same-name question, for Session.mp3');
  ok(rows.length && /5:00/.test(rows[0].old) && /6:00/.test(rows[0].nu), 'its lengths, library 5:00 and new 6:00, from the header');
  // Replace the library's Session with the new file.
  ok(await p.evaluate(()=>{ const b = document.querySelector('#folderImportCollisionsList .replace-choice-btn[data-choice="overwrite"]'); if(!b) return false; b.click(); return b.classList.contains('active'); }), 'Replace chosen');
  await go();
  L = await lib();
  const sess = L.find(t=> t.id === firstSession);
  const talks = L.filter(t=> t.file === 'Talk.mp3');
  ok(L.length === 3, 'three tracks: Session replaced, a second Talk added (' + L.length + ')');
  ok(sess && sess.d === 360 && sess.peaks > 0 && !sess.flat && sess.lufs != null, 'Session keeps its ID, now 6:00 with a new waveform and loudness: ' + JSON.stringify(sess));
  ok(talks.length === 2 && talks.some(t=> t.d === 30 && t.peaks > 0 && !t.flat), 'the 0:30 Talk came in as its own track, measured: ' + JSON.stringify(talks));
  const calls = await p.evaluate(()=> window.__aaCalls);
  ok(calls === 2, 'each file measured once, after Import (' + calls + ')');

  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.log('ERROR', e); console.log('1 FAILED'); process.exit(1); });
