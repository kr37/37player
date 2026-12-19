// Recordings already in a folder library aren't downloaded again (2.8.003;
// kr37's MacBook, 29 Nov 2026, report 2026-11-29-211719-bc7517). A merge
// with a shared library its server had lost took 2,790 tracks out of the
// library, their records with them; their recordings stayed in the folder,
// on the waiting list to be tidied a day later. Once the server was put
// right, the tracks came back from the shared library, and every recording
// would have been downloaded again, over a phone's hotspot. (Since 2.8.004
// a sync's removal keeps the records aside 36 hours, for Undo: undosync.js;
// this is for the files of a loss without them.) Here, through
// the tests' stand-in shell: a library of 4 tracks (two with the same
// name, so one is "… (2)"), joined; then the same loss: the shared list
// with only one of them applied here, the tracks gone, the records too;
// then a sync with the shared library as it was:
// - the 3 tracks come back (one of them moved meanwhile into audio/ by its
//   ID, as an older library or an import keeps it), nothing is downloaded,
//   each with its own
//   recording, which the folder's tidy then takes off the waiting list;
//   the log says so.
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
  // The loss: the shared list with only one track, applied here: the longer
  // Migtsema. (It was the library's first track, which is in no set order:
  // when that was Dedication, the test then moved the kept track's own
  // recording into audio/, and it "failed" about 1 run in 3.)
  const keep = before.filter(t=> t.name === 'Migtsema').sort((a, b)=> b.size - a.size)[0].id;
  await p.evaluate(async(keep)=>{
    const full = window.__shr.doc(), base = await window.__shr.loadBase();
    const small = JSON.parse(JSON.stringify(full));
    small.tracks = small.tracks.filter(t=> t.id === keep);
    (function w(a){ (a || []).forEach(n=>{ if(n.items) n.items = n.items.filter(it=> it.kind !== 'track' || it.refId === keep); if(n.children) w(n.children); }); })(small.tree);
    await window.__shr.apply(small);
    // As it was before 2.8.004: the removed tracks' records deleted at once (now they're kept aside 36 hours).
    await window.__shr.dropKept(full.tracks.map(t=> t.id).filter(id=> id !== keep));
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
    const st = await inv('fs_stat', {root, path: to}).catch(()=> null);
    return {to, size: st ? st.size : null};
  }, moved.id);
  // (WebKit's stand-in for the shell can't always move a file whole: then
  // that one isn't asked of the page, since it isn't in the folder to find.)
  const movedOk = movedTo.size === moved.size;
  if(!movedOk) console.log('note: the stand-in shell moved Dedication to ' + movedTo.size + ' bytes of ' + moved.size + ' in this engine: not counted');
  downloads = [];
  await p.evaluate(()=> window.__dbg3.sync()); await sleep(2000); await waitIdle(p); await sleep(1500); await waitIdle(p);
  const after = await p.evaluate(async(keep)=>{
    const r = window.__dbg.getRoot(), out = [];
    for(const t of r.library){ const rec = await window.__shr.audio(t.id).catch(()=> null); out.push({name: t.name, has: !!(rec && rec.blob && rec.blob.size === t.fileSize)}); }
    // The folder's tidy, as it runs when the library opens and every 6 hours:
    // what a record points at comes off the waiting list.
    await window.__shr.tidy();
    // Where each brought-back track's record points now (it may have moved
    // to its readable name meanwhile).
    const at = [];
    for(const t of r.library){ if(t.id === keep) continue; const raw = await window.__shr.raw(t.id).catch(()=> null); const b = raw && raw.blob; if(b) at.push(b.$path ? '/' + b.$path : 'audio/' + b.$blob); }
    return {tracks: out, at, log: window.__sharedLog().join('\n'), ledger: Object.keys(await window.__shr.ledger() || {})};
  }, keep);
  ok(after.tracks.length === 4 && after.tracks.every(t=> t.has || (!movedOk && t.name === 'Dedication')), 'the 3 tracks come back, each with its own recording, at its readable path or by its ID in audio/ (' + JSON.stringify(after.tracks) + ', ' + movedTo.to + ')');
  ok(downloads.length === 0, 'nothing downloaded (' + JSON.stringify(downloads) + ')');
  ok(new RegExp((movedOk ? 3 : 2) + " recordings( and \\d+ artwork)? already on this device: used again, not downloaded").test(after.log), 'the sync log says so');
  const still = after.at.filter(x=> after.ledger.some(k=> k.toLowerCase() === x.toLowerCase()));
  ok(after.at.length === (movedOk ? 3 : 2) && !still.length, 'and the folder\'s tidy takes them off the waiting list (' + after.at.join(', ') + (still.length ? '; still on it: ' + still.join(', ') : '') + ')');
  // Why a recording isn't found (2.8.010): the loss again, then one
  // recording renamed in its folder, another moved out of it (the other
  // Migtsema, another size, still has its name). The sync log says how
  // many, and why, with examples.
  await p.evaluate(async(keep)=>{
    const full = window.__shr.doc(), base = await window.__shr.loadBase();
    const small = JSON.parse(JSON.stringify(full));
    small.tracks = small.tracks.filter(t=> t.id === keep);
    (function w(a){ (a || []).forEach(n=>{ if(n.items) n.items = n.items.filter(it=> it.kind !== 'track' || it.refId === keep); if(n.children) w(n.children); }); })(small.tree);
    await window.__shr.apply(small);
    await window.__shr.dropKept(full.tracks.map(t=> t.id).filter(id=> id !== keep));
    await window.__shr.saveBase({version: base.version, doc: small});
  }, keep);
  const paths = after.at.filter(x=> x.startsWith('/music/')).map(x=> x.slice(1));
  const moves = await p.evaluate(async(paths)=>{
    const inv = window.__TAURI_INTERNALS__.invoke, roots = await inv('fs_roots', {}), root = Object.keys(roots).find(k=> k.startsWith('lib-'));
    const g = paths.find(x=> /Gyalwa/.test(x)), m = paths.find(x=> /Migtsema/.test(x));
    const out = [];
    if(g){ const to = g.replace(/Gyalwa(\.mp3)$/, 'Gyalwa, renamed$1'); await inv('fs_rename', {root, from: g, to}); out.push(to); }
    if(m){ const to = 'music/Elsewhere/' + m.split('/').pop(); await inv('fs_rename', {root, from: m, to}); out.push(to); }
    return out;
  }, paths);
  await p.evaluate(()=> window.__dbg3.sync()); await sleep(2000); await waitIdle(p); await sleep(1500); await waitIdle(p);
  const why = await p.evaluate(()=> window.__sharedLog().filter(l=> /not found in this library's folder/.test(l)).pop() || '');
  // (Which file is where after the first part varies a little by run: each
  // moved one is asked about only if it was moved.)
  const gMoved = moves.some(x=> /Gyalwa, renamed/.test(x)), mMoved = moves.some(x=> /Elsewhere/.test(x));
  ok(moves.length >= 1 && /not found in this library's folder: \d+ recordings?, fetched from the shared library when it has them/.test(why)
    && (!gMoved || /that size in its folder under another name \(for example “Gyalwa”.*Gyalwa, renamed\.mp3\)/.test(why))
    && (!mMoved || /(that name in its folder but another size|not in its folder) \(for example “Migtsema”/.test(why)), 'a recording not found: the log says why (' + why + '; moved: ' + moves.join(', ') + '; records at: ' + after.at.join(', ') + ')');
  // Looked for once (2.8.028, the timing audit's fix 2 a): a track still
  // on its way whose recording isn't in the folder is looked for at the
  // first pass, and not again at the next two, which say nothing more;
  // looking again (Sync now, the window back on screen) looks and says so.
  const once = await p.evaluate(async()=>{
    const r = window.__dbg.getRoot();
    r.library.push({id: 'nf1', name: 'Not in the folder', filename: 'nf1.mp3', fileType: 'mp3', duration: 1, fileSize: 12345, audioRev: 'rnf1'});
    const pend = await window.__rcv.loadPending(); pend.audio.nf1 = 'rnf1'; await window.__rcv.savePending();
    const said = ()=> window.__sharedLog().filter(l=> /not found in this library's folder: 1 recording,/.test(l) && /Not in the folder/.test(l)).length;
    const out = {};
    await window.__rcv.pass(); out.first = said(); out.misses = window.__rcv.misses();
    await window.__rcv.pass(); await window.__rcv.pass(); out.later = said(); out.misses2 = window.__rcv.misses();
    window.__rcv.lookAgain(true); await window.__rcv.pass(); out.again = said();
    delete pend.audio.nf1; await window.__rcv.savePending();
    r.library = r.library.filter(t=> t.id !== 'nf1');
    return out;
  });
  ok(once.first === 1 && once.later === 1 && once.misses2 === once.misses && once.again === 2, 'a recording not in the folder: looked for once, said once; looked for again when asked (' + JSON.stringify(once) + ')');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
