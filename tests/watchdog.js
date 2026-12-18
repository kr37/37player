// The watchdog's minute counts only time on screen with no question open
// (2.9.006; the timing audit's fix 10, finding 2.11 d and "Found since
// (6 Dec)"): a broken version held off screen past its minute isn't refused
// while hidden, and is once it has been on screen for the minute; one that
// asks a question first isn't refused while the question is open, and is a
// minute after it closes; one whose question is never answered is still
// refused after ten minutes on screen in all. Shortened here to 3 s and
// 12 s. Runs its own small server (port 8865), told what to answer.
//   node watchdog.js
const puppeteer = require('puppeteer-core');
const http = require('http'), fs = require('fs'), path = require('path');
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const APP = fs.readFileSync(path.join(__dirname, '..', '37-player.html'), 'utf8');
const SW = fs.readFileSync(path.join(__dirname, '..', 'sw.js'));
const version = (html, v)=> html.replace(/<meta name="app-version" content="[^"]+">/, `<meta name="app-version" content="${v}">`);
const broken = (v, first)=> version(APP, v).replace('(async function init(){', '(async function init(){ ' + (first || '') + ' throw new Error("a broken update");');
const ASK = 'askChoice("A question first", "<p>Asked before anything else.</p>", [{label: "Answer it", value: 1, kind: "primary"}]);';
const GOOD = version(APP, '9.9.001');
let page = GOOD;
const server = http.createServer((req, res)=>{
  const p = req.url.split('?')[0];
  if(p === '/sw.js'){ res.writeHead(200, {'Content-Type': 'text/javascript', 'Cache-Control': 'no-cache'}); return res.end(SW); }
  if(p === '/37-player.html'){ res.writeHead(200, {'Content-Type': 'text/html', 'Cache-Control': 'no-cache'}); return res.end(page); }
  res.writeHead(404); res.end('');
});
(async()=>{
  await new Promise(r=> server.listen(8865, r));
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const p = await b.newPage();
  // A page "off screen" from its first line, while the test says so.
  await p.evaluateOnNewDocument(()=>{
    window.__37watchdogMs = 3000; window.__37watchdogTotalMs = 12000;
    if(sessionStorage.getItem('hide')){ Object.defineProperty(document, 'hidden', {get: ()=> true, configurable: true}); Object.defineProperty(document, 'visibilityState', {get: ()=> 'hidden', configurable: true}); }
  });
  p.on('dialog', d=> d.accept());
  const URL = 'http://localhost:8865/37-player.html';
  await p.goto(URL, {waitUntil: 'load'});
  for(let i = 0; i < 40 && !(await p.evaluate(()=> !!navigator.serviceWorker.controller)); i++){ await sleep(250); if(i === 12) await p.reload({waitUntil: 'load'}); }
  await p.reload({waitUntil: 'load'}); await sleep(1500); // 9.9.001 starts and says "up": the good copy
  const shown = ()=> p.evaluate(()=> (document.querySelector('meta[name="app-version"]') || {}).content || 'nothing').catch(()=> 'loading');
  ok(await shown() === '9.9.001' && await p.evaluate(()=> !!window.__37up), 'version 9.9.001 opens and says it\'s up');
  // A new version on the server: fetched in the background, opened at the next start.
  const next = async (v, html, hide)=>{
    page = html;
    await p.reload({waitUntil: 'load'}).catch(()=>{}); await sleep(1500);
    if(hide) await p.evaluate(()=> sessionStorage.setItem('hide', '1'));
    await p.reload({waitUntil: 'load'}).catch(()=>{});
    return await shown() === v;
  };
  const backBy = async (ms)=>{ const t0 = Date.now(); while(Date.now() - t0 < ms){ if(await shown() === '9.9.001') return (Date.now() - t0) / 1000; await sleep(250); } return null; };

  // 1. Held off screen past its minute: not refused while hidden.
  ok(await next('9.9.002', broken('9.9.002'), true), 'a broken version opens off screen');
  await sleep(7000);
  ok(await shown() === '9.9.002', 'off screen for 7 s, over twice its 3 s: not refused');
  await p.evaluate(()=>{ sessionStorage.removeItem('hide'); Object.defineProperty(document, 'hidden', {get: ()=> false, configurable: true}); Object.defineProperty(document, 'visibilityState', {get: ()=> 'visible', configurable: true}); document.dispatchEvent(new Event('visibilitychange')); });
  let s = await backBy(10000);
  ok(s !== null && s >= 2.4, 'shown, it\'s refused once it has been on screen for its time: back to 9.9.001 after ' + s + ' s');

  // 2. A question first: the minute waits while it's open.
  ok(await next('9.9.004', broken('9.9.004', ASK)), 'a broken version that asks a question first');
  await sleep(7000);
  const q = await p.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') && /A question first/.test(document.querySelector('.modal')?.innerText || ''));
  ok(q && await shown() === '9.9.004', 'its question open for 7 s: not refused');
  await p.evaluate(()=> [...document.querySelectorAll('.modal button')].find(x=> /Answer it/.test(x.textContent))?.click());
  s = await backBy(10000);
  ok(s !== null && s >= 2.4, 'answered, it\'s refused after its time with nothing open: after ' + s + ' s');

  // 3. A question nobody answers: still refused after ten minutes (here 12 s) on screen in all.
  ok(await next('9.9.005', broken('9.9.005', ASK)), 'a broken version whose question is never answered');
  const t0 = Date.now();
  s = await backBy(20000);
  ok(s !== null && (Date.now() - t0) / 1000 >= 9, 'refused all the same, after its time on screen in all: ' + s + ' s');

  // 4. A good version held off screen starts as usual, and is taken.
  ok(await next('9.9.006', version(APP, '9.9.006'), true), 'a working version opens off screen');
  await sleep(4000);
  ok(await shown() === '9.9.006' && await p.evaluate(()=> !!window.__37up), 'and starts, off screen or not');
  await b.close(); server.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
