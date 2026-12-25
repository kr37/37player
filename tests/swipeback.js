// Leaving the page, and coming back (2.9.016). kr62's "crashes" in Chrome
// on her MacBook Pro (8 Dec) each landed on Chrome's home page: a sideways
// two-finger swipe on a trackpad is the browser's Back, and it took her out
// of 37 Player. The page now has overscroll-behavior-x: none (on html and
// body), which stops that swipe in Chrome; a headless browser has no
// trackpad, so the test checks the style is there. The playback log now
// says when the page is left (saved at once, since the page is going) and
// when a start came by Back or Forward, or the page came back from the
// browser's back/forward cache.
const puppeteer = require('puppeteer-core');
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const URL = 'http://localhost:8861/37-player.html';
const log = p=> p.evaluate(()=> JSON.parse(localStorage.getItem('37player.playLog') || '[]').map(e=> e.l || e));
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  await b.defaultBrowserContext().overridePermissions('http://localhost:8861', ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
  const p = await b.newPage(); await p.setViewport({width:1300,height:900});
  p.on('pageerror', e=>console.log('PAGE ERROR:', e.message));
  await p.goto(URL,{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$','^OK$','^Close$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(800);
  for(const x of ['^English$','^Skip for now$','^Finish$','^OK$','^Close$']){ await clickText(p,'.modal button',x); await sleep(300); }

  // The swipe: the style that stops it
  const st = await p.evaluate(()=> [getComputedStyle(document.documentElement).overscrollBehaviorX, getComputedStyle(document.body).overscrollBehaviorX]);
  ok(st[0] === 'none' && st[1] === 'none', 'html and body have overscroll-behavior-x: none (' + st.join(', ') + ')');
  // …in Edit Playlists too, where kr62 was
  await clickText(p, '.tab, button', '^Edit Playlists$'); await sleep(500);
  ok(await p.evaluate(()=>{ const e = document.querySelector('.editor-screen'); return !!(e && e.offsetParent !== null); }), 'Edit Playlists open');
  ok(await p.evaluate(()=> getComputedStyle(document.documentElement).overscrollBehaviorX) === 'none', 'still none with Edit Playlists open');

  // Leaving: the line is saved at once (no 0.3 s wait the page wouldn't get)
  const before = (await log(p)).length;
  await p.goto('http://localhost:8861/', {waitUntil:'load'}); await sleep(300);
  await p.goBack({waitUntil:'load'}); await sleep(1500);
  const lines = await log(p);
  const fresh = lines.slice(Math.max(0, before - 2));
  if(process.env.SHOW) console.log(fresh.join('\n'));
  const left = fresh.findIndex(l=> /the page was left: closed, reloaded, or the browser went to another page/.test(l));
  ok(left >= 0, 'leaving the page wrote "the page was left"');
  const cached = left >= 0 && /kept to come back to/.test(fresh[left]);
  if(cached){
    console.log('  (the browser kept the page in its back/forward cache)');
    ok(fresh.slice(left).some(l=> /the page came back as it was, by the browser's Back or Forward/.test(l)), 'coming back from the cache says so');
  }else{
    const opened = fresh.findIndex((l, i)=> i > left && /— PujaPlayer opened \(/.test(l));
    ok(opened > left, 'then a new start');
    ok(fresh.slice(opened).some(l=> /this start came by the browser's Back or Forward/.test(l)), 'which says it came by Back or Forward');
    ok(!fresh.slice(opened).some(l=> /a reload of the window/.test(l)), 'and not that it was a reload');
  }

  // A reload is still a reload, and leaves its line first
  const n2 = (await log(p)).length;
  await p.reload({waitUntil:'networkidle0'}); await sleep(1500);
  const after = (await log(p)).slice(n2);
  ok(after.some(l=> /the page was left/.test(l)) && after.some(l=> /this start was a reload of the window/.test(l)), 'a reload: "the page was left", then "a reload of the window"');
  ok(!after.some(l=> /by the browser's Back or Forward/.test(l)), 'and no Back or Forward line');

  // The guide at the top of an exported log names the new lines
  for(const x of ['^OK$','^Close$']){ await clickText(p,'.modal button',x); await sleep(200); }
  await p.evaluate(()=>{ window.__dbg4.settings(); window.__dbg4.section('playback'); }); await sleep(500);
  await p.evaluate(()=>{ const d = document.getElementById('playLog').closest('details'); if(d) d.open = true; /* always shown since 2.9.077 */ });
  await p.click('[data-log="play"] [data-log-act="copy"]'); await sleep(600);
  const guide = (await p.evaluate(()=> navigator.clipboard.readText())).split('----')[0];
  ok(/the page was left/.test(guide) && /Back or Forward/.test(guide), "the log's guide has the new lines");

  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})().catch(e=>{ console.log('ERROR', e); console.log('1 FAILED'); process.exit(1); });
