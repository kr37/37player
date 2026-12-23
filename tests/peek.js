// The peek (2.12.015; TODO.md #15, step 3; desktop/PLAN-sharing.md): only
// the open library syncs, so another shared or followed library on this
// device used to say nothing until it was opened. Housekeeping's line now
// looks at each of them now and then, one small read each, and changes
// nothing there; what it finds newer marks the library's header on
// Playing's rail with "New", whose press opens it.
// 1. sync.php: a library shared from another device, beside one of this
//    device's own. Nothing new: nothing said. A change saved elsewhere: its
//    header says "New" (and, open, a line). Never while anything plays: no
//    read; at the first turn after. "New" pressed while playing asks first,
//    as a switch does. Opened, its round brings it in; back in the other
//    library, the mark is gone.
// 2. Google Drive, against a fake Google (fake-google.js) and the real
//    token.php: a followed offering's new edition, one read of the
//    offering's own file, then not again for six hours; opened, it comes
//    in and the mark goes. A Drive library's newest version, found with
//    one list; its sign-in gone: passed over quietly, the mark kept, the
//    open library's "sign in again" untouched.
//   node peek.js <join code>   (needs serve.sh: the app on 8861, sync.php on 8870)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), os = require('os'), {spawn, execFileSync} = require('child_process');
const google = require('./fake-google');
const APP = 'http://localhost:8861/37-player.html', CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php';
const TOKEN = 'http://127.0.0.1:8871/token.php', DRIVE = 'http://127.0.0.1:8872', SITE2 = 'http://localhost:8862', LINK_BASE = SITE2 + '/offering';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modal = p=> p.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') ? (document.querySelector('.modal')?.innerText || '') : '').catch(()=> '');
const waitFor = async (p, fn, ms, arg)=>{ for(let k=0; k<ms/200; k++){ try{ if(await p.evaluate(fn, arg)) return true; }catch(err){} await sleep(200); } return false; };
const waitModal = async (p, re, ms)=>{ for(let k=0; k<(ms||8000)/200; k++){ const m = await modal(p); if(re.test(m)) return m; await sleep(200); } return await modal(p); };
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer, pend: Object.keys((window.__dbg3.pending()||{audio:{}}).audio).length})); if((s.st==='idle'||s.st==='error') && !s.tr && !s.pend) return s; await sleep(250); } return 'timeout'; };
const settle = async p=>{ for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); } await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p37-peek-'));
const tone = (f, d)=>{ const out = path.join(tmp, f + '-' + d + '.mp3'); execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=' + f + ':d=' + d, '-c:a', 'libmp3lame', '-b:a', '64k', out]); return fs.readFileSync(out).toString('base64'); };
const TONE = tone(300, 30);
// opts.drive: the fake Google's addresses; opts.peekMs: a shared library's peek every so often (a followed one keeps its six hours)
async function device(b, name, opts){
  opts = opts || {};
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  await p.evaluateOnNewDocument((o)=>{ window.__nextReadyMs = 300; window.__playableCheckMs = 600000; window.__noAutoConverter = true; window.__noHeadsUp = true; window.__pressWaitMs = 6000; window.__followLookStartMs = 700;
    if(o.peekMs) window.__peekMs = o.peekMs;
    if(o.drive){ window.__p37TokenUrl = o.drive.token; window.__p37DriveApi = o.drive.api; window.__p37OfferingBase = o.drive.link; window.__p37DriveKey = 'test-key'; window.__p37DriveChunk = 64 * 1024; }
    try{ localStorage.setItem('37player.playingAutoHide', '0'); }catch(e){} }, opts);
  p.on('pageerror', e=>{ console.log(name, 'PAGE ERROR:', e.message); fails++; });
  p.on('dialog', d=>{ console.log(name, 'ALERT:', d.message()); d.dismiss(); });
  await p.goto(opts.url || APP, {waitUntil: 'networkidle0'}); await sleep(800); await settle(p);
  return p;
}
async function reloading(p, act, until){
  const nav = p.waitForNavigation({waitUntil: until || 'networkidle0', timeout: 30000});
  await act();
  await nav; await sleep(900);
  for(let i = 0; i < 60; i++){ if(await p.evaluate(()=> !!(window.__dbg && window.__peek && document.getElementById('btnSettings'))).catch(()=> false)) break; await sleep(250); }
  await sleep(500);
}
// Into another library: a reload, with "Switch" pressed if it asks.
const switchTo = (p, id)=> reloading(p, async ()=>{ p.evaluate((id)=> window.__lib.switchTo(id), id).catch(()=>{}); await sleep(700); await clickText(p, '.modal button', '^Switch$'); });
const railNow = p=> p.evaluate(()=>{
  const rail = document.getElementById('rail');
  return {heads: [...rail.querySelectorAll('.rail-lib-head')].map(h=>({lib: h.dataset.lib, name: h.querySelector('.rail-lib-name').textContent, open: h.classList.contains('open'), mark: (b=> b ? b.textContent + '|' + b.title + '|' + b.className : '')(h.querySelector('.rail-lib-new'))})),
    lines: [...rail.querySelectorAll('.rail-lib-new-line')].map(x=> x.textContent), rows: [...rail.querySelectorAll('.folder-head .fname, .playlist-row .pname')].map(x=> x.textContent)};
});
const headOf = async (p, id)=> (await railNow(p)).heads.find(h=> h.lib === id) || {};
const pressHead = (p, id)=> p.evaluate((id)=>{ const h = document.querySelector('#rail .rail-lib-head[data-lib="' + id + '"]'); if(h) h.click(); return !!h; }, id);
const pressNew = (p, id)=> p.evaluate((id)=>{ const b = document.querySelector('#rail .rail-lib-head[data-lib="' + id + '"] .rail-lib-new'); if(b) b.click(); return !!b; }, id);
const clickRail = (p, name)=> p.evaluate((name)=>{ const el = [...document.querySelectorAll('#rail .folder-head .fname, #rail .playlist-row .pname')].find(e=> e.textContent === name); if(!el) return false; el.parentElement.dispatchEvent(new MouseEvent('click', {bubbles: true})); return true; }, name);
const entry = (p, id)=> p.evaluate((id)=> window.__peek.entry(id), id);
const peekLog = (p, n)=> p.evaluate((n)=> window.__bglog().filter(l=> /a peek at/.test(l)).slice(-(n || 3)).map(l=> l.replace(/^.*?(a peek at)/, '$1')), n);
const ranPeek = async (p, since)=> (await p.evaluate(()=> window.__housekeeping.ran())).slice(since).filter(x=> /peeked at/.test(x[0]));
const ranCount = p=> p.evaluate(()=> window.__housekeeping.ran().length);
const NEW_SHARED = /^Something new has come into this shared library since it was last open here\. Open this library to bring it in\.$/;
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', ...(process.env.CHROME_ARGS || '').split(' ').filter(Boolean)], protocolTimeout: 120000});
  let php = null, g = null, site2 = null;
  try{
    // ================= 1. sync.php: a library shared from another device =================
    const S = await device(b, 'S');
    await S.evaluate(async(b64)=>{
      const R = window.__dbg.getRoot(), now = Date.now();
      R.library = [{id: 'm0', name: 'Main tone', album: 'Alb', artist: 'Art', filename: 'm0.mp3', duration: 30, peaks: new Array(100).fill(0.4), addedAt: now}];
      R.tree = [{id: 'plA', kind: 'playlist', name: 'Morning', order: 0, items: [{id: 'a1', kind: 'track', refId: 'm0', order: 1}]}, {id: 'plB', kind: 'playlist', name: 'Evening', order: 1, items: [{id: 'b1', kind: 'track', refId: 'm0', order: 1}]}];
      delete R.settings.starterPlaylistId;
      await window.__dbg3.put('audio', {id: 'm0', blob: new File([Uint8Array.from(atob(b64), c=> c.charCodeAt(0))], 'm0.mp3', {type: 'audio/mpeg'})});
      await window.__dbg.saveState();
    }, TONE);
    await S.evaluate((c,u)=> window.__dbg3.join(u, c, 'Office Mac'), CODE, URL_SYNC); await waitIdle(S);
    ok(await waitFor(S, ()=> window.__dbg3.status().version >= 1 && window.__dbg3.status().state === 'idle', 30000), 'a device shares its library: version ' + await S.evaluate(()=> window.__dbg3.status().version));
    await waitIdle(S);
    const R = await device(b, 'R', {peekMs: 2000});
    await R.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
    await R.evaluate((c,u)=> window.__dbg3.join(u, c, 'Room laptop'), CODE, URL_SYNC); await waitIdle(R);
    ok(await waitFor(R, ()=> window.__dbg.getRoot().tree.length === 2, 30000), 'the room\'s laptop joins it');
    await waitIdle(R); await sleep(1500); await waitIdle(R);
    const shared = await R.evaluate(()=> window.__lib.id()), v1 = await R.evaluate(()=> window.__peek.base());
    let e = await entry(R, shared);
    ok(e.peek && e.peek.kind === 'droplet' && e.peek.v === v1 && v1 >= 1 && !/code|url/.test(Object.keys(e.peek).join()), 'the shared library notes in the device\'s list the version it has, and how it is shared, nothing secret: ' + JSON.stringify(e.peek));
    await reloading(R, ()=>{ R.evaluate(()=>{ window.__lib.create('Own'); }).catch(()=>{}); }); await settle(R);
    await R.evaluate(async(b64)=>{ const r = window.__dbg.getRoot(); r.library = [{id: 'o0', name: 'Own tone', album: 'Alb', artist: 'Art', filename: 'o0.mp3', duration: 30, peaks: new Array(100).fill(0.4), addedAt: Date.now()}];
      r.tree = [{id: 'plO', kind: 'playlist', name: 'Mine', order: 0, items: [{id: 'o1', kind: 'track', refId: 'o0', order: 1}]}]; delete r.settings.starterPlaylistId;
      await window.__dbg3.put('audio', {id: 'o0', blob: new File([Uint8Array.from(atob(b64), c=> c.charCodeAt(0))], 'o0.mp3', {type: 'audio/mpeg'})});
      await window.__dbg.saveState(); }, TONE);
    await R.evaluate(()=> window.__dbg.setMode('playing')); await sleep(400);
    const own = await R.evaluate(()=> window.__lib.id());
    const line = await R.evaluate(()=> window.__housekeeping.table().find(l=> /peeked at/.test(l.name)));
    ok(own !== shared && line && line.name === 'the other libraries peeked at' && line.heavy && line.every === await R.evaluate(()=> window.__housekeeping.every()), 'in a library of its own beside it; housekeeping has the line, asked every turn, heavy (never while anything plays)');
    ok((await entry(R, own)).peek === undefined, 'a library that isn\'t shared notes nothing');
    // nothing new: nothing said
    await R.evaluate(()=> window.__peek.others());
    e = await entry(R, shared);
    let h = await headOf(R, shared);
    ok(e.peeked && Date.now() - e.peeked.at < 10000 && e.peeked.seen === v1 && !h.mark && !(await peekLog(R)).length, 'a peek finds nothing newer than it has: no mark, nothing in the log: ' + JSON.stringify(e.peeked));
    // a change saved on the other device
    await S.evaluate(async()=>{ window.__dbg.getRoot().tree.find(n=> n.id === 'plA').name = 'Dawn'; await window.__dbg.saveState(); });
    ok(await waitFor(S, (v)=> window.__dbg3.status().version > v && window.__dbg3.status().state === 'idle', 40000, v1), 'the other device saves a change: version ' + await S.evaluate(()=> window.__dbg3.status().version));
    const v2 = await S.evaluate(()=> window.__dbg3.status().version);
    await R.evaluate(()=> window.__peek.others());
    h = await headOf(R, shared);
    let lg = await peekLog(R, 1);
    ok(/^New\|/.test(h.mark) && NEW_SHARED.test(h.mark.split('|')[1]) && /backup-indicator warn/.test(h.mark), 'the next peek finds it: the shared library\'s header says "New", in the look of the top bar\'s "new in the shared library", and says why: ' + h.mark.split('|')[1]);
    ok(new RegExp('version ' + v2 + ' is in its shared library \\(this device has ' + v1 + '\\); its header is marked').test(lg[0] || ''), 'the background log says so: ' + lg[0]);
    ok(await R.evaluate(()=> window.__dbg.getRoot().tree.map(n=> n.name).join()) === 'Mine' && !(await modal(R)), 'nothing of it is brought in here, and nothing is asked');
    // open, its header says it in a line too
    await pressHead(R, shared); await sleep(1200);
    let rn = await railNow(R);
    ok(rn.lines.length === 1 && /^Something new has come into this shared library since it was last open here\. Open this library to bring it in\. →$/.test(rn.lines[0]) && rn.rows.includes('Morning'), 'its header opened: a line says it too, above what this device has of it: ' + rn.lines[0]);
    await R.screenshot({path: 'shots/peek-rail.png'});
    // never while anything plays
    await pressHead(R, own); await sleep(600);
    await clickRail(R, 'Mine'); await sleep(400);
    await R.evaluate(()=> document.getElementById('btnStartPlaylist').click());
    ok(await waitFor(R, ()=> !window.__st().paused && window.__st().t > 0.15, 10000), 'a track of this library plays');
    await S.evaluate(async()=>{ window.__dbg.getRoot().tree.find(n=> n.id === 'plB').name = 'Dusk'; await window.__dbg.saveState(); });
    await waitFor(S, (v)=> window.__dbg3.status().version > v && window.__dbg3.status().state === 'idle', 40000, v2);
    const v3 = await S.evaluate(()=> window.__dbg3.status().version);
    const PEEK_LINE = 'the other libraries peeked at', due = p=> p.evaluate((n)=> window.__housekeeping.setLast(n, 0), PEEK_LINE); // (its turn come)
    let n0 = await ranCount(R);
    await due(R);
    await R.evaluate(()=> window.__housekeeping.turn());
    e = await entry(R, shared);
    ok(!(await ranPeek(R, n0)).length && e.peeked.seen === v2, 'while it plays, housekeeping\'s turn makes no peek (another change saved meanwhile, version ' + v3 + ')');
    await pressHead(R, shared); await sleep(600);
    await pressNew(R, shared);
    let m = await waitModal(R, /Switch/, 5000);
    ok(/Switch/.test(m) && await R.evaluate(()=> window.__lib.id()) !== null, '"New" pressed while it plays asks first, as any switch does: ' + m.replace(/\n+/g, ' | ').slice(0, 140));
    await clickText(R, '.modal button', '^Cancel$'); await sleep(500);
    ok(await R.evaluate((own)=> window.__lib.id() === own && !window.__st().paused, own), 'cancelled: still in this library, still playing');
    await R.evaluate(()=> document.getElementById('btnPlay').click());
    await waitFor(R, ()=> window.__st().paused, 5000); await sleep(300);
    n0 = await ranCount(R);
    await due(R);
    await R.evaluate(()=> window.__housekeeping.turn());
    const ranAfter = await ranPeek(R, n0);
    e = await entry(R, shared);
    ok(ranAfter.length === 1 && ranAfter[0][2] === 'done' && e.peeked.seen === v3, 'stopped: the first turn after peeks, and finds version ' + v3 + ' (' + JSON.stringify(ranAfter) + ')');
    // "New" pressed: that library opens, and its round brings it in
    await reloading(R, ()=> pressNew(R, shared));
    await settle(R);
    ok(await R.evaluate((s)=> window.__lib.id() === s, shared), '"New" pressed: the shared library opens');
    ok(await waitFor(R, ()=> window.__dbg.getRoot().tree.map(n=> n.name).sort().join() === 'Dawn,Dusk', 30000), 'its round brings in what was new: ' + await R.evaluate(()=> window.__dbg.getRoot().tree.map(n=> n.name).join()));
    await waitIdle(R); await sleep(800);
    e = await entry(R, shared);
    ok(e.peek.v === v3 && !e.peeked.seen, 'its note says the version it has now, and what the peek found is here: ' + JSON.stringify(e));
    await switchTo(R, own);
    await R.evaluate(()=> window.__dbg.setMode('playing')); await sleep(400);
    h = await headOf(R, shared);
    ok(await R.evaluate((o)=> window.__lib.id() === o, own) && !h.mark, 'back in its own library: no mark on the shared library\'s header');
    await R.evaluate(()=> window.__peek.others());
    ok(!(await headOf(R, shared)).mark, 'and the next peek finds nothing newer');
    await S.close(); await R.close();

    // ================= 2. Google Drive: a followed offering, a Drive library =================
    const cfgFile = path.join(__dirname, 'syncdata', 'google-config.php');
    fs.mkdirSync(path.dirname(cfgFile), {recursive: true});
    fs.writeFileSync(cfgFile, `<?php\ndefine('GOOGLE_CLIENT_ID', 'test-client');\ndefine('GOOGLE_CLIENT_SECRET', 'test-secret');\ndefine('ALLOWED_ORIGINS', ['http://localhost:8861']);\ndefine('TOKEN_URL', '${TOKEN}');\n`);
    php = spawn('php', ['-S', '127.0.0.1:8871', '-t', '..'], {cwd: __dirname, env: Object.assign({}, process.env, {P37_GOOGLE_CONFIG: cfgFile, P37_GOOGLE_TOKEN_ENDPOINT: DRIVE + '/token', P37_GOOGLE_AUTH_ENDPOINT: DRIVE + '/o/oauth2/v2/auth'}), stdio: 'ignore'});
    g = google.start(8872);
    const page2 = ()=> fs.readFileSync(path.join(__dirname, 'www', '37-player.html'));
    site2 = require('http').createServer((req, res)=>{ const u = req.url.split('?')[0]; if(u === '/offering' || u === '/37-player.html'){ res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); res.end(page2()); } else { res.writeHead(404); res.end(); } }).listen(8862);
    await sleep(800);
    const drive = {token: TOKEN, api: DRIVE, link: LINK_BASE};
    const A = await device(b, 'A', {drive, peekMs: 2000});
    await A.evaluate(async(b64)=>{
      const R = window.__dbg.getRoot(), now = Date.now();
      R.library = [{id: 'm0', name: 'Main tone', album: 'Alb', artist: 'Art', filename: 'm0.mp3', duration: 30, peaks: new Array(100).fill(0.4), addedAt: now}];
      R.tree = [{id: 'pApart', kind: 'playlist', name: 'Apart', order: 0, items: [{id: 'ap1', kind: 'track', refId: 'm0', order: 0}]}];
      delete R.settings.starterPlaylistId;
      await window.__dbg3.put('audio', {id: 'm0', blob: new File([Uint8Array.from(atob(b64), c=> c.charCodeAt(0))], 'm0.mp3', {type: 'audio/mpeg'})});
      await window.__dbg.saveState();
    }, TONE);
    await A.evaluate(()=>{ window.__dbg.setMode('editing'); if(!document.getElementById('settingsPage')) document.getElementById('btnSettings').click(); }); await sleep(400);
    await A.evaluate(()=>{ const n = [...document.querySelectorAll('.settings-nav-item')].find(x=> /^Shared library$/.test(x.textContent.trim())); if(n) n.click(); }); await sleep(500);
    await A.evaluate(()=> document.getElementById('shJoinOrCreate').click()); await sleep(300);
    await A.evaluate(()=>{ document.querySelector('input[name=sjWhere][value=gdrive]').click(); document.getElementById('sjNext').click(); }); await sleep(300);
    { const nav = A.waitForNavigation({waitUntil: 'networkidle0', timeout: 30000}); await A.evaluate(()=> document.getElementById('sjGo').click()); await nav; await sleep(1200);
      for(let i = 0; i < 60; i++){ if(await A.evaluate(()=> !!(window.__dbg && document.getElementById('btnSettings'))).catch(()=> false)) break; await sleep(250); } await sleep(600); }
    await A.evaluate(()=>{ document.getElementById('drName').value = 'IKRC'; document.getElementById('drDevice').value = 'Laptop'; document.getElementById('drGo').click(); });
    for(let k=0; k<40; k++){ if(await clickText(A, '.modal button', '^Do it now$')) break; await sleep(250); }
    await sleep(1000); await waitIdle(A);
    const cfgA = await A.evaluate(()=> window.__dbg.getRoot().settings.sharedLibrary);
    ok(cfgA && cfgA.kind === 'gdrive', 'a library on Google Drive');
    await A.evaluate(()=>{ document.getElementById('settingsClose')?.click(); localStorage.setItem(window.__offer.saidKey, '1'); });
    A.evaluate(()=> window.__offer.make({type: 'playlist', id: 'pApart'})).catch(()=>{});
    m = await waitModal(A, /The offering is ready/, 40000);
    await clickText(A, '.modal button', '^Close$'); await sleep(500);
    if(await modal(A)){ await A.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(b=> b.click())); await sleep(400); }
    const offDir = [...g.files.values()].find(f=> f.name === 'Offerings' && f.mimeType === 'application/vnd.google-apps.folder');
    const oA = offDir && [...g.files.values()].find(f=> f.parents.includes(offDir.id));
    ok(!!oA, 'it offers the playlist "Apart"');
    const tkA = 'g.' + oA.id, READ_A = 'GET /drive/v3/files/' + oA.id + '?alt=media';
    // the taker follows it, then goes back to its own library
    const C = await device(b, 'C', {drive: {api: DRIVE, link: LINK_BASE}, url: SITE2 + '/37-player.html'});
    const mainId = await C.evaluate(()=> window.__lib.id());
    await C.evaluate((tk)=> window.__offerTake.open(tk), tkA);
    await waitModal(C, /Follow it/, 15000);
    await reloading(C, ()=> C.evaluate(()=> document.querySelector('#offerCardBody [data-act="offerFollowBtn"]').click()));
    await waitFor(C, ()=> window.__follow.info() && window.__follow.info().edition === 1, 20000);
    const folId = await C.evaluate(()=> window.__lib.id());
    await switchTo(C, mainId);
    await C.evaluate(()=> window.__dbg.setMode('playing')); await sleep(400);
    e = await entry(C, folId);
    ok(folId !== mainId && e.follows && e.follows.edition === 1 && e.peek === undefined, 'a taker follows it, and is back in its own library');
    // the giver publishes edition 2
    await A.evaluate(async()=>{ window.__dbg.getRoot().tree[0].items.push({id: 'sil', kind: 'silence', seconds: 5, name: 'A breath', order: 1}); await window.__dbg.saveState(); });
    A.evaluate((id)=> window.__offer.publish(id), oA.id).catch(()=>{});
    await waitModal(A, /Publish edition 2 of/, 20000);
    await A.evaluate(()=> document.getElementById('askGo').click());
    m = await waitModal(A, /Edition 2 is published/, 40000);
    await clickText(A, '.modal button', '^Close$'); await sleep(400);
    ok(/Edition 2 is published/.test(m), 'the giver publishes edition 2');
    g.keyReads.length = 0;
    await C.evaluate(()=> window.__peek.others());
    h = await headOf(C, folId);
    lg = await peekLog(C, 1);
    ok(g.keyReads.length === 1 && g.keyReads[0] === READ_A, 'the taker\'s peek is one read, of the offering\'s own file (' + g.keyReads.join(', ') + ')');
    ok(/^New\|Edition 2 of this offering is out\. Open this library to bring it in\.\|/.test(h.mark) && /“Apart”: edition 2 is out \(this device has 1\); its header is marked/.test(lg[0] || ''), 'the followed library\'s header says "New": ' + h.mark.split('|')[1] + ' (' + lg[0] + ')');
    ok(await C.evaluate(()=> !window.__follow.info()), 'nothing of it is brought in here (this library isn\'t a followed one)');
    g.keyReads.length = 0;
    await C.evaluate(()=> window.__peek.others());
    ok(!g.keyReads.length, 'a followed offering is peeked at no more often than its own look: not again within six hours');
    await reloading(C, ()=> pressNew(C, folId));
    ok(await waitFor(C, ()=> window.__follow.info() && window.__follow.info().edition === 2, 20000), '"New" pressed: the followed library opens, and its look brings edition 2 in');
    await sleep(600);
    e = await entry(C, folId);
    ok(e.follows.edition === 2 && !e.peeked.seen, 'and what the peek found is here: ' + JSON.stringify(e.peeked));
    await switchTo(C, mainId);
    await C.evaluate(()=> window.__dbg.setMode('playing')); await sleep(400);
    ok(!(await headOf(C, folId)).mark, 'back in the taker\'s own library: no mark');
    // ---- a Drive library peeked at, from another library on the giver's device
    const ikrc = await A.evaluate(()=> window.__lib.id()), vA = await A.evaluate(()=> window.__peek.base());
    e = await entry(A, ikrc);
    ok(e.peek && e.peek.kind === 'gdrive' && e.peek.v === vA && vA >= 1, 'the Drive library notes its version: ' + JSON.stringify(e.peek));
    await reloading(A, ()=>{ A.evaluate(()=>{ window.__lib.create('Own'); }).catch(()=>{}); }); await settle(A);
    await A.evaluate(()=> window.__dbg.setMode('playing')); await sleep(400);
    g.calls.length = 0;
    await A.evaluate(()=> window.__peek.others());
    e = await entry(A, ikrc);
    const lists = g.calls.filter(c=> /^GET \/drive\/v3\/files$/.test(c));
    ok(e.peeked && e.peeked.seen === vA && !(await headOf(A, ikrc)).mark && lists.length >= 1 && lists.length <= 2, 'from another library, a peek at it finds nothing newer: ' + g.calls.join(', '));
    // another device's save: the next version's file in its folder
    const pad = n=> String(n).padStart(6, '0');
    const newest = [...g.files.values()].filter(f=> !f.trashed && /^\d{6}\.json(\.gz)?$/.test(f.name || '') && f.name.startsWith(pad(vA))).pop();
    ok(!!newest, 'its newest version\'s file is in its folder (' + (newest && newest.name) + ')');
    g.files.set('peekNext', Object.assign({}, newest, {id: 'peekNext', name: newest.name.replace(pad(vA), pad(vA + 1)), createdTime: new Date().toISOString()}));
    await A.evaluate(()=> window.__peek.others());
    h = await headOf(A, ikrc);
    ok(/^New\|/.test(h.mark) && NEW_SHARED.test(h.mark.split('|')[1]), 'another device saved version ' + (vA + 1) + ': its header says "New"');
    // its sign-in gone: passed over quietly
    g.revokeRefresh();
    await A.evaluate(()=> window.__peek.others());
    h = await headOf(A, ikrc);
    lg = await peekLog(A, 1);
    const dv = await A.evaluate(()=> window.__peek.drive());
    ok(/^New\|/.test(h.mark) && /passed over \(sign-in needed\)/.test(lg[0] || '') && !dv.signin && !dv.gone && !(await modal(A)), 'its sign-in gone: passed over quietly, the mark kept, and the open library\'s "sign in again" and "folder gone" untouched (' + lg[0] + ')');
    await A.evaluate(()=> window.__peek.others());
    ok((await peekLog(A, 3)).filter(l=> /passed over/.test(l)).length === 1, 'and said once while it lasts');
  }catch(err){ console.log('FAIL the test stopped: ' + (err && err.stack || err)); fails++; }
  await b.close(); if(g && g.close) g.close(); if(site2) site2.close(); if(php) php.kill();
  console.log(fails ? 'FAILURES: ' + fails : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
