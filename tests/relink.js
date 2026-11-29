// Recordings already in a folder library aren't downloaded again (2.8.003;
// kr37's MacBook, 29 Nov 2026, report 2026-11-29-211719-bc7517). A merge
// with a shared library its server had lost took 2,790 tracks out of the
// library, their records with them; their recordings stayed in the folder,
// on the waiting list to be tidied a day later. Once the server was put
// right, the tracks came back from the shared library, and every recording
// would have been downloaded again, over a phone's hotspot. Here, through
// the tests' stand-in shell: a library of 4 tracks (two with the same
// name, so one is "… (2)"), joined; then the same loss: the shared list
// with only one of them applied here, the tracks gone, the records too;
// then a sync with the shared library as it was:
// - the 3 tracks come back (one of them moved meanwhile into audio/ by its
//   ID, as an older library or an import keeps it), nothing is downloaded,
//   each with its own
//   recording, taken off the waiting list; the log says so.
//   node relink.js <code>
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php', APP = process.env.APP || 'http://localhost:8861/37-player.html';
const SHELL = fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modalText = (p)=> p.evaluate(()=> [...document.querySelectorAll('.modal')].filter(m=> m.offsetParent !== null).map(m=> m.innerText).join(' | '));
const waitModal = async (p, re, ms)=>{ for(let i = 0; i < (ms || 15000) / 200; i++){ const tx = await modalText(p).catch(()=> ''); if(re.test(tx)) return tx; await sleep(200); } return ''; };
const waitFor = async(p, fn, ms)=>{ for(let t=0; t<ms; t+=250){ if(await p.evaluate(fn).catch(()=>false)) return true; await sleep(250); } return false; };
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer})); if(s.st!=='syncing' && !s.tr) return; await sleep(250); } };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.accept());
  let downloads = [];
  p.on('request', r=>{ const u = r.url(); if(r.method() === 'GET' && /op=file/.test(u) && /kind=audio/.test(u)) downloads.push(decodeURIComponent((/name=([^&]+)/.exec(u) || [])[1] || '')); });
  await p.evaluateOnNewDocument((shell)=>{ window.__noAutoConverter = true; window.__fakeShellNoPlace = true; window.__diskBlobMin = 32 * 1048576; (0, eval)(shell); }, SHELL);
  await p.goto(APP, {waitUntil: 'domcontentloaded'});
  await waitModal(p, /Where should your libraries live/);
  await clickText(p, '.modal button', '^Use this place$'); await sleep(1500);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await sleep(1000);
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.library = []; r.tree = [{id:'pl1', kind:'playlist', name:'P', items:[]}]; delete r.settings.starterPlaylistId; r.settings.levelMode = 'off'; await window.__dbg.saveState(); });
  // Four recordings, each a different length of ten.mp3; two named alike.
  await p.evaluate(async()=>{
    const whole = await (await fetch('/ten.mp3')).arrayBuffer();
    const files = [['Gyalwa.mp3', 900000], ['Migtsema.mp3', 1100000], ['Migtsema.mp3', 1300000], ['Dedication.mp3', 1500000]].map(([n, len])=> new File([whole.slice(0, len)], n));
    window.__impDone = false; window.__conv.importFiles(files, window.__dbg.getRoot().tree[0], null, true).then(()=> window.__impDone = true);
  });
  await waitFor(p, ()=> window.__impDone === true, 90000);
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await sleep(4000); // the library's tidy and readable names (2 s after it opens)
  await p.evaluate((c,u)=> window.__dbg3.join(u,c,'MacBook'), CODE, URL_SYNC); await waitIdle(p); await sleep(2500); await waitIdle(p);
  await p.evaluate(()=> window.__dbg3.sync()); await sleep(1500); await waitIdle(p);
  const before = await p.evaluate(()=> window.__dbg.getRoot().library.map(t=> ({id: t.id, name: t.name, size: t.fileSize})));
  ok(before.length === 4, 'a library of 4 tracks, joined: ' + before.map(t=> t.name).join(', '));
  // The loss: the shared list with only the first track, applied here.
  const keep = before[0].id;
  await p.evaluate(async(keep)=>{
    const full = window.__shr.doc(), base = await window.__shr.loadBase();
    const small = JSON.parse(JSON.stringify(full));
    small.tracks = small.tracks.filter(t=> t.id === keep);
    (function w(a){ (a || []).forEach(n=>{ if(n.items) n.items = n.items.filter(it=> it.kind !== 'track' || it.refId === keep); if(n.children) w(n.children); }); })(small.tree);
    await window.__shr.apply(small);
    await window.__shr.saveBase({version: base.version, doc: small}); // as the Mac's: its own small list, agreed
  }, keep);
  const gone = await p.evaluate(async()=> ({n: window.__dbg.getRoot().library.length, ledger: Object.keys(await window.__shr.ledger() || {})}));
  ok(gone.n === 1 && gone.ledger.length >= 3, 'the loss: 1 track left, the other 3 recordings on the waiting list (' + gone.ledger.join(', ') + ')');
  // One of them kept as an older library's or an import's are: in audio/ by its ID.
  const moved = before.find(t=> t.name === 'Dedication');
  const movedTo = await p.evaluate(async(id)=>{
    const inv = window.__TAURI_INTERNALS__.invoke, roots = await inv('fs_roots', {}), root = Object.keys(roots).find(k=> k.startsWith('lib-'));
    const to = "37 Player's own files/audio/" + id + ".zz1.mp3";
    await inv('fs_rename', {root, from: 'music/Unknown Artist/Unknown Album/Dedication.mp3', to});
    return to;
  }, moved.id);
  downloads = [];
  await p.evaluate(()=> window.__dbg3.sync()); await sleep(2000); await waitIdle(p); await sleep(1500); await waitIdle(p);
  const after = await p.evaluate(async()=>{
    const r = window.__dbg.getRoot(), out = [];
    for(const t of r.library){ const rec = await window.__shr.audio(t.id).catch(()=> null); out.push({name: t.name, has: !!(rec && rec.blob && rec.blob.size === t.fileSize)}); }
    return {tracks: out, log: window.__sharedLog().join('\n'), ledger: Object.keys(await window.__shr.ledger() || {})};
  });
  ok(after.tracks.length === 4 && after.tracks.every(t=> t.has), 'the 3 tracks come back, each with its own recording, at its readable path or by its ID in audio/ (' + JSON.stringify(after.tracks) + ', ' + movedTo + ')');
  ok(downloads.length === 0, 'nothing downloaded (' + JSON.stringify(downloads) + ')');
  ok(/3 recordings were already in this library's folder: used again, not downloaded/.test(after.log), 'the sync log says so');
  ok(after.ledger.length === 0, 'and they\'re off the waiting list (' + after.ledger.join(', ') + ')');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
