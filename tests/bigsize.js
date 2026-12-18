// What a browser converts by itself (2.9.050, kr37, 11 Dec 2026: "I'd go
// with 4 hours all around"): a recording up to 4 hours long, on a computer
// and on a phone or tablet alike, whatever the file's size, since the
// converter reads its input in place and holds only the converted file. A
// recording whose length isn't known yet goes by size (over 2 GB). Library
// cleanup's note says the hours.
//   node bigsize.js     (needs only the page server; under a minute)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const URL = 'http://localhost:8861/37-player.html', MB = 1048576, H = 3600;
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const look = p=> p.evaluate((MB, H)=>{ const big = (d, mb)=> window.__big.trackIsBigFile({duration: d, fileSize: mb * MB});
  return {byLength: window.__big.byLength(), hours: window.__big.bigConvertSeconds() / H, coarse: matchMedia('(pointer: coarse)').matches,
    wav4h15: big(4.25 * H, 1350), wav3h59: big(3.98 * H, 2500), mp3_5h: big(5 * H, 430), wav2h: big(2 * H, 637),
    unknown3g: big(0, 3000), unknown1g: big(0, 1000)}; }, MB, H);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  for(const [label, vp] of [['a computer', {width: 1300, height: 900}], ['a tablet (touch only)', {width: 1024, height: 768, hasTouch: true, isMobile: true}]]){
    const p = await (await b.createBrowserContext()).newPage(); await p.setViewport(vp);
    p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
    await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; });
    await p.goto(URL, {waitUntil: 'networkidle0'}); await sleep(800);
    const r = await look(p);
    ok(r.byLength && r.hours === 4, label + ': goes by length, up to 4 hours (' + JSON.stringify(r) + ')');
    ok(r.wav4h15 && r.mp3_5h, label + ': a 4¼-hour WAV (1.35 GB) and a 5-hour MP3 (430 MB) are only converted when asked');
    ok(!r.wav3h59 && !r.wav2h, label + ': a 3¾-hour WAV of 2.5 GB and the 2-hour 637 MB WAV convert by themselves');
    ok(r.unknown3g && !r.unknown1g, label + ': a length not known yet goes by size: 3 GB asked, 1 GB by itself');
    if(label === 'a computer'){
      // Asked for: the warning by length, naming the recording's length.
      await p.evaluate((MB)=>{ window.__dbg.getRoot().library.push({id: 'long5', name: 'Long talk', filename: 'long.wav', fileSize: 1700 * MB, duration: 5 * 3600, needsConvert: true, peaks: [0.5, 0.5]}); window.__big.convertTracks(['long5']); }, MB);
      let m = '';
      for(let i = 0; i < 20 && !m; i++){ await sleep(200); m = await p.evaluate(()=> document.querySelector('.modal-backdrop.show .modal')?.innerText || ''); }
      ok(/This recording is long/.test(m) && /Long talk \(5:00:00\)/.test(m) && /up to 5:00:00 here/.test(m) && /just open it again/.test(m) && /Convert it anyway/.test(m), 'asked for: the warning goes by length and names it (' + m.replace(/\n+/g, ' | ').slice(0, 220) + ')');
      await p.evaluate(()=> [...document.querySelectorAll('.modal button')].find(b=> /^Cancel$/.test(b.textContent.trim()))?.click());
    }
  }
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
