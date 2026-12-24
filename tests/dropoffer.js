// Offerings from the droplet's libraries (2.12.016; TODO.md #15, step 4;
// desktop/PLAN-sharing.md), against the real sync.php.
// sync.php: the giver's device writes the offering's own file (one PUT,
// its files' sizes filled in from the disk, 409 for one not there); with
// no join code, its link reads that file and the files it lists, and
// nothing else of the library; turned off or past its expiry, only that it
// ended and when; `cleanup` keeps what a current offering lists.
// The page: made from Export's offering (the link d.<ID>_<library>_<the
// server>), listed in Settings → Shared library → Offerings with Copy link
// and Turn off; taken by Import now (its recordings fetched from sync.php
// with no sign-in), followed, its next edition looked for and brought in,
// turned off (the follower told in kr37's words), and an older sync.php
// said plainly.
//   node dropoffer.js <join code> <join code>   (needs serve.sh: the app on 8861, sync.php on 8870)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), os = require('os'), {execFileSync} = require('child_process');
const APP = 'http://localhost:8861/37-player.html', CODE = process.argv[2], CODE2 = process.argv[3], URL_SYNC = 'http://127.0.0.1:8870/sync.php';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modal = p=> p.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') ? (document.querySelector('.modal')?.innerText || '') : '').catch(()=> '');
const waitFor = async (p, fn, ms, arg)=>{ for(let k=0; k<ms/200; k++){ try{ if(await p.evaluate(fn, arg)) return true; }catch(err){} await sleep(200); } return false; };
const waitModal = async (p, re, ms)=>{ for(let k=0; k<(ms||8000)/200; k++){ const m = await modal(p); if(re.test(m)) return m; await sleep(200); } return await modal(p); };
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer, pend: Object.keys((window.__dbg3.pending()||{audio:{}}).audio).length})); if((s.st==='idle'||s.st==='error') && !s.tr && !s.pend) return s; await sleep(250); } return 'timeout'; };
const settle = async p=>{ for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); } await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p37-dropoffer-'));
const tone = (f, d)=>{ const out = path.join(tmp, f + '-' + d + '.mp3'); execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=' + f + ':d=' + d, '-c:a', 'libmp3lame', '-b:a', '64k', out]); return fs.readFileSync(out).toString('base64'); };
const TONE = tone(300, 20), OTHER = tone(500, 6), THIRD = tone(700, 4);
async function device(b, name){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  await p.evaluateOnNewDocument(()=>{ window.__nextReadyMs = 300; window.__playableCheckMs = 600000; window.__noAutoConverter = true; window.__noHeadsUp = true; window.__followLookStartMs = 700; window.__p37OfferingBase = 'http://localhost:8861/offering'; try{ localStorage.setItem('37player.playingAutoHide', '0'); }catch(e){} });
  p.on('pageerror', e=>{ console.log(name, 'PAGE ERROR:', e.message); fails++; });
  p.on('dialog', d=>{ console.log(name, 'ALERT:', d.message()); d.dismiss(); });
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800); await settle(p);
  return p;
}
async function reloading(p, act){
  const nav = p.waitForNavigation({waitUntil: 'networkidle0', timeout: 30000});
  await act();
  await nav; await sleep(900);
  for(let i = 0; i < 60; i++){ if(await p.evaluate(()=> !!(window.__dbg && window.__follow && document.getElementById('btnSettings'))).catch(()=> false)) break; await sleep(250); }
  await sleep(500);
}
const put = (p, id, b64)=> p.evaluate(async(id, b64)=> window.__dbg3.put('audio', {id, blob: new File([Uint8Array.from(atob(b64), c=> c.charCodeAt(0))], id + '.mp3', {type: 'audio/mpeg'})}), id, b64);
const lib = name=> name.split(' ')[0].toLowerCase();
const get = async (url, headers)=>{ const r = await fetch(url, {headers: headers || {}}); const buf = Buffer.from(await r.arrayBuffer()); return {status: r.status, buf, text: buf.toString(), headers: r.headers}; };
const cardActs = p=> p.evaluate(()=> [...document.querySelectorAll('#offerCardBody [data-act]')].map(b=> b.dataset.act + (b.disabled ? '(off)' : '')).join(','));
const stored = (p, id)=> p.evaluate(async(id)=>{ const r = await window.__offerTake.get('audio', id).catch(()=> null); return r && r.blob ? r.blob.size : 0; }, id);
const noPending = (p, ms)=> waitFor(p, ()=>{ const x = window.__offerTake.pending(); return x && !Object.keys(x.audio).length && !Object.keys(x.art).length && !window.__offerTake.downloading(); }, ms || 40000);
const treeOf = p=> p.evaluate(()=>{ const out = []; (function w(a, d){ (a||[]).slice().sort((x, y)=> x.order - y.order).forEach(n=>{ out.push('  '.repeat(d) + n.kind[0] + ':' + n.name + (n.items ? '[' + n.items.length + ']' : '')); if(n.children) w(n.children, d + 1); }); })(window.__dbg.getRoot().tree, 0); return out.join('\n'); });
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', ...(process.env.CHROME_ARGS || '').split(' ').filter(Boolean)], protocolTimeout: 120000});
  const LIB = lib(CODE), DATA = path.join(__dirname, 'syncdata', LIB);
  try{
    // ================= The giver: a library on the droplet =================
    const S = await device(b, 'S');
    await S.evaluate(async()=>{
      const R = window.__dbg.getRoot(), now = Date.now();
      R.library = [{id: 'm0', name: 'Main tone', album: 'Alb', artist: 'Art', filename: 'm0.mp3', duration: 20, peaks: new Array(100).fill(0.4), addedAt: now},
                   {id: 'm1', name: 'Other tone', album: 'Alb', artist: 'Art', filename: 'm1.mp3', duration: 6, peaks: new Array(100).fill(0.5), addedAt: now},
                   {id: 'm2', name: 'Kept apart', album: 'Alb', artist: 'Art', filename: 'm2.mp3', duration: 4, peaks: new Array(100).fill(0.3), addedAt: now}];
      R.tree = [{id: 'plA', kind: 'playlist', name: 'Morning', order: 0, items: [{id: 'a1', kind: 'track', refId: 'm0', order: 1}, {id: 'a2', kind: 'silence', seconds: 5, name: 'A breath', order: 2}]},
                {id: 'plB', kind: 'playlist', name: 'Home', order: 1, items: [{id: 'b1', kind: 'track', refId: 'm2', order: 1}]}];
      delete R.settings.starterPlaylistId;
      await window.__dbg.saveState();
    });
    await put(S, 'm0', TONE); await put(S, 'm1', OTHER); await put(S, 'm2', THIRD);
    // an offering can't be made before the library is shared
    ok(await S.evaluate(()=> window.__offer.cant()) === 'For a library that is shared (Settings → Shared library).', 'before it is shared, Export\'s offering says it is for a shared library (no longer only Google Drive\'s)');
    await S.evaluate((c,u)=> window.__dbg3.join(u, c, 'Office Mac'), CODE, URL_SYNC); await waitIdle(S);
    ok(await waitFor(S, ()=> window.__dbg3.status().version >= 1 && window.__dbg3.status().state === 'idle', 30000), 'the giver shares its library on the droplet');
    await waitIdle(S); await sleep(1500); await waitIdle(S);
    ok(await S.evaluate(()=> window.__offer.cant()) === '', 'shared on the droplet, an offering can be made: nothing says otherwise');
    await S.evaluate(()=> localStorage.setItem(window.__offer.saidKey, '1'));
    S.evaluate(()=> window.__offer.make({type: 'playlist', id: 'plA'})).catch(()=>{});
    let m = await waitModal(S, /The offering is ready/, 30000);
    const link = await S.evaluate(()=> document.getElementById('offerLink')?.value || '');
    ok(/The offering is ready/.test(m), 'the offering of "Morning" is made: ' + m.replace(/\n+/g, ' | ').slice(0, 160));
    const token = (link.split('#')[1] || '');
    const tm = /^d\.([0-9a-f-]{36})_([a-z0-9]+)_([\w-]+)$/.exec(token);
    ok(tm && tm[2] === LIB && Buffer.from(tm[3], 'base64url').toString() === URL_SYNC && link.startsWith('http://localhost:8861/offering#d.'), 'its link names the offering, the library and (not being 37player.com\'s) the server: ' + link.replace(tm ? tm[1] : '#', '<id>'));
    await clickText(S, '.modal button', '^Close$'); await sleep(400);
    const OID = tm ? tm[1] : '';
    const file = path.join(DATA, 'offerings', OID + '.json');
    const kept = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : null;
    const nameIn = (doc, id)=> Object.keys(((doc || {}).files || {}).audio || {}).find(n=> n.startsWith(id + '.')) || id + '.?';
    const m0 = nameIn(kept, 'm0');
    ok(kept && kept.edition === 1 && kept.tracks.length === 1 && kept.files.audio[m0] && kept.files.audio[m0][1] === Buffer.from(TONE, 'base64').length && kept.covers.bytes === kept.files.audio[m0][1] && kept.files.peaks[m0], 'sync.php keeps its own file, with its one recording\'s size filled in from the disk: ' + JSON.stringify(kept && kept.files.audio));
    // ---- sync.php, with no join code
    const pub = (params)=> URL_SYNC + '?' + new URLSearchParams(Object.assign({lib: LIB, id: OID}, params));
    let r = await get(pub({op: 'offering'}));
    ok(r.status === 200 && JSON.parse(r.text).name === 'Morning' && r.headers.get('access-control-allow-origin') === '*', 'with no join code, its link reads the offering\'s own file (any page may)');
    r = await get(pub({op: 'offeringfile', kind: 'audio', name: m0}));
    ok(r.status === 200 && r.buf.length === kept.files.audio[m0][1], 'and its recording: ' + r.buf.length + ' bytes');
    r = await get(pub({op: 'offeringfile', kind: 'audio', name: m0}), {Range: 'bytes=0-999'});
    ok(r.status === 206 && r.buf.length === 1000 && /^bytes 0-999\/\d+$/.test(r.headers.get('content-range') || ''), 'a piece of it, as a recording is fetched: ' + r.headers.get('content-range'));
    const listed = JSON.parse((await get(URL_SYNC + '?op=list', {'X-Library': encodeURIComponent(CODE)})).text).audio || [];
    const m1There = listed.find(n=> n.startsWith('m1.')) || 'm1.x';
    r = await get(pub({op: 'offeringfile', kind: 'audio', name: m1There}));
    const r2 = await get(pub({op: 'offering', id: OID.replace(/^./, OID[0] === 'a' ? 'b' : 'a')}));
    const r3 = await get(URL_SYNC + '?op=state'), r4 = await get(pub({op: 'list'}));
    ok(r.status === 404 && r2.status === 404 && r3.status === 401 && r4.status === 401, 'nothing else of the library: a recording it doesn\'t list (though it is there: ' + listed.includes(m1There) + '), another ID, the library\'s own list or state (' + [r.status, r2.status, r3.status, r4.status].join(', ') + ')');
    r = await get(URL_SYNC + '?op=offerings', {'X-Library': encodeURIComponent(CODE)});
    ok(r.status === 200 && JSON.parse(r.text).length === 1 && JSON.parse(r.text)[0].id === OID, 'with the join code, the library\'s devices list its offerings');
    // ---- Settings → Shared library → Offerings
    await S.evaluate(()=>{ window.__dbg.setMode('editing'); if(!document.getElementById('settingsPage')) document.getElementById('btnSettings').click(); }); await sleep(400);
    await S.evaluate(()=> [...document.querySelectorAll('#settingsNav .settings-nav-item')].find(e=> e.textContent.trim() === 'Shared library').click()); await sleep(500);
    await waitFor(S, ()=> !!document.querySelector('#shOfferings [data-offering]'), 10000);
    const row = await S.evaluate(()=>{ const tr = document.querySelector('#shOfferings [data-offering]'); return tr ? {text: tr.innerText, acts: [...tr.querySelectorAll('[data-act]')].map(b=> b.dataset.act).join(',')} : null; });
    ok(row && /Morning/.test(row.text) && /Edition 1/.test(row.text) && row.acts === 'offeringPublish,offeringWhatBtn,offeringCopyLink,offeringCopyMessage,offeringTurnOff', 'Settings → Shared library → Offerings lists it, as a Drive library\'s: ' + JSON.stringify(row));
    await S.screenshot({path: 'shots/dropoffer-settings.png'});
    await S.evaluate(()=> document.getElementById('settingsClose')?.click()); await sleep(300);

    // ================= A taker: Import now =================
    const T = await device(b, 'T');
    await T.evaluate((tk)=> window.__offerTake.open(tk), token);
    m = await waitModal(T, /Import now/, 15000);
    ok(/Morning/.test(m) && /1 track/.test(m) && /Office Mac|Test/.test(m) || /Morning/.test(m), 'a taker\'s card shows the offering: ' + m.replace(/\n+/g, ' | ').slice(0, 200));
    ok(/^offerUseHere,offerFollowBtn/.test(await cardActs(T)), 'with Import now and Follow it: ' + await cardActs(T));
    await T.evaluate(()=> document.querySelector('.modal [data-act="offerUseHere"]').click());
    await waitFor(T, ()=> window.__dbg.getRoot().tree.some(n=> n.name === 'Received'), 15000);
    await noPending(T);
    ok(/f:Received\n  p:Morning\[2\]/.test(await treeOf(T)) && await stored(T, 'm0') === kept.files.audio[m0][1], 'Import now: "Morning" is in Received, and its recording came from sync.php, the very bytes');
    const tPeaks = await T.evaluate(()=> (window.__dbg.getRoot().library.find(t=> t.id === 'm0') || {}).peaks || []);
    ok(tPeaks.length === 100 && Math.abs(tPeaks[0] - 0.4) < 1e-6, 'with its waveform from the offering');

    // ================= Follow it, a new edition, turned off =================
    const F = await device(b, 'F');
    await F.evaluate((tk)=> window.__offerTake.open(tk), token);
    await waitModal(F, /Follow it/, 15000);
    await reloading(F, ()=> F.evaluate(()=> document.querySelector('#offerCardBody [data-act="offerFollowBtn"]').click()));
    await waitFor(F, ()=> window.__follow.info() && window.__follow.info().edition === 1, 20000);
    await noPending(F);
    ok(await F.evaluate(()=> window.__follow.info().token) === token && /p:Morning\[2\]/.test(await treeOf(F)) && await stored(F, 'm0') > 0, 'followed: a library of its own, its recording here');
    // the giver's next edition: a track added
    await S.evaluate(async()=>{ window.__dbg.getRoot().tree.find(n=> n.id === 'plA').items.push({id: 'a3', kind: 'track', refId: 'm1', order: 3}); await window.__dbg.saveState(); });
    await S.evaluate(()=> window.__dbg3.sync()); await waitIdle(S);
    S.evaluate((id)=> window.__offer.publish(id), OID).catch(()=>{});
    await waitModal(S, /Publish edition 2 of/, 20000);
    await S.evaluate(()=> document.getElementById('askGo').click());
    m = await waitModal(S, /Edition 2 is published/, 30000);
    if(!/Edition 2 is published/.test(m)) console.log('S, publishing edition 2:', m.slice(0, 300));
    ok(/Edition 2 is published/.test(m) && /The link is the same as before/.test(m), 'the giver publishes edition 2, under the same link');
    await clickText(S, '.modal button', '^Close$'); await sleep(400);
    const k2 = JSON.parse(fs.readFileSync(file)), m1 = nameIn(k2, 'm1');
    ok(k2.edition === 2 && k2.tracks.length === 2 && k2.files.audio[m1] && k2.files.audio[m1][1] === Buffer.from(OTHER, 'base64').length, 'sync.php keeps edition 2, its new recording listed');
    ok((await get(pub({op: 'offeringfile', kind: 'audio', name: m1}))).status === 200, 'whose recording its link now gives');
    let how = await F.evaluate(()=> window.__follow.look('asked'));
    await waitFor(F, ()=> window.__follow.info().edition === 2, 15000);
    await noPending(F);
    ok(how === 'new' && /p:Morning\[3\]/.test(await treeOf(F)) && await stored(F, 'm1') === k2.files.audio[m1][1], 'the follower\'s look brings edition 2 in, and its new recording');
    // turned off
    await S.evaluate((id)=> window.__offer.end(id, 'off'), OID);
    await waitFor(S, ()=> !window.__offer.running(), 15000);
    const k3 = JSON.parse(fs.readFileSync(file));
    ok(k3.ended > 0 && !k3.tracks && !k3.files && k3.name === 'Morning' && k3.edition === 2, 'turned off: sync.php keeps only its name, edition, dates and that it ended');
    r = await get(pub({op: 'offeringfile', kind: 'audio', name: m0}));
    ok(r.status === 404 && JSON.parse((await get(pub({op: 'offering'}))).text).ended > 0, 'its link now says it ended, and gives none of its files');
    how = await F.evaluate(()=> window.__follow.look('asked'));
    await sleep(500);
    const tst = await F.evaluate(()=> document.getElementById('toast')?.textContent || '');
    ok(how === 'ended' && /Access to this library has been terminated by the offerer\. No more updates will arrive\./.test(tst) && await stored(F, 'm0') > 0, 'the follower is told in kr37\'s words, and keeps what it has: ' + tst);

    // ================= Expiry, kept by sync.php itself =================
    S.evaluate(()=> window.__offer.make({type: 'playlist', id: 'plB'})).catch(()=>{});
    await waitModal(S, /The offering is ready/, 30000);
    const link2 = await S.evaluate(()=> document.getElementById('offerLink')?.value || '');
    await clickText(S, '.modal button', '^Close$'); await sleep(400);
    const OID2 = (/#d\.([0-9a-f-]{36})_/.exec(link2) || [])[1] || '';
    const file2 = path.join(DATA, 'offerings', OID2 + '.json');
    const d2 = JSON.parse(fs.readFileSync(file2)); d2.expires = Date.now() - 60000; fs.writeFileSync(file2, JSON.stringify(d2));
    const pub2 = (params)=> URL_SYNC + '?' + new URLSearchParams(Object.assign({lib: LIB, id: OID2}, params));
    const ex = JSON.parse((await get(pub2({op: 'offering'}))).text);
    ok(ex.ended === d2.expires && ex.expires === d2.expires && !ex.tracks && (await get(pub2({op: 'offeringfile', kind: 'audio', name: nameIn(d2, 'm2')}))).status === 404, 'one past its expiry: sync.php gives only that it ran out and when, and none of its files, with nobody having closed it');
    const read2 = await T.evaluate((tk)=> window.__offerTake.read(tk).then(r=> r.how), link2.split('#')[1]);
    ok(read2 === 'ended', 'and a taker reads it as ended');

    // ================= cleanup keeps what a current offering lists =================
    S.evaluate(()=> window.__offer.make({type: 'playlist', id: 'plB'})).catch(()=>{});
    await waitModal(S, /The offering is ready/, 30000);
    await clickText(S, '.modal button', '^Close$'); await sleep(400);
    // the library no longer has "Kept apart" (its track deleted), nor "Other tone"
    await S.evaluate(async()=>{ const R = window.__dbg.getRoot(); R.library = R.library.filter(t=> t.id === 'm0'); R.tree = R.tree.filter(n=> n.id === 'plA'); R.tree[0].items = R.tree[0].items.filter(i=> i.refId !== 'm1'); await window.__dbg.saveState(); });
    await S.evaluate(()=> window.__dbg3.sync()); await waitIdle(S);
    const old = (Date.now() - 3 * 86400000) / 1000;
    for(const d of ['state', 'audio', 'peaks']) for(const n of fs.readdirSync(path.join(DATA, d))) fs.utimesSync(path.join(DATA, d, n), old, old);
    const out = execFileSync('php', ['../sync.php', 'cleanup', LIB, '1', '--versions', '1'], {cwd: __dirname, env: Object.assign({}, process.env, {SYNC37_DATA_DIR: path.join(__dirname, 'syncdata')})}).toString();
    const audio = fs.readdirSync(path.join(DATA, 'audio'));
    const has = id=> audio.some(n=> n.startsWith(id + '.'));
    ok(has('m0') && has('m2') && !has('m1'), 'cleanup removes the recording nothing uses ("Other tone": its offering is off), and keeps the one only a current offering lists ("Kept apart"): ' + audio.join(', ') + ' | ' + out.trim().split('\n')[0]);

    // ================= An older sync.php =================
    const O = await device(b, 'O');
    await O.evaluate((c,u)=> window.__dbg3.join(u, c, 'Old one'), CODE2, URL_SYNC); await waitIdle(O);
    // (said and asked in one go: a request still being answered says the real version again, which is how this failed now and then in Firefox on GitHub, 24 Dec 2026)
    ok(await O.evaluate(()=>{ window.__offer.serverIs('2.8.008'); return window.__offer.cant(); }) === 'This library\'s server (sync.php) needs updating before it can give offerings.', 'a library whose sync.php is from before offerings: Export\'s offering says the server needs updating');
    const oldTk = token.replace(OID, '00000000-0000-0000-0000-000000000000');
    const ro = await T.evaluate((tk)=> window.__offerTake.read(tk).then(r=> r.how), oldTk);
    ok(ro === 'gone', 'a link to no such offering: gone');
  }catch(err){ console.log('FAIL the test stopped: ' + (err && err.stack || err)); fails++; }
  await b.close();
  console.log(fails ? 'FAILURES: ' + fails : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
