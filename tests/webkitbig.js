// Safari's own copy of a big file, 32 MB at a time (2.9.049): a file over
// 256 MB put together from pieces, as a received one is, is copied before
// it's stored (webkitOwnBytes, here with window.__p37WebKit pretending to
// be Safari). Until 2.9.049 every 32 MB read was kept to the end, so a
// 637 MB WAV received on an iPad was in the page all at once and iPadOS
// closed it (reports 2026-12-11-183407-1cb23e, -183556-d8694b).
//  - the copy is made (one copy), and the stored file has every byte right;
//  - what the page holds on to in buffers (what a garbage collection
//    leaves) grows by far less than the file while it's copied and stored:
//    under 150 MB for 400 MB (the old copy held all 400).
//   node webkitbig.js      (needs the app server; about a minute)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const APP = 'http://localhost:8861/37-player.html', MB = 1048576, SIZE_MB = 400;
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--js-flags=--expose-gc']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1200, height: 900});
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; window.__p37WebKit = true; window.__playableCheckMs = 600000; window.__startJobsMs = 600000; });
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(600);
  for(const x of ['^English$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  // The file: 16 MB pieces, each a Blob of its own, with a pattern to check.
  await p.evaluate(async (n, MB)=>{
    const parts = [];
    for(let k = 0; k < n; k++){ const u = new Uint8Array(16 * MB); for(let i = 0; i < u.length; i++) u[i] = (k * 7 + i) & 255; parts.push(new Blob([u])); }
    window.__bigTest = new Blob(parts, {type: 'audio/wav'});
    window.__dmg.countCopies();
  }, SIZE_MB / 16, MB);
  await p.evaluate(()=> window.gc && window.gc()); await sleep(1500); await p.evaluate(()=> window.gc && window.gc()); await sleep(500);
  // What the page's code holds in buffers (ArrayBuffers' memory, which is
  // what the old copy filled), watched while it's stored. A Blob's own bytes
  // aren't counted: Safari keeps them out of the page (in its networking
  // process: 388 MB page, 4.38 GB networking, kr37's Mac, 2.2.010), while
  // Chrome keeps them in the page's process until stored, so the process's
  // size here wouldn't tell the two copies apart.
  const cdp = await p.target().createCDPSession();
  // What survives a garbage collection: what the copy holds on to, which a
  // device short of memory can't get back (the old copy held every 32 MB
  // read to the end; the stream's small reads are garbage, freed at once).
  const held = async ()=>{ await cdp.send('HeapProfiler.collectGarbage'); const h = await cdp.send('Runtime.getHeapUsage'); return h.backingStorageSize || 0; };
  const base = await held(); let peak = base, watching = true, samples = 0;
  const watcher = (async()=>{ while(watching){ try{ peak = Math.max(peak, await held()); samples++; }catch(e){} await sleep(20); } })();
  const t0 = Date.now();
  const put = await p.evaluate(async ()=>{ try{ await window.__dmg.put('bigone', window.__bigTest); return 'stored'; }catch(err){ return 'failed: ' + err.message; } });
  const took = Date.now() - t0;
  watching = false; await watcher;
  const grew = (peak - base) / MB;
  ok(put === 'stored', 'a ' + SIZE_MB + ' MB file put together from pieces is stored (' + put + ', ' + took + ' ms)');
  ok(await p.evaluate(()=> window.__wkCopies) === 1, 'Safari\'s copy of its own was made, once');
  ok(samples > 5 && grew < 150, 'the page\'s buffers it holds on to (what a garbage collection leaves) grew by ' + Math.round(grew) + ' MB at most while it was copied and stored, far less than the file\'s ' + SIZE_MB + ' MB (' + samples + ' looks)');
  const check = await p.evaluate(async (MB)=>{
    const r = await window.__dmg.get('bigone'); if(!r) return 'missing';
    const rd = r.stream().getReader(); let at = 0, bad = -1;
    for(;;){ const {done, value} = await rd.read(); if(done) break;
      for(let i = 0; i < value.length; i++){ const pos = at + i, k = Math.floor(pos / (16 * MB)), j = pos - k * 16 * MB; if(value[i] !== ((k * 7 + j) & 255)){ bad = pos; break; } }
      if(bad >= 0) break; at += value.length; }
    return bad >= 0 ? 'wrong at byte ' + bad : at;
  }, MB);
  ok(check === SIZE_MB * MB, 'the stored file has every byte right (' + check + ')');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
