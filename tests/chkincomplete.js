// Check library's "still lack a detail" line (2.9.041, chkIncomplete; "Cleanup
// 9m" found it had no test): a track read again that still has no length,
// sample rate or loudness afterwards is counted on its own line in the
// summary, not among the fixed. No real file reads that way here (a WebM's
// rate was the case, and its header is read now), so a reading is made to
// find no loudness for one file (window.__aaAfter, debug-hooks.js: a rate
// alone wouldn't do, since Check library's step 8 reads it from the header).
// - two tracks without a loudness: one gets it and is fixed, the other
//   doesn't and goes on the line, not among the fixed ("Tracks fixed: 1");
// - the track left without one is still without, so the next Check library
//   reads it again, and says so again.
//   node chkincomplete.js     (needs only the page server of serve.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
  // The background scans would measure noloud's loudness their own way (not
  // through the reading this test changes), between the two runs: held off.
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; window.__noScans = true; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'domcontentloaded'}); await sleep(1500);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  // Two tracks with a length and a rate but no loudness; each read again by
  // Check library.
  await p.evaluate(async()=>{
    const R = window.__dbg.getRoot(); R.tree = []; R.library = []; delete R.settings.starterPlaylistId;
    const blob = await (await fetch('/ten.mp3')).blob();
    for(const id of ['gets', 'noloud']){
      // Told apart by size (WebKit's stored copy keeps no name): 400,000 and 400,417 bytes.
      const f = new File([blob.slice(0, id === 'noloud' ? 400417 : 400000)], id + '.mp3', {type: 'audio/mpeg'});
      await window.__dbg3.put('audio', {id, blob: f});
      R.library.push({id, name: id, filename: id + '.mp3', fileType: 'mp3', fileSize: f.size, duration: 10, peaks: new Array(720).fill(0.5), sampleRate: 44100, addedAt: Date.now()});
    }
    await window.__dbg.saveState();
    // The reading of noloud.mp3 finds no loudness.
    window.__aaAfter = (a, blob)=> blob && blob.size === 400417 ? Object.assign({}, a, {loudness: null}) : a;
  });
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await sleep(300);
  const run = async()=>{
    await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await sleep(300);
    await p.evaluate(()=>{ window.__chkDone = false; window.__check.run().then(()=> window.__chkDone = true, ()=> window.__chkDone = true); });
    for(let k = 0; k < 240; k++){ if(await p.evaluate(()=> window.__chkDone && !!document.querySelector('.modal h3'))) break; await sleep(250); }
    return p.evaluate(()=> ({loud: Object.fromEntries(window.__dbg.getRoot().library.map(t=> [t.id, t.loudness && t.loudness.i != null ? Math.round(t.loudness.i) : null])), text: (document.querySelector('.modal') || {}).innerText || ''}));
  };
  let r = await run();
  const flat = r.text.replace(/\s+/g, ' ').slice(0, 400);
  ok(r.loud.gets != null && r.loud.noloud == null, 'one track gets its loudness from the reading, the other still has none (' + JSON.stringify(r.loud) + ')');
  ok(/still lack a detail their files don't give \(length, sample rate or loudness\): 1\b/.test(r.text), 'the summary counts it on the "still lack a detail" line (' + flat + ')');
  ok(/Tracks fixed: 1\b/.test(r.text), 'and only the other among the fixed');
  r = await run();
  ok(/still lack a detail[^\n]*: 1\b/.test(r.text) && !/Tracks fixed/.test(r.text), 'the next run reads it again and says so again, with nothing fixed (' + r.text.replace(/\s+/g, ' ').slice(0, 300) + ')');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
