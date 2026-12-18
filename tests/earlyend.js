// A sync round that finds nothing new ends early (2.9.005; the timing
// audit's fix 9, finding 2.3): after a round that finished, the next one,
// told "not modified", with the base and this library as they were, makes
// one request and ends; nothing is posted. What still happens in it: the
// status and its line (quiet rounds share one, counted: 2.9.008), a recording gone from this device fetched again.
// What never ends early: a change here (even one the backup's fingerprint
// leaves out, such as loudness), a change there, Sync now, the base moved
// (as Drive's settling does), the brake's "put them back", an edit saved
// while a round was finishing. The sending pass after a round that ends
// early only when wanted (2.9.010).
//   node earlyend.js <code>
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php';
const b64 = f=> fs.readFileSync(path.join(__dirname, 'fixtures', f)).toString('base64');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer})); if(s.st!=='syncing' && !s.tr) return; await sleep(200); } };
async function device(b, name){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width:1300,height:900});
  p.on('pageerror', e=>console.log(name,'PAGE ERROR:', e.message));
  p.on('dialog', d=> d.dismiss());
  p.reqs = [];
  p.on('response', r=>{ const u = r.url(); if(/sync\.php/.test(u) && /op=state/.test(u) && !/[?&]version=/.test(u) && r.request().method() !== 'OPTIONS') p.reqs.push(r.request().method() + ' ' + r.status()); });
  p.lists = 0; p.on('request', r=>{ if(/sync\.php/.test(r.url()) && /op=list(&|$)/.test(r.url()) && r.method() === 'GET') p.lists++; });
  await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  return p;
}
// One ordinary round (not Sync now), the round set up after it put off.
// What it did: {early, reqs: the state requests it made, log: its last lines}.
async function round(p){
  const e0 = await p.evaluate(()=> window.__early.ended());
  p.reqs = [];
  await p.evaluate(()=> window.__early.round()); await waitIdle(p);
  await p.evaluate(()=> window.__early.cancelTimer());
  const early = (await p.evaluate(()=> window.__early.ended())) > e0;
  return {early, reqs: p.reqs.slice(), log: await p.evaluate(()=> window.__early.log())};
}
// Ordinary rounds until one ends early (at most four).
async function settle(p){ for(let i = 0; i < 4; i++){ const r = await round(p); if(r.early) return r; } return {early: false, reqs: [], log: []}; }
const findPl = (r, id)=>{ const f = a=>{ for(const n of a){ if(n.id === id) return n; if(n.children){ const x = f(n.children); if(x) return x; } } }; return f(r.tree); };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const A = await device(b, 'A');
  await A.evaluate((a, c)=>{ const mk = (b, n)=>{ const f = new File([Uint8Array.from(atob(b), x=>x.charCodeAt(0))], n, {type:'audio/mpeg'}); Object.defineProperty(f, 'webkitRelativePath', {value: 'Set/' + n}); return f; }; window.__dbg.bulkImportFolder([mk(a, 'tone.mp3'), mk(c, 'starter.mp3')]); }, b64('tone.mp3'), b64('starter.mp3'));
  for(let i=0; i<60; i++){ await sleep(250); if(await A.$('#folderImportGo')) break; }
  await A.click('#folderImportGo').catch(()=>{});
  for(let i=0; i<160; i++){ await sleep(250); if(await A.evaluate(()=> window.__dbg.getRoot().library.length === 2 && !document.getElementById('bulkImportStatus'))) break; }
  await sleep(800); await A.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  const ids = await A.evaluate(async()=>{
    const r = window.__dbg.getRoot(), [x, y] = r.library.map(t=> t.id);
    r.tree = [{kind: 'playlist', id: 'pXY', name: 'X and Y', items: [{id: 'i1', kind: 'track', refId: x}, {id: 'i2', kind: 'track', refId: y}]}];
    await window.__dbg.saveState();
    return {x, y};
  });
  await A.evaluate((c,u)=> window.__dbg3.join(u, c, 'Laptop'), CODE, URL_SYNC); await waitIdle(A); await sleep(1500); await waitIdle(A);
  await A.evaluate(()=> window.__early.cancelTimer());

  // 1. Nothing new: the round ends after one request.
  let r = await settle(A);
  ok(r.early, 'a round with nothing new here or there ends early');
  r = await round(A);
  ok(r.early && r.reqs.length === 1 && r.reqs[0] === 'GET 304', 'the next one too, with one request, "not modified", and nothing posted (' + r.reqs.join(', ') + ')');
  ok(/checked: nothing new/.test(r.log.join('\n')), 'its line in the sync log: "checked: nothing new"');
  const st = await A.evaluate(()=> ({at: window.__dbg3.status().lastSyncAt, state: window.__dbg3.status().state}));
  ok(st.state === 'idle' && Date.now() - st.at < 10000, 'and "Last synced" is now');

  // 1b. Quiet rounds one after another share one line, counted (2.9.008);
  // over 10 minutes since the last, a new line, so a gap shows.
  { const n0 = await A.evaluate(()=> window.__early.logLen());
    for(let i = 0; i < 3; i++) r = await round(A);
    const n1 = await A.evaluate(()=> window.__early.logLen()), last = r.log.slice(-1)[0];
    ok(r.early && n1 === n0 && /checked: nothing new \(version \d+\), \d+ times, the last at /.test(last), 'three more quiet rounds: no new line, the count goes up (' + last.slice(0, 110) + ')');
    await A.evaluate(()=> window.__early.quietAgo(11 * 60 * 1000));
    r = await round(A);
    const n2 = await A.evaluate(()=> window.__early.logLen()), last2 = r.log.slice(-1)[0];
    ok(n2 === n1 + 1 && /checked: nothing new \(version \d+\)( |$)/.test(last2) && !/times/.test(last2), 'over 10 minutes after the last count: a line of its own (' + last2.slice(0, 80) + ')'); }

  // 2. A second device joins and receives both recordings.
  const B = await device(b, 'B');
  await B.evaluate((c,u)=> window.__dbg3.join(u, c, 'iPad'), CODE, URL_SYNC); await waitIdle(B); await sleep(2500); await waitIdle(B);
  await B.evaluate(()=> window.__early.cancelTimer());
  for(let i = 0; i < 40 && (await B.evaluate(()=> window.__early.stored())).length < 2; i++) await sleep(250);
  ok((await B.evaluate(()=> window.__early.stored())).length === 2, 'B has both recordings');
  r = await settle(A); await settle(B);
  ok(r.early, 'A: back to ending early once B has joined');

  // 3. A change here that the backup's fingerprint leaves out: loudness.
  const fp0 = await A.evaluate(()=> window.__fp.now());
  await A.evaluate(async(x)=>{ const t = window.__dbg.getRoot().library.find(t=> t.id === x); t.loudness = -17.25; await window.__dbg.saveState(); }, ids.x);
  await A.evaluate(()=> window.__early.cancelTimer());
  ok((await A.evaluate(()=> window.__fp.now())) === fp0, '(loudness isn\'t in the backup\'s fingerprint)');
  r = await round(A);
  ok(!r.early && r.reqs.some(s=> /^POST 200/.test(s)), 'a loudness made here: the round goes on and saves a version (' + r.reqs.join(', ') + ')');
  r = await round(B);
  const loud = await B.evaluate((x)=> (window.__dbg.getRoot().library.find(t=> t.id === x) || {}).loudness, ids.x);
  ok(!r.early && loud === -17.25, 'B: the round goes on (' + r.reqs.join(', ') + ') and the loudness arrives (' + loud + ')');

  // 4. A change there: a playlist renamed on B.
  await settle(A); await settle(B);
  await B.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree[0].name = 'Renamed on the iPad'; await window.__dbg.saveState(); });
  await B.evaluate(()=> window.__early.cancelTimer());
  r = await round(B);
  ok(!r.early, 'B: its own change goes on to a full round');
  r = await round(A);
  const nm = await A.evaluate(()=> window.__dbg.getRoot().tree[0].name);
  ok(!r.early && r.reqs.includes('GET 200') && nm === 'Renamed on the iPad', 'A: a new version there: the list downloaded, the change in (' + r.reqs.join(', ') + '; ' + nm + ')');
  r = await settle(A);
  ok(r.early, 'A: and then ends early again');

  // 5. Sync now never ends early.
  let e0 = await A.evaluate(()=> window.__early.ended());
  A.reqs = [];
  await A.evaluate(()=> window.__dbg3.sync()); await waitIdle(A); await A.evaluate(()=> window.__early.cancelTimer());
  ok((await A.evaluate(()=> window.__early.ended())) === e0 && /checked: nothing new/.test((await A.evaluate(()=> window.__early.log())).join('\n')), 'Sync now: a full round, with nothing new');
  r = await round(A);
  ok(r.early, 'and the round after it ends early');

  // 6. The base moved (as Drive's settling of two saves does): a full round.
  await A.evaluate(async()=>{ const base = await window.__early.base(); await window.__early.setBase({version: base.version - 1, doc: base.doc}); });
  r = await round(A);
  const bv = await A.evaluate(async()=> (await window.__early.base()).version);
  ok(!r.early, 'the base moved back a version: the round goes on in full (base now ' + bv + ')');
  r = await round(A);
  ok(r.early, 'and the round after it ends early');

  // 7. The brake's "put them back": never early.
  await A.evaluate(()=> window.__early.brakeKeep(true));
  r = await round(A);
  ok(!r.early && /put back in the shared library/.test(r.log.join('\n')), 'the brake\'s "put them back": a full round (' + r.log.slice(-1)[0].slice(0, 100) + ')');
  r = await round(A);
  ok(r.early, 'and the round after it ends early');

  // 8. A recording gone from this device, the library unchanged: the rounds
  // that end early still put it on the list, and it's fetched again.
  await A.evaluate((x)=> window.__dropAudio(x), ids.x);
  const r1 = await round(A), r2 = await round(A);
  for(let i = 0; i < 40 && !(await A.evaluate(()=> window.__early.stored())).includes(ids.x); i++) await sleep(250);
  const back = (await A.evaluate(()=> window.__early.stored())).includes(ids.x);
  const said = (await A.evaluate(()=> window.__early.log())).concat(r2.log).join('\n');
  ok(r1.early && r2.early, 'a recording taken from this device\'s storage: the rounds still end early (the library is the same)');
  ok(back && /have no audio: fetching them/.test(said), 'and the second puts it on the list, and it\'s fetched again');

  // 9. An edit saved while a round is finishing (its base being saved, here
  // slowed by 3 s) goes in the next round: the round counts the library as
  // it merged it, not as it is when it ends.
  await settle(A); await settle(B);
  await A.evaluate(()=>{ window.__early.slowBase(3000); window.__roundDone = window.__dbg3.sync(); });
  for(let i = 0; i < 50 && !(await A.evaluate(()=> !!window.__baseWaiting)); i++) await sleep(100);
  await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree[0].name = 'Edited while it finished'; await window.__dbg.saveState(); });
  await A.evaluate(async()=>{ await window.__roundDone; window.__early.cancelTimer(); window.__early.slowBase(0); });
  await waitIdle(A);
  r = await round(A);
  ok(!r.early && r.reqs.some(s=> /^POST 200/.test(s)), 'an edit saved while a round finished: the next round goes on and saves it (' + r.reqs.join(', ') + ')');
  await round(B);
  const nm9 = await B.evaluate(()=> window.__dbg.getRoot().tree[0].name);
  ok(nm9 === 'Edited while it finished', 'and it arrives (' + nm9 + ')');

  // 10. The sending pass after a round that ends early runs only when
  // wanted (2.9.010): not In sync, the last pass failed, or an hour since
  // the shared library's files were last looked at, which is how a file
  // gone from it is sent again.
  await settle(A);
  for(let i = 0; i < 60 && !(await A.evaluate(()=> window.__share.covered())); i++) await sleep(250);
  const listsIn = async (p)=>{ p.lists = 0; const rr = await round(p); await sleep(2000); await waitIdle(p); return {early: rr.early, lists: p.lists}; };
  let L = await listsIn(A);
  ok(await A.evaluate(()=> window.__share.covered()) && L.early && L.lists === 0, 'In sync, looked at within the hour: a round that ends early doesn\'t list the shared library\'s files (' + JSON.stringify(L) + ')');
  const libDir = path.join(__dirname, 'syncdata', CODE.split(' ')[0], 'audio');
  const gone = fs.readdirSync(libDir).find(f=> f.startsWith(ids.y + '.'));
  fs.unlinkSync(path.join(libDir, gone));
  L = await listsIn(A);
  ok(L.lists === 0 && !fs.existsSync(path.join(libDir, gone)), 'a recording gone from the shared library: not looked for within the hour (' + JSON.stringify(L) + ')');
  await A.evaluate(()=> window.__early.sendAgo(61 * 60 * 1000));
  L = await listsIn(A);
  let sentBack = false; for(let i = 0; i < 40 && !(sentBack = fs.existsSync(path.join(libDir, gone))); i++) await sleep(250);
  ok(L.early && L.lists >= 1 && sentBack, 'an hour on, the round that ends early looks, and sends it again (' + JSON.stringify(L) + ', back ' + sentBack + ')');
  L = await listsIn(A);
  ok(L.lists === 0, 'then not again for the hour (' + JSON.stringify(L) + ')');
  await A.evaluate(()=> window.__early.uncover());
  L = await listsIn(A);
  ok(L.early && L.lists >= 1, 'not counted as In sync: the pass runs (' + JSON.stringify(L) + ')');

  console.log(fails ? fails+' FAILED' : 'ALL OK'); await b.close();
})().catch(e=>{ console.error(e); process.exit(1); });
