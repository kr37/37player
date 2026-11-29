// Artwork thumbnails (2.7.035; desktop/PLAN-redraws.md, step 3; report
// 2026-11-29-124746-bae477, the iPad):
// - a picture already loaded goes back in at once when its list is drawn
//   again: no frame with ♪ in its place (Library → Browse, and Playing);
// - in Browse, a picture starts loading before its row is scrolled into
//   view (the column is the observer's root, a column's height ahead);
// - pictures in use are the last to be dropped from the cache.
// A made-up library of 2,800 tracks, 1,200 with a picture, no audio.
//   node thumbs.js     (needs only the page server, ./serve.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const N = 2800, ART = 1200;
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; window.__playableCheckMs = 600000; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await p.evaluate(async(N, ART)=>{
    const r = window.__dbg.getRoot(); const lib = [];
    // Album names that sort in track order, so the first ART tracks listed are the ones with pictures.
    for(let i=0;i<N;i++) lib.push({id:'t'+i, name:'Track '+i, artist:'Artist', album:'Album '+String(Math.floor(i/14)).padStart(4,'0'), trackNo:(i%14)+1, duration:120+(i%400), peaks:[0.15,0.15,0.15], hasArtwork: i<ART, filename:'t'+i+'.mp3', fileSize:4e6+i, sampleRate:44100, channels:2});
    r.library = lib;
    r.tree = [{id:'pl1', kind:'playlist', name:'With pictures', order:0, items: lib.slice(0,40).map((t,k)=>({id:'e'+k, kind:'track', refId:t.id}))}];
    delete r.settings.starterPlaylistId; r.settings.wrapNames = false;
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#c84'; g.fillRect(0,0,64,64);
    const blob = await new Promise(res=> c.toBlob(res, 'image/png'));
    for(let i=0;i<ART;i++) await window.__dbg3.put('artwork', {id:'t'+i, blob});
  }, N, ART);
  // Rows with a picture, in view and just below it, and how many show it.
  const look = ()=> p.evaluate(()=>{
    const c = document.getElementById('libColTracks'), cr = c.getBoundingClientRect();
    const rows = [...c.querySelectorAll('.lib-row:not(.lib-shell)')].filter(r=> r.querySelector('img.thumb, .thumb-placeholder'));
    const at = (r)=> r.getBoundingClientRect();
    const inView = rows.filter(r=>{ const x = at(r); return x.bottom > cr.top && x.top < cr.bottom; });
    const below = rows.filter(r=>{ const x = at(r); return x.top >= cr.bottom && x.top < cr.bottom + cr.height * 0.8; });
    const pics = l=> l.filter(r=> r.querySelector('img.thumb')).length;
    return {inView: inView.length, inViewPics: pics(inView), below: below.length, belowPics: pics(below)};
  });
  await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(1200);
  let v = await look();
  ok(v.inView > 5 && v.inViewPics === v.inView, 'Browse: every row in view shows its picture (' + v.inViewPics + ' of ' + v.inView + ')');
  ok(v.below > 5 && v.belowPics === v.below, 'the rows just below the view have theirs already, before being scrolled to (' + v.belowPics + ' of ' + v.below + ')');
  // A redraw: the pictures are there in the same moment, with no frame between.
  const same = await p.evaluate(()=>{
    const count = ()=>{ const c = document.getElementById('libColTracks'), cr = c.getBoundingClientRect(); return [...c.querySelectorAll('.lib-row img.thumb')].filter(i=>{ const x = i.getBoundingClientRect(); return x.bottom > cr.top && x.top < cr.bottom; }).length; };
    const before = count(); window.__dbg.setMode('library'); return {before, after: count()};
  });
  ok(same.before > 5 && same.after === same.before, 'Browse redrawn: the same ' + same.after + ' pictures, straight away (' + same.before + ' before)');
  // Scrolling into rows that were shells at the draw: their pictures come within a moment.
  await p.evaluate(()=>{ const c = document.getElementById('libColTracks'); c.scrollTop = 12000; });
  await sleep(700); v = await look();
  ok(v.inView > 5 && v.inViewPics === v.inView, 'scrolled down: every row in view shows its picture (' + v.inViewPics + ' of ' + v.inView + ')');
  // Pictures in use are the last to go: scroll far and back, then a redraw at the first place.
  await p.evaluate(()=>{ const c = document.getElementById('libColTracks'); c.scrollTop = 0; }); await sleep(500);
  const first = await p.evaluate(()=>{ const c = document.getElementById('libColTracks'); return [...c.querySelectorAll('.lib-row')].slice(0, 8).map(r=> r.dataset.id); });
  for(const top of [4000, 8000, 12000, 16000, 20000]){ await p.evaluate((top)=>{ document.getElementById('libColTracks').scrollTop = top; }, top); await sleep(350); }
  await p.evaluate(()=>{ document.getElementById('libColTracks').scrollTop = 0; }); await sleep(50);
  const back = await p.evaluate((ids)=>{ window.__dbg.setMode('library'); const c = document.getElementById('libColTracks'); return ids.filter(id=> c.querySelector('.lib-row[data-id="'+id+'"] img.thumb')).length; }, first);
  ok(back === first.length, 'back at the top after scrolling through about 1,400 pictures: redrawn, the first rows\' pictures straight away (' + back + ' of ' + first.length + ')');
  // Playing
  await p.evaluate(()=> window.__dbg.setMode('playing')); await sleep(300);
  await p.evaluate(()=>{ const r = [...document.querySelectorAll('#rail .playlist-row')].find(x=> /With pictures/.test(x.textContent)); if(r) r.click(); }); await sleep(900);
  const pl = await p.evaluate(()=>{
    const count = ()=> document.querySelectorAll('#playingTrackList img.thumb').length;
    const before = count(); window.__dbg.render(); return {before, after: count()};
  });
  ok(pl.before > 5 && pl.after === pl.before, 'Playing redrawn: the same ' + pl.after + ' pictures, straight away (' + pl.before + ' before)');
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
