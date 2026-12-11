// How big a file 37 Player converts by itself in a browser (2.9.048, kr37,
// 11 Dec 2026): up to 1.1 GB on a computer, whatever its length; 500 MB on
// a phone or tablet (a coarse pointer), where iPadOS closes a page that
// uses too much memory.
//   node bigsize.js     (needs only the page server; under a minute)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const URL = 'http://localhost:8861/37-player.html', MB = 1048576;
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const look = p=> p.evaluate((MB)=> ({limit: window.__big.bigConvertBytes() / MB, coarse: matchMedia('(pointer: coarse)').matches,
  at800: window.__big.trackIsBigFile({fileSize: 800 * MB}), at1200: window.__big.trackIsBigFile({fileSize: 1200 * MB}), at400: window.__big.trackIsBigFile({fileSize: 400 * MB})}), MB);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  // A computer.
  let p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; });
  await p.goto(URL, {waitUntil: 'networkidle0'}); await sleep(800);
  let r = await look(p);
  ok(!r.coarse && r.limit === 1100, 'a computer: up to 1.1 GB (' + JSON.stringify(r) + ')');
  ok(!r.at800 && r.at1200, 'an 800 MB file converts by itself there, a 1.2 GB one doesn\'t');
  // A tablet: touch as its only pointer.
  p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1024, height: 768, hasTouch: true, isMobile: true});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; });
  await p.goto(URL, {waitUntil: 'networkidle0'}); await sleep(800);
  r = await look(p);
  ok(r.coarse && r.limit === 500, 'a phone or tablet: still 500 MB (' + JSON.stringify(r) + ')');
  ok(!r.at400 && r.at800, 'a 400 MB file converts by itself there, an 800 MB one doesn\'t');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
