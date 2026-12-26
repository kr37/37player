// "Loading library…" in the middle of the screen while a start is slow
// (2.14.009; kr37, 22 Dec 2026). Set by a small script before anything is
// drawn, on a device that has used PujaPlayer, in its language; shown by the
// style sheet from 1.2 s, so an ordinary start never shows it; gone when the
// screen is drawn; hidden while a dialog is open; not on a first run, nor in
// a window standing aside for another.
//   node startnote.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const APP = 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const ctx = await b.createBrowserContext();
  const open = async ()=>{
    const p = await ctx.newPage(); await p.setViewport({width: 1200, height: 800});
    p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
    // What the page said before its own script ran on (at DOMContentLoaded, the start still under way).
    await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; document.addEventListener('DOMContentLoaded', ()=>{ const cs = getComputedStyle(document.documentElement, '::after'); window.__atStart = {said: document.documentElement.dataset.starting || null, content: cs.content, delay: cs.animationDelay, opacity: cs.opacity, events: cs.pointerEvents}; }); });
    await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(900);
    return p;
  };
  const now = (p)=> p.evaluate(()=>({at: window.__atStart, said: document.documentElement.dataset.starting || null, up: !!window.__37up}));
  // ---- A first run: the welcome, no note
  let p = await open();
  let s = await now(p);
  ok(s.at && s.at.said === null && s.at.content === 'none', 'a first run: nothing said (' + JSON.stringify(s.at) + ')');
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await sleep(300);
  // ---- A later start
  await p.reload({waitUntil: 'networkidle0'}); await sleep(900);
  s = await now(p);
  ok(s.at.said === 'Loading library…' && /Loading library…/.test(s.at.content), 'a later start: "Loading library…" is set before the page\'s own script has drawn anything (' + s.at.content + ')');
  ok(s.at.delay === '1.2s' && s.at.opacity === '0' && s.at.events === 'none', 'unseen for the first 1.2 s, and never in the way of a press (' + [s.at.delay, s.at.opacity, s.at.events].join(', ') + ')');
  ok(s.up && s.said === null, 'gone once the screen is drawn');
  // Left standing (a slow start, pretended): seen after 1.2 s, in the middle; a dialog hides it.
  await p.evaluate(()=>{ document.documentElement.dataset.starting = 'Loading library…'; });
  await sleep(1800);
  let v = await p.evaluate(()=>{ const cs = getComputedStyle(document.documentElement, '::after'); return {opacity: cs.opacity, display: cs.display, top: parseFloat(cs.top), h: innerHeight, align: cs.textAlign}; });
  ok(v.opacity === '1' && v.display !== 'none' && v.align === 'center' && v.top > v.h * 0.3 && v.top < v.h * 0.6, 'a slow start: it shows after 1.2 s, in the middle of the screen (' + JSON.stringify(v) + ')');
  await p.evaluate(()=>{ document.getElementById('modalBackdrop').classList.add('show'); }); await sleep(200); // as openModal does
  v = await p.evaluate(()=>({open: document.getElementById('modalBackdrop').classList.contains('show'), display: getComputedStyle(document.documentElement, '::after').display}));
  ok(v.open && v.display === 'none', 'a dialog open meanwhile hides it (' + JSON.stringify(v) + ')');
  await p.evaluate(()=>{ delete document.documentElement.dataset.starting; document.getElementById('modalBackdrop').classList.remove('show'); });
  // ---- In the device's language
  for(const [lang, words] of [['it', 'Caricamento della libreria…'], ['zh', '正在载入曲库…'], ['el', 'Φόρτωση βιβλιοθήκης…'], ['xx', 'Loading library…']]){
    await p.evaluate((lang)=>{ const d = JSON.parse(localStorage.getItem('37player.device') || '{}'); d.language = lang; localStorage.setItem('37player.device', JSON.stringify(d)); }, lang);
    await p.reload({waitUntil: 'networkidle0'}); await sleep(700);
    s = await now(p);
    ok(s.at.said === words && s.said === null, lang + ': ' + s.at.said);
  }
  await p.evaluate(()=>{ const d = JSON.parse(localStorage.getItem('37player.device') || '{}'); d.language = 'en'; localStorage.setItem('37player.device', JSON.stringify(d)); });
  // ---- A second window stands aside: not loading
  const q = await open();
  const aside = await q.evaluate(()=>({page: !!document.getElementById('oneWindowPage'), said: document.documentElement.dataset.starting || null}));
  ok(aside.page && aside.said === null, 'a window standing aside for another doesn\'t say it (' + JSON.stringify(aside) + ')');
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
