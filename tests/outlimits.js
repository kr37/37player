// Requests outside the sync have the sync's limits (2.9.021; the timing
// audit's fix 11, finding 2.12): with every request to the page's server
// for those addresses held unanswered, Check for updates says it couldn't
// check after the small limit; "is Google Drive set up" answers no; the
// converter's VERSION in About is "?"; a download whose body stops is given
// up after the quiet limit. Each says so in the playback log, not the sync
// log. And an ordinary answer still comes through whole.
//   node outlimits.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const http = require('http');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const server = http.createServer((req, res)=>{
  const cors = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'};
  if(req.method === 'OPTIONS'){ res.writeHead(204, cors); return res.end(); }
  if(/^\/token\.php/.test(req.url)) return; // no answer at all
  if(req.url === '/stalls'){ res.writeHead(200, Object.assign({'Content-Type': 'application/octet-stream', 'Content-Length': '100000'}, cors)); res.write(Buffer.alloc(1000, 1)); return; }
  if(req.url === '/whole'){ res.writeHead(200, Object.assign({'Content-Type': 'application/octet-stream'}, cors)); return res.end(Buffer.alloc(5000, 3)); }
  res.writeHead(404, cors); res.end();
});
(async()=>{
  await new Promise(r=> server.listen(8883, '127.0.0.1', r));
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage();
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
  let dialogs = []; p.on('dialog', d=>{ dialogs.push(d.message()); d.dismiss(); });
  await p.evaluateOnNewDocument(()=>{ window.__netSmallMs = 2000; window.__netQuietMs = 2500; window.__p37TokenUrl = 'http://127.0.0.1:8883/token.php'; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(500);
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  // From here, the page's own file asked with a Range (the update check) and
  // the converter's VERSION are held: never answered.
  await p.setRequestInterception(true);
  p.on('request', r=>{
    const u = r.url();
    if((/37-player\.html/.test(u) && r.headers().range) || /ffmpeg\/VERSION/.test(u)) return; // held for ever
    r.continue();
  });
  const plog = ()=> p.evaluate(()=> window.__outl.slog().join('\n'));
  const slog = ()=> p.evaluate(()=> window.__outl.slog().join('\n'));

  // Check for updates
  let t0 = Date.now();
  await p.evaluate(()=>{ window.__checkDone = false; window.__outl.check().then(()=> window.__checkDone = true); });
  let said = false;
  for(let i = 0; i < 60 && !said; i++){ await sleep(200); said = await p.evaluate(()=> /Couldn.t check for updates/.test(document.querySelector('.modal') ? document.querySelector('.modal').textContent : '')); }
  const ms = Date.now() - t0;
  ok(said && ms >= 1800 && ms < 6000, 'Check for updates, its request never answered: "Couldn\'t check" after the small limit (' + ms + ' ms)');
  await p.evaluate(()=> document.querySelectorAll('.modal button').forEach(x=> x.click()));
  ok(/a request was given up \(no answer in 2 s\): http:\/\/localhost:8861\/37-player\.html/.test(await plog()), 'and the background log says so');
  ok(await p.evaluate(()=> window.__dlogs.bg().filter(e=> /a request was given up/.test(e.l)).every(e=> !e.b)), 'untagged: it names nothing in a library, so every shared library may have it (2.9.052; the playback log rather than the sync log before)');

  // Is Google Drive set up? (token.php never answers)
  t0 = Date.now();
  const drive = await p.evaluate(()=> window.__outl.drive());
  ok(drive === false && Date.now() - t0 < 5000, 'token.php never answering: Google Drive counted as not set up, in ' + (Date.now() - t0) + ' ms');

  // About's converter line (ffmpeg/VERSION held)
  t0 = Date.now();
  const line = await p.evaluate(()=> window.__outl.about());
  ok(/\?/.test(line) && Date.now() - t0 < 5000, 'About\'s converter line with its VERSION never answered: "?" in ' + (Date.now() - t0) + ' ms (' + line + ')');

  // A download whose body stops (the converter's own download)
  t0 = Date.now();
  const got = await p.evaluate(()=> window.__outl.progress('http://127.0.0.1:8883/stalls').then(n=> 'got ' + n, e=> 'failed: ' + (e && e.message)));
  ok(/^failed: .*nothing more for 3 s/.test(got) && Date.now() - t0 < 7000, 'a download that stops: given up after the quiet limit (' + got + ', ' + (Date.now() - t0) + ' ms)');
  ok(/a request was given up \(nothing more for 3 s\): http:\/\/127\.0\.0\.1:8883\/stalls/.test(await plog()), 'in the background log');
  const whole = await p.evaluate(()=> window.__outl.progress('http://127.0.0.1:8883/whole'));
  ok(whole === 5000, 'an ordinary download comes through whole (' + whole + ' bytes)');
  ok(!dialogs.length, 'no browser dialogs (' + dialogs.join(' | ') + ')');

  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close(); server.close();
})().catch(e=>{ console.error(e); process.exit(1); });
