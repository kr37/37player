// Sending gives way to receiving on a slow connection (2.8.011; kr37's
// MacBook on a 1 Mbps hotspot, 30 Nov 2026: while two big recordings were
// being sent, every download and sync request got "no answer in 30 s").
// The Mac's library has 5 tracks in the shared library; the iPad joins with
// one recording of its own to send. On the iPad, a recording being sent is
// never answered (the upload filling the connection), and while one is
// under way every download waits 6 s for an answer (the limit here: 3 s):
// - a download given up while sending: sending stops and gives way;
// - the 5 recordings then arrive;
// - once receiving has fetched what it can, sending carries on, and the
//   iPad's recording reaches the shared library.
//   node sendyield.js <code>
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php', APP = process.env.APP || 'http://localhost:8861/37-player.html';
const DIR = path.join(__dirname, 'syncdata', String(CODE || '').split(' ')[0]);
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer})); if(s.st!=='syncing' && !s.tr) return; await sleep(250); } };
const waitFor = async(p, fn, ms)=>{ for(let t=0; t<ms; t+=250){ if(await p.evaluate(fn).catch(()=>false)) return true; await sleep(250); } return false; };
const settle = async p=>{ for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); } await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); };
async function device(b, name, before){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log(name, 'PAGE ERROR:', e.message)); p.on('dialog', d=> d.accept());
  if(before) await before(p);
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800); await settle(p);
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.library = []; r.tree = []; delete r.settings.starterPlaylistId; r.settings.levelMode = 'off'; await window.__dbg.saveState(); });
  return p;
}
const addTracks = (p, ids, at)=> p.evaluate(async(ids, at)=>{
  const whole = await (await fetch('/ten.mp3')).arrayBuffer(), r = window.__dbg.getRoot();
  ids.forEach((id, i)=>{});
  for(let i = 0; i < ids.length; i++){
    const blob = new Blob([whole.slice(0, at + i * 1000)], {type: 'audio/mpeg'});
    await window.__dbg3.put('audio', {id: ids[i], blob});
    r.library.push({id: ids[i], name: 'Track ' + ids[i], filename: ids[i] + '.mp3', fileType: 'mp3', duration: 1, fileSize: blob.size, peaks: new Array(720).fill(0.3), audioRev: 'r' + ids[i]});
  }
  r.tree = [{id: 'pl-' + ids[0], kind: 'playlist', name: 'P ' + ids[0], items: ids.map((id, j)=> ({id: 'it-' + id, kind: 'track', refId: id}))}];
  await window.__dbg.saveState();
}, ids, at);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  const A = await device(b, 'Mac');
  const macIds = ['m1', 'm2', 'm3', 'm4', 'm5'];
  await addTracks(A, macIds, 150000);
  await A.evaluate((c,u)=> window.__dbg3.join(u,c,'MacBook'), CODE, URL_SYNC); await waitIdle(A); await sleep(2500); await waitIdle(A);
  await A.evaluate(()=> window.__dbg3.sync()); await sleep(2000); await waitIdle(A);
  const onServer = ()=> fs.existsSync(path.join(DIR, 'audio')) ? fs.readdirSync(path.join(DIR, 'audio')) : [];
  ok(macIds.every(id=> onServer().some(n=> n.startsWith(id + '.'))), 'the Mac\'s 5 recordings are in the shared library');

  // The iPad: a short limit for an answer, and a connection too slow for both.
  const B = await device(b, 'iPad', p=> p.evaluateOnNewDocument(()=>{ window.__netSmallMs = 3000; }));
  await addTracks(B, ['i1'], 200000);
  await B.setRequestInterception(true);
  let starve = true, heldPuts = 0, abortedPuts = 0, slowGets = 0;
  const puts = new Set();
  B.on('request', req=>{
    const u = req.url();
    if(!u.includes('sync.php')) return req.continue().catch(()=>{});
    if(starve && req.method() === 'PUT' && /op=file/.test(u) && /kind=audio/.test(u)){ puts.add(u); heldPuts++; return; } // never answered: the upload fills the connection
    if(puts.size && req.method() === 'GET' && /op=file/.test(u)){ slowGets++; setTimeout(()=> req.continue().catch(()=>{}), 6000); return; }
    req.continue().catch(()=>{});
  });
  // (By address: in WebKit and Firefox the tests' adapter hands over another object here.)
  B.on('requestfailed', req=>{ const u = req.url(); if(puts.has(u)){ puts.delete(u); abortedPuts++; starve = false; } });
  await B.evaluate((c,u)=>{ window.__dbg3.join(u,c,'iPad'); }, CODE, URL_SYNC); // (not waited for: its sync meets the slow connection)
  for(let k = 0; k < 80; k++){ if(await B.evaluate(()=> window.__radio('^Combine'))) break; await sleep(250); }
  const got = await waitFor(B, ()=> window.__sharedLog().some(l=> /receiving has fetched what it can: sending carries on/.test(l)), 90000);
  await sleep(2000); await waitIdle(B);
  const log = await B.evaluate(()=> window.__sharedLog());
  if(process.env.DEBUG) console.log(log.join('\n'), await B.evaluate(()=> document.querySelector('.modal')?.innerText || ''));
  const iStarve = log.findIndex(l=> /while files were being sent: the connection is too slow for both/.test(l));
  const iOn = log.findIndex(l=> /receiving has fetched what it can: sending carries on/.test(l));
  ok(heldPuts >= 1 && slowGets >= 1 && iStarve >= 0, 'a download given up while sending: sending gives way (held ' + heldPuts + ', slowed ' + slowGets + '): ' + (log[iStarve] || '').slice(0, 200));
  ok(abortedPuts >= 1, 'the recording being sent was stopped (' + abortedPuts + ')');
  const have = await B.evaluate(async(ids)=>{ const out = []; for(const id of ids){ const r = await window.__shr.audio(id).catch(()=> null); out.push(!!(r && r.blob && r.blob.size)); } return out; }, macIds);
  ok(have.every(Boolean), 'the Mac\'s 5 recordings arrived (' + have.join(',') + ')');
  ok(got && iOn > iStarve, 'then sending carries on');
  ok(await waitFor(B, ()=> true, 10) && await (async()=>{ for(let i = 0; i < 40; i++){ if(onServer().some(n=> n.startsWith('i1.'))) return true; await sleep(500); } return false; })(), 'and the iPad\'s recording reaches the shared library');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
