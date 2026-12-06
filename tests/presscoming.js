// ⏭ to a track still on its way (2.8.019; report 2026-12-04-000724-632f46,
// kr37: "if the user clicks to go to the next track, continuing to play from
// where we are might be incorrect"):
// - the one playing stops; the next is the one queued, fetched first (its
//   download past every hold, and everything else held as "pressed");
// - it comes within the wait: it starts (the log says how long it took);
// - it doesn't: "Not here yet … Press play again", nothing plays, it stays
//   queued, and once here Play plays it;
// - ⏭ while paused: queued and fetched first, no dialog, nothing plays;
// - a download once marked as having closed 37 Player is fetched anyway
//   when pressed for;
// - a track with no recording here, not yet on the list to fetch: a press
//   puts it there and fetches it, and Choose what's on this device puts it
//   there at once, its log line timed (2.8.020); one that arrived after the
//   last round's list isn't listed to fetch again (2.8.021).
//   node presscoming.js "$(./new-library.sh)"   (needs ./serve.sh)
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
  await p.evaluateOnNewDocument(()=>{ window.__pressWaitMs = 4000; window.__noAutoConverter = true; window.__playableCheckMs = 600000; window.__nextReadyMs = 600000; });
  p.on('pageerror', e=>console.log(name,'PAGE ERROR:', e.message));
  p.on('dialog', d=>{ d.dismiss(); });
  await p.setRequestInterception(true);
  p.on('request', r=>{
    if(!local(r.url())) return r.abort();
    if(isDownload(r) && net.mode === 'hold'){ net.held.push(r); return; }
    r.continue();
  });
  await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  return p;
}
const modalText = p=> p.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') ? (document.querySelector('.modal').innerText || '') : '');
const closeModal = p=> p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
const release = net=>{ net.mode = 'pass'; net.held.splice(0).forEach(r=>{ try{ r.continue(); }catch(e){} }); };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  const netA = {mode: 'pass', held: []}, A = await device(b, 'Laptop', netA);
  await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  await A.evaluate((files)=>{ const list = files.map(([rel,b64])=>{ const f = new File([Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], rel.split('/').pop()); Object.defineProperty(f,'webkitRelativePath',{value: rel}); return f; }); window.__dbg.bulkImportFolder(list); }, files);
  await sleep(2500); await A.evaluate(()=>{ const b=[...document.querySelectorAll('.modal .btn.primary')].pop(); b && b.click(); }); await sleep(4000);
  await A.evaluate(()=> document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(b=>b.click())); await sleep(800);
  await A.evaluate((c,u)=> window.__dbg3.join(u,c,'Laptop'), CODE, URL_SYNC);
  for(let k = 0; k < 100; k++){ const s = await A.evaluate(()=> window.__dbg3.status().state); if(s !== 'syncing') break; await sleep(200); }
  await sleep(3000);
  const netB = {mode: 'pass', held: []}, B = await device(b, 'iPad', netB);
  await B.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  await B.evaluate((c,u)=>{ window.__dbg3.join(u,c,'iPad'); }, CODE, URL_SYNC); await sleep(8000); await closeModal(B);
  const pl = await B.evaluate(()=>{
    const r = window.__dbg.getRoot();
    const find = nodes=>{ for(const n of nodes){ if(n.kind==='playlist' && n.items && n.items.filter(i=> i.kind==='track').length >= 2) return n; if(n.children){ const x = find(n.children); if(x) return x; } } };
    const p = find(r.tree); if(!p) return null;
    const its = p.items.filter(i=> i.kind === 'track');
    return {id: p.id, first: its[0].id, second: its[1].id, ref2: its[1].refId, pending: Object.keys((window.__dbg3.pending() || {audio: {}}).audio).length};
  });
  ok(pl && pl.pending === 0, 'the iPad has a playlist of two tracks, everything here (' + JSON.stringify(pl) + ')');
  const st = ()=> B.evaluate(()=>{ const a = document.getElementById('audioEl'); return {paused: a.paused, src: !!a.getAttribute('src'), cur: window.__press.current(), urgent: window.__press.urgent(), hold: window.__hold(), waiting: window.__press.waiting()}; });
  const logs = re=> B.evaluate((src)=> window.__log().filter(l=> new RegExp(src).test(l)).map(l=> l.replace(/^.*?(AM|PM)  /, '')), re.source);

  // 1. ⏭ while playing, to a track on its way that comes within the wait
  await B.evaluate((id)=> window.__press.coming(id), pl.ref2);
  netB.mode = 'hold';
  await B.evaluate((id)=> window.__play(id), pl.first); await sleep(1500);
  ok(!(await st()).paused, 'the first track plays');
  await B.evaluate(()=> window.__userSkip(1)); await sleep(600);
  let s = await st();
  ok(s.paused && !s.src && s.cur === pl.second, '⏭: the one playing stops, and the next is the one queued (' + JSON.stringify(s) + ')');
  ok(s.urgent.includes(pl.ref2) && s.hold === 'pressed', 'it\'s fetched first: everything else held as "pressed"');
  ok((await logs(/isn't here yet: fetched first/)).length === 1, 'the log says so');
  await sleep(1000); release(netB); await sleep(2000);
  s = await st();
  ok(!s.paused && s.cur === pl.second && s.urgent.length === 0 && s.hold === null, 'it came within the wait, and starts (' + JSON.stringify(s) + ')');
  ok((await logs(/came in [\d.]+ s/)).length === 1, 'the log says how long it took');
  ok(!/Not here yet/.test(await modalText(B)), 'no dialog');
  // Its "not on this device" note goes once it's here (report
  // 2026-12-06-051533-253c0a: playing, and still marked as on its way).
  await sleep(2000);
  const notes = await B.evaluate(async (id)=> ({listed: await window.__press.listed(id), rows: [...document.querySelectorAll('.not-here-note')].map(n=> n.textContent)}), pl.ref2);
  ok(!notes.listed && !notes.rows.length, 'once here, it isn\'t listed and no row says it\'s on its way (' + JSON.stringify(notes) + ')');
  await B.evaluate(()=> window.__dbg.setMode('library')); await sleep(1200);
  const libNotes = await B.evaluate(()=> [...document.querySelectorAll('.not-here-note')].map(n=> n.textContent));
  ok(!libNotes.length, 'nor in the Library (' + JSON.stringify(libNotes) + ')');
  await B.evaluate(()=> window.__dbg.setMode('playing')); await sleep(400);
  await B.evaluate(()=> window.__pause()); await sleep(400);

  // 1b. Its recording here, another version listed to fetch (2.9.002; reports
  // 2026-12-06-051449-97860f, -051533-253c0a: "Playable but reported as
  // missing", after a Copy from another library): a plain line, not "not on
  // this device"; a press plays it at once, nothing fetched first.
  await B.evaluate((id)=> window.__press.newer(id), pl.ref2);
  netB.mode = 'hold';
  await B.evaluate(()=> window.__dbg.setMode('library')); await sleep(1500);
  const nb = await B.evaluate(async (id)=> ({here: window.__press.here(), warn: document.querySelectorAll('.not-here-note').length, plain: [...document.querySelectorAll('.newer-coming-note')].map(n=> n.textContent)}), pl.ref2);
  ok(nb.here.includes(pl.ref2) && !nb.warn && nb.plain.length === 1 && /Playable here; the shared library's version is on its way/.test(nb.plain[0]), 'here, another version listed: a plain line, no warning (' + JSON.stringify(nb) + ')');
  await B.evaluate(()=> window.__dbg.setMode('playing')); await sleep(600);
  await B.evaluate((id)=> window.__play(id), pl.first); await sleep(1200);
  const saidBefore = (await logs(/isn't here yet/)).length;
  await B.evaluate(()=> window.__userSkip(1)); await sleep(1500);
  s = await st();
  ok(!s.paused && s.cur === pl.second && !s.urgent.length && s.hold === null, 'a press plays it at once, nothing fetched first (' + JSON.stringify(s) + ')');
  ok((await logs(/isn't here yet/)).length === saidBefore, 'and the log doesn\'t say it isn\'t here');
  await B.evaluate(()=> window.__pause()); await sleep(400);
  release(netB); await sleep(1500);

  // 2. It doesn't come within the wait: said, nothing plays, queued; Play once here
  await B.evaluate((id)=> window.__play(id), pl.first); await sleep(1500);
  await B.evaluate((id)=> window.__press.coming(id), pl.ref2); await sleep(300);
  netB.mode = 'hold';
  await B.evaluate(()=> window.__userSkip(1)); await sleep(5500);
  s = await st(); const m = await modalText(B);
  ok(/Not here yet/.test(m) && /Press play again/.test(m) && s.paused && s.cur === pl.second, 'not within the wait: "Not here yet … Press play again", nothing plays, still queued (' + m.split('\n').slice(0, 2).join(' / ') + ')');
  await closeModal(B); release(netB); await sleep(2500);
  s = await st();
  ok(s.paused && s.urgent.length === 0, 'it arrives, and doesn\'t start by itself');
  await B.evaluate(()=> window.__pause()); await sleep(2000);
  ok(!(await st()).paused && (await st()).cur === pl.second, 'Play plays it');
  await B.evaluate(()=> window.__pause()); await sleep(400);

  // 3. ⏭ while paused: queued and fetched first, no dialog, nothing plays
  await B.evaluate((id)=> window.__queueItem(id), pl.first); await sleep(800);
  await B.evaluate((id)=> window.__press.coming(id), pl.ref2); await sleep(300);
  netB.mode = 'hold';
  await B.evaluate(()=> window.__userSkip(1)); await sleep(800);
  s = await st();
  ok(s.paused && s.cur === pl.second && s.urgent.includes(pl.ref2) && !/Not here yet/.test(await modalText(B)), '⏭ while paused: queued, fetched first, no dialog (' + JSON.stringify(s) + ')');
  release(netB); await sleep(2500);
  ok((await st()).paused && (await st()).urgent.length === 0, 'it arrives and stays queued');

  // 4. A download once marked as having closed 37 Player: fetched anyway when pressed for
  await B.evaluate((id)=> window.__press.coming(id), pl.ref2); await sleep(300);
  await B.evaluate((id)=>{ const p = window.__dbg3.pending(); const all = {}; all['audio:' + id + '.' + p.audio[id]] = document.querySelector('meta[name="app-version"]').content; localStorage.setItem('37player.downloadCrashed', JSON.stringify(all)); }, pl.ref2);
  await B.evaluate((id)=> window.__play(id), pl.second); await sleep(3000);
  s = await st();
  ok(!s.paused && s.cur === pl.second, 'a download once marked as having closed 37 Player is fetched when pressed for, and plays (' + JSON.stringify(s) + ')');
  await B.evaluate(()=> window.__pause()); await sleep(400);

  // 5. No recording here and not on the list (2.8.020; reports 2026-12-04-033659-a09435, -034037-6233db): a press puts it there and fetches it
  await B.evaluate((id)=> window.__press.drop(id), pl.ref2); await sleep(300);
  ok(!(await B.evaluate((id)=> window.__press.listed(id), pl.ref2)), 'a track with its details here, no recording, and not on the list');
  await B.evaluate((id)=> window.__play(id), pl.second); await sleep(3000);
  s = await st();
  ok(!s.paused && s.cur === pl.second, 'a press fetches it and it plays (' + JSON.stringify(s) + ')');
  const syncLines = re=> B.evaluate((src)=> window.__sharedLog().filter(l=> new RegExp(src).test(l)), re.source);
  ok((await syncLines(/has no audio here and wasn't on the list yet: fetched for the press/)).length === 1, 'the sync log says so');
  await B.evaluate(()=> window.__pause()); await sleep(400);

  // 6. The same, then Choose what's on this device applied: it's on the list at once, and the log times the save
  await B.evaluate((id)=> window.__press.drop(id), pl.ref2); await sleep(300);
  netB.mode = 'hold';
  await B.evaluate(()=> window.__choose.open()); await sleep(1500);
  B.evaluate(()=> window.__press.applyChoose());
  for(let k = 0; k < 50; k++){ if((await syncLines(/chose what's on this device/)).length) break; await sleep(200); }
  ok(await B.evaluate((id)=> window.__press.listed(id), pl.ref2), 'after Choose, it\'s on the list to fetch at once (shown as on its way)');
  const chose = (await syncLines(/chose what's on this device/)).pop() || '';
  ok(/in [\d.]+ s: reading the shared library [\d.]+ s, working out what changes [\d.]+ s.*bringing it here [\d.]+ s \(.*what's missing listed [\d.]+ s\), noting what's been seen [\d.]+ s\b/.test(chose), 'the log says how long each part took: ' + chose.replace(/^.*?(AM|PM)  /, ''));
  release(netB);
  await B.evaluate(()=> window.__dbg3.sync());
  for(let k = 0; k < 75; k++){ if((await B.evaluate(()=> window.__press.stored())).includes(pl.ref2) && !(await B.evaluate((id)=> window.__press.listed(id), pl.ref2))) break; await sleep(200); }

  // 7. A recording that arrived after the last round's list was made: a sync that brings changes doesn't list it to fetch again (2.8.021; report 2026-12-04-040740-93ce86: 20 received twice)
  ok((await B.evaluate(()=> window.__press.stored())).includes(pl.ref2) && !(await B.evaluate((id)=> window.__press.listed(id), pl.ref2)), 'its recording is here, not listed');
  await B.evaluate((id)=> window.__press.stale(id), pl.ref2);
  await B.evaluate(()=> window.__press.applyHere());
  ok(!(await B.evaluate((id)=> window.__press.listed(id), pl.ref2)), 'the last round\'s list said it had none, but it isn\'t listed to fetch again');
  console.log(fails ? fails+' FAILED' : 'ALL OK');
  await b.close();
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
