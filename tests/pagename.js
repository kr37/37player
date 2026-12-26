// The page's name at the site: pujaplayer.html (2.14.007; kr37, 26 Dec 2026).
// The same file is still served as 37-player.html. Here the site's own name
// is pretended for real (Chrome is told pujaplayer.com is this computer),
// with a small server of its own (port 8864) that serves the page under both
// names, at /offering, and sw.js. Checked: at the site the page names itself
// pujaplayer.html (an offering's link, the address to carry on from, the
// manifest it asks for), anywhere else 37-player.html as before; and each
// name's service worker takes a new version, whichever looked first (one
// state between the two left the second on its old copy).
//   node pagename.js
const puppeteer = require('puppeteer-core');
const http = require('http'), fs = require('fs'), path = require('path');
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
require('child_process').execFileSync('python3', [path.join(__dirname, 'make-debug-copy.py')]); // the copy with the tests' hooks
const APP = fs.readFileSync(path.join(__dirname, 'www', '37-player.html'), 'utf8');
const SW = fs.readFileSync(path.join(__dirname, '..', 'sw.js'));
const version = (html, v)=> html.replace(/<meta name="app-version" content="[^"]+">/, `<meta name="app-version" content="${v}">`);
const A = version(APP, '9.9.001'), C = version(APP, '9.9.003');
let page = A;
const PORT = 8864, SITE = 'http://pujaplayer.com:' + PORT, ELSEWHERE = 'http://localhost:' + PORT;
const server = http.createServer((req, res)=>{
  const p = req.url.split('?')[0];
  if(p === '/sw.js'){ res.writeHead(200, {'Content-Type': 'text/javascript', 'Cache-Control': 'no-cache'}); return res.end(SW); }
  if(p === '/37-player.html' || p === '/pujaplayer.html' || p === '/offering'){ res.writeHead(200, {'Content-Type': 'text/html', 'Cache-Control': 'no-cache'}); return res.end(page); }
  res.writeHead(404); res.end('');
});
(async()=>{
  await new Promise(r=> server.listen(PORT, r));
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--host-resolver-rules=MAP pujaplayer.com 127.0.0.1', '--unsafely-treat-insecure-origin-as-secure=' + SITE]});
  const p = await b.newPage();
  await p.evaluateOnNewDocument(()=>{ window.__37watchdogMs = 4000; window.__noAutoConverter = true; });
  p.on('dialog', d=> d.accept());
  const shown = ()=> p.evaluate(()=> (document.querySelector('meta[name="app-version"]') || {}).content || 'nothing');
  const looked = async ()=>{ for(let i = 0; i < 40 && !(await p.evaluate(()=> !!navigator.serviceWorker.controller)); i++){ await sleep(250); if(i === 12) await p.reload({waitUntil: 'load'}); } return p.evaluate(()=> !!navigator.serviceWorker.controller); };
  const here = ()=> p.evaluate(async()=>({path: location.pathname, scope: ((await navigator.serviceWorker.getRegistration()) || {}).scope || '', manifest: document.querySelector('link[rel="manifest"]').href, carryOn: window.__pageName.carryOn(), update: window.__pageName.update, token: (()=>{ try{ return sessionStorage.getItem('37player.offeringLink'); }catch(e){ return null; } })()}));

  // ---- At the site, as pujaplayer.html
  await p.goto(SITE + '/pujaplayer.html', {waitUntil: 'load'});
  ok(await looked(), 'pujaplayer.html at the site: a service worker looks after it');
  await p.reload({waitUntil: 'load'}); await sleep(1500);
  let h = await here();
  ok(h.scope === SITE + '/pujaplayer.html', 'its worker is that page\'s alone (' + h.scope + ')');
  ok(h.manifest === SITE + '/manifest.php?app=pujaplayer.html', 'its manifest is manifest.php, told the name (' + h.manifest + ')');
  ok(h.carryOn === SITE + '/pujaplayer.html#try' && h.update === 'https://pujaplayer.com/pujaplayer.html', 'the address to carry on from, and the update address (' + h.carryOn + ' | ' + h.update + ')');
  await p.goto(SITE + '/pujaplayer.html?lang=it&sk=g&sf=1AbC_d-9', {waitUntil: 'load'}); await sleep(600);
  h = await here();
  ok(h.manifest === SITE + '/manifest.php?lang=it&sk=g&sf=1AbC_d-9&app=pujaplayer.html', 'with choices carried, both (' + h.manifest + ')');

  // ---- An offering's link: the address becomes the page's own
  await p.goto(SITE + '/offering#g.1AbC_def-123', {waitUntil: 'load'}); await sleep(800);
  h = await here();
  ok(h.path === '/pujaplayer.html' && h.token === 'g.1AbC_def-123', 'at the site an offering\'s link becomes pujaplayer.html, the offering kept (' + h.path + ', ' + h.token + ')');
  await p.evaluate(()=>{ try{ sessionStorage.clear(); }catch(e){} });

  // ---- The old name at the site still opens, with a worker of its own
  await p.goto(SITE + '/37-player.html', {waitUntil: 'load'});
  ok(await looked(), '37-player.html at the site still opens, with its own worker');
  await p.reload({waitUntil: 'load'}); await sleep(1500);
  h = await here();
  ok(h.scope === SITE + '/37-player.html' && h.manifest === SITE + '/manifest.webmanifest', 'as before: its own worker, the manifest file (' + h.scope + ' | ' + h.manifest + ')');
  ok(await shown() === '9.9.001' && await p.evaluate(()=> !!window.__37up), 'version 9.9.001 is up under both names');

  // ---- A new version reaches both names
  page = C;
  await p.reload({waitUntil: 'load'}); await sleep(2500); // the saved copy at once; the server's meanwhile
  await p.reload({waitUntil: 'load'}); await sleep(1500);
  ok(await shown() === '9.9.003', '37-player.html: the new version at the next refresh (' + await shown() + ')');
  await p.goto(SITE + '/pujaplayer.html', {waitUntil: 'load'}); await sleep(2500);
  const first = await shown();
  await p.reload({waitUntil: 'load'}); await sleep(1500);
  ok(await shown() === '9.9.003', 'pujaplayer.html, looked at second: the new version too (' + first + ', then ' + await shown() + ')');

  // ---- Anywhere else, the page's name is 37-player.html as before
  const q = await b.newPage();
  await q.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; });
  q.on('dialog', d=> d.accept());
  await q.goto(ELSEWHERE + '/offering#g.1AbC_def-123', {waitUntil: 'load'}); await sleep(800);
  const e = await q.evaluate(()=>({path: location.pathname, name: window.__pageName.here}));
  ok(e.path === '/37-player.html' && e.name === '37-player.html', 'on another server an offering\'s link becomes 37-player.html (' + e.path + ')');
  await b.close();
  await new Promise(r=> server.close(r)); server.closeAllConnections && server.closeAllConnections();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
