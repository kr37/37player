// Meeting another device (2.13.000; the Wi-Fi share's step 1,
// desktop/PLAN-wifi-share.md): sync.php's noticeboard, and two pages of one
// shared library, in one Chromium, connected straight to each other.
// The noticeboard: checking in with a round's first request, who's in and on
// which network, a note left and taken once, one that's too old or too big,
// a join code that only reads, leaving. The page: nothing said to the board
// with the switch off; a round checks in; a connection asked for by hand and
// answered at Look now, and one answered at the other's round, the answer
// made just before a look; made-up bytes each way, right; a request the page
// doesn't know, and one while "playing", refused; a request never answered
// given up at its limit; the other page reloaded; an offer found too late
// left alone; both offering at once (the earlier name's stands); closed
// when idle; switched off; the panel in Settings; what Chrome on Android
// is told; and a closing page leaving the noticeboard.
//   node meet.js <code>
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php', LIB = CODE.split(' ')[0];
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; return c; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer})); if(s.st!=='syncing' && !s.tr) return; await sleep(200); } };
const board = async (body, code)=>{ const r = await fetch(URL_SYNC + '?op=board', {method: 'POST', headers: {'X-Library': encodeURIComponent(code || CODE), 'Content-Type': 'application/json'}, body: JSON.stringify(body)}); return {status: r.status, json: await r.json().catch(()=> null)}; };
const state = async (q, key)=>{ const r = await fetch(URL_SYNC + '?op=state' + q, {headers: Object.assign({'X-Library': encodeURIComponent(CODE)}, key ? {'X-Device-Key': key} : {})}); await r.arrayBuffer(); const h = r.headers.get('X-Devices-In'); return {status: r.status, in: h == null ? null : JSON.parse(decodeURIComponent(h)), notes: r.headers.get('X-Notes'), held: r.headers.get('X-Board')}; };
async function device(b, name){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width:1300,height:900});
  p.on('pageerror', e=>console.log(name,'PAGE ERROR:', e.message));
  p.on('dialog', d=> d.dismiss());
  p.states = []; p.boards = []; p.keyed = []; p.on('request', r=>{ const u = r.url(); if(/sync\.php/.test(u) && /op=state/.test(u) && r.method() === 'GET'){ p.states.push(u); p.keyed.push(!!r.headers()['x-device-key']); } if(/sync\.php/.test(u) && /op=board/.test(u) && r.method() === 'POST') p.boards.push(r.postData() || ''); });
  // 2 MB for the panel's test; requests to a device that says nothing given up after 4 s; idle as the test sets it.
  await p.evaluateOnNewDocument(()=>{ window.__peerTestBytes = 2 * 1024 * 1024; window.__netSmallMs = 4000; try{ const v = localStorage.getItem('test.peerIdleMs'); if(v) window.__peerIdleMs = +v; const l = localStorage.getItem('test.peerRoundLongMs'); if(l) window.__peerRoundLongMs = +l; const q = localStorage.getItem('test.netQuietMs'); if(q) window.__netQuietMs = +q; }catch(e){} });
  await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  return p;
}
const round = async (p)=>{ await p.evaluate(()=> window.__early.round()); await waitIdle(p); await p.evaluate(()=> window.__early.cancelTimer()); };
const said = (p)=> p.evaluate(()=> window.__peer.said().join('\n'));
const links = (p)=> p.evaluate(()=> window.__peer.links());
const until = async (fn, ms)=>{ const end = Date.now() + ms; for(;;){ const v = await fn(); if(v || Date.now() > end) return v; await sleep(200); } };
const open = (p, name)=> until(async ()=> (await links(p)).some(l=> l.name === name && l.state === 'open'), 40000);
(async()=>{
  // ---- sync.php's noticeboard, by itself ----
  let r = await state('&dev=' + encodeURIComponent('n one') + '&due=180');
  ok(r.status === 200 && Array.isArray(r.in) && r.in.length === 0 && r.notes === '0', 'a device that names itself with its round checks in: nobody else in, no notes');
  r = await state('');
  ok(r.in === null && r.notes === null, 'one that doesn\'t is told nothing and noted nowhere');
  r = await board({dev: 'n two', due: 12});
  ok(r.status === 200 && r.json.in.length === 1 && r.json.in[0][0] === 'n one' && r.json.in[0][2] === 1 && r.json.in[0][3] > 170 && r.json.in[0][3] <= 180, 'a second sees the first: its name, the same network, its next round due in about 180 s (' + JSON.stringify(r.json.in) + ')');
  r = await board({dev: 'n one', put: [{to: 'n two', kind: 'offer', body: {id: 'x', sdp: 'made up'}}]});
  ok(r.status === 200 && r.json.in[0][0] === 'n two' && r.json.in[0][3] > 5 && r.json.in[0][3] <= 12, 'the first leaves a note for it, and sees it in turn (its round due in ' + r.json.in[0][3] + ' s)');
  ok((await state('&dev=' + encodeURIComponent('n two'))).notes === '1' && (await board({dev: 'n two'})).json.waiting === 1, 'the second is told one note waits, by its round and by the board');
  r = await board({dev: 'n two', take: true});
  ok(r.json.notes.length === 1 && r.json.notes[0].from === 'n one' && r.json.notes[0].kind === 'offer' && r.json.notes[0].body.sdp === 'made up' && r.json.notes[0].ago <= 3, 'taken: who from, its kind, its body, how long ago');
  ok((await board({dev: 'n two', take: true})).json.notes.length === 0, 'and only once');
  await board({dev: 'n one', put: [{to: 'n two', kind: 'offer', body: 1}]});
  const bdir = path.join(__dirname, 'syncdata', LIB, 'board'), old = new Date(Date.now() - 11 * 60 * 1000);
  fs.readdirSync(bdir).filter(n=> /^n-/.test(n)).forEach(n=> fs.utimesSync(path.join(bdir, n), old, old));
  ok((await board({dev: 'n two', take: true})).json.notes.length === 0 && !fs.readdirSync(bdir).some(n=> /^n-/.test(n)), 'a note eleven minutes old is gone');
  ok((await board({dev: 'n one', put: [{to: 'n two', kind: 'offer', body: 'a'.repeat(70000)}]})).status === 413, 'a note over 64 KB is refused (413)');
  ok((await board({dev: 'n one', put: [{to: 'n two', kind: 'Offer!', body: 1}]})).status === 400 && (await board({dev: ''})).status === 400, 'a note of no kind, and a device with no name, are refused (400)');
  { const rc = await (await fetch(URL_SYNC + '?op=readcode', {method: 'POST', headers: {'X-Library': encodeURIComponent(CODE)}})).json();
    r = await board({dev: 'reads only'}, rc.code);
    ok(r.status === 200 && r.json.in.length === 2, 'a join code that only reads may use the board');
    await board({dev: 'reads only', leave: true}, rc.code); }
  await board({dev: 'n one', leave: true}); await board({dev: 'n two', leave: true});
  ok((await board({dev: 'n three'})).json.in.length === 0, 'devices that leave are forgotten');
  await board({dev: 'n three', leave: true});
  const inFile = JSON.parse(fs.readFileSync(path.join(bdir, 'in.json'), 'utf8'));
  ok(JSON.stringify(inFile) === '{}' && !/127\.0\.0\.1/.test(fs.readFileSync(path.join(bdir, 'in.json'), 'utf8')), 'the board keeps no address');

  // ---- whose name it is (2.13.012): a device's key ----
  const K1 = 'key-one-0123456789abcdef', K2 = 'key-two-0123456789abcdef';
  const inNames = async ()=> ((await board({dev: 'n watcher'})).json.in || []).map(d=> d[0]);
  r = await board({dev: 'k one', key: K1, due: 100});
  ok(r.status === 200, 'a device checks in with a key of its own');
  r = await board({dev: 'k one', key: K2}); const r2 = await board({dev: 'k one'});
  ok(r.status === 409 && /Another device is on the noticeboard under this name/.test(r.json.error) && r2.status === 409, 'another under its name, with another key or none, is refused (409: never 403, which a page reads as a wrong join code)');
  r = await state('&dev=' + encodeURIComponent('k one')); const r3 = await state('&dev=' + encodeURIComponent('k one'), K1);
  ok(r.status === 200 && r.in === null && r.held === 'held' && r3.in && r3.held === null, 'by a round\'s first request too: the request itself is answered, the board says "held" and nothing more; with the key it is let in');
  await board({dev: 'n two', put: [{to: 'k one', kind: 'offer', body: {id: 'k', sdp: 'for the real one'}}]});
  r = await board({dev: 'k one', key: K2, take: true});
  ok(r.status === 409 && (await board({dev: 'k one', key: K1})).json.waiting === 1, 'its notes can\'t be taken by another');
  r = await board({dev: 'k one', key: K2, leave: true});
  ok(r.status === 409 && (await inNames()).includes('k one'), 'nor can another make it leave');
  r = await board({dev: 'k one', key: K2, put: [{to: 'n two', kind: 'offer', body: 1}]});
  ok(r.status === 409 && (await board({dev: 'n two', take: true})).json.notes.length === 0, 'nor leave a note as it');
  { const rc = await (await fetch(URL_SYNC + '?op=readcode', {method: 'POST', headers: {'X-Library': encodeURIComponent(CODE)}})).json();
    r = await board({dev: 'k one', key: K2, take: true}, rc.code); const r4 = await board({dev: 'k reads', key: K2}, rc.code);
    ok(r.status === 409 && r4.status === 200 && r4.json.in.some(d=> d[0] === 'k one'), 'a join code that only reads meets under its own name, and can\'t be another device either');
    await board({dev: 'k reads', key: K2, leave: true}, rc.code); }
  const bdir0 = path.join(__dirname, 'syncdata', LIB, 'board'), inFile0 = ()=> JSON.parse(fs.readFileSync(path.join(bdir0, 'in.json'), 'utf8'));
  ok(!fs.readFileSync(path.join(bdir0, 'in.json'), 'utf8').includes(K1), 'the board keeps the key only as a hash');
  // Seven minutes unheard, the name is free: a device whose storage was cleared comes back with a new key. What waited for the old one is dropped.
  { const now = inFile0(); now['k one'][0] -= 421; fs.writeFileSync(path.join(bdir0, 'in.json'), JSON.stringify(now)); }
  r = await board({dev: 'k one', key: K2, take: true});
  ok(r.status === 200 && r.json.notes.length === 0 && (await board({dev: 'k one', key: K1})).status === 409, 'seven minutes after it was last heard, another key may have the name, takes nothing that waited for the last, and holds it in turn');
  await board({dev: 'k one', key: K2, leave: true});
  // A name checked in with no key (a page before 2.13.012) is as it was, until a key comes with it.
  await board({dev: 'k old'});
  ok((await board({dev: 'k old'})).status === 200 && (await board({dev: 'k old', key: K1})).status === 200 && (await board({dev: 'k old'})).status === 409, 'a name in with no key (an older page) stays open to all, until a key comes with it');
  await board({dev: 'k old', key: K1, leave: true});
  // A closing page's leave that arrives after its reload has checked in isn't the new page's.
  await board({dev: 'k page', key: K1, page: 'page-before'}); await board({dev: 'k page', key: K1, page: 'page-after'});
  r = await board({dev: 'k page', key: K1, page: 'page-before', leave: true});
  ok(r.status === 200 && (await inNames()).includes('k page'), 'a leave from the page before the reload, arriving late, is ignored');
  await board({dev: 'k page', key: K1, page: 'page-after', leave: true});
  ok(!(await inNames()).includes('k page'), 'and the page that is there leaves as ever');
  await board({dev: 'n watcher', leave: true}); await board({dev: 'n two', leave: true});

  // ---- two pages ----
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const A = await device(b, 'A'), B = await device(b, 'B');
  await A.evaluate((c,u)=> window.__dbg3.join(u, c, 'Laptop'), CODE, URL_SYNC); await waitIdle(A); await sleep(1000); await waitIdle(A);
  await B.evaluate((c,u)=> window.__dbg3.join(u, c, 'iPad'), CODE, URL_SYNC); await waitIdle(B); await sleep(1000); await waitIdle(B);
  for(const p of [A, B]) await p.evaluate(()=> window.__early.cancelTimer());
  A.states = []; await round(A);
  ok(A.states.length >= 1 && !A.states.some(u=> /[?&]dev=/.test(u)), 'with the switch off, a round says nothing of the device');
  await A.evaluate(()=> window.__peer.meet(true)); await B.evaluate(()=> window.__peer.meet(true));
  A.states = []; await round(A); await round(B); await round(A);
  ok(A.states.every(u=> /[?&]dev=Laptop(&|$)/.test(u) && /[?&]due=180(&|$)/.test(u)), 'switched on, its round names it and says the next is due in 180 s');
  let pin = await A.evaluate(()=> window.__peer.in());
  ok(pin && pin.list.length === 1 && pin.list[0].name === 'iPad' && pin.list[0].same === true && pin.list[0].due > 150, 'the Laptop\'s round told it the iPad is in, on the same network (' + JSON.stringify(pin && pin.list) + ')');

  // The pages' keys (2.13.012): each install has its own; a round's first request carries it once the server's version is known.
  r = await board({dev: 'Laptop', take: true}); const kA = await A.evaluate(()=> localStorage.getItem('37player.meetKey')), kB = await B.evaluate(()=> localStorage.getItem('37player.meetKey'));
  ok(r.status === 409 && /^[A-Za-z0-9_-]{32,128}$/.test(kA || '') && kA !== kB, 'someone else with the join code can\'t take the Laptop\'s notes: it is in under its own key');
  A.keyed = []; A.boards = []; await round(A);
  ok(A.keyed.length >= 1 && A.keyed.every(Boolean) && !A.boards.length && !A.states.some(u=> u.includes(kA)), 'its round sends the key in a header, never in the address, and needs no second request');

  // By hand: asked for at the panel, answered at Look now on the other.
  let t0 = Date.now();
  let conn = A.evaluate(()=> window.__peer.connect('iPad', {byHand: true}));
  await sleep(1500); await B.evaluate(()=> window.__peer.look());
  let c = await conn;
  ok(c.state === 'open' && c.role === 'offer', 'asked for by hand and found at Look now on the iPad: connected in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s (' + JSON.stringify(c) + ')');
  ok(await open(B, 'Laptop'), 'and open on the iPad too');
  let sa = await said(A), sb = await said(B);
  ok(/an offer left for iPad \(addresses: .*looked for 8, 18, 30, 45, 60, 90, 120, \d+, \d+, \d+, \d+, \d+ s from now/.test(sa) && /iPad answered \(addresses: /.test(sa) && /connected to iPad [\d.]+ s after offering; the path: host/.test(sa), 'the Laptop\'s lines: the offer and its looks (asked for by hand: the early ones, three after the iPad\'s round is due, and two later), the answer, the path');
  ok(/Laptop asked to connect; it next looks for the answer in \d+ s, so the answer is made in \d+ s/.test(sb) && /answered Laptop's offer/.test(sb) && /connected to Laptop/.test(sb), 'the iPad\'s: the answer made just before the look');
  ok(!/\d+\.\d+\.\d+\.\d+|[0-9a-f-]{20,}\.local/.test(sa + sb), 'no address in either');
  await sleep(300);
  let la = await links(A), lb = await links(B);
  ok(la[0].hello && la[0].hello.name === 'iPad' && lb[0].hello && lb[0].hello.name === 'Laptop' && lb[0].role === 'answer', 'each told the other its name');
  r = await A.evaluate(()=> window.__peer.pull('iPad', 3 * 1024 * 1024 + 17));
  ok(r.bytes === 3 * 1024 * 1024 + 17 && r.right, '3 MB and a bit from the iPad: all of it, as sent (' + JSON.stringify(r) + ')');
  r = await B.evaluate(()=> window.__peer.pull('Laptop', 1024 * 1024));
  ok(r.bytes === 1024 * 1024 && r.right, '1 MB the other way');
  r = await A.evaluate(()=> window.__peer.ask('iPad', {what: 'pull', size: 1024 * 1024}));
  ok(r.end && r.end.result && r.end.result.bytes === 1024 * 1024 && r.end.result.right, 'the iPad asked to fetch 1 MB from the Laptop says how it went');
  r = await A.evaluate(()=> window.__peer.ask('iPad', {what: 'something else'}));
  ok(r.refused === 'unknown', 'a request it doesn\'t know is refused');
  await B.evaluate(()=>{ window.__peerPlaying = true; });
  r = await A.evaluate(()=> window.__peer.pull('iPad', 1000));
  ok(/iPad is playing, and serves nothing meanwhile/.test(r.error || '') && /while this device is playing: refused/.test(await said(B)), 'while the iPad plays (During playback: only when not playing) it serves nothing, and both say so');
  await B.evaluate(()=>{ window.__peerPlaying = false; });
  r = await A.evaluate(()=> window.__peer.pull('iPad', 1000));
  ok(r.bytes === 1000 && r.right, 'and serves again once it stops');

  // A request never answered: given up at its limit (4 s here), as a request to a server is.
  await B.evaluate(()=> window.__peer.stall('Laptop'));
  t0 = Date.now();
  r = await A.evaluate(()=> window.__peer.pull('iPad', 1000));
  ok(r.given && /Failed to fetch \(no answer from iPad in 4 s\)/.test(r.error) && Date.now() - t0 > 3500 && Date.now() - t0 < 8000 && /a request was given up \(no answer from iPad in 4 s\)/.test(await said(A)), 'a request the iPad never answers is given up after its limit and said (' + r.error + ')');
  // and the connection goes with it (2.13.006): the next thing asked doesn't wait on a device that answers nothing.
  ok(!(await links(A)).length && /the connection to iPad closed: no answer from iPad in 4 s/.test(await said(A)), 'and the Laptop closes the connection, saying why');
  ok(await until(async ()=> !(await links(B)).length, 5000) && /the connection to Laptop closed: Laptop closed it \(no answer\)/.test(await said(B)), 'the iPad, if it is still there, hears why');

  // By the round: nobody at the iPad; its round finds the offer and answers just before the Laptop looks.
  await B.evaluate(()=> window.__peer.board({due: 6}));
  t0 = Date.now();
  conn = A.evaluate(()=> window.__peer.connect('iPad'));
  await sleep(6000); await round(B);
  c = await conn;
  sa = await said(A);
  ok(c.state === 'open' && /its next sync is due in about [56] s, and its answer is looked for 1[01], 2[01], 3[01] s from now/.test(sa) && Date.now() - t0 > 9000, 'asked for with nobody there: its round found the offer, and the Laptop\'s first look the answer, ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s on');
  ok(await open(B, 'Laptop'), 'open on the iPad');

  // The iPad's page goes (a reload): the Laptop's end closes.
  await B.reload({waitUntil: 'networkidle0'}); await sleep(1500);
  ok(await until(async ()=> !(await links(A)).length, 8000) && /the connection to iPad closed: /.test(await said(A)), 'the iPad reloaded: the Laptop\'s end closes (' + (await said(A)).split('\n').pop() + ')');
  await B.evaluate(()=> window.__early.cancelTimer()); await waitIdle(B);

  // Found too late: every look has passed. Not answered, and said on both.
  await B.evaluate(()=> window.__peer.board({due: 0}));
  t0 = Date.now();
  c = await A.evaluate(()=> window.__peer.connect('iPad'));
  ok(/no answer from iPad \(looked for 3 times/.test(c.error || '') && Date.now() - t0 > 24000 && Date.now() - t0 < 40000, 'an offer nobody answers is let go after its last look (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)') || console.log(await said(A));
  // The iPad, finding it after that, offers in return (2.13.010): the Laptop wanted a connection, and its round is on time.
  await A.evaluate(()=> window.__peer.board({due: 6}));
  t0 = Date.now();
  await B.evaluate(()=> window.__peer.look());
  ok(await until(async ()=> (await links(B)).some(l=> l.name === 'Laptop' && l.role === 'offer' && l.state === 'offered'), 8000) && /Laptop's offer came too late to answer \(it was left \d+ s ago and is no longer looked for\): offering to it in return/.test(await said(B)), 'the iPad, finding it after that, can\'t answer it, and offers to the Laptop in return');
  await sleep(Math.max(0, 5500 - (Date.now() - t0))); await round(A);
  ok(await open(A, 'iPad') && await open(B, 'Laptop') && (await links(A))[0].role === 'answer', 'the Laptop answers at its round: connected ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s later, instead of never');
  await A.evaluate(()=> window.__peer.close('iPad')); await until(async ()=> !(await links(B)).length, 5000);
  // An offer made in return, found too late itself, is left: one bounce, never a volley.
  await B.evaluate(()=> window.__peer.board({put: [{to: 'Laptop', kind: 'offer', body: {id: 'in-return', sdp: 'made up', looks: [0], back: true}}]}));
  await A.evaluate(()=> window.__peer.look());
  ok(/iPad's offer came too late to answer \(.*\): left$/.test(await said(A)) && !(await links(A)).length, 'an offer made in return and found too late is left alone');

  // An answer whose moment comes late (2.13.007; a hidden tab's timers can be a minute late): the clock is read again.
  // The Laptop offers by hand (looks at 8, 18, 30 … s); the iPad finds it at once, but its timeout to answer doesn't come until the first look has passed.
  await A.evaluate(()=> window.__peer.board({due: 100})); await B.evaluate(()=> window.__peer.board({due: 100}));
  await B.evaluate(()=> window.__peer.sayNothing());
  t0 = Date.now();
  conn = A.evaluate(()=> window.__peer.connect('iPad', {byHand: true}));
  await sleep(1500); await B.evaluate(()=> window.__peer.look()); await sleep(300);
  ok(await B.evaluate(()=> window.__peer.hold('Laptop')) === 'waiting', 'the iPad has the offer and waits to answer');
  await sleep(Math.max(0, 9000 - (Date.now() - t0)));
  await B.evaluate(()=> window.__peer.resume('Laptop'));
  sb = await said(B);
  ok(/this device was late for Laptop's look: the answer is made in [3-6] s, for its next, in ([789]|10) s/.test(sb) && !/answered Laptop's offer/.test(sb), 'coming to it after the Laptop\'s first look, it aims at the next (' + sb.split('\n').pop() + ')');
  c = await conn;
  ok(c.state === 'open' && Date.now() - t0 > 17000 && Date.now() - t0 < 24000, 'and they connect at that look, ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s after the offer');
  await A.evaluate(()=> window.__peer.close('iPad')); await until(async ()=> !(await links(B)).length, 5000);
  // and with every look past, it lets the offer go
  conn = A.evaluate(()=> window.__peer.connect('iPad'));
  await sleep(1500); await B.evaluate(()=> window.__peer.look()); await sleep(300);
  await B.evaluate(()=> window.__peer.hold('Laptop')); await B.evaluate(()=> window.__peer.resume('Laptop', true));
  ok(!(await links(B)).length && /no connection to Laptop: this device came to Laptop's offer after its last look/.test(await said(B)), 'coming to it after the last look, it answers nothing and says so');
  await A.evaluate(()=> window.__peer.links().length && window.__peer.close('iPad')); await conn;

  // Both at once: the earlier name's offer stands ("Laptop" comes before "iPad": capitals first).
  await A.evaluate(()=> window.__peer.board({due: 100})); await B.evaluate(()=> window.__peer.board({due: 100}));
  t0 = Date.now();
  const ca = A.evaluate(()=> window.__peer.connect('iPad', {byHand: true})), cb = B.evaluate(()=> window.__peer.connect('Laptop', {byHand: true}));
  const [ra, rb] = await Promise.all([ca, cb]);
  la = await links(A); lb = await links(B);
  ok(ra.state === 'open' && ra.role === 'offer' && rb.state === 'open' && rb.role === 'answer' && la.length === 1 && lb.length === 1, 'both offering at once: one connection, by the Laptop\'s offer, and both who asked have it (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
  ok(/its offer is the one used/.test(await said(B)) && /this device's offer stands/.test(await said(A)), 'each says which offer stood');
  r = await B.evaluate(()=> window.__peer.pull('Laptop', 100000));
  ok(r.bytes === 100000 && r.right, 'and it carries bytes');
  await A.evaluate(()=> window.__peer.close('iPad'));
  ok(await until(async ()=> !(await links(B)).length, 5000) && /the connection to Laptop closed: Laptop closed it \(the test\)/.test(await said(B)), 'closed on the Laptop: the iPad hears why');

  // Idle: closed by itself (4 s here), the other end told why.
  // (The Laptop's limit only: with the same limit both ends close at the same moment, each by itself.)
  for(const p of [A, B]){ if(p === A) await p.evaluate(()=> localStorage.setItem('test.peerIdleMs', '4000')); await p.reload({waitUntil: 'networkidle0'}); await sleep(1200); await p.evaluate(()=> window.__early.cancelTimer()); await waitIdle(p); }
  await round(A); await round(B);
  conn = A.evaluate(()=> window.__peer.connect('iPad', {byHand: true}));
  await sleep(1000); await B.evaluate(()=> window.__peer.look());
  c = await conn;
  ok(c.state === 'open', 'connected again after both reloaded');
  await sleep(6500);
  sa = await said(A); sb = await said(B);
  ok(!(await links(A)).length && !(await links(B)).length && /nothing asked for 0 minutes/.test(sa) && /Laptop closed it \(idle\)/.test(sb), 'with nothing asked, it closes by itself and the other end hears "idle"') || console.log(sa + '\n--\n' + sb + '\n' + JSON.stringify([await links(A), await links(B), await A.evaluate(()=> window.__peerIdleMs)]));

  // A truer due (2.13.010): a round says its next is due three minutes after it ends, taking this one to last as the last did;
  // and a round that took long checks in again as it ends, with the true time (here every round counts as long: 1 ms).
  r = await A.evaluate(()=> ({said: window.__peer.dueSaid(), due: window.__peer.due()}));
  A.boards = []; A.states = []; await round(A);
  ok(r.said >= 180 && r.said <= 182 && A.boards.length === 0 && /[?&]due=18[0-2](&|$)/.test(A.states[0] || ''), 'a quick round says about 180 s and asks nothing more of the noticeboard (' + JSON.stringify(r) + ')');
  await B.evaluate(()=> localStorage.setItem('test.peerRoundLongMs', '1')); await B.reload({waitUntil: 'networkidle0'}); await sleep(1200); await B.evaluate(()=> window.__early.cancelTimer()); await waitIdle(B);
  B.boards = []; await round(B); await sleep(500);
  r = await B.evaluate(()=> window.__peer.due());
  ok(B.boards.length === 1 && /"due":1(79|80)/.test(B.boards[0]) && /"take":true/.test(B.boards[0]) && r >= 178 && r <= 180, 'a round that took long checks in once more as it ends: its next round due in 180 s from then, and any offer taken (' + B.boards.join(' | ') + ')');
  await B.evaluate(()=> localStorage.removeItem('test.peerRoundLongMs')); await B.reload({waitUntil: 'networkidle0'}); await sleep(1200); await B.evaluate(()=> window.__early.cancelTimer()); await waitIdle(B);

  // The test's other direction over a slow link (2.13.013): the Laptop asks the iPad to fetch 1 MB from it, and sends it at 64 KB every 0.3 s,
  // so the request itself hears nothing for five seconds, past its limit for silence (3 s here). The bytes it is sending count as heard.
  await A.evaluate(()=> localStorage.setItem('test.netQuietMs', '3000')); await A.reload({waitUntil: 'networkidle0'}); await sleep(1200); await A.evaluate(()=> window.__early.cancelTimer()); await waitIdle(A);
  await round(A); await round(B);
  conn = A.evaluate(()=> window.__peer.connect('iPad', {byHand: true}));
  await sleep(1000); await B.evaluate(()=> window.__peer.look());
  c = await conn;
  await A.evaluate(()=> window.__peer.slow('iPad', 300));
  t0 = Date.now();
  r = await A.evaluate(()=> window.__peer.ask('iPad', {what: 'pull', size: 1024 * 1024}));
  ok(c.state === 'open' && r.end && r.end.result && r.end.result.bytes === 1024 * 1024 && r.end.result.right && Date.now() - t0 > 4000 && (await links(A)).some(l=> l.state === 'open'), 'a slow sending, longer than the limit for silence, isn\'t given up while its bytes go: ' + JSON.stringify(r.end ? r.end.result : r) + ' in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  await A.evaluate(()=> localStorage.removeItem('test.netQuietMs')); await A.reload({waitUntil: 'networkidle0'}); await sleep(1200); await A.evaluate(()=> window.__early.cancelTimer()); await waitIdle(A);
  await until(async ()=> !(await links(B)).length, 8000);
  await round(A); await round(B);
  // A wait with a limit, as the wait for Android's question now is (2.13.013): late, it is let go; in time, it is the answer.
  r = await A.evaluate(async ()=> [await window.__peer.within(300), await window.__peer.within(2000, 100)]);
  ok(r[0].late === true && r[1].value === 'answered' && !r[1].late, 'a question never answered is waited on only so long: ' + JSON.stringify(r));

  // The panel in Settings → Shared library → More.
  const panel = async (p)=>{ await p.evaluate(()=>{ window.__dbg4.settings(); window.__dbg4.section('shared'); }); await sleep(600); await p.evaluate(()=>{ const d = document.getElementById('shMore'); if(d) d.open = true; }); await sleep(300); };
  await B.evaluate(()=> window.__peer.meet(false)); await B.evaluate(()=> window.__peer.leave()); await sleep(500);
  await panel(A); await panel(B);
  ok(await B.evaluate(()=> /Try a connection to another device/.test(document.getElementById('shMore').innerText) && !document.getElementById('peerMeet').checked && !document.getElementById('peerLook')), 'the panel is under More, its switch off on the iPad, and nothing more shown');
  await A.click('#peerLook'); await sleep(800);
  ok(await A.evaluate(()=> /No other device has been open/.test(document.getElementById('peerList').innerText)), 'the Laptop, looking, finds nobody (the iPad switched off and left)');
  B.states = []; await round(B);
  ok(B.states.length >= 1 && !B.states.some(u=> /[?&]dev=/.test(u)), 'and the iPad\'s round says nothing of it again');
  await B.click('#peerMeet + .track').catch(()=> B.evaluate(()=> document.getElementById('peerMeet').click())); await sleep(1200);
  ok(await B.evaluate(()=> window.__peer.cfg().meet === true && !!document.getElementById('peerLook') && /This device \(iPad\): 37 Player 2\.\d+\.\d+, a browser/.test(document.getElementById('peerHere').innerText)), 'switched on at the panel: Look now, and what this device is');
  await A.click('#peerLook'); await sleep(800);
  const row = await A.evaluate(()=> document.getElementById('peerList').innerText.replace(/\s+/g, ' '));
  ok(/iPad · \d+ s · same network/.test(row) && /Connect and test/.test(row), 'the Laptop\'s list: ' + row.trim());
  await A.click('#peerList [data-peer]'); await sleep(1200);
  ok(await A.evaluate(()=> document.querySelector('#peerList [data-peer]').disabled && /trying a connection to iPad \(this device: 37 Player/.test(document.getElementById('peerSaid').textContent)), 'Connect and test: answered at once (the button held, the first line shown)');
  await B.click('#peerLook');
  const done = await until(()=> A.evaluate(()=> /the test with iPad (is done|failed)/.test(document.getElementById('peerSaid').textContent)), 45000);
  const text = await A.evaluate(()=> document.getElementById('peerSaid').textContent);
  ok(done && /received 2\.0 MB in [\d.]+ s \([\d.]+ MB\/s\) from iPad/.test(text) && /iPad received 2\.0 MB in [\d.]+ s \([\d.]+ MB\/s\) from this device/.test(text) && /the test with iPad is done; the path: host/.test(text) && !/NOT as sent/.test(text), 'the test: 2 MB each way with their rates, and the path\n' + text.split('\n').slice(-6).join('\n'));
  ok(await A.evaluate(()=> /iPad · \d+ s · same network · ✓/.test(document.getElementById('peerList').innerText.replace(/\s+/g, ' ')) && !document.querySelector('#peerList [data-peer]').disabled), 'the row shows it connected, and the button is back');
  const bg = await A.evaluate(()=> window.__early.log().join('\n'));
  ok(/meeting: the test with iPad is done/.test(bg), 'its lines are in the background log, for a report');
  // A failure is said by its reason alone (2.13.003).
  await A.evaluate(()=> window.__peer.test('Nobody'));
  const why = await A.evaluate(()=> window.__peer.said().filter(l=> /the test with Nobody failed/.test(l)).pop() || '');
  ok(/the test with Nobody failed: Nobody hasn't been open/.test(why) && !/Failed to fetch|TypeError/.test(why), 'a test that fails gives its reason, not "Failed to fetch": ' + why);
  // A connection that never began (2.13.009): the panel's test tries once more by itself, says so, and no more than once.
  await A.evaluate(()=> window.__peer.close('iPad')); await until(async ()=> !(await links(B)).length, 5000);
  await A.evaluate(()=> window.__peer.sayNothing());
  let tested = A.evaluate(()=> window.__peer.test('iPad'));
  ok(await until(()=> A.evaluate(()=> window.__peer.neverBegan('iPad') === 'closed'), 8000), 'a test\'s connection ends as one that never began');
  ok(await until(async ()=> /that try never began to connect.*trying once more/.test(await said(A)) && (await links(A)).some(l=> l.state === 'offered'), 8000), 'the test says so and offers again by itself');
  await B.evaluate(()=> window.__peer.look());
  await tested;
  sa = await said(A);
  ok(/the test with iPad is done/.test(sa) && !/failed/.test(sa) && (sa.match(/trying once more/g) || []).length === 1, 'and the second try connects and the test runs through');
  await A.evaluate(()=> window.__peer.close('iPad')); await until(async ()=> !(await links(B)).length, 5000);
  await A.evaluate(()=> window.__peer.sayNothing());
  tested = A.evaluate(()=> window.__peer.test('iPad'));
  await until(()=> A.evaluate(()=> window.__peer.neverBegan('iPad') === 'closed'), 8000);
  await until(async ()=> (await links(A)).some(l=> l.state === 'offered'), 8000);
  await until(()=> A.evaluate(()=> window.__peer.neverBegan('iPad') === 'closed'), 8000);
  await tested;
  sa = await said(A);
  ok(/the test with iPad failed: no connection within 30 s of its answer \(ICE new/.test(sa) && (sa.match(/trying once more/g) || []).length === 1 && !(await links(A)).length, 'a second that never begins is the end: it fails with its reason, and isn\'t tried a third time');
  await B.evaluate(()=> window.__peer.look()); await sleep(500);
  // Too many devices in for a round's header (2.13.014): the header says "+", and the panel asks the board instead of saying nobody is there.
  { const f = path.join(bdir, 'in.json'), keep = fs.readFileSync(f, 'utf8'), many = JSON.parse(keep), now = Math.floor(Date.now() / 1000);
    for(let i = 0; i < 40; i++) many['A rather long name for device number ' + i + ' of the forty'] = [now, 4, 'feedfeedfeedfeed', now + 100, null, null];
    fs.writeFileSync(f, JSON.stringify(many));
    A.boards = []; await round(A);
    ok(await until(()=> A.evaluate(()=> (document.getElementById('peerList').innerText.match(/of the forty/g) || []).length === 40 && !/No other device has been open/.test(document.getElementById('peerList').innerText)), 6000) && A.boards.length === 1, 'forty-one devices in: the round\'s header can\'t list them, and the panel asks the noticeboard once and shows them all');
    const back = JSON.parse(fs.readFileSync(f, 'utf8')); Object.keys(back).forEach(k=>{ if(/of the forty$/.test(k)) delete back[k]; }); fs.writeFileSync(f, JSON.stringify(back));
    await A.click('#peerLook'); await sleep(800); }
  // A device whose rounds aren't running (2.13.011): still listed, its due time past. Said in the row and in an offer's line,
  // and an offer made at the panel is looked for over the next two minutes, while the person opens it there.
  { const f = path.join(bdir, 'in.json'), inNow = JSON.parse(fs.readFileSync(f, 'utf8')); inNow.iPad[3] = Math.floor(Date.now() / 1000) - 60; fs.writeFileSync(f, JSON.stringify(inNow)); }
  await A.click('#peerLook'); await sleep(800);
  ok(await A.evaluate(()=>{ const o = document.querySelector('#peerList [data-overdue]'); return !!o && /sync overdue: open 37 Player there/.test(o.textContent); }), 'a device whose sync is a minute overdue is shown so in its row');
  await A.evaluate(()=> window.__peer.sayNothing());
  conn = A.evaluate(()=> window.__peer.connect('iPad', {byHand: true}));
  await until(async ()=> /an offer left for iPad/.test(await said(A)), 8000);
  sa = await said(A);
  ok(/iPad's sync is overdue by (5\d|6\d) s: it may be busy with a question or in the background, and answers once 37 Player is opened there/.test(sa) && /\); its answer is looked for 8, 18, 30, 45, 60, 90, 120 s from now/.test(sa), 'an offer to it says so, and is looked for over the next two minutes (' + sa.split('\n').pop().replace(/^.*\); /, '') + ')');
  await B.evaluate(()=> window.__peer.look());
  c = await conn;
  ok(c.state === 'open', 'and opened there (Look now), it answers and they connect');
  await A.evaluate(()=> window.__peer.close('iPad')); await until(async ()=> !(await links(B)).length, 5000);
  await round(B);
  await A.click('#peerLook'); await sleep(800);
  ok(await A.evaluate(()=> !document.querySelector('#peerList [data-overdue]')), 'its row no longer says overdue once its sync has run');
  // Another language: the panel's own words (the results stay in English).
  await A.evaluate(async ()=>{ window.__dbg.getRoot().settings.language = 'de'; await window.__dbg.saveState(); window.__dbg4.section('shared'); }); await sleep(600);
  await A.evaluate(()=>{ const d = document.getElementById('shMore'); if(d) d.open = true; }); await sleep(300);
  ok(await A.evaluate(()=> /Eine Verbindung zu einem anderen Gerät ausprobieren/.test(document.getElementById('shMore').innerText) && /Jetzt nachsehen/.test(document.getElementById('peerLook').innerText)), 'in German: the panel\'s words');

  // Chrome on Android (2.13.004): a connection that didn't open says what to allow, in its reason and in the panel.
  r = await A.evaluate(()=> ({said: window.__peer.iceSaid(), stuck: window.__peer.chromeStuck(), note: !!document.getElementById('peerChromeNote')}));
  ok(/^ICE new; this device's no addresses; X's no addresses$/.test(r.said) && !r.stuck && !r.note, 'elsewhere, a connection that didn\'t open says nothing of Chrome: ' + r.said);
  r = await A.evaluate(()=>{ window.__peerChromeAndroid = true; const said = window.__peer.iceSaid(); const n = document.getElementById('peerChromeNote'); return {said, stuck: window.__peer.chromeStuck(), note: n ? n.innerText : ''}; });
  ok(/Nearby devices.*allowed for Chrome in Android's settings/.test(r.said) && r.stuck && /Chrome/.test(r.note) && /Geräte in der Nähe/.test(r.note), 'in Chrome on Android it says to allow Nearby devices for Chrome, and the panel says so in the person\'s language: ' + r.note);
  // and there a connection that never began isn't tried again (2.13.009)
  await A.evaluate(()=>{ window.__peer.sayNothing(); });
  tested = A.evaluate(()=> window.__peer.test('iPad'));
  await until(()=> A.evaluate(()=> window.__peer.neverBegan('iPad') === 'closed'), 8000);
  await tested;
  sa = await said(A);
  ok(/the test with iPad failed/.test(sa) && !/trying once more/.test(sa) && /Nearby devices/.test(sa), 'in Chrome on Android it isn\'t tried again: the reason says what to allow');
  await A.evaluate(()=>{ window.__peerChromeAndroid = null; });

  // A phone or tablet leaves the noticeboard while its page is hidden (2.13.011), and a round it still runs doesn't check it in; a computer stays.
  const whoIn = async ()=> ((await board({dev: 'n watcher'})).json.in || []).map(d=> d[0]);
  const hide = (p, on)=> p.evaluate((on)=>{ if(on) Object.defineProperty(document, 'hidden', {configurable: true, get: ()=> true}); else delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }, on);
  await B.evaluate(()=> window.__peer.look()); await A.evaluate(()=> window.__peer.look()); await sleep(500);
  await hide(A, true); await sleep(1200);
  A.states = []; await round(A);
  ok((await whoIn()).includes('Laptop') && A.states.some(u=> /[?&]dev=Laptop/.test(u)), 'a computer whose page is hidden stays in, and its round checks in as ever');
  await hide(A, false); await sleep(300); await A.evaluate(()=> window.__early.cancelTimer()); await waitIdle(A);
  await B.evaluate(()=>{ window.__peerPhone = true; });
  await hide(B, true);
  ok(await until(async ()=> !(await whoIn()).includes('iPad'), 5000) && /meeting: off screen, so this device leaves the noticeboard/.test(await B.evaluate(()=> window.__early.log().join('\n'))), 'a tablet whose page is hidden leaves the noticeboard at once, and logs it');
  B.states = []; await round(B);
  ok(B.states.length >= 1 && !B.states.some(u=> /[?&]dev=/.test(u)) && !(await whoIn()).includes('iPad'), 'a round it still runs while hidden doesn\'t check it in');
  B.states = []; await hide(B, false);
  ok(await until(async ()=> (await whoIn()).includes('iPad'), 8000) && B.states.some(u=> /[?&]dev=iPad/.test(u)), 'seen again, its round checks it in') || console.log(JSON.stringify([B.states, await whoIn(), await B.evaluate(()=> [document.hidden, window.__dbg3.status().state, window.__early.log().slice(-6)])]));
  await B.evaluate(()=>{ window.__peerPhone = null; window.__early.cancelTimer(); }); await waitIdle(B);

  // Two devices under one name (2.13.012): the second is refused and says so, in the log and the panel; it is let in once the first has been gone seven minutes.
  // (The iPad's page is given another key, as another device named "iPad" would have.)
  await B.evaluate(()=> window.__peer.look()); await sleep(300);
  await B.evaluate(()=> window.__peer.newKey('another-ipad-0123456789abcdef'));
  B.keyed = []; B.boards = []; await round(B); await sleep(600);
  await panel(B);
  r = await B.evaluate(()=> ({held: (document.getElementById('peerHeldNote') || {}).innerText || '', said: window.__peer.said().join('\n'), list: document.getElementById('peerList') ? document.getElementById('peerList').innerText : ''}));
  ok(/Another device is here under this device's name, “iPad”/.test(r.held) && /another device is on the noticeboard under this device's name \(“iPad”\)/.test(r.said), 'a second device under a name that is in is told so, in the panel and the log (' + r.held.slice(0, 70) + '…)');
  { const now = inFile0(); now.iPad[0] -= 421; fs.writeFileSync(path.join(bdir0, 'in.json'), JSON.stringify(now)); }
  await round(B); await sleep(600);
  ok(await B.evaluate(()=> !document.getElementById('peerHeldNote')) && (await whoIn()).includes('iPad'), 'seven minutes after the first was last heard, it is let in, and the panel\'s note goes');

  // A page that closes leaves the noticeboard as it goes (2.13.004).
  await B.evaluate(()=> window.__peer.look()); await sleep(500);
  ok((await whoIn()).includes('iPad'), 'the iPad, open and switched on, is in');
  await B.goto('about:blank'); 
  ok(await until(async ()=> !(await whoIn()).includes('iPad'), 5000), 'its page closed: it is no longer in, without waiting seven minutes');

  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
