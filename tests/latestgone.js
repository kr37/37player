// A shared library whose newest version couldn't be read on the server
// (kr37's MacBook, 29 Nov 2026, report 2026-11-29-211719-bc7517: the
// droplet's disk most likely full, its "latest" file written empty, so
// sync.php answered "no versions at all": version 0, and null for the
// list). The page took that for a shared library someone had emptied: its
// merge removed every track and playlist here but the playlist just
// changed, and its 4 tracks (2,794 before), and saved that as version 1,
// over the real version 1. Both sides are fixed (2.8.002):
// The page, with a device of 6 tracks in 2 playlists at version 3 that
// changes one playlist and syncs, the server answering as sync.php did
// (the answers stood in for here):
// - version 0 and no list: nothing here is removed, the sync stops with an
//   error and says why, nothing is saved to the shared library;
// - an older version than this device's, in full or as "not modified" to
//   the version the page still has: the same;
// - the real answers again: the change goes up as usual.
// sync.php, with its "latest" file emptied, missing, or naming a version
// that isn't there: it answers with the newest version kept; a save then
// becomes the next version, and no version is ever written over; with
// "latest" behind the versions kept, a save is refused (500); an upload
// that would leave less than the reserve free is refused (507, "out of
// space").
//   node latestgone.js <code>
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), crypto = require('crypto'), {spawn} = require('child_process');
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php';
const DIR = path.join(__dirname, 'syncdata', String(CODE || '').split(' ')[0]);
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const waitIdle = async (p)=>{ for(let k=0;k<300;k++){ const s = await p.evaluate(()=> window.__dbg3.status().state); if(s!=='syncing') return; await sleep(200); } };
const counts = (p)=> p.evaluate(()=>{ const r = window.__dbg.getRoot(); let pls = 0; (function w(a){ (a || []).forEach(n=>{ if(n.kind === 'playlist') pls++; if(n.children) w(n.children); }); })(r.tree); return {tracks: r.library.length, playlists: pls, status: window.__dbg3.status().state}; });
const latestFile = path.join(DIR, 'latest');
const latest = ()=> fs.readFileSync(latestFile, 'utf8').trim();
// Every version's file, as it is (the bug saved over version 1).
const versionsNow = ()=> fs.readdirSync(path.join(DIR, 'state')).filter(n=> /^\d+\.json\.gz$/.test(n)).sort().map(n=> n + ':' + crypto.createHash('sha1').update(fs.readFileSync(path.join(DIR, 'state', n))).digest('hex').slice(0, 8)).join(' ');
const ask = (q, o)=> fetch(URL_SYNC + '?' + q, Object.assign({headers: {'X-Library': encodeURIComponent(CODE)}}, o || {}));
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width:1300,height:900});
  p.on('pageerror', e=>console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.dismiss());
  // The server's answers to "op=state" (GET) can be stood in for: as sync.php
  // answered before 2.8.002 with "latest" written empty, or an older version.
  let standIn = null;
  await p.setRequestInterception(true);
  p.on('request', async r=>{
    if(standIn && r.method() === 'GET' && /[?&]op=state/.test(r.url()) && !/[?&]version=/.test(r.url())){
      const cors = {'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'X-Version, X-Library-Name, X-Accepts-Gzip, X-Sync-Version'};
      if(standIn.kind === 'none') return r.respond({status: 200, contentType: 'application/json', headers: Object.assign({'X-Version': '0', 'X-Library-Name': 'Test', 'X-Accepts-Gzip': '1'}, cors), body: 'null'});
      const have = /[?&]have=(\d+)/.exec(r.url());
      // ("Not modified" stood in for only in Chrome: WebKit's test browser never finishes a fetch given a 304 by hand.)
      if(standIn.kind === 'older' && have && +have[1] === standIn.v && process.env.ENGINE !== 'webkit') return r.respond({status: 304, headers: Object.assign({'X-Version': String(standIn.v)}, cors), body: ''});
      if(standIn.kind === 'older') return r.respond({status: 200, contentType: 'application/json', headers: Object.assign({'X-Version': String(standIn.v), 'X-Library-Name': 'Test', 'X-Accepts-Gzip': '1'}, cors), body: standIn.body});
    }
    r.continue();
  });
  await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  // 6 tracks: A1–A3 in "Puja", B1–B3 in "Talks".
  await p.evaluate(async()=>{
    const r = window.__dbg.getRoot(); const blob = await (await fetch('ten.mp3')).blob();
    const peaks = Array.from({length: 720}, (_, i)=> 0.2 + (i % 5) / 10);
    const ids = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3'];
    r.library = ids.map(id=> ({id, name: 'Track ' + id, filename: id + '.mp3', fileType: 'mp3', fileSize: blob.size, duration: 600, peaks}));
    for(const id of ids) await window.__dbg3.put('audio', {id, blob});
    const items = (xs)=> xs.map((x, k)=> ({id: 'i' + x, kind: 'track', refId: x, order: k}));
    r.tree = [{id: 'plA', kind: 'playlist', name: 'Puja', order: 0, items: items(['A1', 'A2', 'A3'])}, {id: 'plB', kind: 'playlist', name: 'Talks', order: 1, items: items(['B1', 'B2', 'B3'])}];
    delete r.settings.starterPlaylistId; r.settings.levelMode = 'off';
    await window.__dbg.saveState();
  });
  await p.evaluate((c,u)=> window.__dbg3.join(u,c,'MacBook'), CODE, URL_SYNC); await waitIdle(p); await sleep(2500); await waitIdle(p);
  await p.evaluate(()=> window.__dbg3.sync()); await sleep(1200); await waitIdle(p);
  // Two more versions, so that one behind is a real older one.
  for(const nm of ['Talks (1)', 'Talks (2)']){ await p.evaluate(async(nm)=>{ window.__dbg.getRoot().tree.find(n=> n.id === 'plB').name = nm; await window.__dbg.saveState(); }, nm); await p.evaluate(()=> window.__dbg3.sync()); await sleep(1200); await waitIdle(p); }
  let c = await counts(p);
  const good = +latest();
  ok(c.tracks === 6 && c.playlists === 2 && good >= 3, 'joined: 6 tracks, 2 playlists, the shared library at version ' + good);
  // ---- The page ----
  // The change that made the Mac sync: an item taken out of "Puja".
  const edit = ()=> p.evaluate(async()=>{ const r = window.__dbg.getRoot(); const pl = r.tree.find(n=> n.id === 'plA'); pl.items = pl.items.slice(0, -1); await window.__dbg.saveState(); });
  const tryWith = async(si)=>{
    standIn = si; const before = versionsNow();
    await edit();
    await p.evaluate(()=> window.__dbg3.sync()); await sleep(1500); await waitIdle(p);
    return {c: await counts(p), same: versionsNow() === before, log: (await p.evaluate(()=> window.__sharedLog())).slice(-1)[0] || ''};
  };
  let r = await tryWith({kind: 'none'});
  ok(r.c.tracks === 6 && r.c.playlists === 2, 'the server says no versions at all (as sync.php did with "latest" empty): nothing here is removed (' + r.c.tracks + ' tracks, ' + r.c.playlists + ' playlists)');
  ok(r.c.status === 'error' && r.same, 'the sync stops with an error, and nothing is saved to the shared library (' + r.c.status + ')');
  ok(/went back from version \d+ to 0/.test(r.log), 'the sync log says why: ' + JSON.stringify(r.log));
  const older = good - 1, olderBody = await (await ask('op=state&version=' + older, {headers: {'X-Library': encodeURIComponent(CODE), 'Accept-Encoding': 'identity'}})).text();
  r = await tryWith({kind: 'older', v: older, body: olderBody});
  ok(r.c.tracks === 6 && r.c.playlists === 2 && r.c.status === 'error' && r.same && new RegExp('went back from version ' + good + ' to ' + older).test(r.log), 'the same when the server says an older version than this device has (' + older + ' < ' + good + '), in full or "not modified": ' + JSON.stringify(r.log));
  standIn = null;
  await p.evaluate(()=> window.__dbg3.sync()); await sleep(1500); await waitIdle(p);
  c = await counts(p);
  const after = +latest();
  ok(c.tracks === 6 && c.status !== 'error' && after === good + 1, 'with the real answers again: the change is saved as version ' + after + ', nothing lost (' + c.tracks + ' tracks, ' + c.status + ')');
  // ---- sync.php ----
  const serverSays = async()=>{ const res = await ask('op=state'); const doc = await res.json(); return {v: +res.headers.get('X-Version'), tracks: doc ? doc.tracks.length : null}; };
  for(const [label, breakIt] of [['empty', ()=> fs.writeFileSync(latestFile, '')], ['missing', ()=> fs.unlinkSync(latestFile)], ['naming a version that isn\'t there', ()=> fs.writeFileSync(latestFile, String(after + 7))]]){
    breakIt();
    const s = await serverSays();
    ok(s.v === after && s.tracks === 6, 'sync.php, "latest" ' + label + ': it answers with the newest version kept (' + s.v + ', ' + s.tracks + ' tracks)');
    fs.writeFileSync(latestFile, String(after));
  }
  fs.writeFileSync(latestFile, '');
  const doc = await (await ask('op=state')).json();
  doc.tree[0].name = 'Puja (saved with "latest" empty)';
  const before = versionsNow();
  let res = await ask('op=state&base=' + after, {method: 'POST', headers: {'X-Library': encodeURIComponent(CODE), 'Content-Type': 'application/json'}, body: JSON.stringify(doc)});
  const saved = res.ok ? (await res.json()).version : null;
  ok(saved === after + 1 && latest() === String(after + 1) && versionsNow().startsWith(before), 'a save then is the next version (' + saved + '), and "latest" names it; the versions before are as they were');
  // "latest" behind the versions kept: a save would write over one.
  fs.writeFileSync(latestFile, String(after));
  const kept = versionsNow();
  res = await ask('op=state&base=' + after, {method: 'POST', headers: {'X-Library': encodeURIComponent(CODE), 'Content-Type': 'application/json'}, body: JSON.stringify(doc)});
  ok(res.status === 500 && versionsNow() === kept, '"latest" behind the versions kept: a save is refused (' + res.status + '), no version written over');
  fs.writeFileSync(latestFile, String(after + 1));
  // The reserve: a second sync.php that wants more space free than this disk has.
  // (On a port nothing else has: 8871 is the Drive tests' token server, and one left running by a test that stopped would answer here instead, with 403.)
  const port = await new Promise(done=>{ const srv = require('net').createServer(); srv.listen(0, '127.0.0.1', ()=>{ const n = srv.address().port; srv.close(()=> done(n)); }); });
  const php = spawn('php', ['-S', '127.0.0.1:' + port, '-t', path.join(__dirname, '..')], {env: Object.assign({}, process.env, {SYNC37_DATA_DIR: path.join(__dirname, 'syncdata'), SYNC37_RESERVE_BYTES: String(1e15)}), stdio: 'ignore'});
  await sleep(1200);
  try{
    const body = Buffer.alloc(100000, 7);
    res = await fetch('http://127.0.0.1:' + port + '/sync.php?op=file&kind=audio&name=X9.1', {method: 'PUT', headers: {'X-Library': encodeURIComponent(CODE)}, body});
    const r1 = res.status;
    res = await fetch('http://127.0.0.1:' + port + '/sync.php?op=file&kind=audio&name=X9.1&at=0&total=200000', {method: 'PUT', headers: {'X-Library': encodeURIComponent(CODE)}, body});
    ok(r1 === 507 && res.status === 507 && !fs.existsSync(path.join(DIR, 'audio', 'X9.1')) && !fs.existsSync(path.join(DIR, 'audio', 'X9.1.part')), 'an upload that would leave less than the reserve free is refused, whole or in pieces (' + r1 + ', ' + res.status + '), nothing kept');
    res = await fetch('http://127.0.0.1:' + port + '/sync.php?op=state', {headers: {'X-Library': encodeURIComponent(CODE)}});
    ok(res.ok && +res.headers.get('X-Version') === after + 1, 'while the list can still be read (' + res.status + ')');
  } finally { php.kill(); }
  console.log(fails ? fails+' FAILED' : 'ALL OK'); await b.close();
})();
