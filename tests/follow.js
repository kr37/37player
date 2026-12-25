// Follow (2.12.008; TODO.md #15, step 2, part b; desktop/PLAN-sharing.md),
// against a fake Google (fake-google.js) and the real token.php.
// A giver's library on Google Drive offers a folder and a playlist. A taker
// in another browser: the card's two ways, Import now and Follow it;
// Follow makes a library of its own and goes into it, with no welcome; it
// fills from the link: the offering's tree with the giver's own IDs, its
// tracks with waveforms at once and recordings after, by the key; the rail
// says what it is (a mark on its header, a line under it), and the top
// bar; it plays; Edit Playlists and Library say kr37's sentence instead of
// opening, and playing goes on; Import / Export keeps what reads; Settings
// has The offering and leaves out History, Library cleanup, File conversion
// and Backups; an import, a conversion and a restore are refused; its own
// card says it is that offering; a playlist is copied from it into the
// taker's own library, and from there it's played as another library and
// isn't a place to copy into; a card for it opens the library that follows
// it; following while something plays asks, and Cancel leaves the new
// library to fill when first opened; an offering no longer there says so,
// with Try again.
//   node follow.js        (needs the app server from serve.sh on 8861)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), {spawn} = require('child_process');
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
  await p.evaluateOnNewDocument((d, l)=>{ window.__noAutoConverter = true; window.__p37DriveApi = d; window.__p37DriveKey = 'test-key'; window.__p37OfferingBase = l; window.__pressWaitMs = 6000; window.__nextReadyMs = 300; window.__playableCheckMs = 600000; try{ localStorage.setItem('37player.playingAutoHide', '0'); }catch(e){} }, DRIVE, LINK_BASE);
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
  const heads = [...rail.querySelectorAll('.rail-lib-head')].map(h=>({lib: h.dataset.lib, name: h.querySelector('.rail-lib-name').textContent, open: h.classList.contains('open'), mark: !!h.querySelector('.rail-lib-mark'), bars: !!h.querySelector('.playing-marker'), lock: (l=> l ? l.dataset.lock + ':' + l.tagName : '')(h.querySelector('.rail-lib-lock'))}));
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
  try{
    // ================= The giver: a folder and a playlist offered =================
    const A = await device(b, 'A'); await settle(A);
    await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
    await A.evaluate((files)=>{ const list = files.map(([rel,b64])=>{ const f = new File([Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], rel.split('/').pop()); Object.defineProperty(f,'webkitRelativePath',{value: rel}); return f; }); window.__dbg.bulkImportFolder(list); }, files);
    await sleep(2500); await A.evaluate(()=>{ const b=[...document.querySelectorAll('.modal .btn.primary')].pop(); b && b.click(); }); await sleep(4000);
    await A.evaluate(()=> document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(b=>b.click())); await sleep(500);
    await A.evaluate(async()=>{
      const r = window.__dbg.getRoot(), pls = [];
      (function w(a){ (a||[]).forEach(n=>{ if(n.kind === 'playlist') pls.push(n); if(n.children) w(n.children); }); })(r.tree);
      const one = pls.find(p=> p.name === 'One'), two = pls.find(p=> p.name === 'Two');
      const second = r.library.find(t=> /loud/.test(t.filename || t.name)) || r.library[1];
      one.items.push({id: 'sil1', kind: 'silence', seconds: 5, name: 'A breath', order: one.items.length});
      r.tree = [{id: 'fRetreat', kind: 'folder', name: 'Retreat', order: 0, children: [Object.assign(one, {order: 0}), Object.assign(two, {order: 1})]},
                {id: 'pApart', kind: 'playlist', name: 'Apart', order: 1, items: [{id: 'ap1', kind: 'track', refId: second.id, order: 0}]}];
      await window.__dbg.saveState();
    });
    await openShared(A);
    await A.evaluate(()=> document.getElementById('shJoinOrCreate').click()); await sleep(300);
    await A.evaluate(()=>{ document.querySelector('input[name=sjWhere][value=gdrive]').click(); document.getElementById('sjNext').click(); }); await sleep(300);
    await signIn(A, ()=> document.getElementById('sjGo').click());
    await A.evaluate(()=>{ document.getElementById('drName').value = 'IKRC'; document.getElementById('drDevice').value = 'Laptop'; document.getElementById('drGo').click(); });
    for(let k=0; k<40; k++){ if(await clickText(A, '.modal button', '^Do it now$')) break; await sleep(250); }
    await sleep(1000); console.log('A:', JSON.stringify(await waitIdle(A)));
    const cfgA = await A.evaluate(()=> window.__dbg.getRoot().settings.sharedLibrary);
    const top = g.files.get(cfgA.folderId);
    ok(cfgA && cfgA.kind === 'gdrive' && top && inFolder(top.appProperties.au).length === 2, 'the giver\'s library is on Google Drive, its two recordings there');
    await A.evaluate(()=>{ document.getElementById('settingsClose')?.click(); localStorage.setItem(window.__offer.saidKey, '1'); });
    for(const scope of [{type: 'folder', id: 'fRetreat'}, {type: 'playlist', id: 'pApart'}]){
      A.evaluate((scope)=> window.__offer.make(scope), scope).catch(()=>{});
      const m = await waitModal(A, /The offering is ready/, 40000);
      if(!/The offering is ready/.test(m)) console.log('A, making', scope.id, ':', m.slice(0, 200));
      await A.evaluate(()=> document.querySelector('.modal [data-close], .modal .btn.primary')?.click()); await sleep(500);
    }
    const offDir = [...g.files.values()].find(f=> f.name === 'Offerings' && f.mimeType === 'application/vnd.google-apps.folder');
    const offs = offDir ? inFolder(offDir.id).map(f=> ({f, d: JSON.parse(f.data.toString())})) : [];
    const oR = offs.find(o=> o.d.name === 'Retreat'), oA = offs.find(o=> o.d.name === 'Apart');
    ok(oR && oA && oR.d.tracks.length === 2 && oA.d.tracks.length === 1, 'two offerings are made: the folder "Retreat" (two playlists, two tracks) and the playlist "Apart"');
    const tkR = 'g.' + oR.f.id, tkA = 'g.' + oA.f.id;
    const giverTree = await A.evaluate(()=>{ const out = []; (function w(a){ (a||[]).forEach(n=>{ if(n.id === 'fRetreat' || out.length) {} }); })([]); const f = window.__dbg.getRoot().tree.find(n=> n.id === 'fRetreat'); return ['f:fRetreat:Retreat'].concat(f.children.slice().sort((x, y)=> x.order - y.order).map(c=> '  p:' + c.id + ':' + c.name + '[' + c.items.length + ']')).join('\n'); });
    const giverIds = await A.evaluate(()=> window.__dbg.getRoot().library.map(t=> t.id).sort().join());
    const sizes = Object.values(oR.d.files.audio).map(v=> v[1]).sort((a, b)=> a - b);

    // ================= The taker: the card's two ways =================
    const C = await taker(b, 'C', SITE2 + '/37-player.html'); await settle(C);
    const mainId = await C.evaluate(()=> window.__lib.id());
    const mainName = await C.evaluate(()=> window.__lib.name());
    await C.evaluate((tk)=> window.__offerTake.open(tk), tkR);
    let m = await waitModal(C, /Follow it/, 15000);
    ok(await cardActs(C) === 'offerUseHere*,offerFollowBtn,offerOpenInApp,offerCopyLinkBtn', 'the card: "Import now" first, then "Follow it", then the app and the link: ' + await cardActs(C));
    const fl = await lineOf(C, 'offerFollowBtn');
    ok(/a library of its own on this device, “Retreat”/.test(fl) && /played from and copied from like any other, not changed here, and kept up with each new edition/.test(fl), '"Follow it" says what following makes: ' + fl);
    ok(/Please buy your own copy of any recording here that is for sale/.test(m), 'the note about buying the originals stands above both ways');
    await C.screenshot({path: 'shots/follow-card.png'});
    g.keyReads.length = 0;
    await reloaded(C, ()=> C.evaluate(()=> document.querySelector('#offerCardBody [data-act="offerFollowBtn"]').click()));
    // ---- into a library of its own, no welcome, filled from the link
    await waitFor(C, ()=> window.__follow.info() && window.__follow.info().edition, 20000);
    const libs = await C.evaluate(()=> window.__lib.list().list.map(l=> ({id: l.id, name: l.name, follows: l.follows || null})));
    const folId = await C.evaluate(()=> window.__lib.id());
    ok(libs.length === 2 && folId !== mainId && libs[1].id === folId && libs[1].name === 'Retreat', 'Follow makes a library of its own, named after the offering, and goes into it: ' + libs.map(l=> l.name).join(', '));
    ok(libs[1].follows && libs[1].follows.token === tkR && libs[1].follows.from === 'IKRC' && libs[1].follows.edition === 1 && !libs[0].follows, 'the device\'s list says what it follows (the link, whose library, the edition)');
    m = await modal(C);
    ok(!/Welcome|Try it out|backup|Back up/i.test(m) && await C.evaluate(()=> window.__follow.setup()) === true, 'no welcome and no question about backups: ' + (m ? m.slice(0, 80) : '(no dialog)'));
    const fi = await C.evaluate(()=> window.__follow.info());
    ok(fi.token === tkR && fi.name === 'Retreat' && fi.from === 'IKRC' && fi.edition === 1 && fi.published === oR.d.published && fi.filledAt > 0 && !fi.problem, 'its own note: the link, the name, whose library, edition 1 and when it was published');
    const tC = await treeOf(C);
    ok(tC === giverTree, 'its tree is the offering\'s own, with the giver\'s IDs, and no Received folder:\n' + tC);
    const libC = await C.evaluate(()=> window.__dbg.getRoot().library.map(t=> ({id: t.id, peaks: Array.isArray(t.peaks) && t.peaks.length > 10, from: t.audioFrom || null})));
    ok(libC.map(t=> t.id).sort().join() === giverIds && libC.every(t=> t.peaks && !t.from), 'its tracks are the offering\'s, with the giver\'s IDs and their waveforms at once');
    await waitFor(C, ()=>{ const x = window.__offerTake.pending(); return x && !Object.keys(x.audio).length && !Object.keys(x.art).length && !window.__offerTake.downloading(); }, 40000);
    const st = (await stored(C)).sort((a, b)=> a - b);
    ok(st.join() === sizes.join(), 'its recordings come after, whole: ' + st.join(', ') + ' bytes');
    const reads = g.keyReads.filter(r=> r === 'GET /drive/v3/files/' + oR.f.id + '?alt=media').length;
    ok(reads === 1 && !g.keyReads.some(r=> /upload|permissions/.test(r)), 'the offering\'s own file is read once, and everything is read with the key (' + g.keyReads.length + ' reads, nobody signed in)');
    ok(await C.evaluate(()=> !window.__dbg.getRoot().settings.sharedLibrary), 'it is no shared library: nothing of it syncs or is sent');
    // ---- what it is, said: the rail, the top bar
    await C.evaluate(()=> window.__dbg.setMode('playing')); await sleep(300);
    let r = await railNow(C);
    console.log(JSON.stringify(r));
    ok(r.libs && r.heads.length === 2 && r.heads[0].name === 'Retreat' && r.heads[0].open && r.heads[0].mark && !r.heads[1].mark, 'on the rail it has its header like any library, with one quiet mark; the taker\'s own library has none');
    ok(/^A read-only offering from “IKRC”\. Edition 1, /.test(r.notes[0] || '') && r.rows.join() === 'Retreat,One,Two', 'under its header, what it is, then its folder and playlists: ' + r.notes[0]);
    const bar = await C.evaluate(()=>{ const b = document.getElementById('btnBackup'); return {text: b.textContent, shown: b.offsetParent !== null, title: b.title, cls: b.className}; });
    ok(bar.shown && bar.text === 'Read-only offering' && SENTENCE.test(bar.title), 'the top bar says "Read-only offering" where a library says how its backup stands');
    ok(await C.evaluate(()=> document.body.classList.contains('followed') && getComputedStyle(document.getElementById('tabEditing')).opacity === '0.5' && getComputedStyle(document.getElementById('tabLibrary')).opacity === '0.5' && getComputedStyle(document.getElementById('tabPlaying')).opacity === '1'), 'Edit Playlists and Library are dimmed; Playing is not');
    await C.screenshot({path: 'shots/follow-library.png'});
    // ---- its lock (2.12.012): shut though it is the open library, as nothing in it can be changed; a press says what it is
    ok(r.heads[0].lock === 'shut:BUTTON' && r.heads[1].lock === 'shut:BUTTON' && await C.evaluate(()=> document.querySelector('#rail .rail-lib-head .rail-lib-lock').title) === 'A read-only offering', 'its lock is shut, the open library though it is, and says "A read-only offering"; the taker\'s own library below is shut too: ' + r.heads.map(h=> h.lock).join(', '));
    await C.evaluate(()=> document.querySelector('#rail .rail-lib-head .rail-lib-lock').click());
    m = await waitModal(C, SENTENCE, 8000);
    ok(SENTENCE.test(m) && /Nothing in it can be changed here\./.test(m) && (await railNow(C)).heads[0].open, 'a press on it says what the library is, and its header stays as it was');
    await clickText(C, '.modal button', '^OK$'); await sleep(300);
    // ---- it plays, like any library
    await clickRail(C, 'One'); await sleep(500);
    const s1 = await C.evaluate(()=>({title: (document.querySelector('.now-playing-title') || {}).textContent || '', edit: !!document.getElementById('btnEditThisPlaylist')}));
    ok(/One/.test(s1.title) && !s1.edit, 'a playlist of it shows on Playing, with no Edit');
    await C.evaluate(()=> document.getElementById('btnStartPlaylist').click());
    ok(await waitFor(C, ()=> !window.__st().paused && window.__st().t > 0.15, 10000), 'Play plays it');
    // ---- edits refused plainly, and playing goes on
    await C.evaluate(()=> document.getElementById('tabEditing').click());
    m = await waitModal(C, SENTENCE, 8000);
    ok(/A read-only offering/.test(m) && SENTENCE.test(m) && /“Retreat”\. A read-only offering from “IKRC”\. Edition 1/.test(m) && /Nothing in it can be changed here\./.test(m) && /☰ → Import \/ Export → Copy to another library/.test(m), 'Edit Playlists doesn\'t open: it says kr37\'s sentence, which offering this is, and how to copy from it: ' + m.replace(/\n/g, ' | ').slice(0, 260));
    ok(await C.evaluate(()=> document.getElementById('tabPlaying').classList.contains('active') && document.getElementById('editorScreen').style.display === 'none') && await C.evaluate(()=> !window.__st().paused), 'Playing stays, and what plays goes on playing');
    ok(/Copy to another library/.test(await C.evaluate(()=> [...document.querySelectorAll('.modal .ask-buttons button')].map(b=> b.textContent).join('|'))), 'with a library of the taker\'s own here, the dialog offers Copy to another library');
    await C.screenshot({path: 'shots/follow-refused.png'});
    await clickText(C, '.modal button', '^OK$'); await sleep(900);
    await C.evaluate(()=> document.getElementById('tabLibrary').click());
    m = await waitModal(C, SENTENCE, 8000);
    ok(SENTENCE.test(m) && await C.evaluate(()=> document.getElementById('libraryScreen').style.display === 'none'), 'Library says the same and doesn\'t open');
    await clickText(C, '.modal button', '^OK$'); await sleep(900);
    ok(await C.evaluate(()=> window.__follow.canEdit()) === false && await C.evaluate(()=> window.__follow.needsBackup()) === false && await C.evaluate(()=> window.__follow.protectedNow()) === true, 'asked of the library: it can\'t be edited, and needs no backup');
    // an import, by whatever door
    const before = await C.evaluate(()=> window.__dbg.getRoot().library.length);
    await C.evaluate((files)=>{ const list = files.map(([rel,b64])=> new File([Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], rel.split('/').pop())); window.__dbg.bulkImportFolder(list); }, files.slice(0, 1));
    m = await waitModal(C, SENTENCE, 8000);
    ok(SENTENCE.test(m), 'files handed to it to import are refused with the same words');
    await clickText(C, '.modal button', '^OK$'); await sleep(900);
    await C.evaluate(()=> window.__follow.convert(window.__dbg.getRoot().library.map(t=> t.id))); await sleep(400);
    ok(await C.evaluate(()=> window.__dbg.getRoot().library.length) === before && !(await modal(C)), 'nothing was imported, and nothing of it is converted');
    ok(await C.evaluate(()=> !window.__st().paused), 'still playing through all of it');
    // ---- Import / Export keeps what reads
    await C.evaluate(()=> window.__copyLib.ie()); await sleep(300);
    const ie = await C.evaluate(()=>({ids: [...document.querySelectorAll('.modal .ie-action')].map(x=> x.id).join(), note: (document.getElementById('ieFollowed') || {}).textContent || ''}));
    ok(ie.ids === 'ieExport,ieOffering,ieCopyLib' && SENTENCE.test(ie.note), 'Import / Export: Export, Open an offering and Copy to another library; no Import, no restore, no joining: ' + ie.ids);
    ok(/or to follow it as a library of its own/.test(await modal(C)), 'Open an offering says an offering can be followed too');
    await C.screenshot({path: 'shots/follow-ie.png'});
    await C.evaluate(()=> document.querySelector('.modal [data-close]').click()); await sleep(700);
    // ---- Settings: The offering, and no History, Library cleanup, File conversion or Backups
    await C.evaluate(()=> document.getElementById('btnSettings').click()); await sleep(500);
    const nav = await C.evaluate(()=> [...document.querySelectorAll('.settings-nav-item')].map(x=> x.textContent.trim()));
    ok(nav.includes('The offering') && nav.includes('Library') && nav.includes('Playback') && !nav.some(x=> /^(History|Shared library|Library cleanup|File conversion|Backups)$/.test(x)), 'Settings: ' + nav.join(', '));
    await C.evaluate(()=>{ const n = [...document.querySelectorAll('.settings-nav-item')].find(x=> /^The offering$/.test(x.textContent.trim())); n.click(); }); await sleep(400);
    ok(await C.evaluate(()=> document.querySelector('#settingsContent .settings-h2').textContent) === 'The offering', 'its page is headed "The offering"');
    const sec = await C.evaluate(()=>({text: document.getElementById('settingsContent').innerText, link: document.getElementById('followLink').textContent, retry: document.getElementById('followRetryRow').style.display !== 'none'}));
    ok(SENTENCE.test(sec.text) && /Retreat/.test(sec.text) && /A read-only offering from “IKRC”\. Edition 1, .*Followed here since /.test(sec.text) && sec.link === LINK_BASE + '#' + tkR && !sec.retry && /To stop following it, remove this library/.test(sec.text), 'Settings → The offering: the sentence, which offering, its edition, since when, its link, and how to stop: ' + sec.text.replace(/\n+/g, ' | ').slice(0, 330));
    await C.evaluate(()=>{ window.__copied = null; navigator.clipboard.writeText = async (x)=>{ window.__copied = x; }; document.getElementById('followCopy').click(); }); await sleep(300);
    ok(await C.evaluate(()=> window.__copied) === LINK_BASE + '#' + tkR, 'its link can be copied, to pass on or to follow elsewhere');
    ok(/To share this library with others, send them this link:/.test(sec.text) && await C.evaluate(()=>{ const a = document.getElementById('followShareLine'), l = document.getElementById('followLink'); return a.offsetParent !== null && !!(a.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING); }), 'a line over the link says what it is for (2.12.012)');
    await C.evaluate(()=>{ window.__copied = null; document.getElementById('followCopyMsg').click(); }); await sleep(300);
    const fmsg = await C.evaluate(()=> window.__copied);
    ok(typeof fmsg === 'string' && fmsg.startsWith('“Retreat”, an offering for 37 Player:\n' + LINK_BASE + '#' + tkR + '\nOpen the link to take it.') && await C.evaluate(()=> document.getElementById('followCopyMsg').textContent) === 'Link with instructions', 'and "Link with instructions" copies the link with how to open it: ' + String(fmsg).replace(/\n/g, ' | ').slice(0, 110));
    await C.screenshot({path: 'shots/follow-settings.png'});
    await C.evaluate(()=> window.__follow.goSection('backups')); await sleep(300);
    ok(await C.evaluate(()=> window.__follow.section()) === 'shared' && SENTENCE.test(await C.evaluate(()=> document.getElementById('settingsContent').innerText)), 'a way into Backups from elsewhere lands on The offering');
    await C.evaluate(()=>{ const n = [...document.querySelectorAll('.settings-nav-item')].find(x=> /^Library$/.test(x.textContent.trim())); n.click(); }); await sleep(900);
    const info = await C.evaluate(()=>({sync: (document.getElementById('infoSync') || {}).textContent || '', backup: (document.getElementById('infoBackup') || {}).textContent || ''}));
    ok(/^A read-only offering from “IKRC”\. Edition 1/.test(info.sync) && /None needed: what is here comes from the offering\./.test(info.backup), 'Settings → Library says what it syncs with and that no backup is needed: ' + info.sync + ' / ' + info.backup);
    await C.evaluate(()=> document.getElementById('settingsClose').click()); await sleep(300);
    ok(await C.evaluate(()=> !window.__st().paused || window.__st().sil || window.__st().cur !== null), 'and it played on, or went on to its next item, meanwhile');
    // ---- its own card: this library is that offering
    await C.evaluate((tk)=> window.__offerTake.open(tk), tkR);
    await waitModal(C, /Follow it/, 15000);
    ok(await cardActs(C) === 'offerUseHere*(off),offerFollowBtn(off),offerOpenInApp,offerCopyLinkBtn' && /read-only offering, so nothing can be added to it here/.test(await lineOf(C, 'offerUseHere')) && /This library is that offering, followed\./.test(await lineOf(C, 'offerFollowBtn')), 'its own link opened in it: neither way is open, and each line says why: ' + await cardActs(C));
    await C.evaluate(()=> document.querySelector('.modal [data-close]').click()); await sleep(800);
    // another offering's card, from inside a followed library: only Follow
    await C.evaluate((tk)=> window.__offerTake.open(tk), tkA);
    await waitModal(C, /Follow it/, 15000);
    ok(await cardActs(C) === 'offerUseHere*(off),offerFollowBtn*,offerOpenInApp,offerCopyLinkBtn', 'another offering opened from inside it: "Import now" is off, "Follow it" is open: ' + await cardActs(C));
    await C.evaluate(()=> document.querySelector('.modal [data-close]').click()); await sleep(800);

    // ================= Copied from, like any other =================
    await C.evaluate(()=>{ if(!window.__st().paused) document.getElementById('btnPlay')?.click(); }); await sleep(300);
    await clickRail(C, 'Two'); await sleep(500); // the playlist looked at on Playing is the one Copy offers by name
    await C.evaluate(()=> window.__copyLib.ie()); await sleep(200);
    await C.evaluate(()=> document.getElementById('ieCopyLib').click()); await sleep(300);
    const cp = await C.evaluate((toName)=>{
      const w = document.getElementById('copyWhat'), to = document.getElementById('copyTo');
      const wi = [...w.options].findIndex(o=> /^Playlist: Two · /.test(o.textContent.trim())); if(wi >= 0){ w.selectedIndex = wi; w.dispatchEvent(new Event('change')); }
      const ti = [...to.options].findIndex(o=> o.textContent === toName); to.selectedIndex = ti; to.dispatchEvent(new Event('change'));
      return {what: wi, to: [...to.options].map(o=> o.textContent), choices: [...w.options].map(o=> o.textContent.trim())};
    }, mainName);
    ok(/^Entire library\|All playlists\|Folder: Retreat · \d+ tracks?\|Playlist: Two · \d+ tracks?$/.test(cp.choices.join('|')), 'Copy offers the whole of it, and the playlist looked at with its folder: ' + cp.choices.join(' | '));
    await C.evaluate(()=> document.getElementById('copyGo').click());
    m = await waitModal(C, /Copied to/, 15000);
    ok(cp.what >= 0 && cp.to.includes(mainName) && /Copied to “My library”\. Tracks: \d\. Playlists: 1\./.test(m), 'the playlist looked at on Playing can be copied into the taker\'s own library, by its name: ' + m.replace(/\n/g, ' | ').slice(0, 120));
    await clickText(C, '.modal button', '^OK$'); await sleep(400);
    if(await C.evaluate(()=> !window.__st().paused)) await C.evaluate(()=> document.getElementById('btnPlay')?.click());
    await sleep(300);
    await reloaded(C, async ()=>{ C.evaluate((id)=> window.__lib.switchTo(id), mainId).catch(()=>{}); await sleep(600); await clickText(C, '.modal button', '^Switch$'); });
    await waitFor(C, ()=> window.__dbg.getRoot().library.length > 0, 10000);
    const mainNow = await C.evaluate(()=>{ const r = window.__dbg.getRoot(); let two = null; (function w(a){ (a||[]).forEach(n=>{ if(n.kind === 'playlist' && n.name === 'Two') two = n; if(n.children) w(n.children); }); })(r.tree); return {lib: window.__lib.id(), two: two ? two.items.filter(i=> i.kind === 'track').length : -1, tracks: r.library.length, follow: !!window.__follow.info(), canEdit: window.__follow.canEdit(), followed: document.body.classList.contains('followed')}; });
    ok(mainNow.lib === mainId && mainNow.two >= 1 && mainNow.tracks >= 1 && !mainNow.follow && mainNow.canEdit && !mainNow.followed, 'in the taker\'s own library the copy is there, a playlist to change freely: ' + JSON.stringify(mainNow));
    // ---- from the taker's own library: on the rail, played from, not a place to copy into
    ok(!(await C.evaluate(()=> window.__follow.targets())).includes(folId), 'the followed library isn\'t offered as a place to copy into');
    await C.evaluate(()=> window.__dbg.setMode('playing')); await sleep(300);
    r = await railNow(C);
    ok(r.heads.length === 2 && r.heads[1].name === 'Retreat' && r.heads[1].mark && !r.heads[0].mark, 'on the rail of the taker\'s own library, the followed one has its header and its mark');
    ok(r.heads[0].lock === 'open:SPAN' && r.heads[1].lock === 'shut:BUTTON', 'and the locks (2.12.012): the taker\'s own library open, the followed one shut');
    await pressHead(C, 'Retreat'); await waitFor(C, ()=> !!document.querySelector('#rail .playlist-row, #rail .folder-head'), 8000);
    r = await railNow(C);
    console.log(JSON.stringify(r));
    ok(r.heads[1].open && /^A read-only offering from “IKRC”\. Edition 1, /.test(r.notes[0] || '') && r.rows[0] === 'Retreat', 'its header opened from there: what it is, then its folder: ' + r.rows.join());
    if(r.rows.length === 1){ await clickRail(C, 'Retreat'); await sleep(400); }
    await clickRail(C, 'Two'); await sleep(600);
    await C.evaluate(()=> document.getElementById('btnStartPlaylist').click());
    ok(await waitFor(C, ()=> !window.__st().paused && window.__st().t > 0.15, 10000) && await C.evaluate((id)=> String(window.__st().cur).includes(id), folId), 'and it plays from there, as any other library does');
    // ---- a card for it, here: it is followed already; Open it. Something plays, so the switch asks.
    await C.evaluate((tk)=> window.__offerTake.open(tk), tkR);
    await waitModal(C, /Open it/, 15000);
    ok(await cardActs(C) === 'offerUseHere*,offerFollowOpenBtn,offerOpenInApp,offerCopyLinkBtn' && /followed on this device already, as the library “Retreat”/.test(await lineOf(C, 'offerFollowOpenBtn')), 'its link opened in the taker\'s own library: it is followed already, and "Open it": ' + await cardActs(C));
    await C.evaluate(()=> document.querySelector('.modal [data-close]').click()); await sleep(800);
    // ---- following while something plays: asked first; Cancel leaves the library to fill later
    await C.evaluate((tk)=> window.__offerTake.open(tk), tkA);
    await waitModal(C, /Follow it/, 15000);
    await C.evaluate(()=> document.querySelector('#offerCardBody [data-act="offerFollowBtn"]').click());
    m = await waitModal(C, /Cancel/, 8000);
    ok(/Apart/.test(m) && /Switch/.test(m) && await C.evaluate(()=> !window.__st().paused), 'Follow while something plays: the switch asks first, and it plays on: ' + m.replace(/\n/g, ' | ').slice(0, 140));
    await clickText(C, '.modal button', '^Cancel$'); await sleep(500);
    const later = await C.evaluate(()=>({toast: document.getElementById('toast')?.textContent || '', libs: window.__lib.list().list.map(l=> ({name: l.name, f: l.follows ? l.follows.token : null, ed: l.follows ? l.follows.edition : null})), here: window.__lib.id(), playing: !window.__st().paused}));
    ok(later.here === mainId && later.playing && later.libs.length === 3 && later.libs[2].name === 'Apart' && later.libs[2].f === tkA && later.libs[2].ed === 0 && /“Apart” is followed: it is a library of its own now, and fills when it is first opened\./.test(later.toast), 'Cancel: playing goes on here, and the new library is there, to fill when first opened: ' + later.toast);
    r = await railNow(C);
    ok(r.heads.length === 3 && r.heads[2].name === 'Apart' && r.heads[2].mark, 'it has its header on the rail at once');
    const apartId = await C.evaluate(()=> window.__lib.list().list[2].id);
    await C.evaluate(()=>{ if(!window.__st().paused) document.getElementById('btnPlay')?.click(); }); await sleep(400);
    g.keyReads.length = 0;
    g.keyHoldParent = top.appProperties.au; // its recording is slow to come (for the start below)
    await reloaded(C, async ()=>{ C.evaluate((id)=> window.__lib.switchTo(id), apartId).catch(()=>{}); await sleep(600); await clickText(C, '.modal button', '^Switch$'); }, 'domcontentloaded'); // (a read held back never lets the network go idle)
    await waitFor(C, ()=> window.__follow.info() && window.__follow.info().edition, 20000);
    const ap = await C.evaluate(()=>({lib: window.__lib.id(), ed: window.__follow.info().edition, tree: window.__dbg.getRoot().tree.map(n=> n.kind + ':' + n.id + ':' + n.name).join(), tracks: window.__dbg.getRoot().library.length}));
    ok(ap.lib === apartId && ap.ed === 1 && ap.tree === 'playlist:pApart:Apart' && ap.tracks === 1 && !(await modal(C)), 'opened later, it fills then: a playlist offered alone is the library\'s one playlist: ' + JSON.stringify(ap));
    // Its recording still on its way, and that track the one queued: the next
    // start doesn't wait for it (2.12.009; report 2026-12-22-012224-974ca6,
    // where a start took 10 s over a recording Google was holding back).
    {
      const qd = await C.evaluate(async()=>{ const r = window.__dbg.getRoot(), pl = r.tree[0], it = pl.items[0]; r.session = Object.assign(r.session || {}, {currentItemId: it.id, positionSeconds: 3, viewedPlaylistId: pl.id}); await window.__dbg.saveState(); return {item: it.id, coming: !!window.__offerTake.missing(it.refId)}; });
      const logOf = ()=> C.evaluate(()=> JSON.parse(localStorage.getItem('37player.backgroundLog') || '[]').map(e=> e.l || e)).catch(()=> []);
      const startsBefore = (await logOf()).filter(l=> /started: the page ran/.test(l)).length;
      const t0 = Date.now();
      await C.reload({waitUntil: 'domcontentloaded'});
      let started = false, took = 0;
      for(let k = 0; k < 120 && !started; k++){ await sleep(100); started = (await logOf()).filter(l=> /started: the page ran/.test(l)).length > startsBefore; if(started) took = Date.now() - t0; }
      const put = started ? await C.evaluate(()=> ({cur: window.__dbg.getRoot().session.currentItemId, log: JSON.parse(localStorage.getItem('37player.playLog') || '[]').map(e=> e.l || e).slice(-20).filter(l=> /put back/.test(l))})) : {log: []};
      ok(qd.coming && started && took < 6000, 'a start with the queued track\'s recording still held back draws its screen without waiting for it (' + took + ' ms)');
      ok(put.cur === qd.item && put.log.some(l=> /still on its way, so Play fetches it/.test(l)), 'the same track is still the one queued, and the playback log says Play will fetch it: ' + put.log.slice(-1));
      g.keyHoldParent = null; g.keyHoldRelease();
      for(let i = 0; i < 60; i++){ if(await C.evaluate(()=> !!(window.__dbg && window.__follow && window.__offerTake && document.getElementById('btnSettings'))).catch(()=> false)) break; await sleep(250); }
    }
    await waitFor(C, ()=>{ const x = window.__offerTake.pending(); return x && !Object.keys(x.audio).length && !Object.keys(x.art).length && !window.__offerTake.downloading(); }, 60000);
    // a start in it again reads nothing
    g.keyReads.length = 0;
    await C.reload({waitUntil: 'networkidle0'}); await sleep(5000);
    ok(await C.evaluate(()=> window.__follow.info().edition) === 1 && g.keyReads.length === 1 && g.keyReads[0] === 'GET /drive/v3/files/' + oA.f.id + '?alt=media' && !(await modal(C)), 'a later start in it reads the offering\'s own file once, 3 s on, and nothing else (keepup.js): ' + g.keyReads.join(', '));

    // ================= An offering that isn't there =================
    await reloaded(C, ()=>{ C.evaluate(()=> window.__follow.start({name: 'Ghost', from: 'Nowhere'}, 'g.nosuchfile123')).catch(()=>{}); });
    await waitFor(C, ()=> window.__follow.info() && window.__follow.info().problem, 20000);
    const gh = await C.evaluate(()=>({name: window.__lib.name(), pr: window.__follow.info().problem.how, ed: window.__follow.info().edition || 0, tracks: window.__dbg.getRoot().library.length}));
    await C.evaluate(()=> window.__dbg.setMode('playing')); await sleep(300);
    r = await railNow(C);
    console.log(JSON.stringify(r));
    ok(gh.name === 'Ghost' && gh.pr === 'gone' && !gh.ed && !gh.tracks && !(await modal(C)), 'followed, and gone before it could be read: the library is there, empty, with no welcome');
    ok(/^A read-only offering from “Nowhere”\.$/.test(r.notes[0] || '') && /This offering is no longer there\. Try again →/.test(r.notes[1] || ''), 'its rail says what it is, and that the offering is no longer there, with Try again: ' + r.notes.join(' / '));
    await C.evaluate(()=> document.getElementById('btnBackup').click());
    m = await waitModal(C, SENTENCE, 8000);
    ok(SENTENCE.test(m) && /This offering is no longer there\./.test(m), 'the top bar\'s button says what it is and how it stands');
    await clickText(C, '.modal button', '^OK$'); await sleep(800);
    await C.evaluate(()=> document.getElementById('btnSettings').click()); await sleep(500);
    await C.evaluate(()=>{ const n = [...document.querySelectorAll('.settings-nav-item')].find(x=> /^The offering$/.test(x.textContent.trim())); n.click(); }); await sleep(400);
    const gs = await C.evaluate(()=>({text: document.getElementById('settingsContent').innerText, retry: document.getElementById('followRetryRow').style.display !== 'none'}));
    ok(gs.retry && /Nothing of the offering is here yet\./.test(gs.text) && /This offering is no longer there\./.test(gs.text), 'Settings → The offering says so too, with Try again');
    g.keyReads.length = 0;
    await C.evaluate(()=> document.getElementById('followRetry').click()); await sleep(1500);
    ok(g.keyReads.length === 1 && await C.evaluate(()=> window.__follow.info().problem.how) === 'gone', 'Try again reads the offering\'s file once more, and says the same');
    await C.screenshot({path: 'shots/follow-gone.png'});

    // ================= In the apps: the shell reads, into the followed library's own folder =================
    {
      const ctx = await b.createBrowserContext();
      const Q = await ctx.newPage(); await Q.setViewport({width: 1300, height: 900});
      await Q.evaluateOnNewDocument((d, l, shell)=>{
        window.__noAutoConverter = true; window.__p37DriveApi = d; window.__p37OfferingBase = l; window.__pressWaitMs = 6000;
        window.__p37DriveKey = 'the-website-key-is-no-use-here'; // the page's own key is refused: only the shell's reads
        window.__fakeShellNoPlace = true; window.__fakeShellAppendAt = true; window.__fakeShellOffering = {api: d, key: 'test-key'};
        window.__fakeShellLinks = true; window.__pieceBytes = 20000;
        (0, eval)(shell);
      }, DRIVE, LINK_BASE, fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8'));
      Q.on('pageerror', e=> console.log('Q PAGE ERROR:', e.message));
      Q.on('dialog', d=>{ console.log('Q ALERT:', d.message()); d.dismiss(); });
      await Q.goto(SITE2 + '/37-player.html', {waitUntil: 'domcontentloaded'});
      await waitModal(Q, /Where should your libraries live/, 15000);
      await clickText(Q, '.modal button', '^Use this place$'); await sleep(1500);
      await settle(Q); await sleep(1200);
      const qMain = await Q.evaluate(()=> window.__lib.id());
      await Q.evaluate((tk)=> window.__offerTake.open(tk), tkR);
      m = await waitModal(Q, /Follow it/, 15000);
      ok(await cardActs(Q) === 'offerUseHere*,offerFollowBtn,offerCopyLinkBtn', 'in the app, the card has the same two ways: ' + await cardActs(Q));
      await reloaded(Q, ()=> Q.evaluate(()=> document.querySelector('#offerCardBody [data-act="offerFollowBtn"]').click()));
      await waitFor(Q, ()=> window.__follow.info() && window.__follow.info().edition, 25000);
      m = await modal(Q);
      const qi = await Q.evaluate(()=>({lib: window.__lib.id(), libs: window.__lib.list().list.map(l=> l.name + (l.follows ? '*' : '')), info: window.__follow.info(), root: window.__follow.root()}));
      ok(qi.lib !== qMain && qi.libs.length === 2 && qi.libs[1] === 'Retreat*' && qi.info && qi.info.edition === 1 && !qi.info.problem && !/Where should|Welcome|backup/i.test(m), 'Follow in the app: a library of its own with a folder of its own, filled at its first start, nothing asked: ' + qi.libs.join(', ') + (m ? ' / ' + m.slice(0, 80) : ''));
      ok(await treeOf(Q) === giverTree, 'the same tree, with the giver\'s IDs');
      await waitFor(Q, ()=>{ const x = window.__offerTake.pending(); return x && !Object.keys(x.audio).length && !Object.keys(x.art).length && !window.__offerTake.downloading(); }, 40000);
      const qSt = (await stored(Q)).sort((a, b)=> a - b), qr = await Q.evaluate(()=> window.__fakeOfferingReads || []);
      const disk = qr.filter(r=> r.path);
      ok(qSt.join() === sizes.join(), 'its recordings arrive whole: ' + qSt.join(', ') + ' bytes');
      ok(disk.length > 2 && disk.every(r=> r.root === qi.root && /receiving\/.+\.part$/.test(r.path)), 'each written by the shell\'s own read (p37_offering_read) straight into the followed library\'s folder: nothing new is asked of the shell (' + disk.length + ' pieces, root ' + qi.root + ')');
      await Q.evaluate(()=> window.__dbg.setMode('playing')); await sleep(300);
      const qRail = await railNow(Q);
      ok(qRail.heads.length === 2 && qRail.heads[0].name === 'Retreat' && qRail.heads[0].mark && /^A read-only offering from “IKRC”\. Edition 1, /.test(qRail.notes[0] || ''), 'its rail says what it is there too');
      const qBar = await Q.evaluate(()=> document.getElementById('btnBackup').textContent);
      ok(qBar === 'Read-only offering', 'and the top bar: ' + qBar);
      await Q.evaluate(()=> document.getElementById('tabLibrary').click());
      m = await waitModal(Q, SENTENCE, 8000);
      ok(SENTENCE.test(m), 'and Library is refused with the same words');
      await clickText(Q, '.modal button', '^OK$'); await sleep(500);
      // a start again: the library is found by its folder, still followed
      await Q.reload({waitUntil: 'networkidle0'}); await sleep(1800);
      const q2 = await Q.evaluate(()=>({info: window.__follow.info(), lib: window.__lib.id(), tracks: window.__dbg.getRoot().library.length, entry: window.__lib.list().list.find(l=> l.id === window.__lib.id()).follows}));
      ok(q2.lib === qi.lib && q2.info && q2.info.edition === 1 && q2.tracks === 2 && q2.entry && q2.entry.edition === 1 && !(await modal(Q)), 'after a restart it is there, still followed, with nothing asked');
      await ctx.close();
    }
  }catch(err){ console.log('FAIL the test stopped: ' + (err && err.stack || err)); fails++; }
  await b.close(); g.close ? g.close() : null; site2.close(); php.kill();
  console.log(fails ? 'FAILURES: ' + fails : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
