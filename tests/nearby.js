// Nearby, step 1 (2.13.016; desktop/PLAN-nearby.md): a room in sync.php, and
// a recording carried from the giver's device over the connection into
// storage. No screens yet: the pages are driven through the hooks.
// The room, by itself: there only while its giver is (made by the giver's
// key, which sync.php works the name out from; asked for before, an empty
// room and nothing kept); who is in and who the giver is; a note left and
// taken; another device can't be the giver, nor be in under its name; a key
// needed; a note over 16 KB; gone when the giver leaves, and when it hasn't
// been heard for seven minutes; no more than 20 rooms made from one network,
// the stale ones swept when a new one is made.
// The pages (pieces of 256 KB here): a giver holds a room with two
// recordings; a taker's track comes in pieces, byte for byte, each piece
// asked for in turn, checked against the giver's file and stored; a small
// one in a single piece; cut off part-way it carries on from the piece it
// had; the page reloaded part-way carries on by itself; a giver that is
// playing serves nothing; a file the room doesn't list, and one asked past
// its end; a recording changed on the giver's device between pieces is
// dropped and comes afresh; the desktop app (the stand-in shell) receives
// onto one file, and gives from the disk; two takers at once; the giver's
// looks at housekeeping's pace; its own room can't be taken from; a phone's
// page hidden and seen again; leaving, and a page that closes.
//   node nearby.js            (needs ./serve.sh; no library)
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const URL_SYNC = 'http://127.0.0.1:8870/sync.php', ROOMS = path.join(__dirname, 'syncdata', '_rooms');
const SHELL = fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8');
const STARTER = fs.readFileSync(path.join(__dirname, 'fixtures', 'starter.mp3')).toString('base64');
const PIECE = 256 * 1024;
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; return c; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const until = async (fn, ms, step)=>{ const end = Date.now() + ms; for(;;){ const v = await fn(); if(v || Date.now() > end) return v; await sleep(step || 200); } };
const room = async (body)=>{ const r = await fetch(URL_SYNC + '?op=room', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}); return {status: r.status, json: await r.json().catch(()=> null)}; };
const roomDirs = ()=> fs.existsSync(ROOMS) ? fs.readdirSync(ROOMS).filter(n=> /^[0-9a-f]{32}$/.test(n)) : [];
// A room's giver made to look seven minutes unheard.
const age = (name)=>{ const f = path.join(ROOMS, name, 'board', 'in.json'), j = JSON.parse(fs.readFileSync(f, 'utf8')); Object.keys(j).forEach(k=>{ j[k][0] -= 421; }); fs.writeFileSync(f, JSON.stringify(j)); const then = new Date(Date.now() - 421000); fs.utimesSync(path.join(ROOMS, name, 'giver'), then, then); };
const settle = async p=>{ for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); } await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(b=>b.click())); await sleep(300); };
async function device(b, name, opts){
  opts = opts || {};
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width:1300,height:900});
  p.on('pageerror', e=>console.log(name,'PAGE ERROR:', e.message));
  p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument((n, shell, desktop, phone)=>{ window.__pieceBytes = n; window.__netSmallMs = 8000; window.__nearbyTimes = {again: 3600000}; /* (2.13.017: a pass cut off part-way is tried again by itself half a minute on; here every pass is the test's own) */ if(phone) window.__peerPhone = true; if(desktop){ window.__noAutoConverter = true; window.__fakeShellNoPlace = true; (0, eval)(shell); } }, PIECE, SHELL, !!opts.desktop, !!opts.phone);
  await p.goto('http://localhost:8861/37-player.html',{waitUntil: 'domcontentloaded'}); await sleep(1500);
  if(opts.desktop){ await clickText(p, '.modal button', '^Use this place$'); await sleep(1500); }
  await settle(p);
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  return p;
}
const N = p=> ({
  rooms: ()=> p.evaluate(()=> window.__nearby.rooms()), links: ()=> p.evaluate(()=> window.__nearby.links()),
  pending: ()=> p.evaluate(async()=> Object.keys((await window.__nearby.pending()).audio).length), pieces: ()=> p.evaluate(()=> window.__nearby.pieces()),
  stored: id=> p.evaluate(id=> window.__nearby.stored(id), id), said: ()=> p.evaluate(()=> window.__peer.said().join('\n')),
  log: ()=> p.evaluate(()=> window.__early.log().join('\n')), served: ()=> p.evaluate(()=> window.__nearbyServed.slice()),
  fetch: ()=> p.evaluate(()=> window.__nearby.fetch()), ask: (id, range)=> p.evaluate((id, range)=> window.__nearby.ask(id, range), id, range),
});
(async()=>{
  // ---- sync.php's room, by itself ----
  const KG = 'giver-key-0123456789abcdef', KT = 'taker-key-0123456789abcdef', OWN = 'own-' + Date.now() + '-0123456789abcdefgh';
  const before = roomDirs().length;
  let r = await room({dev: 'T one', key: KT, room: '0123456789abcdef0123456789abcdef'});
  ok(r.status === 200 && r.json.in.length === 0 && roomDirs().length === before, 'a room asked for before its giver has made it: empty, and nothing kept');
  r = await room({dev: 'G', key: KG, own: OWN, due: 20});
  const ROOM = r.json && r.json.room;
  ok(r.status === 200 && /^[0-9a-f]{32}$/.test(ROOM || '') && r.json.in.length === 0 && roomDirs().includes(ROOM), 'the giver\'s first request makes it, and is told its name (' + ROOM + ')');
  ok((await room({dev: 'G', key: KG, own: OWN})).json.room === ROOM && (await room({dev: 'G2', key: KG, own: OWN + 'x'})).json.room !== ROOM, 'the name is worked out from the giver\'s key: the same key the same room, another key another');
  await room({dev: 'G2', key: KG, own: OWN + 'x', leave: true});
  r = await room({dev: 'T one', key: KT, room: ROOM});
  ok(r.status === 200 && r.json.in.length === 1 && r.json.in[0][0] === 'G' && r.json.in[0][2] === 1 && r.json.in[0][3] > 10 && r.json.in[0][3] <= 20 && r.json.in[0][4] === 1, 'a taker sees the giver: its name, the same network, when it looks next, and that it is the giver (' + JSON.stringify(r.json.in) + ')');
  r = await room({dev: 'T one', key: KT, room: ROOM, put: [{to: 'G', kind: 'offer', body: {id: 'x', sdp: 'made up'}}]});
  ok(r.status === 200, 'and leaves it a note');
  r = await room({dev: 'G', key: KG, own: OWN, take: true});
  ok(r.json.notes.length === 1 && r.json.notes[0].from === 'T one' && r.json.notes[0].body.sdp === 'made up' && r.json.in.length === 1 && r.json.in[0][0] === 'T one' && r.json.in[0][4] === 0, 'which the giver takes, seeing the taker, who is not a giver');
  ok((await room({dev: 'G', key: KG, own: OWN, take: true})).json.notes.length === 0, 'once');
  r = await room({dev: 'G', key: KT, room: ROOM});
  ok(r.status === 409 && /Another device is in the room under this name/.test(r.json.error), 'nobody else can be in under the giver\'s name (409)');
  r = await room({dev: 'Me too', key: KT, room: ROOM, due: 5});
  ok(r.status === 200 && (await room({dev: 'T one', key: KT, room: ROOM})).json.in.filter(d=> d[4] === 1).length === 1, 'and a device with the room\'s name alone is in as a taker, never as its giver');
  ok((await room({dev: 'T one', room: ROOM})).status === 400 && (await room({dev: 'T one', key: KT, room: 'nearby'})).status === 400 && (await room({dev: 'T one', key: KT})).status === 400 && (await room({dev: 'G', key: KG, own: 'short'})).status === 400 && (await room({dev: '', key: KT, room: ROOM})).status === 400, 'a request with no key, a bad name, no room, a short giver\'s key or no device is refused (400)');
  ok((await room({dev: 'T one', key: KT, room: ROOM, put: [{to: 'G', kind: 'offer', body: 'a'.repeat(17000)}]})).status === 413, 'a note over 16 KB is refused (413)');
  const kept = fs.readdirSync(path.join(ROOMS, ROOM)).concat(fs.readdirSync(path.join(ROOMS, ROOM, 'board'))).join(' '), inText = fs.readFileSync(path.join(ROOMS, ROOM, 'board', 'in.json'), 'utf8') + fs.readFileSync(path.join(ROOMS, ROOM, 'giver'), 'utf8');
  ok(!/127\.0\.0\.1/.test(inText) && !inText.includes(KG) && !inText.includes(OWN) && !kept.includes(OWN), 'the room keeps no address, and neither key as it was given (' + kept + ')');
  await room({dev: 'T one', key: KT, room: ROOM, leave: true});
  ok(roomDirs().includes(ROOM), 'a taker leaving leaves the room there');
  await room({dev: 'G', key: KG, own: OWN, page: 'page-after'});
  await room({dev: 'G', key: KG, own: OWN, page: 'page-before', leave: true});
  ok(roomDirs().includes(ROOM), 'so does a leave from the giver\'s page before its reload, arriving late');
  await room({dev: 'G', key: KG, own: OWN, page: 'page-after', leave: true});
  ok(!roomDirs().includes(ROOM) && (await room({dev: 'T one', key: KT, room: ROOM})).json.in.length === 0, 'the giver leaving takes the room with it: nothing is kept');
  await room({dev: 'G', key: KG, own: OWN}); await room({dev: 'T one', key: KT, room: ROOM, put: [{to: 'G', kind: 'offer', body: 1}]});
  age(ROOM);
  r = await room({dev: 'T one', key: KT, room: ROOM});
  ok(r.json.in.length === 0 && !roomDirs().includes(ROOM), 'a giver not heard for seven minutes: the next request finds an empty room, and it is gone, notes and all');
  // No more than 20 rooms made from one network; the stale ones go when a new one is made.
  const owns = []; for(let i = 0; i < 20 - roomDirs().length; i++) owns.push('own-many-' + i + '-' + Date.now() + '-abcdefgh');
  const made = []; for(const o of owns) made.push((await room({dev: 'G', key: KG, own: o})).json.room);
  r = await room({dev: 'G', key: KG, own: OWN});
  ok(r.status === 507 && /Too many rooms/.test(r.json.error), 'a 21st room from one network is refused (507)');
  made.slice(0, 5).forEach(age);
  r = await room({dev: 'G', key: KG, own: OWN});
  ok(r.status === 200 && !made.slice(0, 5).some(n=> roomDirs().includes(n)), 'once some of their givers are gone a new one is made, and those rooms are swept');
  for(const o of owns.slice(5)) await room({dev: 'G', key: KG, own: o, leave: true});
  await room({dev: 'G', key: KG, own: OWN, leave: true});
  ok(roomDirs().length === before, 'all left: no room remains');
  // A room made this moment, its giver not yet on its list (the request that makes it is between the two), isn't taken for one whose giver has gone.
  const fresh = 'f'.repeat(32); fs.mkdirSync(path.join(ROOMS, fresh, 'board'), {recursive: true}); fs.writeFileSync(path.join(ROOMS, fresh, 'giver'), 'x');
  r = await room({dev: 'T one', key: KT, room: fresh});
  ok(r.status === 200 && roomDirs().includes(fresh), 'a room made this moment, its giver not yet on its list, is left alone');
  await room({dev: 'T one', key: KT, room: fresh, leave: true});
  const then = new Date(Date.now() - 11000); fs.utimesSync(path.join(ROOMS, fresh, 'giver'), then, then);
  ok(roomDirs().includes(fresh) && (await room({dev: 'T one', key: KT, room: fresh})).json.in.length === 0 && !roomDirs().includes(fresh), 'by a device leaving it too; ten seconds on with still no giver, it goes');

  // ---- the pages ----
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const G = await device(b, 'G'), T = await device(b, 'T');
  const g = N(G), t = N(T);
  // The giver's two recordings: the starter track (1.3 MB) and ten.mp3 (7.2 MB), imported.
  await G.evaluate(async (b64)=>{
    const a = new File([Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], 'starter.mp3', {type:'audio/mpeg'}); Object.defineProperty(a,'webkitRelativePath',{value: 'Set/starter.mp3'});
    const c = new File([await (await fetch('ten.mp3')).blob()], 'ten.mp3', {type:'audio/mpeg'}); Object.defineProperty(c,'webkitRelativePath',{value: 'Set/ten.mp3'});
    window.__dbg.bulkImportFolder([a, c]);
  }, STARTER);
  for(let i=0; i<60; i++){ await sleep(250); if(await G.$('#folderImportGo')) break; }
  await G.click('#folderImportGo').catch(()=>{});
  await until(()=> G.evaluate(()=> window.__dbg.getRoot().library.length === 2 && !document.getElementById('bulkImportStatus')), 60000, 250);
  await sleep(2500); await G.evaluate(()=> document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(x=>x.click())); await sleep(500);
  const tracks = await G.evaluate(()=> window.__dbg.getRoot().library.map(t=> JSON.parse(JSON.stringify(t))));
  const small = tracks.find(x=> /starter/i.test(x.name + ' ' + (x.fileName || ''))) || tracks[0], big = tracks.find(x=> x !== small);
  const gs = {small: await g.stored(small.id), big: await g.stored(big.id)};
  const nameOf = x=> x.id + '.' + (x.audioRev ? String(x.audioRev) : '0');
  ok(gs.small && gs.big && gs.big.size > 20 * PIECE && gs.small.size > 4 * PIECE, 'the giver has two recordings (' + gs.small.size + ' and ' + gs.big.size + ' bytes)');
  const OWN2 = 'own-pages-' + Date.now() + '-0123456789abcdef';
  const files = {audio: {[nameOf(small)]: small.id, [nameOf(big)]: big.id}};
  let held = await G.evaluate((u, own, files)=> window.__nearby.give(u, own, files, 2000), URL_SYNC, OWN2, files);
  const R = held.room;
  ok(/^[0-9a-f]{32}$/.test(R || '') && roomDirs().includes(R) && held.due <= 2 && / ·[A-Za-z0-9]{4}$/.test(held.name), 'the giver holds a room, saying it looks again in 2 s; its name there ends in a few letters of its own (' + JSON.stringify(held) + ')');
  const TOKEN = await T.evaluate((u, room)=> window.__nearby.token(u, room), URL_SYNC, R);
  const tk = await T.evaluate((tk, room)=> [window.__nearby.of(tk), window.__nearby.token('https://pujaplayer.com/sync.php', room), window.__nearby.of('n.' + room), window.__nearby.file('n|' + tk + '|audio|a.0'), window.__nearby.of('n.nothex'), window.__nearby.file('d|' + tk + '|audio|a.0'), window.__nearby.token('https://37player.com/sync.php', room)], TOKEN, R);
  ok(tk[0] && tk[0].room === R && tk[0].url === URL_SYNC && tk[1] === 'n.' + R && tk[2].url === 'https://pujaplayer.com/sync.php' && tk[3] && tk[3].kind === 'audio' && tk[3].name === 'a.0' && tk[4] === null && tk[5] === null, 'a token names the room and, when it isn\'t pujaplayer.com\'s, the server; a file\'s entry names the token, the kind and the file');
  ok(tk[6] === 'n.' + R, 'the site\'s former address, 37player.com\'s, is the same server: not named either');

  // A track comes: in pieces, in turn, checked, stored.
  const want = (p, tr, size)=> p.evaluate((tr, tk, size)=> window.__nearby.want(tr, tk, size), tr, TOKEN, size);
  await want(T, big, gs.big.size);
  let t0 = Date.now();
  await t.fetch();
  let st = await t.stored(big.id), served = await g.served();
  ok(st && st.sha === gs.big.sha && st.size === gs.big.size, 'a 7 MB recording comes from the giver\'s device, byte for byte, ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s after it was asked for (connecting waits for the giver\'s look)');
  const nPieces = Math.ceil(gs.big.size / PIECE), turn = served.slice(0, nPieces);
  ok(served.length === nPieces + 2 && turn.every((s, i)=> s[0] === nameOf(big) && s[1] === i * PIECE && s[2] === (i + 1) * PIECE), 'asked for in ' + nPieces + ' pieces, in turn, then its first and last 64 KB once more (' + served.length + ' requests)');
  ok(served[nPieces][1] === 0 && served[nPieces][2] === 65536 && served[nPieces + 1][1] === gs.big.size - 65536 && served[nPieces + 1][2] === gs.big.size, 'the check asks for bytes 0 to 64 KB and the last 64 KB');
  ok(await t.pending() === 0 && await t.pieces() === 0, 'nothing is left waiting, and no piece is kept');
  let gl = await g.links(), tl = await t.links();
  ok(gl.length === 1 && gl[0].state === 'open' && gl[0].role === 'answer' && gl[0].giving && tl.length === 1 && tl[0].state === 'open' && tl[0].role === 'offer' && !tl[0].giving, 'one connection, offered by the taker and answered by the giver');
  const streamed = await G.evaluate(()=> window.__nearby.streamed());
  ok(!streamed || gl[0].streams === 2, streamed ? 'the giver (Chromium, browser storage) read the file as one stream for the pieces in turn, and one more for the check: never a slice' : 'the giver reads slices here');
  let sg = await g.said(), stt = await t.said();
  ok(/asked to connect; it next looks for the answer/.test(sg) && /connected to .* ·\w{4}/.test(sg) && /an offer left for .*its next look is due in about \d+ s/.test(stt) && !/\d+\.\d+\.\d+\.\d+/.test(sg + stt), 'both say so in their logs, the taker timing its offer to the giver\'s next look; no address in either');
  ok(/received “.*” \(#/.test(await t.log()), 'and the taker\'s background log says it was received');

  // A small one, in a single piece (the pieces' size back to 16 MB for it).
  await T.evaluate(()=>{ window.__pieceBytes = 0; window.__nearbyServed = []; }); await G.evaluate(()=>{ window.__nearbyServed = []; });
  await want(T, small, gs.small.size); await t.fetch();
  st = await t.stored(small.id); served = await g.served();
  ok(st && st.sha === gs.small.sha && served.length === 3 && served[0][1] === 0, 'a 1.3 MB recording comes in one piece over the connection there is, and is checked the same way (' + JSON.stringify(served.map(s=> s.slice(1, 3))) + ')');
  await T.evaluate((n)=>{ window.__pieceBytes = n; }, PIECE);

  // Cut off part-way: it carries on from the piece it had.
  const forget = (p, tr)=> p.evaluate((id)=> window.__nearby.forget(id), tr.id);
  const slow = (ms)=> G.evaluate((ms)=>{ window.__nearby.slowAll(ms); }, ms);
  await forget(T, big); await want(T, big, gs.big.size);
  await slow(40); await G.evaluate(()=>{ window.__nearbyServed = []; });
  let pass = t.fetch();
  const had = await until(async ()=>{ const n = await t.pieces(); return n >= 4 ? n : 0; }, 30000, 100);
  await G.evaluate(()=> window.__nearby.closeAll());
  await pass;
  const kept2 = await t.pieces();
  ok(had >= 4 && kept2 >= had && kept2 < nPieces && await t.pending() === 1, 'cut off after ' + had + ' pieces: ' + kept2 + ' are kept, and the track still waits');
  ok(/didn't come: /.test(await t.log()), 'the pass says it didn\'t come');
  await G.evaluate(()=>{ window.__nearbyServed = []; });
  await t.fetch();
  st = await t.stored(big.id); served = await g.served();
  ok(st && st.sha === gs.big.sha && served.length && served[0][1] === kept2 * PIECE, 'asked for again, it connects again and carries on from piece ' + (kept2 + 1) + ' (' + served[0][1] + '), whole and byte for byte');

  // The page reloaded part-way: it carries on by itself.
  await forget(T, big); await want(T, big, gs.big.size);
  await slow(40);
  pass = t.fetch().catch(()=>{});
  const had2 = await until(async ()=>{ const n = await t.pieces(); return n >= 3 ? n : 0; }, 40000, 100);
  await G.evaluate(()=>{ window.__nearbyServed = []; });
  await T.reload({waitUntil: 'domcontentloaded'});
  const came = await until(async ()=>{ const s = await T.evaluate(id=> window.__nearby && window.__nearby.stored ? window.__nearby.stored(id) : null, big.id).catch(()=> null); return s && s.size === gs.big.size ? s : null; }, 60000, 500);
  served = await g.served();
  ok(had2 >= 3 && came && came.sha === gs.big.sha && served.length && served[0][1] >= had2 * PIECE, 'reloaded after ' + had2 + ' pieces, the page carries on by itself from where it was (' + (served[0] || [])[1] + '), and the recording is whole');
  ok((await g.links()).filter(l=> l.state === 'open').length === 1, 'the giver has one connection: the one to the page before went with it');

  // The giver playing, where During playback holds transfers: nothing is served.
  const fileId = 'n|' + TOKEN + '|audio|' + nameOf(small);
  await G.evaluate(()=>{ window.__peerPlaying = true; });
  r = await t.ask(fileId, 'bytes=0-999');
  ok(r.error && r.refused === 'playing' && /is playing, and serves nothing meanwhile/.test(r.error), 'a giver that is playing, with During playback at "Only when not playing", serves nothing (' + r.error + ')');
  await G.evaluate(()=>{ window.__peerPlaying = false; });
  r = await t.ask(fileId, 'bytes=0-999');
  ok(r.status === 206 && r.bytes === 1000 && r.range === 'bytes 0-999/' + gs.small.size && /audio/.test(r.type), 'and serves again once it has stopped: a range, with the whole size (' + JSON.stringify(r) + ')');
  r = await t.ask('n|' + TOKEN + '|audio|nosuchtrack.0', 'bytes=0-999');
  const r2 = await t.ask(fileId, 'bytes=' + gs.small.size + '-' + (gs.small.size + 10)), r3 = await t.ask('n|' + TOKEN + '|artwork|' + nameOf(small), 'bytes=0-9');
  ok(r.status === 404 && r2.status === 416 && r3.status === 404, 'a file the room doesn\'t list is not there (404), in any store; asked past its end, 416');
  r = await T.evaluate((room)=> window.__nearby.askRoom(room, {what: 'file', kind: 'audio', name: 'x.0', from: 0, to: 17 * 1024 * 1024}), R);
  const r4 = await T.evaluate((room, name)=> window.__nearby.askRoom(room, {what: 'file', kind: 'audio', name, from: 0, to: 17 * 1024 * 1024}), R, nameOf(big));
  ok(r.refused === 'not there' && (gs.big.size <= 17 * 1024 * 1024 ? r4.bytes === gs.big.size : r4.refused === 'too much at once'), 'more than 16 MB is never sent for one request');
  r = await G.evaluate((room)=> window.__nearby.askRoom(room, {what: 'file', kind: 'audio', name: 'x.0', from: 0, to: 10}), R);
  ok(r.refused === 'unknown', 'a taker serves nothing: the giver asking it for a file is refused');

  // A recording changed on the giver's device between pieces: dropped, and received afresh.
  await forget(T, small); await want(T, small, gs.small.size);
  await slow(60);
  pass = t.fetch();
  const had3 = await until(async ()=>{ const n = await t.pieces(); return n >= 2 ? n : 0; }, 30000, 50);
  await G.evaluate(()=> window.__nearby.closeAll()); await pass;
  await G.evaluate(id=> window.__nearby.alter(id), small.id);
  const altered = await g.stored(small.id);
  await t.fetch();
  ok(had3 >= 2 && altered.sha !== gs.small.sha && altered.size === gs.small.size && await t.pending() === 1 && await t.pieces() === 0 && /as received it isn't the file the giving device has now/.test(await t.log()), 'changed there after ' + had3 + ' pieces had come, under the same name and size: what was put together is dropped, and the log says why');
  const before3 = await t.stored(small.id);
  await G.evaluate(()=>{ window.__nearbyServed = []; });
  await t.fetch();
  st = await t.stored(small.id); served = await g.served();
  ok((!before3 || before3.size === 0) && st && st.sha === altered.sha && served[0][1] === 0, 'nothing of it was stored; the next try starts afresh and brings the file as it is now');

  // A read of the stored file that fails part-way on the giver (a Pixel's Chrome did, 24 Dec 2026): read again from a new stream, the answer carrying on where it was; failing again, the taker is told at once.
  if(streamed){
    await slow(0); await G.evaluate(()=> window.__nearby.closeAll());
    await forget(T, small); await want(T, small, altered.size);
    await G.evaluate(()=>{ window.__peer.sayNothing(); window.__nearby.failStreams(1, 500000); });
    const fetched = await t.fetch();
    st = await t.stored(small.id);
    ok(st && st.sha === altered.sha && /reading “.*” for .* failed at \d+ \(TypeError: network error\); read again from a new stream/.test(await g.said()), 'a stream of the stored file that fails half-way on the giver is read again from a new one: the recording still arrives whole, byte for byte (the stream gave it in pieces of ' + (await G.evaluate(()=> (window.__nearbyFail.chunks || []).join(', '))) + ' bytes)') || console.log('     the pass: ' + JSON.stringify(fetched) + '; stored: ' + JSON.stringify(st) + '\n     the giver said: ' + (await g.said()).split('\n').slice(-6).join(' / ') + '\n     the taker said: ' + (await t.said()).split('\n').slice(-6).join(' / ') + '\n     the taker logged: ' + (await T.evaluate(()=> window.__early.log().slice(-6).join(' / '))));
    await t.ask(fileId, 'bytes=1000-1999');
    await G.evaluate(()=> window.__nearby.failStreams(2, 100000));
    t0 = Date.now(); r = await t.ask(fileId, 'bytes=0-999999');
    ok(r.error && r.refused === 'failed' && /couldn't answer/.test(r.error) && Date.now() - t0 < 4000 && (await t.links()).some(l=> l.state === 'open'), 'failing again, the giver says so and the taker hears at once, with no wait for a limit; the connection stays (' + r.error + ', ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
    r = await t.ask(fileId, 'bytes=0-999999');
    ok(r.status === 206 && r.bytes === 1000000, 'and the next request is answered');
  }

  // The desktop app (the stand-in shell): onto one file; and two takers at once.
  const D = await device(b, 'D', {desktop: true}), d = N(D);
  await D.evaluate(()=>{ window.__fakeShellWriteBytes = 0; window.__fakeShellBiggestWrite = 0; });
  await forget(T, big); await want(T, big, gs.big.size); await want(D, big, gs.big.size);
  await slow(90); // (slow enough that the first is still part-way when the second has connected, which takes 5 to 7 s by where the giver's looks stand) await G.evaluate(()=>{ window.__nearbyServed = []; });
  t0 = Date.now();
  await Promise.all([t.fetch(), d.fetch()]);
  // By the order the giver answered in: each asked for pieces between the other's first and last.
  const who = (await g.served()).map(s=> s[3]), names = [...new Set(who)];
  const two = names.length === 2 && names.every(n=>{ const o = names.find(x=> x !== n); return who.indexOf(o) < who.lastIndexOf(n) && who.indexOf(n) < who.lastIndexOf(o); }) && who.indexOf(names[1]) > 0 && who.indexOf(names[1]) < who.lastIndexOf(names[0]) - 4;
  await slow(0);
  const sd = await d.stored(big.id), moved = await D.evaluate(()=> ({w: window.__fakeShellWriteBytes, big: window.__fakeShellBiggestWrite}));
  st = await t.stored(big.id);
  ok(two && st && st.sha === gs.big.sha && sd && sd.sha === gs.big.sha, 'two takers at once, each on a connection of its own, their pieces served in among each other\'s: both have it whole (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
  const recv = await D.evaluate(async()=>{ const out = []; try{ const dir = await window.__disk.libStore().own.getDirectoryHandle('receiving'); for await (const [n] of dir.entries()) out.push(n); }catch(err){} return out; });
  ok(moved.w >= gs.big.size && moved.w < gs.big.size + 400000 && moved.big <= PIECE && recv.length === 0 && await d.pieces() === 0, 'the desktop app wrote it onto one file a piece at a time, its bytes through the page once, and left nothing in "receiving" (' + JSON.stringify(moved) + ')');

  // The desktop app gives: read from the disk, by slices.
  const OWN3 = 'own-desk-' + Date.now() + '-0123456789abcdef';
  const heldD = await D.evaluate((u, own, files)=> window.__nearby.give(u, own, files, 2000), URL_SYNC, OWN3, {audio: {[nameOf(big)]: big.id}});
  const TOKEN_D = await T.evaluate((u, room)=> window.__nearby.token(u, room), URL_SYNC, heldD.room);
  await forget(T, big);
  await T.evaluate((tr, tk, size)=> window.__nearby.want(tr, tk, size), big, TOKEN_D, gs.big.size);
  await D.evaluate(()=>{ window.__fakeShellReadBytes = 0; window.__fakeShellBiggestRead = 0; });
  await t.fetch();
  st = await t.stored(big.id);
  const read = await D.evaluate(()=> ({r: window.__fakeShellReadBytes, streamed: window.__nearby.streamed(), links: window.__nearby.links().filter(l=> l.giving)}));
  ok(st && st.sha === gs.big.sha && !read.streamed && read.links.length === 1 && !read.links[0].streams, 'the desktop app gives too: read from the disk by slices, never whole (' + read.r + ' bytes read through the shell for a file of ' + gs.big.size + ')');
  ok((await t.links()).filter(l=> l.state === 'open').length === 2, 'the taker holds a connection to each room\'s giver');
  await D.evaluate((room)=> window.__nearby.leave(room), heldD.room);

  // A device's own room can't be taken from; and the room keeps its giver.
  r = await g.ask(fileId, 'bytes=0-9');
  ok(r.error && /this is the device that gives it/.test(r.error) && (await room({dev: 'T one', key: KT, room: R})).json.in.some(x=> x[4] === 1), 'the giver asking its own room is refused before it is in under its own name: the room keeps its giver');
  await room({dev: 'T one', key: KT, room: R, leave: true});

  // The giver's looks at housekeeping's pace: the first line of the table, and due in five minutes.
  await G.evaluate((room)=> window.__nearby.pace(room, 0), R);
  const table = await G.evaluate(()=> window.__housekeeping.table().map(l=> l.name));
  await G.evaluate(()=> window.__housekeeping.setLast('the rooms this device gives in, looked at', 0)); await G.evaluate(()=> window.__housekeeping.turn());
  r = await room({dev: 'T one', key: KT, room: R});
  const gv = r.json.in.find(x=> x[4] === 1);
  ok(table[0] === 'the rooms this device gives in, looked at' && gv && gv[1] <= 3 && gv[3] > 280 && gv[3] <= 300, 'with no pace of its own the giver looks at its room at housekeeping\'s turn, first of its lines, and says the next look is five minutes away (' + JSON.stringify(gv) + ')');
  await room({dev: 'T one', key: KT, room: R, leave: true});

  // A phone that gives: hidden, its room goes; seen again, it is back.
  const P = await device(b, 'P', {phone: true});
  const OWN4 = 'own-phone-' + Date.now() + '-0123456789abcdef';
  const heldP = await P.evaluate((u, own)=> window.__nearby.give(u, own, {audio: {}}, 0), URL_SYNC, OWN4);
  const hide = (p, on)=> p.evaluate((on)=>{ if(on) Object.defineProperty(document, 'hidden', {configurable: true, get: ()=> true}); else delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }, on);
  ok(roomDirs().includes(heldP.room), 'a phone holds a room');
  await hide(P, true);
  const goneP = await until(()=> !roomDirs().includes(heldP.room), 5000);
  await P.evaluate(()=> window.__nearby.housekeeping()); await sleep(500);
  ok(goneP && !roomDirs().includes(heldP.room), 'its page hidden, it leaves and the room goes; housekeeping\'s turn doesn\'t bring it back while it is hidden');
  await hide(P, false);
  ok(await until(()=> roomDirs().includes(heldP.room), 5000), 'seen again, it is back in its room');
  await hide(G, true); await sleep(800);
  ok(roomDirs().includes(R), 'a computer whose page is hidden stays in its room');
  await hide(G, false);

  // A page that closes leaves as it goes; and the giver leaving.
  await P.goto('about:blank');
  ok(await until(()=> !roomDirs().includes(heldP.room), 5000), 'a page that closes takes its room with it');
  await G.evaluate((room)=> window.__nearby.leave(room), R);
  ok(!roomDirs().includes(R) && (await g.rooms()).length === 0 && (await g.links()).length === 0, 'the giver leaves: its connections close, and the room is gone') || console.log(JSON.stringify([roomDirs(), R, await g.rooms(), await g.links()]));
  ok(await until(async ()=> !(await t.links()).some(l=> l.room === R), 5000), 'the taker\'s connection to it closes');
  r = await t.ask(fileId, 'bytes=0-9');
  ok(r.error && r.given && /the device that gives it isn't there/.test(r.error), 'and asking again says the giving device isn\'t there, at once (' + r.error + ')');
  ok(roomDirs().length === before, 'no room is left on the server');

  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})().catch(e=>{ console.log('FAIL the test stopped: ' + (e && e.stack || e)); process.exit(1); });
