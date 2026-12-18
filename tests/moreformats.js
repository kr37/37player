// The formats added in 2.10.007 (kr37, 17 Dec 2026: "37 Player would read any
// file that ffmpeg can make playable", picked by extension): RF64, MLP,
// TrueHD, an .m4r ringtone and GSM each come in, and each ends up a track
// that plays here, converted where this browser can't play it.
//   node moreformats.js     (servers from serve.sh; www/ffmpeg/ and www/conv/ from make-fixtures.sh)
const puppeteer = require('puppeteer-core');
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const NAMES = ['more.rf64', 'more.mlp', 'more.thd', 'more.m4r', 'more.gsm'];
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox','--autoplay-policy=no-user-gesture-required'], protocolTimeout: 120000});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width:1300,height:900});
  p.on('pageerror', e=>console.log('PAGE ERROR:', e.message));
  p.on('dialog', d=>{ console.log('ALERT:', d.message()); d.dismiss(); });
  await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = [{id:'pl1', kind:'playlist', name:'Powa', items:[]}]; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  await p.evaluate(async(names)=>{
    const files = [];
    for(const n of names){ const blob = await (await fetch('/conv/' + n)).blob(); files.push(new File([blob], n)); }
    await window.__conv.importFiles(files, window.__dbg.getRoot().tree[0], null, true);
  }, NAMES);
  // Converted without asking (a file this browser can't play); then the question about keeping originals.
  let lib = [];
  for(let k = 0; k < 480; k++){
    await sleep(250);
    const m = await p.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') ? (document.querySelector('.modal')?.innerText || '') : '');
    if(/Keep the originals/.test(m)) await clickText(p, '.modal button', '^Discard$');
    else if(m) await p.evaluate(()=> document.querySelector('.modal [data-close], .modal .btn.primary')?.click());
    lib = await p.evaluate(()=> window.__dbg.getRoot().library.map(t=>({file: t.filename, d: t.duration || 0, nc: t.needsConvert || ''})));
    const st = await p.evaluate(()=> window.__conv.state());
    if(lib.length === NAMES.length && lib.every(t=> t.d > 2 && !t.nc) && !st.running && !st.queue.length) break;
  }
  console.log('library:', JSON.stringify(lib));
  ok(lib.length === NAMES.length, 'five tracks: each taken in by its extension');
  ok(lib.every(t=> t.d > 2 && !t.nc), 'each a track that plays here, converted where it had to be');
  ok(lib.filter(t=> t.file === 'more.mp3').length === 4 && lib.some(t=> t.file === 'more.m4a'), 'RF64, MLP, TrueHD and GSM converted; the ringtone, AAC already, as an .m4a');
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close();
})().catch(e=>{ console.log('ERR', e); process.exit(1); });
