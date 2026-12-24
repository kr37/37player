// What the start no longer waits for before it draws the screen (2.8.013;
// desktop/AUDIT-timing.md, 2.11 a, b, c):
// - help.json isn't fetched (the help built into the page is the help);
// - the track that was queued, when its recording is still on its way, isn't
//   downloaded first: the iPad's downloads aren't answered here, and the start
//   still draws its screen, with the same item queued;
// - Play then fetches it as Play does anywhere: 3 s, then "Not here yet";
//   once downloads answer, Play plays it;
// - a track imported before its kind's tags were read (an old WAV) still has
//   the library's values recorded at the start (snapshotLegacyTagTracks,
//   which now reads nothing when no track needs it, and in a library kept as
//   files reads only the revision: STORE=opfs goes through rootRevQuick).
//   node startwaits.js "$(./new-library.sh)"
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php';
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const base = 'www/ovt'; const files = [];
(function walk(d){ for(const n of fs.readdirSync(d)){ const f = path.join(d,n); if(fs.statSync(f).isDirectory()) walk(f); else files.push([path.relative(base,f), fs.readFileSync(f).toString('base64')]); } })(base);
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const local = u=> u.startsWith('http://localhost') || u.startsWith('http://127.0.0.1');
const isDownload = r=> r.method() === 'GET' && /[?&]op=file(&|$)/.test(r.url()) && /[?&]kind=audio(&|$)/.test(r.url());
async function device(b, name, net){
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage(); await p.setViewport({width:1300,height:900});
  await p.evaluateOnNewDocument(()=>{ window.__pressWaitMs = 3000; }); // a press's wait for a track still coming, 10 s in the app (2.8.019)
  p.on('pageerror', e=>console.log(name,'PAGE ERROR:', e.message));
  p.on('dialog', d=>{ console.log(name,'ALERT:', d.message()); d.dismiss(); });
  await p.setRequestInterception(true);
  p.on('request', r=>{
    const u = r.url();
    if(!local(u)) return r.abort();
    if(/\/help\.json(\?|$)/.test(u)) net.help++;
    if(isDownload(r)){
      net.downloads++;
      if(net.mode === 'fail') return r.abort(); // (not held across a reload: a download under way when a page ends counts as one that closed it, dlcrash.js)
      if(net.mode === 'hold'){ net.held.push(r); return; } // unanswered until let go
    }
    r.continue();
  });
  await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  return p;
}
const modalText = p=> p.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') ? (document.querySelector('.modal').innerText || '') : '');
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  // The Laptop seeds the shared library.
  const netA = {help: 0, downloads: 0, mode: 'pass', held: []};
  const A = await device(b, 'Laptop', netA);
  ok(netA.help === 0, 'help.json isn\'t fetched at the start (' + netA.help + ' requests)');
  // An old WAV with no record of its tags: recorded at the next start.
  await A.evaluate(async()=>{
    const r = window.__dbg.getRoot();
    r.library.push({id: 'oldwav', name: 'Old WAV', artist: 'Someone', filename: 'old.wav', fileSize: 44, duration: 1, addedAt: Date.now()});
    await window.__dbg3.put('audio', {id: 'oldwav', blob: new Blob([new Uint8Array(44)], {type: 'audio/wav'})});
    await window.__dbg.saveState();
  });
  await A.reload({waitUntil: 'networkidle0'}); await sleep(1500);
  const ft = await A.evaluate(()=> (window.__dbg.getRoot().library.find(t=> t.id === 'oldwav') || {}).fileTags || null);
  ok(ft && ft.name === 'Old WAV' && ft.artist === 'Someone', 'an old WAV gets its tag values recorded at the start (' + JSON.stringify(ft) + ')');
  await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  await A.evaluate((files)=>{ const list = files.map(([rel,b64])=>{ const f = new File([Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], rel.split('/').pop()); Object.defineProperty(f,'webkitRelativePath',{value: rel}); return f; }); window.__dbg.bulkImportFolder(list); }, files);
  await sleep(2500); await A.evaluate(()=>{ const b=[...document.querySelectorAll('.modal .btn.primary')].pop(); b && b.click(); }); await sleep(4000);
  await A.evaluate(()=> document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(b=>b.click())); await sleep(800);
  await A.evaluate((c,u)=> window.__dbg3.join(u,c,'Laptop'), CODE, URL_SYNC);
  for(let k = 0; k < 100; k++){ const s = await A.evaluate(()=> window.__dbg3.status().state); if(s !== 'syncing') break; await sleep(200); }
  await sleep(3000);
  // The iPad joins; its downloads fail.
  const netB = {help: 0, downloads: 0, mode: 'fail', held: []};
  const B = await device(b, 'iPad', netB);
  await B.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  await B.evaluate((c,u)=>{ window.__dbg3.join(u,c,'iPad'); }, CODE, URL_SYNC); await sleep(8000);
  await B.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  const q = await B.evaluate(async()=>{
    const r = window.__dbg.getRoot();
    const findPl = nodes=>{ for(const n of nodes){ if(n.kind==='playlist' && n.items && n.items.length) return n; if(n.children){ const x = findPl(n.children); if(x) return x; } } };
    const pl = findPl(r.tree); if(!pl) return null;
    const it = pl.items.find(i=> i.kind === 'track');
    r.session = Object.assign(r.session || {}, {currentItemId: it.id, positionSeconds: 7, viewedPlaylistId: pl.id});
    await window.__dbg.saveState();
    return {item: it.id, ref: it.refId, pending: (window.__dbg3.pending() || {audio: {}}).audio[it.refId] !== undefined};
  });
  ok(q && q.pending, 'the iPad has a playlist whose recordings are still on their way, one of them queued (' + JSON.stringify(q) + ')');
  // Its next start: the screen is drawn without the download.
  const logOf = ()=> B.evaluate(()=> JSON.parse(localStorage.getItem('37player.backgroundLog') || '[]').map(e=> e.l || e)).catch(()=> []); // "started:" is in the background log (2.9.052)
  const startsBefore = (await logOf()).filter(l=> /started: the page ran/.test(l)).length;
  netB.downloads = 0; netB.help = 0; netB.mode = 'hold'; // from now on, never answered until let go
  const t0 = Date.now();
  await B.reload({waitUntil: 'domcontentloaded'});
  let started = false, took = 0;
  for(let k = 0; k < 150 && !started; k++){ await sleep(100); started = (await logOf()).filter(l=> /started: the page ran/.test(l)).length > startsBefore; if(started) took = Date.now() - t0; }
  const after = await B.evaluate(()=> ({cur: window.__dbg.getRoot().session.currentItemId, log: JSON.parse(localStorage.getItem('37player.playLog') || '[]').map(e=> e.l || e).slice(-20).filter(l=> /put back/.test(l))}));
  ok(started && took < 15000, 'the start draws its screen with downloads never answering (' + took + ' ms; ' + netB.downloads + ' asked for meanwhile)');
  ok(after.cur === q.item, 'the same item is still the one queued');
  ok(after.log.some(l=> /still on its way, so Play fetches it/.test(l)), 'the playback log says so: ' + after.log.slice(-1));
  ok(netB.help === 0, 'help.json isn\'t fetched (' + netB.help + ')');
  // Play: 3 s, then "Not here yet"; nothing starts.
  await sleep(1000);
  await B.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await B.evaluate(()=> window.__disk.togglePlay()); await sleep(4000);
  const m1 = await modalText(B);
  ok(/Not here yet/.test(m1) && (await B.evaluate(()=> window.__st())).paused, 'Play: 3 s, then "Not here yet", nothing playing (' + m1.split('\n').slice(0, 2).join(' / ') + ')');
  await B.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await sleep(300);
  // Downloads answer again: Play fetches and plays it, where it was.
  netB.mode = 'pass';
  netB.held.splice(0).forEach(r=>{ try{ r.continue(); }catch(e){} }); // those of the page before the reload are gone
  let playing = null;
  for(let k = 0; k < 6 && !(playing && playing.on); k++){
    await B.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
    await B.evaluate(()=> window.__disk.togglePlay()); await sleep(2500);
    playing = await B.evaluate(()=>{ const st = window.__st(); return {on: !st.paused && !!st.src, at: st.t, cur: window.__dbg.getRoot().session.currentItemId}; });
  }
  ok(playing && playing.on && playing.cur === q.item, 'once it can be fetched, Play plays it (' + JSON.stringify(playing) + ')');
  // (Playing is seen a moment before the place it was put back to is taken up: in WebKit on GitHub it once read 0.0 s here, 24 Dec 2026. Up to 5 s for it.)
  for(let k = 0; k < 25 && playing && playing.on && playing.at < 7; k++){ await sleep(200); playing.at = await B.evaluate(()=> window.__st().t); }
  ok(playing && playing.at >= 7, 'from where it was (' + (playing && playing.at.toFixed(1)) + ' s)');
  if(fails) console.log('the playback log:\n  ' + (await logOf()).slice(-15).join('\n  '));
  console.log(fails ? fails+' FAILED' : 'ALL OK');
  await b.close();
})();
