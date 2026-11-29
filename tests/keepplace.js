// A redraw keeps the list's place (2.7.037; report 2026-11-29-142811-194dc0,
// the iPad: Browse "jumps a bit as tracks arrive from the shared library").
// A track that can't be played here, or isn't here yet, has its note on a
// second line; when that changes for rows above the view, the redraw used to
// put back the scroll distance, so what was in view moved. Now the first row
// in view stays where it was.
// - Library → Browse, 2,800 tracks, the first 400 with a note: scrolled
//   down, the notes go, a redraw: the same first row, in the same place;
// - and at the top, the list stays at the top;
// - Playing, a 200-item playlist, the first 60 with a note: the same.
//   node keepplace.js     (needs only the page server, ./serve.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const N = 2800;
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; window.__playableCheckMs = 600000; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await p.evaluate((N)=>{
    const r = window.__dbg.getRoot(); const lib = [];
    for(let i=0;i<N;i++) lib.push({id:'t'+i, name:'Track '+i, artist:'Artist', album:'Album '+String(Math.floor(i/14)).padStart(4,'0'), trackNo:(i%14)+1, duration:120+(i%400), peaks:[0.15,0.15,0.15], filename:'t'+i+'.mp3', fileSize:4e6+i, sampleRate:44100, channels:2, needsConvert: i < 400 ? '?' : undefined});
    r.library = lib;
    r.tree = [{id:'pl1', kind:'playlist', name:'Long', order:0, items: lib.slice(0,200).map((t,k)=>({id:'e'+k, kind:'track', refId:t.id}))}];
    delete r.settings.starterPlaylistId; r.settings.wrapNames = false;
  }, N);
  // The first row in view of a list, and how far its top is below the list's top.
  const first = (scrollSel, rowSel)=> p.evaluate((scrollSel, rowSel)=>{
    const sc = document.querySelector(scrollSel), top = sc.getBoundingClientRect().top;
    const r = [...sc.querySelectorAll(rowSel)].find(x=> x.getBoundingClientRect().bottom > top);
    return {id: r.dataset.id, off: Math.round((r.getBoundingClientRect().top - top) * 10) / 10, scrollTop: sc.scrollTop};
  }, scrollSel, rowSel);
  const clearNotes = (n)=> p.evaluate((n)=>{ window.__dbg.getRoot().library.slice(0, n).forEach(t=>{ delete t.needsConvert; }); }, n);
  // --- Browse
  await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(600);
  await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(300); // the second draw: heights known, the rows above are shells
  await p.evaluate(()=>{ document.getElementById('libColTracks').scrollTop = 30000; }); await sleep(400);
  const b1 = await first('#libColTracks', '.lib-row[data-id]');
  const noted = await p.evaluate(()=> document.querySelectorAll('#libColTracks .lib-row.not-here, #libColTracks .lib-row.lib-shell').length);
  await clearNotes(400);
  await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(300);
  const b2 = await first('#libColTracks', '.lib-row[data-id]');
  ok(b1.id === b2.id && Math.abs(b1.off - b2.off) <= 1, 'Browse: the notes above the view gone, a redraw: the same first row (' + b1.id + ' → ' + b2.id + '), in the same place (' + b1.off + ' → ' + b2.off + ' px)');
  ok(b2.scrollTop < b1.scrollTop - 100, 'and the list scrolled up by what the rows above lost (' + b1.scrollTop + ' → ' + b2.scrollTop + ')');
  await p.evaluate(()=>{ window.__dbg.getRoot().library.slice(0, 400).forEach(t=>{ t.needsConvert = '?'; }); document.getElementById('libColTracks').scrollTop = 0; }); await sleep(300);
  await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(300);
  await clearNotes(400); await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(300);
  ok(await p.evaluate(()=> document.getElementById('libColTracks').scrollTop) === 0, 'at the top, the list stays at the top');
  // --- Playing
  await p.evaluate(()=>{ window.__dbg.getRoot().library.slice(0, 60).forEach(t=>{ t.needsConvert = '?'; }); window.__dbg.setMode('playing'); }); await sleep(300);
  await p.evaluate(()=>{ const r = [...document.querySelectorAll('#rail .playlist-row')].find(x=> /Long/.test(x.textContent)); r && r.click(); }); await sleep(600);
  await p.evaluate(()=>{ document.querySelector('#player .scroll-area, .scroll-area').scrollTop = 4000; }); await sleep(300);
  const p1 = await first('.scroll-area', '#playingTrackList .item-row[data-id]');
  const notedP = await p.evaluate(()=> document.querySelectorAll('#playingTrackList .item-row.not-here').length);
  await clearNotes(60);
  await p.evaluate(()=> window.__dbg.render()); await sleep(300);
  const p2 = await first('.scroll-area', '#playingTrackList .item-row[data-id]');
  ok(notedP >= 50 && p1.id === p2.id && Math.abs(p1.off - p2.off) <= 1, 'Playing: ' + notedP + ' notes above the view gone, a redraw: the same first row (' + p1.id + ' → ' + p2.id + '), in the same place (' + p1.off + ' → ' + p2.off + ' px)');
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
