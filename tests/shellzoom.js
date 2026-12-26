// The Size setting in the desktop app (2.4.000, shell 2.4.0): the shell
// zooms the webview and the page isn't magnified (WebKitGTK drew the
// page's transform blurred; kr37's T470, 13 Nov 2026). A shell that
// can't keeps the page's own way, and so does the iPad and iPhone app
// (2.14.011).
//   node shellzoom.js
const puppeteer = require('puppeteer-core'); const fs = require('fs'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const FAKE = fs.readFileSync(__dirname + '/fake-shell.js', 'utf8');
const IPAD_APP_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)'; // the iPad app's own, from report 2026-12-26-133450-4504e2
const start = async (b, zoom, zoomMin, ipad)=>{
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width:1300, height:900});
  if(ipad){ await p.setUserAgent(IPAD_APP_UA); await p.evaluateOnNewDocument(()=>{ Object.defineProperty(Navigator.prototype, 'maxTouchPoints', {get: ()=> 5}); }); }
  p.on('pageerror', e=>console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.accept());
  await p.evaluateOnNewDocument((z, m)=>{ window.__fakeShellZoom = z; window.__fakeShellZoomMin = m; }, zoom, zoomMin || 0);
  await p.evaluateOnNewDocument(FAKE);
  await p.goto('http://localhost:8861/37-player.html', {waitUntil:'networkidle0'}); await sleep(1000);
  for(const x of ['^English$','^Keep them there$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$','^OK$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(500);
  return p;
};
const look = (p)=> p.evaluate(()=> ({css: getComputedStyle(document.documentElement).getPropertyValue('--ui-scale').trim(), zooms: window.__fakeZooms || [], kept: localStorage.getItem('37player.shellZoom'), set: window.__dbg.getRoot().settings.uiScale}));
const size = async (p, s)=>{ await p.evaluate((s)=>{ document.querySelector('[data-scale="' + s + '"]').click(); }, s); await sleep(400); };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  let p = await start(b, true);
  // Four sizes, 0.85 to 1.3 (2.14.003), and a new device on 1 (2.14.004).
  const sizes = await p.evaluate(()=> ({steps: [...document.querySelectorAll('[data-scale]')].map(x=> x.dataset.scale), set: window.__dbg.getRoot().settings.uiScale}));
  ok(sizes.steps.join() === '0.85,1,1.15,1.3' && sizes.set === 1, 'four sizes, 0.85 to 1.3; a new device starts on 1 (' + JSON.stringify(sizes) + ')');
  await p.evaluate(()=>{ window.__dbg.getRoot().settings.uiScale = 1.45; window.__size.apply(); });
  ok(await p.evaluate(()=> window.__dbg.getRoot().settings.uiScale) === 1.3, 'someone on the old largest (1.45) is on 1.3 now');
  await size(p, '1.15');
  let s = await look(p);
  ok(s.set === 1.15 && s.css === '1' && s.zooms[s.zooms.length - 1] === 1.15 && s.kept === '1', 'the shell zooms to the chosen size; the page isn\'t magnified (' + JSON.stringify(s) + ')');
  // The new smallest, in a shell that zooms no smaller than 1 (shells to 2.14.1): the shell at 1, the page does the rest.
  await size(p, '0.85');
  s = await look(p);
  ok(s.set === 0.85 && s.css === '0.85' && s.zooms[s.zooms.length - 1] === 1, 'the smallest in a shell that zooms no smaller than 1: the shell at 1, the page itself at 0.85 (' + JSON.stringify(s) + ')');
  await size(p, '1');
  s = await look(p);
  ok(s.css === '1' && s.zooms[s.zooms.length - 1] === 1, 'and back to the smallest');
  await size(p, '1.3');
  await p.reload({waitUntil:'networkidle0'}); await sleep(1500);
  s = await look(p);
  ok(s.css === '1' && s.zooms.length >= 1 && s.zooms.every(z=> z === 1.3), 'after a restart: zoomed from the start, never magnified (' + JSON.stringify(s) + ')');
  await p.close();
  // A shell that says how small it zooms (2.14.2 on): it does the smallest too, from the start after a restart.
  p = await start(b, true, 0.5);
  await size(p, '0.85');
  s = await look(p);
  ok(s.css === '1' && s.zooms[s.zooms.length - 1] === 0.85 && s.kept === '0.5', 'a shell that zooms smaller does the smallest itself (' + JSON.stringify(s) + ')');
  await p.reload({waitUntil:'networkidle0'}); await sleep(1500);
  s = await look(p);
  ok(s.css === '1' && s.zooms.length >= 1 && s.zooms.every(z=> z === 0.85), 'and after a restart, from the start: sized once, at the device\'s own size (' + JSON.stringify(s) + ')');
  await p.close();
  // The iPad and iPhone app (2.14.011, report 2026-12-26-133450-4504e2): its
  // web view's zoom put dialogs down and to the right, so the page sizes
  // itself there, and puts back to 1 a zoom an earlier page left.
  p = await start(b, true, 0.5, true);
  await size(p, '1.3');
  s = await look(p);
  ok(s.css === '1.3' && s.zooms.length >= 1 && s.zooms.every(z=> z === 1) && !s.kept, 'the iPad app: the page magnifies itself, the web view put back to 1, nothing kept (' + JSON.stringify(s) + ')');
  await size(p, '0.85');
  s = await look(p);
  ok(s.css === '0.85' && s.zooms.every(z=> z === 1), 'and makes itself smaller (' + JSON.stringify(s) + ')');
  await size(p, '1.3');
  await p.evaluate(()=> localStorage.setItem('37player.shellZoom', '0.5')); // as 2.14.010 left it on the iPad
  await p.reload({waitUntil:'networkidle0'}); await sleep(1500);
  s = await look(p);
  ok(s.css === '1.3' && s.zooms.length >= 1 && s.zooms.every(z=> z === 1) && !s.kept, 'after an update from a page that zoomed: the web view only ever set to 1, the page magnified from the start (' + JSON.stringify(s) + ')');
  await p.close();
  // A shell without it (before 2.4.0): the page's own way, as before.
  p = await start(b, false);
  await size(p, '1.3');
  s = await look(p);
  ok(s.css === '1.3' && !s.zooms.length && !s.kept, 'an older shell: the page magnifies itself (' + JSON.stringify(s) + ')');
  await size(p, '0.85');
  s = await look(p);
  ok(s.css === '0.85' && !s.zooms.length, 'and makes itself smaller');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
