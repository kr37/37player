// Keeping up (2.12.010; TODO.md #15, step 2, part c; desktop/PLAN-sharing.md),
// against a fake Google (fake-google.js) and the real token.php.
// A giver's library on Google Drive offers a folder and a playlist; a taker
// in another browser follows them. A start of the followed library looks
// for a new edition, one read of the offering's own file; six hours on,
// housekeeping's line looks again. A new edition comes in: a track added,
// a playlist renamed, one added (nothing here already is fetched again);
// playlists and a track taken out (its recording leaves the device). Never
// while anything plays: a look then isn't made, or what it found isn't
// brought in, and housekeeping makes it at its first turn after playing
// stops; what was loaded is still loaded, unless the edition no longer has
// it. A recording replaced: what's here plays until the new one arrives.
// An offering turned off: kr37's words, on the rail, the top bar, the
// dialog and Settings, from another library too; what's here stays and
// plays; not looked for again until next opened. One no longer there: said,
// what hadn't arrived marked as not coming, still looked for, and there
// again when it comes back. One that ran out: known from its date, settled
// by one look.
//   node keepup.js        (needs the app server from serve.sh on 8861)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), {spawn} = require('child_process');
// "02 loud.mp3" as make-fixtures.sh made it here: its size differs by the ffmpeg that made it (LOUD_BYTES where this was written; not on GitHub's, 24 Dec 2026).
const LOUD_BYTES = fs.statSync(path.join(__dirname, 'www', 'ovt', 'M', 'Art', 'Alb', '02 loud.mp3')).size;
const google = require('./fake-google');
const APP = 'http://localhost:8861/37-player.html', TOKEN = 'http://127.0.0.1:8871/token.php', DRIVE = 'http://127.0.0.1:8872';
const SITE2 = 'http://localhost:8862', LINK_BASE = SITE2 + '/offering';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modal = p=> p.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') ? (document.querySelector('.modal')?.innerText || '') : '').catch(()=> '');
const waitFor = async (p, fn, ms, arg)=>{ for(let k=0; k<ms/200; k++){ try{ if(await p.evaluate(fn, arg)) return true; }catch(err){} await sleep(200); } return false; };
const waitModal = async (p, re, ms)=>{ for(let k=0; k<(ms||15000)/200; k++){ const m = await modal(p); if(re.test(m)) return m; await sleep(200); } return await modal(p); };
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer, pend: Object.keys((window.__dbg3.pending()||{audio:{}}).audio).length})); if((s.st==='idle'||s.st==='error') && !s.tr && !s.pend) return s; await sleep(250); } return 'timeout'; };
const base = 'www/ovt'; const files = [];
(function walk(d){ for(const n of fs.readdirSync(d)){ const f = path.join(d,n); if(fs.statSync(f).isDirectory()) walk(f); else files.push([path.relative(base,f), fs.readFileSync(f).toString('base64')]); } })(base);
const EXTRA = fs.readFileSync(path.join(base, 'M/Art/Alb/01 lp.mp3')).subarray(0, 600000); // a third recording: the start of the first
files.push(['M/Art/Alb/03 extra.mp3', EXTRA.toString('base64')]);
async function device(b, name){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  await p.evaluateOnNewDocument((t, d, l)=>{ window.__noAutoConverter = true; window.__p37TokenUrl = t; window.__p37DriveApi = d; window.__p37OfferingBase = l; window.__p37DriveKey = 'test-key'; window.__p37DriveChunk = 64 * 1024; window.__noHeadsUp = true; }, TOKEN, DRIVE, LINK_BASE);
  p.on('pageerror', e=> console.log(name, 'PAGE ERROR:', e.message));
  p.on('dialog', d=>{ console.log(name, 'ALERT:', d.message()); d.dismiss(); });
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700);
  return p;
}
// The taker: no sign-in of any kind; it reads with the key.
async function taker(b, name, url){
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage(); await p.setViewport({width: 1300, height: 900});
  await p.evaluateOnNewDocument((d, l)=>{ window.__noAutoConverter = true; window.__p37DriveApi = d; window.__p37DriveKey = 'test-key'; window.__p37OfferingBase = l; window.__pressWaitMs = 6000; window.__nextReadyMs = 300; window.__playableCheckMs = 600000; window.__followLookStartMs = 700; try{ localStorage.setItem('37player.playingAutoHide', '0'); }catch(e){} }, DRIVE, LINK_BASE);
  p.on('pageerror', e=> console.log(name, 'PAGE ERROR:', e.message));
  p.on('dialog', d=>{ console.log(name, 'ALERT:', d.message()); d.dismiss(); });
  await p.goto(url, {waitUntil: 'networkidle0'}); await sleep(700);
  return p;
}
const settle = async p=>{ for(const x of ['^English$', '^Start a library on this device$','^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); } await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); };
async function signIn(p, clickFn){
  const nav = p.waitForNavigation({waitUntil: 'networkidle0', timeout: 30000});
  await p.evaluate(clickFn);
  await nav; await sleep(1200);
  for(let i = 0; i < 60; i++){ if(await p.evaluate(()=> !!(window.__dbg && document.getElementById('btnSettings'))).catch(()=> false)) break; await sleep(250); }
  await sleep(600);
}
const openShared = async p=>{ await p.evaluate(()=>{ window.__dbg.setMode('editing'); if(!document.getElementById('settingsPage')) document.getElementById('btnSettings').click(); }); await sleep(400); await p.evaluate(()=>{ const n = [...document.querySelectorAll('.settings-nav-item')].find(x=> /^Shared library$/.test(x.textContent.trim())); if(n) n.click(); }); await sleep(500); };
// A reload the page starts itself (a library switched into): waited for, then the app ready again.
async function reloaded(p, act, until){
  const nav = p.waitForNavigation({waitUntil: until || 'networkidle0', timeout: 30000});
  await act();
  await nav; await sleep(900);
  for(let i = 0; i < 60; i++){ if(await p.evaluate(()=> !!(window.__dbg && window.__follow && document.getElementById('btnSettings'))).catch(()=> false)) break; await sleep(250); }
}
const railNow = p=> p.evaluate(()=>{
  const rail = document.getElementById('rail');
  const heads = [...rail.querySelectorAll('.rail-lib-head')].map(h=>({lib: h.dataset.lib, name: h.querySelector('.rail-lib-name').textContent, open: h.classList.contains('open'), mark: !!h.querySelector('.rail-lib-mark'), bars: !!h.querySelector('.playing-marker')}));
  const body = rail.querySelector('.rail-lib-body');
  return {libs: rail.classList.contains('has-libs'), heads, bodyLib: body ? body.dataset.lib : null,
    rows: [...rail.querySelectorAll('.folder-head .fname, .playlist-row .pname')].map(x=> x.textContent), notes: [...rail.querySelectorAll('.rail-lib-note')].map(x=> x.textContent)};
});
const pressHead = (p, name)=> p.evaluate((name)=>{ const h = [...document.querySelectorAll('#rail .rail-lib-head')].find(h=> h.querySelector('.rail-lib-name').textContent === name); if(h) h.click(); return !!h; }, name);
const clickRail = (p, name)=> p.evaluate((name)=>{ const el = [...document.querySelectorAll('#rail .folder-head .fname, #rail .playlist-row .pname')].find(e=> e.textContent === name); if(!el) return false; el.parentElement.dispatchEvent(new MouseEvent('click', {bubbles: true})); return true; }, name);
const toast = p=> p.evaluate(()=> document.getElementById('toast')?.textContent || '');
const treeOf = p=> p.evaluate(()=>{ const out = []; (function w(a, d){ (a||[]).slice().sort((x, y)=> x.order - y.order).forEach(n=>{ out.push('  '.repeat(d) + n.kind[0] + ':' + n.id + ':' + n.name + (n.items ? '[' + n.items.length + ']' : '')); if(n.children) w(n.children, d + 1); }); })(window.__dbg.getRoot().tree, 0); return out.join('\n'); });
const stored = p=> p.evaluate(async()=>{ const out = []; for(const t of window.__dbg.getRoot().library){ const r = await window.__offerTake.get('audio', t.id).catch(()=> null); out.push(r && r.blob ? r.blob.size : 0); } return out; });
const cardActs = p=> p.evaluate(()=> [...document.querySelectorAll('#offerCardBody [data-act]')].map(b=> b.dataset.act + (b.classList.contains('primary') ? '*' : '') + (b.disabled ? '(off)' : '')).join(','));
const lineOf = (p, act)=> p.evaluate((act)=>{ const b = document.querySelector('#offerCardBody [data-act="' + act + '"]'); return b ? b.nextElementSibling.textContent : ''; }, act);
const SENTENCE = /This library is a read-only offering from elsewhere\./;
(async()=>{
  const cfgFile = path.join(__dirname, 'syncdata', 'google-config.php');
  fs.mkdirSync(path.dirname(cfgFile), {recursive: true});
  fs.writeFileSync(cfgFile, `<?php\ndefine('GOOGLE_CLIENT_ID', 'test-client');\ndefine('GOOGLE_CLIENT_SECRET', 'test-secret');\ndefine('ALLOWED_ORIGINS', ['http://localhost:8861']);\ndefine('TOKEN_URL', '${TOKEN}');\n`);
  const php = spawn('php', ['-S', '127.0.0.1:8871', '-t', '..'], {cwd: __dirname, env: Object.assign({}, process.env, {P37_GOOGLE_CONFIG: cfgFile, P37_GOOGLE_TOKEN_ENDPOINT: DRIVE + '/token', P37_GOOGLE_AUTH_ENDPOINT: DRIVE + '/o/oauth2/v2/auth'}), stdio: 'ignore'});
  const g = google.start(8872);
  const page2 = ()=> fs.readFileSync(path.join(__dirname, 'www', '37-player.html'));
  const site2 = require('http').createServer((req, res)=>{ const u = req.url.split('?')[0]; if(u === '/offering' || u === '/37-player.html'){ res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); res.end(page2()); } else { res.writeHead(404); res.end(); } }).listen(8862);
  await sleep(800);
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'], protocolTimeout: 120000});
  const inFolder = id=> [...g.files.values()].filter(f=> f.parents.includes(id));
  const HOUR = 3600000;
  try{
    // ================= The giver: a folder and a playlist offered =================
    const A = await device(b, 'A'); await settle(A);
    await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
    await A.evaluate((files)=>{ const list = files.map(([rel,b64])=>{ const f = new File([Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], rel.split('/').pop()); Object.defineProperty(f,'webkitRelativePath',{value: rel}); return f; }); window.__dbg.bulkImportFolder(list); }, files);
    await sleep(2500); await A.evaluate(()=>{ const b=[...document.querySelectorAll('.modal .btn.primary')].pop(); b && b.click(); }); await sleep(4000);
    await A.evaluate(()=> document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(b=>b.click())); await sleep(500);
    const ids = await A.evaluate(async()=>{
      const r = window.__dbg.getRoot();
      const by = (n)=> r.library.find(t=> t.fileSize === n) || null;
      const lp = r.library.find(t=> t.fileSize > 3000000), loud = r.library.find(t=> t.fileSize < 500000), extra = r.library.find(t=> t.fileSize === 600000);
      if(!lp || !loud || !extra) return {sizes: r.library.map(t=> t.fileSize)};
      r.tree = [{id: 'fRetreat', kind: 'folder', name: 'Retreat', order: 0, children: [
                  {id: 'pOne', kind: 'playlist', name: 'One', order: 0, items: [{id: 'i1', kind: 'track', refId: lp.id, order: 0}, {id: 'i2', kind: 'track', refId: loud.id, order: 1}, {id: 'sil1', kind: 'silence', seconds: 5, name: 'A breath', order: 2}]},
                  {id: 'pTwo', kind: 'playlist', name: 'Two', order: 1, items: [{id: 't1', kind: 'track', refId: loud.id, order: 0}]}]},
                {id: 'pApart', kind: 'playlist', name: 'Apart', order: 1, items: [{id: 'ap1', kind: 'track', refId: loud.id, order: 0}]},
                {id: 'pKept', kind: 'playlist', name: 'Kept at home', order: 2, items: [{id: 'k1', kind: 'track', refId: extra.id, order: 0}]}];
      await window.__dbg.saveState();
      return {lp: lp.id, loud: loud.id, extra: extra.id};
    });
    ok(ids.lp && ids.loud && ids.extra, 'the giver has three recordings: ' + JSON.stringify(ids));
    await openShared(A);
    await A.evaluate(()=> document.getElementById('shJoinOrCreate').click()); await sleep(300);
    await A.evaluate(()=>{ document.querySelector('input[name=sjWhere][value=gdrive]').click(); document.getElementById('sjNext').click(); }); await sleep(300);
    await signIn(A, ()=> document.getElementById('sjGo').click());
    await A.evaluate(()=>{ document.getElementById('drName').value = 'IKRC'; document.getElementById('drDevice').value = 'Laptop'; document.getElementById('drGo').click(); });
    for(let k=0; k<40; k++){ if(await clickText(A, '.modal button', '^Do it now$')) break; await sleep(250); }
    await sleep(1000); console.log('A:', JSON.stringify(await waitIdle(A)));
    const cfgA = await A.evaluate(()=> window.__dbg.getRoot().settings.sharedLibrary);
    const top = g.files.get(cfgA.folderId), AU = top.appProperties.au;
    ok(cfgA && cfgA.kind === 'gdrive' && top && inFolder(AU).length === 3, 'the giver\'s library is on Google Drive, its three recordings there');
    await A.evaluate(()=>{ document.getElementById('settingsClose')?.click(); localStorage.setItem(window.__offer.saidKey, '1'); });
    for(const scope of [{type: 'folder', id: 'fRetreat'}, {type: 'playlist', id: 'pApart'}]){
      A.evaluate((scope)=> window.__offer.make(scope), scope).catch(()=>{});
      const m = await waitModal(A, /The offering is ready/, 40000);
      if(!/The offering is ready/.test(m)) console.log('A, making', scope.id, ':', m.slice(0, 200));
      await clickText(A, '.modal button', '^Close$'); await sleep(500);
      if(await modal(A)){ await A.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(b=> b.click())); await sleep(400); }
    }
    const offDir = [...g.files.values()].find(f=> f.name === 'Offerings' && f.mimeType === 'application/vnd.google-apps.folder');
    const docOf = (id)=> JSON.parse(g.files.get(id).data.toString());
    const offs = offDir ? inFolder(offDir.id).map(f=> ({f, d: JSON.parse(f.data.toString())})) : [];
    const oR = offs.find(o=> o.d.name === 'Retreat'), oA = offs.find(o=> o.d.name === 'Apart');
    ok(oR && oA && oR.d.tracks.length === 2 && oA.d.tracks.length === 1, 'two offerings are made: the folder "Retreat" (two playlists, two tracks) and the playlist "Apart"');
    const tkR = 'g.' + oR.f.id, tkA = 'g.' + oA.f.id, READ_R = 'GET /drive/v3/files/' + oR.f.id + '?alt=media', READ_A = 'GET /drive/v3/files/' + oA.f.id + '?alt=media';
    const giverTree = ()=> A.evaluate(()=>{ const f = window.__dbg.getRoot().tree.find(n=> n.id === 'fRetreat'); return ['f:fRetreat:Retreat'].concat(f.children.slice().sort((x, y)=> x.order - y.order).map(c=> '  p:' + c.id + ':' + c.name + '[' + c.items.length + ']')).join('\n'); });
    // The giver publishes the next edition of an offering (its expiry as it is, or as chosen).
    const publish = async (fid, n, choice)=>{
      A.evaluate((id)=> window.__offer.publish(id), fid).catch(()=>{});
      let m = await waitModal(A, new RegExp('Publish edition ' + n + ' of'), 20000);
      await A.evaluate((c)=> c ? window.__radio(c) : document.getElementById('askGo').click(), choice || null); // (none named: the choice it opens with, the expiry as it is)
      m = await waitModal(A, new RegExp('Edition ' + n + ' is published'), 40000);
      if(!new RegExp('Edition ' + n + ' is published').test(m)) console.log('A, publishing edition', n, ':', m.slice(0, 300));
      await clickText(A, '.modal button', '^Close$'); await sleep(400);
      return docOf(fid);
    };
    const followLog = (p, n)=> p.evaluate((n)=> window.__bglog().filter(l=> /a followed offering/.test(l)).slice(-(n || 4)).map(l=> l.replace(/^.*?(a followed offering)/, '$1')), n);
    const ranLine = async (p, since)=> (await p.evaluate(()=> window.__housekeeping.ran())).slice(since).filter(x=> /followed offering/.test(x[0]));
    const ranCount = p=> p.evaluate(()=> window.__housekeeping.ran().length);
    const noPending = (p, ms)=> waitFor(p, ()=>{ const x = window.__offerTake.pending(); return x && !Object.keys(x.audio).length && !Object.keys(x.art).length && !window.__offerTake.downloading(); }, ms || 40000);
    const sizeOf = (p, id)=> p.evaluate(async(id)=>{ const r = await window.__offerTake.get('audio', id).catch(()=> null); return r && r.blob ? r.blob.size : 0; }, id);
    const pos = p=> p.evaluate(()=>{ const s = window.__st(); return {paused: s.paused, t: s.t, src: !!s.src && !/\/37-player\.html$/.test(s.src)}; });

    // ================= The taker follows "Retreat" =================
    const C = await taker(b, 'C', SITE2 + '/37-player.html'); await settle(C);
    const mainId = await C.evaluate(()=> window.__lib.id());
    await C.evaluate((tk)=> window.__offerTake.open(tk), tkR);
    let m = await waitModal(C, /Follow it/, 15000);
    const fl = await lineOf(C, 'offerFollowBtn');
    ok(/not changed here, and kept up with each new edition\.$/.test(fl), 'the card\'s "Follow it" says it is kept up with each new edition: ' + fl);
    await reloaded(C, ()=> C.evaluate(()=> document.querySelector('#offerCardBody [data-act="offerFollowBtn"]').click()));
    await waitFor(C, ()=> window.__follow.info() && window.__follow.info().edition, 20000);
    await noPending(C);
    const folId = await C.evaluate(()=> window.__lib.id());
    ok(folId !== mainId && await treeOf(C) === await giverTree() && (await C.evaluate(()=> window.__dbg.getRoot().library.length)) === 2, 'followed: a library of its own with the offering\'s tree, edition 1, its two recordings here');
    const lineName = await C.evaluate(()=> window.__follow.line());
    const tb = await C.evaluate(()=> window.__housekeeping.table().find(l=> /followed offering/.test(l.name)));
    ok(lineName === "a followed offering's new edition looked for" && tb.every === 6 * HOUR && tb.heavy && await C.evaluate(()=> window.__follow.every()) === 6 * HOUR, 'housekeeping has its line: every 6 hours, heavy (never while anything plays)');
    ok(Math.abs(tb.last - (await C.evaluate(()=> window.__follow.info().lookedAt))) < 50, 'the line\'s time is when this library last looked (filling it was a look)');
    await C.evaluate(()=> document.getElementById('btnBackup').click());
    m = await waitModal(C, SENTENCE, 8000);
    ok(/It looks for a new edition when this library is opened, and every 6 hours\./.test(m), 'its dialog says how it keeps up: ' + m.replace(/\n+/g, ' | ').slice(0, 260));
    await clickText(C, '.modal button', '^OK$'); await sleep(400);

    // ================= Opened: one look, one read =================
    g.keyReads.length = 0;
    let t0 = Date.now();
    await C.reload({waitUntil: 'networkidle0'});
    await waitFor(C, (t0)=> window.__follow && window.__follow.info() && window.__follow.info().lookedAt > t0, 15000, t0);
    await sleep(600);
    let lg = await followLog(C, 2);
    ok(g.keyReads.length === 1 && g.keyReads[0] === READ_R, 'a start of the followed library looks for a new edition: one read, of the offering\'s own file (' + g.keyReads.join(', ') + ')');
    ok(/was looked at \(opened\): nothing new, edition 1/.test(lg.join('\n')) && !(await modal(C)) && !(await toast(C)), 'nothing new: the background log says so, and nothing is shown: ' + lg.slice(-1));
    // not due again until six hours have passed
    let n0 = await ranCount(C);
    await C.evaluate(()=> window.__housekeeping.turn());
    ok(!(await ranLine(C, n0)).length && g.keyReads.length === 1, 'a turn of housekeeping soon after doesn\'t look again');
    await C.evaluate((ago)=> window.__follow.set({lookedAt: Date.now() - ago}), 6 * HOUR + 60000);
    n0 = await ranCount(C); g.keyReads.length = 0;
    await C.evaluate(()=> window.__housekeeping.turn());
    let ran = await ranLine(C, n0);
    lg = await followLog(C, 1);
    ok(ran.length === 1 && ran[0][2] === 'done' && g.keyReads.length === 1 && g.keyReads[0] === READ_R && /\(six hours\): nothing new, edition 1/.test(lg[0]), 'six hours after its last look, housekeeping\'s turn looks: one read again (' + lg[0] + ')');
    ok(Date.now() - (await C.evaluate(()=> window.__follow.info().lookedAt)) < 5000, 'and notes when');

    // ================= A look that couldn't read =================
    // Google answered, but not with the file: it counts as a look.
    g.keyDown = true;
    let how0 = await C.evaluate(()=> window.__follow.look('asked'));
    g.keyDown = false;
    let lp = await C.evaluate(()=> window.__follow.info().lookProblem || null);
    ok(how0 === 'unreachable' && lp && lp.how === 'unreachable' && !lp.tries && await C.evaluate(()=> window.__follow.info().edition) === 1, 'Google answering with an error: noted, and what is here stands (' + (lp && lp.error) + ')');
    await C.evaluate((ago)=> window.__follow.set({lookedAt: Date.now() - ago}), HOUR);
    n0 = await ranCount(C);
    await C.evaluate(()=> window.__housekeeping.turn());
    ok(!(await ranLine(C, n0)).length, 'it counts as a look: an hour on, housekeeping doesn\'t look again');
    // No answer at all (no connection): not a read, so it looks again soon, less and less often.
    await C.setOfflineMode(true);
    how0 = await C.evaluate(()=> window.__follow.look('opened'));
    lp = await C.evaluate(()=> window.__follow.info().lookProblem || null);
    lg = await followLog(C, 1);
    ok(how0 === 'unreachable' && lp && lp.tries === 1 && /no answer at all, so it looks again soon/.test(lg[0]) && await C.evaluate(()=> window.__follow.again()) === 240000, 'with no connection the look gets no answer: noted as tried once (' + lg[0].slice(0, 150) + ')');
    n0 = await ranCount(C);
    await C.evaluate(()=> window.__housekeeping.turn());
    ok(!(await ranLine(C, n0)).length, 'a turn of housekeeping straight after doesn\'t look');
    await C.evaluate((ago)=> window.__follow.set({lookedAt: Date.now() - ago}), 5 * 60000);
    n0 = await ranCount(C);
    await C.evaluate(()=> window.__housekeeping.turn());
    lp = await C.evaluate(()=> window.__follow.info().lookProblem || null);
    const said1 = await C.evaluate(()=> window.__bglog().filter(l=> /no answer at all/.test(l)).length);
    ok((await ranLine(C, n0)).length === 1 && lp.tries === 2 && said1 === 1, 'five minutes on, its next turn looks again (tried twice now), and the log said it once only');
    await C.evaluate((ago)=> window.__follow.set({lookedAt: Date.now() - ago}), 5 * 60000);
    n0 = await ranCount(C);
    await C.evaluate(()=> window.__housekeeping.turn());
    ok(!(await ranLine(C, n0)).length, 'the next is 8 minutes after that, not 4: five minutes on it doesn\'t look');
    await C.setOfflineMode(false);
    await C.evaluate((ago)=> window.__follow.set({lookedAt: Date.now() - ago}), 9 * 60000);
    n0 = await ranCount(C); g.keyReads.length = 0;
    await C.evaluate(()=> window.__housekeeping.turn());
    lg = await followLog(C, 1);
    ok((await ranLine(C, n0)).length === 1 && g.keyReads.length === 1 && /\(again\): nothing new, edition 1/.test(lg[0]) && await C.evaluate(()=> !window.__follow.info().lookProblem), 'connected again, the next turn that is due reads it: nothing new, and the trouble is forgotten (' + lg[0].slice(0, 110) + ')');
    await C.evaluate((ago)=> window.__follow.set({lookedAt: Date.now() - ago}), HOUR);
    n0 = await ranCount(C);
    await C.evaluate(()=> window.__housekeeping.turn());
    ok(!(await ranLine(C, n0)).length, 'and it is back to every six hours');

    // ================= Edition 2: a track added, a playlist renamed, one added =================
    await A.evaluate(async(extra)=>{
      const f = window.__dbg.getRoot().tree.find(n=> n.id === 'fRetreat');
      f.children.find(c=> c.id === 'pOne').name = 'Dawn';
      f.children.find(c=> c.id === 'pTwo').items.push({id: 't2', kind: 'track', refId: extra, order: 1});
      f.children.push({id: 'pThree', kind: 'playlist', name: 'Three', order: 2, items: [{id: 'h1', kind: 'track', refId: extra, order: 0}]});
      await window.__dbg.saveState();
    }, ids.extra);
    const d2 = await publish(oR.f.id, 2);
    ok(d2.edition === 2 && d2.tracks.length === 3, 'the giver publishes edition 2 under the same link: three tracks now');
    const oldAudio = Object.values(oR.d.files.audio).map(v=> v[0]);
    // Playing that begins while the edition's waveforms are fetched makes it wait too.
    await clickRail(C, 'One'); await sleep(300);
    g.keyHoldParent = top.appProperties.pk;
    const early = C.evaluate(()=> window.__follow.look('asked'));
    for(let k = 0; k < 80 && !g.keyHeld.length; k++) await sleep(100);
    ok(g.keyHeld.length === 1, 'the look finds edition 2 and asks for the new track\'s waveform (held back here)');
    await C.evaluate(()=> window.__play('i1'));
    await waitFor(C, ()=> !window.__st().paused && window.__st().t > 0.2, 15000);
    g.keyHoldParent = null; g.keyHoldRelease();
    const earlyHow = await early;
    let lgE = await followLog(C, 1);
    ok(earlyHow === 'playing' && await C.evaluate(()=> window.__follow.info().edition === 1 && window.__follow.owed() && window.__dbg.getRoot().library.length === 2) && !(await pos(C)).paused && /something began to play while edition 2 was being read/.test(lgE[0]), 'something began to play meanwhile: edition 2 isn\'t brought in, the look is owed, and playing goes on (' + lgE[0] + ')');
    await C.evaluate(()=> document.getElementById('btnPlay').click());
    await waitFor(C, ()=> window.__st().paused, 5000);
    await C.evaluate(()=> document.getElementById('btnSettings').click()); await sleep(500);
    await C.evaluate(()=>{ const n = [...document.querySelectorAll('.settings-nav-item')].find(x=> /^The offering$/.test(x.textContent.trim())); n.click(); }); await sleep(400);
    let st = await C.evaluate(()=> document.getElementById('settingsContent').innerText);
    ok(/Edition 1, /.test(st) && /It looks for a new edition when this library is opened, and every 6 hours\. Last looked: \S+/.test(st) && await C.evaluate(()=> document.getElementById('followLookBtn').textContent) === 'Look for a new edition now', 'Settings → The offering says how it keeps up and when it last looked, with "Look for a new edition now": ' + st.replace(/\n+/g, ' | ').slice(0, 330));
    await C.screenshot({path: 'shots/keepup-settings.png'});
    g.keyReads.length = 0;
    await C.evaluate(()=> document.getElementById('followLookBtn').click());
    await waitFor(C, ()=> window.__follow.info().edition === 2, 20000);
    await sleep(500);
    const tst = await toast(C);
    ok(/“Retreat”: edition 2 has arrived\. Recordings still to arrive: 1\./.test(tst), 'the look finds edition 2, and it comes in, said in a toast: ' + tst);
    const t2 = await treeOf(C);
    ok(t2 === await giverTree() && /p:pOne:Dawn\[3\]/.test(t2) && /p:pTwo:Two\[2\]/.test(t2) && /p:pThree:Three\[1\]/.test(t2), 'its tree is edition 2\'s: the playlist renamed, the track added, the new playlist:\n' + t2);
    let lib = await C.evaluate(()=> window.__dbg.getRoot().library.map(t=> ({id: t.id, peaks: (t.peaks || []).length})));
    ok(lib.length === 3 && lib.every(t=> t.peaks > 10), 'its tracks are edition 2\'s three, the new one with its waveform at once');
    let pend = await C.evaluate(()=> window.__offerTake.pending());
    ok(Object.keys(pend.audio).join() === ids.extra || !Object.keys(pend.audio).length, 'only the new track is listed to fetch: ' + JSON.stringify(Object.keys(pend.audio)));
    await noPending(C);
    ok(await sizeOf(C, ids.extra) === 600000, 'its recording arrives');
    ok(g.keyReads.filter(r=> r === READ_R).length === 1 && !oldAudio.some(id=> g.keyReads.some(r=> r.includes(id))), 'one read of the offering\'s file, and nothing already here is fetched again (' + g.keyReads.length + ' reads)');
    lg = await followLog(C, 3);
    ok(/edition 2 came in \(this library had edition 1\): 3 playlists, 3 tracks; 1 new, 0 recordings changed, 0 gone; 1 to fetch/.test(lg.join('\n')), 'the background log says what came in: ' + lg.join(' / '));
    st = await C.evaluate(()=> document.getElementById('settingsContent').innerText);
    const ent = await C.evaluate(()=> window.__lib.list().list.find(l=> l.id === window.__lib.id()).follows);
    ok(/Edition 2, /.test(st) && ent.edition === 2 && ent.published === d2.published, 'Settings and the device\'s list say edition 2');
    // again: nothing new, said beside the button
    await C.evaluate(()=> document.getElementById('followLookBtn').click());
    await waitFor(C, ()=> /Nothing new/.test(document.getElementById('followLookSaid')?.textContent || ''), 10000);
    ok(await C.evaluate(()=> document.getElementById('followLookSaid').textContent) === 'Nothing new: edition 2 is the newest.', 'asked again, it says there is nothing new');
    await C.evaluate(()=> document.getElementById('settingsClose')?.click()); await sleep(300);
    await C.evaluate(()=> window.__dbg.setMode('playing')); await sleep(300);
    let r = await railNow(C);
    ok(/^A read-only offering from “IKRC”\. Edition 2, /.test(r.notes[0] || '') && r.notes.length === 1, 'its line on the rail says edition 2: ' + r.notes.join(' / '));

    // ================= Never while anything plays =================
    await A.evaluate(async()=>{
      const f = window.__dbg.getRoot().tree.find(n=> n.id === 'fRetreat');
      f.children = f.children.filter(c=> c.id === 'pOne');
      await window.__dbg.saveState();
    });
    const d3 = await publish(oR.f.id, 3);
    ok(d3.edition === 3 && d3.tracks.length === 2 && d3.tree[0].children.length === 1, 'the giver publishes edition 3: two playlists and a track taken out');
    await clickRail(C, 'Dawn'); await sleep(300);
    await C.evaluate(()=> window.__play('i1'));
    await waitFor(C, ()=> !window.__st().paused && window.__st().t > 0.3, 15000);
    g.keyReads.length = 0;
    let how = await C.evaluate(()=> window.__follow.look('opened'));
    ok(how === 'playing' && !g.keyReads.length && await C.evaluate(()=> window.__follow.owed() && window.__follow.lookedAt() === 0), 'while something plays it doesn\'t look at all (nothing is read); the look is owed');
    n0 = await ranCount(C);
    await C.evaluate(()=> window.__housekeeping.turn());
    let p1 = await pos(C);
    ok(!(await ranLine(C, n0)).length && !g.keyReads.length && !p1.paused && await C.evaluate(()=> window.__follow.info().edition) === 2, 'housekeeping\'s turn while it plays leaves the line for later; playing goes on');
    // the button, while playing
    await C.evaluate(()=> document.getElementById('btnSettings').click()); await sleep(500);
    await C.evaluate(()=>{ const n = [...document.querySelectorAll('.settings-nav-item')].find(x=> /^The offering$/.test(x.textContent.trim())); n.click(); }); await sleep(400);
    await C.evaluate(()=> document.getElementById('followLookBtn').click()); await sleep(700);
    const saidPlaying = await C.evaluate(()=> document.getElementById('followLookSaid')?.textContent || '');
    ok(saidPlaying === 'Not while something is playing: a new edition comes in once playing has stopped.' && !g.keyReads.length && !(await pos(C)).paused, '"Look for a new edition now" while playing says why not, and playing goes on: ' + saidPlaying);
    await C.evaluate(()=> document.getElementById('settingsClose')?.click()); await sleep(300);
    // playing began while the offering's file was being read: what was found waits
    await C.evaluate(()=> document.getElementById('btnPlay').click());
    await waitFor(C, ()=> window.__st().paused, 5000);
    g.keyHoldParent = offDir.id;
    const looking = C.evaluate(()=> window.__follow.look('asked'));
    for(let k = 0; k < 50 && !g.keyHeld.length; k++) await sleep(100);
    await C.evaluate(()=> document.getElementById('btnPlay').click());
    await waitFor(C, ()=> !window.__st().paused, 5000);
    g.keyHoldParent = null; g.keyHoldRelease();
    how = await looking;
    lg = await followLog(C, 1);
    ok(how === 'playing' && await C.evaluate(()=> window.__follow.info().edition) === 2 && await treeOf(C) === t2 && /edition 3 is there; something plays, so it comes in at housekeeping's first turn after/.test(lg[0]), 'playing began while it was read: edition 3 is seen and not brought in (' + lg[0] + ')');
    await sleep(900);
    p1 = await pos(C);
    ok(!p1.paused && p1.t > 0.5 && !(await modal(C)), 'what plays was never interrupted (at ' + p1.t.toFixed(1) + ' s)');
    // stopped: housekeeping's next turn brings it in
    await C.evaluate(()=> document.getElementById('btnPlay').click());
    await waitFor(C, ()=> window.__st().paused, 5000);
    const before = await C.evaluate(()=> ({cur: window.__dbg.getRoot().session.currentItemId, t: window.__st().t}));
    n0 = await ranCount(C); g.keyReads.length = 0;
    await C.evaluate(()=> window.__housekeeping.turn());
    ran = await ranLine(C, n0);
    await waitFor(C, ()=> window.__follow.info().edition === 3, 15000);
    const t3 = await treeOf(C);
    ok(ran.length === 1 && t3 === await giverTree() && t3 === 'f:fRetreat:Retreat\n  p:pOne:Dawn[3]' && !(await C.evaluate(()=> window.__follow.owed())), 'playing stopped: housekeeping\'s next turn looks, and edition 3 comes in:\n' + t3);
    lib = await C.evaluate(()=> window.__dbg.getRoot().library.map(t=> t.id));
    ok(lib.length === 2 && !lib.includes(ids.extra) && await sizeOf(C, ids.extra) === 0, 'the track it no longer has is gone from this library, and its recording from this device');
    ok(/“Retreat”: edition 3 has arrived\. Recordings still to arrive: 0\./.test(await toast(C)), 'said: ' + await toast(C));
    const after = await C.evaluate(()=> ({cur: window.__dbg.getRoot().session.currentItemId, t: window.__st().t, shown: window.__offerTake.viewed()}));
    ok(after.cur === 'i1' && before.cur === 'i1' && Math.abs(after.t - before.t) < 0.2 && after.shown === 'pOne', 'what was loaded is still loaded, where it was (' + after.t.toFixed(1) + ' s), its playlist still the one shown');
    await C.evaluate(()=> document.getElementById('btnPlay').click());
    await waitFor(C, (t)=> !window.__st().paused && window.__st().t > t + 0.3, 8000, after.t);
    ok(!(await pos(C)).paused, 'and Play goes on from there');
    await C.evaluate(()=> document.getElementById('btnPlay').click());
    await waitFor(C, ()=> window.__st().paused, 5000);

    // ================= What was loaded is no longer in the edition =================
    await A.evaluate(async()=>{
      const f = window.__dbg.getRoot().tree.find(n=> n.id === 'fRetreat');
      const one = f.children.find(c=> c.id === 'pOne'); one.items = one.items.filter(i=> i.id !== 'i1');
      await window.__dbg.saveState();
    });
    const d4 = await publish(oR.f.id, 4);
    ok(d4.edition === 4 && d4.tracks.length === 1, 'the giver publishes edition 4: the first track taken out');
    how = await C.evaluate(()=> window.__follow.look('asked'));
    await sleep(500);
    const let4 = await C.evaluate(()=> ({cur: window.__dbg.getRoot().session.currentItemId, st: window.__st(), lib: window.__dbg.getRoot().library.map(t=> t.id)}));
    ok(how === 'new' && let4.lib.join() === ids.loud && !let4.cur && let4.st.paused && await sizeOf(C, ids.lp) === 0 && !(await modal(C)), 'edition 4 comes in: the track that was loaded (paused) is no longer in it, so it is let go, with nothing asked');
    await C.evaluate(()=> window.__play('i2'));
    await waitFor(C, ()=> !window.__st().paused && window.__st().t > 0.2, 15000);
    ok(!(await pos(C)).paused, 'what it still has plays');
    await C.evaluate(()=> document.getElementById('btnPlay').click());
    await waitFor(C, ()=> window.__st().paused, 5000);

    // ================= A recording replaced: what's here plays until the new one arrives =================
    {
      const f = g.files.get(oR.f.id), d = JSON.parse(f.data.toString());
      const tr = d.tracks.find(t=> t.id === ids.loud), oldName = ids.loud + '.' + (tr.audioRev ? String(tr.audioRev) : '0');
      const nf = {id: 'replaced-recording-1', name: ids.loud + '.r77', mimeType: 'application/octet-stream', parents: [AU], appProperties: {}, createdTime: new Date().toISOString(), modifiedTime: new Date().toISOString(), data: Buffer.from(EXTRA), trashed: false, anyone: true};
      g.files.set(nf.id, nf);
      tr.audioRev = 'r77'; tr.fileSize = EXTRA.length;
      delete d.files.audio[oldName]; delete d.files.peaks[oldName];
      d.files.audio[ids.loud + '.r77'] = [nf.id, EXTRA.length];
      d.edition = 5; d.published = Date.now();
      f.data = Buffer.from(JSON.stringify(d));
    }
    g.keyHoldParent = AU; // the new recording is slow to come
    how = await C.evaluate(()=> window.__follow.look('asked'));
    await sleep(500);
    pend = await C.evaluate(()=> window.__offerTake.pending());
    ok(how === 'new' && pend.audio[ids.loud] === 'r77' && pend.has && pend.has[ids.loud] && await C.evaluate((id)=> window.__offerTake.missing(id), ids.loud) === null && await sizeOf(C, ids.loud) === LOUD_BYTES, 'edition 5 replaces a recording: the new one is listed to fetch, and the one here is still the track\'s recording meanwhile');
    lg = await followLog(C, 2);
    ok(/edition 5 came in \(this library had edition 4\): 1 playlist, 1 track; 0 new, 1 recording changed, 0 gone; 1 to fetch/.test(lg.join('\n')), 'the log: ' + lg.slice(-1));
    await C.evaluate(()=> window.__play('i2'));
    await waitFor(C, ()=> !window.__st().paused && window.__st().t > 0.2, 15000);
    ok(!(await pos(C)).paused && !(await modal(C)), 'it plays what is here, with no "not here yet"');
    await C.evaluate(()=> document.getElementById('btnPlay').click());
    await waitFor(C, ()=> window.__st().paused, 5000);
    g.keyHoldParent = null; g.keyHoldRelease();
    await noPending(C, 60000);
    pend = await C.evaluate(()=> window.__offerTake.pending());
    ok(await sizeOf(C, ids.loud) === 600000 && !(pend.has && pend.has[ids.loud]), 'then the new recording arrives and takes its place');

    // ================= Turned off: kr37's words; what's here stays =================
    const OFF = /Access to this library has been terminated by the offerer\. No more updates will arrive\. What is here stays\./;
    await A.evaluate((id)=> window.__offer.end(id, 'off'), oR.f.id);
    await waitFor(A, ()=> !window.__offer.running(), 30000);
    ok(docOf(oR.f.id).ended > 0, 'the giver turns the offering off');
    how = await C.evaluate(()=> window.__follow.look('asked'));
    await sleep(500);
    let en = await C.evaluate(()=> ({e: window.__follow.info().ended, toast: document.getElementById('toast')?.textContent || '', bar: document.getElementById('btnBackup').textContent, tip: document.getElementById('btnBackup').title, tracks: window.__dbg.getRoot().library.length, ent: window.__lib.list().list.find(l=> l.id === window.__lib.id()).follows}));
    ok(how === 'ended' && en.e && en.e.how === 'off' && OFF.test(en.toast), 'the next look finds it turned off, and says so in kr37\'s words: ' + en.toast);
    ok(en.bar === 'Offering ended' && OFF.test(en.tip) && en.ent.ended && en.ent.ended.how === 'off', 'the top bar\'s button reads "Offering ended", and the device\'s list knows');
    r = await railNow(C);
    ok(r.notes.length === 2 && /^A read-only offering from “IKRC”\. Edition 5, /.test(r.notes[0]) && OFF.test(r.notes[1]), 'the rail says it under what the library is: ' + r.notes.join(' / '));
    await C.screenshot({path: 'shots/keepup-ended.png'});
    await C.evaluate(()=> document.getElementById('btnBackup').click());
    m = await waitModal(C, SENTENCE, 8000);
    ok(OFF.test(m.replace(/\n+/g, ' ')) && !/It looks for a new edition/.test(m), 'its dialog says so too, and no longer that it looks for editions');
    await clickText(C, '.modal button', '^OK$'); await sleep(400);
    ok(en.tracks === 1 && await sizeOf(C, ids.loud) === 600000, 'it keeps what it has');
    await C.evaluate(()=> window.__play('i2'));
    await waitFor(C, ()=> !window.__st().paused && window.__st().t > 0.2, 15000);
    ok(!(await pos(C)).paused, 'and plays it');
    await C.evaluate(()=> document.getElementById('btnPlay').click());
    await waitFor(C, ()=> window.__st().paused, 5000);
    // final: not looked for again by housekeeping
    await C.evaluate((ago)=> window.__follow.set({lookedAt: Date.now() - ago}), 7 * HOUR);
    n0 = await ranCount(C); g.keyReads.length = 0;
    await C.evaluate(()=> window.__housekeeping.turn());
    ok(!(await ranLine(C, n0)).length && !g.keyReads.length, 'turned off is final: seven hours on, housekeeping doesn\'t look');
    // but once when it's next opened, quietly
    t0 = Date.now();
    await C.reload({waitUntil: 'networkidle0'});
    await waitFor(C, (t0)=> window.__follow && window.__follow.info() && window.__follow.info().lookedAt > t0, 15000, t0);
    await sleep(500);
    en = await C.evaluate(()=> ({e: window.__follow.info().ended, toast: document.getElementById('toast')?.textContent || '', bar: document.getElementById('btnBackup').textContent, said: window.__bglog().filter(l=> /a followed offering has ended/.test(l)).length}));
    ok(g.keyReads.length === 1 && g.keyReads[0] === READ_R && en.e.how === 'off' && en.bar === 'Offering ended' && !en.toast && en.said === 1 && !(await modal(C)), 'opened again: one look, the same answer, said once only');
    await C.evaluate(()=> document.getElementById('btnSettings').click()); await sleep(500);
    await C.evaluate(()=>{ const n = [...document.querySelectorAll('.settings-nav-item')].find(x=> /^The offering$/.test(x.textContent.trim())); n.click(); }); await sleep(400);
    st = await C.evaluate(()=> document.getElementById('settingsContent').innerText);
    ok(OFF.test(st.replace(/\n+/g, ' ')) && !/It looks for a new edition/.test(st) && /Last looked: /.test(st), 'Settings → The offering says it ended: ' + st.replace(/\n+/g, ' | ').slice(0, 300));
    ok(await C.evaluate(()=> document.getElementById('followShareLine').offsetParent === null && document.getElementById('followCopyMsg').offsetParent === null && document.getElementById('followCopy').offsetParent !== null), 'and no longer offers its link for passing on (2.12.012): the line and "Link with instructions" are away, the link itself stays');
    await C.evaluate(()=> document.getElementById('settingsClose')?.click()); await sleep(300);

    // ================= "Apart": no longer there, there again, ran out =================
    g.keyHoldParent = AU; // its one recording never arrives while this is set
    await C.evaluate((tk)=> window.__offerTake.open(tk), tkA);
    await waitModal(C, /Follow it/, 15000);
    await reloaded(C, ()=> C.evaluate(()=> document.querySelector('#offerCardBody [data-act="offerFollowBtn"]').click()), 'domcontentloaded');
    await waitFor(C, ()=> window.__follow && window.__follow.info() && window.__follow.info().edition, 20000);
    const apartId = await C.evaluate(()=> window.__lib.id());
    ok(apartId !== folId && await C.evaluate((id)=> !!window.__offerTake.missing(id), ids.loud), '"Apart" is followed too, its recording still on its way');
    // gone
    g.files.get(oA.f.id).trashed = true;
    how = await C.evaluate(()=> window.__follow.look('asked'));
    await sleep(500);
    const GONE = /This offering has ended\. What's here stays; no more updates will come\./;
    en = await C.evaluate((id)=> ({e: window.__follow.info().ended, toast: document.getElementById('toast')?.textContent || '', miss: window.__offerTake.missing(id), tracks: window.__dbg.getRoot().library.length}), ids.loud);
    ok(how === 'ended' && en.e.how === 'gone' && GONE.test(en.toast) && en.tracks === 1, 'its offering is no longer there: it says only that it has ended, and keeps what it has: ' + en.toast);
    ok(en.miss && en.miss.ended, 'the recording that hadn\'t arrived is marked as not coming');
    await C.evaluate(()=> window.__dbg.setMode('playing')); await sleep(300);
    await C.evaluate(()=> window.__play('ap1')); 
    m = await waitModal(C, /never arrived/, 10000);
    ok(/“.+” never arrived: the offering ended first\./.test(m) && !/delete the track/.test(m), 'pressed, it says the offering ended first (nothing here can be deleted): ' + m.replace(/\n+/g, ' | ').slice(0, 160));
    await clickText(C, '.modal button', '^OK$'); await sleep(400);
    // still looked for, since a file can come back; said once
    await C.evaluate((ago)=> window.__follow.set({lookedAt: Date.now() - ago}), 7 * HOUR);
    n0 = await ranCount(C); g.keyReads.length = 0;
    await C.evaluate(()=> window.__housekeeping.turn());
    ran = await ranLine(C, n0);
    ok(ran.length === 1 && g.keyReads.length === 1 && g.keyReads[0] === READ_A && await C.evaluate(()=> window.__bglog().filter(l=> /a followed offering has ended \(no longer there\)/.test(l)).length) === 1, 'one that is simply gone is still looked for every six hours, and not said again');
    // there again
    g.files.get(oA.f.id).trashed = false;
    await C.evaluate((ago)=> window.__follow.set({lookedAt: Date.now() - ago}), 7 * HOUR);
    await C.evaluate(()=> window.__housekeeping.turn());
    await waitFor(C, ()=> !window.__follow.info().ended, 10000);
    lg = await followLog(C, 1);
    en = await C.evaluate((id)=> ({e: window.__follow.info().ended || null, miss: window.__offerTake.missing(id), bar: document.getElementById('btnBackup').textContent}), ids.loud);
    ok(!en.e && en.miss && !en.miss.ended && en.bar === 'Read-only offering' && /nothing new, edition 1; it is there again/.test(lg[0]), 'put back, the next look finds it: no longer ended, and its recording is to come again (' + lg[0] + ')');
    g.keyHoldParent = null; g.keyHoldRelease();
    await noPending(C, 60000);
    ok(await sizeOf(C, ids.loud) === LOUD_BYTES, 'which then arrives');
    // ran out: an edition with an expiry, then its date passes
    const dA2 = await publish(oA.f.id, 2, '^A week$');
    ok(dA2.edition === 2 && dA2.expires > Date.now(), 'the giver publishes edition 2 of "Apart", expiring in a week');
    how = await C.evaluate(()=> window.__follow.look('asked'));
    await sleep(400);
    st = await C.evaluate(()=> ({ex: window.__follow.info().expires, ed: window.__follow.info().edition, ended: window.__follow.ended()}));
    ok(how === 'new' && st.ed === 2 && st.ex === dA2.expires && !st.ended, 'it comes in, with its expiry');
    // (the date passes: in the offering's file, and as this library knows it)
    const past = Date.now() - 5000;
    { const f = g.files.get(oA.f.id), d = JSON.parse(f.data.toString()); d.expires = past; f.data = Buffer.from(JSON.stringify(d)); }
    await C.evaluate((past)=> window.__follow.set({expires: past, lookedAt: past - 60000}), past);
    await C.evaluate(()=> window.__dbg.setMode('playing')); await sleep(300);
    const RAN = /This offering ran out on \S+\. No more updates will arrive\. What is here stays\./;
    en = await C.evaluate(()=> ({known: window.__follow.ended(), noted: window.__follow.info().ended || null, line: window.__follow.endedLine(), due: window.__follow.lookedAt()}));
    ok(en.known && en.known.how === 'ranOut' && !en.noted && RAN.test(en.line) && en.due === 0, 'its date passed: known from the date at once (' + en.line + '), and one look is due');
    n0 = await ranCount(C); g.keyReads.length = 0;
    await C.evaluate(()=> window.__housekeeping.turn());
    await waitFor(C, ()=> !!window.__follow.info().ended, 10000);
    en = await C.evaluate(()=> ({e: window.__follow.info().ended, toast: document.getElementById('toast')?.textContent || '', tracks: window.__dbg.getRoot().library.length}));
    ok((await ranLine(C, n0)).length === 1 && g.keyReads.length === 1 && en.e.how === 'ranOut' && en.e.date === past && RAN.test(en.toast) && en.tracks === 1, 'housekeeping\'s turn looks once and settles it: it ran out, said so, and what is here stays: ' + en.toast);
    await C.evaluate((ago)=> window.__follow.set({lookedAt: Date.now() - ago}), 7 * HOUR);
    n0 = await ranCount(C); g.keyReads.length = 0;
    await C.evaluate(()=> window.__housekeeping.turn());
    ok(!(await ranLine(C, n0)).length && !g.keyReads.length, 'ran out is final: not looked for again');

    // ================= From another library: its header says it has ended =================
    await reloaded(C, async ()=>{ C.evaluate((id)=> window.__lib.switchTo(id), mainId).catch(()=>{}); await sleep(600); await clickText(C, '.modal button', '^Switch$'); });
    await C.evaluate(()=> window.__dbg.setMode('playing')); await sleep(300);
    g.keyReads.length = 0;
    await pressHead(C, 'Retreat'); await sleep(900);
    r = await railNow(C);
    ok(r.notes.length === 2 && OFF.test(r.notes[1]), 'from the taker\'s own library, the followed library\'s header says it has ended: ' + r.notes.join(' / '));
    await pressHead(C, 'Apart'); await sleep(900);
    r = await railNow(C);
    ok(r.notes.length === 2 && RAN.test(r.notes[1]), 'and the other that it ran out: ' + r.notes.join(' / '));
    await sleep(4000);
    ok(!g.keyReads.length, 'nothing is read for a library that isn\'t the open one');
  }catch(err){ console.log('FAIL the test stopped: ' + (err && err.stack || err)); fails++; }
  await b.close(); g.close ? g.close() : null; site2.close(); php.kill();
  console.log(fails ? 'FAILURES: ' + fails : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
