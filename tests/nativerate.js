// A file's own sample rate, from its header (2.9.041). A WebM had none
// (kr37's M6, 10 Dec 2026: Check library read the same WebM again at every
// run and called it fixed). In the desktop app, and for a recording too long
// to decode whole, a reading goes a piece at a time and takes the rate from
// the header only.
// - the header reader gives WebM with Opus 48 kHz, WebM with Vorbis 44.1 kHz,
//   plain AAC 22.05 kHz mono;
// - through the stand-in shell (pieces first), Check library gives three
//   tracks without a rate their files' rates, and they're counted as fixed,
//   with no "still lack a detail" line (a track read again that still has
//   no rate, length or loudness goes on that line, not among the fixed).
// - while Check library runs, the status bar starts with its stage, "3 of 10 – "
//   (2.9.042).
//   node nativerate.js     (www/rate/ from make-fixtures.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const SHELL = fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const FILES = [['opus', 'rate/opus.webm', 48000], ['vorbis', 'rate/vorbis.webm', 44100], ['aac', 'rate/mono.aac', 22050]];
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
  await p.evaluateOnNewDocument((shell)=>{ window.__noAutoConverter = true; window.__fakeShellNoPlace = true; (0, eval)(shell); }, SHELL);
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'domcontentloaded'}); await sleep(1500);
  await clickText(p, '.modal button', '^Use this place$'); await sleep(1500);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());

  const direct = await p.evaluate(async(FILES)=>{
    const out = {};
    for(const [id, url] of FILES) out[id] = await window.__nativeRate(await (await fetch(url)).blob());
    return out;
  }, FILES);
  ok(direct.opus && direct.opus.sampleRate === 48000 && direct.opus.channels === 2, 'WebM with Opus: 48 kHz, stereo (' + JSON.stringify(direct.opus) + ')');
  ok(direct.vorbis && direct.vorbis.sampleRate === 44100 && direct.vorbis.channels === 2, 'WebM with Vorbis: 44.1 kHz, stereo (' + JSON.stringify(direct.vorbis) + ')');
  ok(direct.aac && direct.aac.sampleRate === 22050 && direct.aac.channels === 1, 'plain AAC: 22.05 kHz, mono (' + JSON.stringify(direct.aac) + ')');

  await p.evaluate(async(FILES)=>{
    const R = window.__dbg.getRoot(); R.tree = []; R.library = []; delete R.settings.starterPlaylistId;
    for(const [id, url, rate] of FILES){
      const blob = await (await fetch(url)).blob();
      await window.__dbg3.put('audio', {id, blob: new File([blob], url.split('/').pop(), {type: blob.type})});
      R.library.push({id, name: id, filename: url.split('/').pop(), fileType: url.split('.').pop(), fileSize: blob.size, duration: 6, peaks: new Array(720).fill(0.5), loudness: {i: -20}, addedAt: Date.now()});
    }
    await window.__dbg.saveState();
  }, FILES);
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await sleep(300);
  // What the status bar says while it runs (2.9.042: which of the 8 stages; 9 from 2.9.057, 10 from 2.12.019).
  await p.evaluate(()=>{ window.__said = new Set(); new MutationObserver(()=>{ const m = document.body.innerText.match(/(\d+) of 10 – Checking the library/g); if(m) m.forEach(x=> window.__said.add(x.split(' ')[0])); }).observe(document.body, {subtree: true, childList: true, characterData: true}); });
  await p.evaluate(()=> window.__check.run());
  for(let k = 0; k < 80; k++){ if(await p.$('.modal h3')) break; await sleep(250); }
  const said = await p.evaluate(()=> [...window.__said].sort().join(','));
  // Three stages seen at least, 8 among them: which are quick enough to
  // miss depends on the browser (Firefox missed 2, 18 Dec 2026).
  ok(said.split(',').filter(Boolean).length >= 3 && said.split(',').includes('8'), 'the status bar says which of the 10 stages is under way (seen: ' + said + ')');
  const after = await p.evaluate(()=> ({rates: Object.fromEntries(window.__dbg.getRoot().library.map(t=> [t.id, t.sampleRate || null])), text: document.querySelector('.modal') ? document.querySelector('.modal').innerText : ''}));
  ok(after.rates.opus === 48000 && after.rates.vorbis === 44100 && after.rates.aac === 22050, 'Check library, reading in pieces, gives them their files\' rates (' + JSON.stringify(after.rates) + ')');
  ok(/Tracks fixed: 3\b/.test(after.text) && !/still lack a detail/.test(after.text), 'all three counted as fixed, and no "still lack a detail" line (' + after.text.replace(/\s+/g, ' ').slice(0, 300) + ')');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
