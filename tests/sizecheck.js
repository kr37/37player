// The checks that look at every track don't read every recording (2.5.039).
// In the desktop app, loading a stored recording of 32 MB or less reads it
// whole, so the size check at each start and the missing-audio check in
// Library cleanup put the whole library through the page. Now they ask the
// size from the disk, and read one byte to see a file is readable. Since
// 2.8.013 the size check is no longer at the start, only in Check library
// (desktop/AUDIT-timing.md, 2.11 e). Through the stand-in shell:
// - a start leaves the recorded sizes alone; Check library gives four
//   tracks with wrong recorded sizes their files' sizes, and reads their
//   sample rates from the start of each file only (2.9.040);
// - the missing-audio check finds the one whose file is gone, reading next
//   to nothing.
//   node sizecheck.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
const SHELL = fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
  await p.evaluateOnNewDocument((shell)=>{ window.__noAutoConverter = true; window.__fakeShellNoPlace = true; (0, eval)(shell); }, SHELL);
  await p.goto(APP, {waitUntil: 'domcontentloaded'}); await sleep(1500);
  await clickText(p, '.modal button', '^Use this place$'); await sleep(1500);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  const MB = 1048576;
  await p.evaluate(async(MB)=>{
    const D = window.__disk, R = window.__dbg.getRoot(); R.tree = []; R.library = []; delete R.settings.starterPlaylistId;
    for(let i = 0; i < 4; i++){
      const bytes = new Uint8Array(MB + i); bytes.set([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, 0]); // "ID3": an MP3 as far as anyone looks
      R.library.push({id: 'sz' + i, name: 'Size ' + i, filename: 's' + i + '.mp3', fileSize: 5, duration: 60, peaks: new Array(100).fill(0.3), loudness: {i: -20}, sampleRate: 44100, fileType: 'mp3', addedAt: Date.now()}); // (measured, with a rate and a kind: since 2.9.039 the background scans also run on Playing and would read a track with no loudness, and Check library reads one with no rate or kind whole)
      await D.idbPut('audio', {id: 'sz' + i, blob: new File([bytes], 's' + i + '.mp3', {type: 'audio/mpeg'})});
    }
    await window.__dbg.saveState();
  }, MB);
  // Its next start: no size check (until 2.8.013 it ran 8 s in).
  await p.reload({waitUntil: 'domcontentloaded'}); await sleep(3000);
  await p.evaluate(()=>{ window.__fakeShellReadBytes = 0; });
  await sleep(9000);
  const r = await p.evaluate(()=> ({sizes: window.__dbg.getRoot().library.map(t=> t.fileSize), read: window.__fakeShellReadBytes}));
  ok(JSON.stringify(r.sizes) === JSON.stringify([5, 5, 5, 5]), 'a start leaves the recorded sizes alone (' + r.sizes.join(', ') + ')');
  ok(r.read < 200000, 'and reads no recordings (' + r.read + ' bytes read; they hold ' + (4 * MB) + ')');
  // Check library: each track gets its file's size.
  await p.evaluate(()=>{ window.__fakeShellReadBytes = 0; });
  await p.evaluate(()=> window.__check.run()); await sleep(500);
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  const c = await p.evaluate(()=> ({sizes: window.__dbg.getRoot().library.map(t=> t.fileSize), rated: window.__dbg.getRoot().library.filter(t=> t.nativeRateChecked).length, read: window.__fakeShellReadBytes}));
  ok(JSON.stringify(c.sizes) === JSON.stringify([MB, MB + 1, MB + 2, MB + 3]), 'Check library gives each track its file\'s size (' + c.sizes.join(', ') + ')');
  // Its damage check (step 2) reads each file whole; the sample rates
  // (step 8) only the start of each, about 64 KB, not another 4 MB.
  ok(c.rated === 4 && c.read < 4 * MB + 600000, 'and reads their sample rates from the start of each file, not the whole of it (2.9.040; ' + c.read + ' bytes read, the damage check\'s ' + (4 * MB + 10) + ' among them)');
  // One file gone; the missing-audio check in Library cleanup.
  const gone = await p.evaluate(async()=>{
    const raw = await window.__disk.libStore().readRaw('audio', 'sz2'), ph = raw.blob;
    const D = window.__disk, own = D.libStore();
    if(ph.$path){ const at = await own.pathDir(ph.$path, false); await at.dir.removeEntry(at.name); } else await (await own.sub('audio')).removeEntry(ph.$blob);
    window.__fakeShellReadBytes = 0;
    const missing = await window.__disk.tracksWithMissingAudio();
    return {ids: missing.map(t=> t.id), read: window.__fakeShellReadBytes};
  });
  ok(gone.ids.join(',') === 'sz2' && gone.read < 200000, 'the missing-audio check finds the one whose file is gone, reading next to nothing (' + gone.ids.join(',') + '; ' + gone.read + ' bytes read)');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
