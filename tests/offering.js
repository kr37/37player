// Offerings (TODO.md #15, step 1; desktop/PLAN-sharing.md), against a fake
// Google (fake-google.js) and the real token.php.
// Making one (2.11.037): Export's third choice, for one playlist or one
// folder of a library shared on Google Drive; the sentence before a first
// offering, once; its own file in an Offerings folder; each file it lists
// opened to anyone with the link, and nothing else; the link; Google's
// "slow down" waited out; a track not in the shared library yet refused; one
// interrupted shown as unfinished, finished or removed; Settings → Shared
// library → Offerings on every device, Copy link and Turn off (the files no
// other offering lists closed, its own file left saying it ended); Free up
// space keeping what an offering lists.
// Taking one (2.11.038): the link opening the app's page, its address made
// the app's own; the welcome answered as Try it out; the card (name, whose
// library, counts, the note, what this browser holds); Use it in this
// browser: Received, the playlists, tracks with waveforms at once and their
// recordings after, read with the key and nobody signed in; a pressed track
// fetched first; again from Import / Export → Open an offering, nothing
// fetched twice; the very same file under another ID used; Google not
// answering says nothing final; where it can't be read yet (the apps) the
// browser is offered; in an app whose shell reads offerings (2.12.000): the
// card, Google's hold as the shell sees it, recordings in pieces straight
// onto their files; a tab standing aside passes the link on; into a shared
// library, sent on to its other device; an ended offering, at the link and
// for tracks that hadn't arrived.
//   node offering.js        (needs the app server from serve.sh on 8861)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), {spawn} = require('child_process');
const google = require('./fake-google');
const APP = 'http://localhost:8861/37-player.html', TOKEN = 'http://127.0.0.1:8871/token.php', DRIVE = 'http://127.0.0.1:8872';
// The taker's site: the test copy again on another port, so a browser of its
// own (another origin), with /offering answered by the app's page, as the
// site's rewrite line does.
const SITE2 = 'http://localhost:8862', LINK_BASE = SITE2 + '/offering', SYNC = 'http://127.0.0.1:8870/sync.php';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modal = p=> p.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') ? (document.querySelector('.modal')?.innerText || '') : '');
const waitFor = async (p, fn, ms, arg)=>{ for(let k=0; k<ms/200; k++){ try{ if(await p.evaluate(fn, arg)) return true; }catch(err){} await sleep(200); } return false; };
const waitModal = async (p, re, ms)=>{ for(let k=0; k<(ms||15000)/200; k++){ const m = await modal(p); if(re.test(m)) return m; await sleep(200); } return await modal(p); };
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer, pend: Object.keys((window.__dbg3.pending()||{audio:{}}).audio).length})); if(s.st!=='syncing' && !s.tr && s.pend===0) return s; await sleep(200); } return null; };
const base = 'www/ovt'; const files = [];
(function walk(d){ for(const n of fs.readdirSync(d)){ const f = path.join(d,n); if(fs.statSync(f).isDirectory()) walk(f); else files.push([path.relative(base,f), fs.readFileSync(f).toString('base64')]); } })(base);
async function device(b, name){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  await p.evaluateOnNewDocument((t, d, l)=>{ window.__noAutoConverter = true; window.__p37TokenUrl = t; window.__p37DriveApi = d; window.__p37OfferingBase = l; window.__p37DriveKey = 'test-key'; window.__p37DriveChunk = 1024 * 1024; window.__p37DriveSimpleMax = 1024 * 1024; }, TOKEN, DRIVE, LINK_BASE);
  p.on('pageerror', e=> console.log(name, 'PAGE ERROR:', e.message));
  p.on('dialog', d=>{ console.log(name, 'ALERT:', d.message()); d.dismiss(); });
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700);
  return p;
}
// A taker's page: no sign-in of any kind; it reads with the key.
async function taker(b, name, url, opts){
  opts = opts || {};
  const ctx = opts.ctx || await b.createBrowserContext();
  const p = await ctx.newPage(); await p.setViewport({width: 1300, height: 900});
  if(opts.ua) await p.setUserAgent(opts.ua);
  await p.evaluateOnNewDocument((d, l, o)=>{ window.__noAutoConverter = true; window.__p37DriveApi = d; window.__p37DriveKey = 'test-key'; window.__p37OfferingBase = l; window.__pressWaitMs = 6000; if(o.welcome) window.__welcomeOn = true; if(o.noTake) window.__p37NoOfferingTake = true; if(o.piece) window.__pieceBytes = o.piece; if(o.noFolder) delete window.showDirectoryPicker; }, DRIVE, LINK_BASE, {welcome: !!opts.welcome, noTake: !!opts.noTake, piece: opts.piece || 0, noFolder: !!opts.noFolder});
  p.on('pageerror', e=> console.log(name, 'PAGE ERROR:', e.message));
  p.on('dialog', d=>{ console.log(name, 'ALERT:', d.message()); d.dismiss(); });
  await p.goto(url, {waitUntil: 'networkidle0'}); await sleep(700);
  p.__ctx = ctx;
  return p;
}
const tree = p=> p.evaluate(()=>{ const out = []; (function w(a, d){ (a||[]).slice().sort((x, y)=> x.order - y.order).forEach(n=>{ out.push('  '.repeat(d) + n.kind[0] + ':' + n.name + (n.items ? '[' + n.items.length + ']' : '')); if(n.children) w(n.children, d + 1); }); })(window.__dbg.getRoot().tree, 0); return out.join('\n'); });
const stored = p=> p.evaluate(async()=>{ const out = {}; for(const t of window.__dbg.getRoot().library){ const r = await window.__offerTake.get('audio', t.id).catch(()=> null); out[t.id] = r && r.blob ? r.blob.size : 0; } return out; });
const pendingN = p=> p.evaluate(()=>{ const x = window.__offerTake.pending(); return x ? Object.keys(x.audio).length + Object.keys(x.art).length : -1; });
const toast = p=> p.evaluate(()=> document.getElementById('toast')?.textContent || '');
const settle = async p=>{ for(const x of ['^English$', '^Start a library on this device$','^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); } await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); };
async function signIn(p, clickFn){
  const nav = p.waitForNavigation({waitUntil: 'networkidle0', timeout: 30000});
  await p.evaluate(clickFn);
  await nav; await sleep(1200);
  for(let i = 0; i < 60; i++){ if(await p.evaluate(()=> !!(window.__dbg && document.getElementById('btnSettings'))).catch(()=> false)) break; await sleep(250); }
  await sleep(600);
}
const openShared = async p=>{ await p.evaluate(()=>{ window.__dbg.setMode('editing'); if(!document.getElementById('settingsPage')) document.getElementById('btnSettings').click(); }); await sleep(400); await p.evaluate(()=> [...document.querySelectorAll('#settingsNav .settings-nav-item')].find(e=> e.textContent.trim() === 'Shared library').click()); await sleep(500); };
const closeSettings = p=> p.evaluate(()=> document.getElementById('settingsClose')?.click());
// The nodes of the library's tree, by name.
const node = (p, name)=> p.evaluate((name)=>{ let hit = null; (function w(a){ (a||[]).forEach(n=>{ if(n.name === name && !hit) hit = {id: n.id, kind: n.kind}; if(n.children) w(n.children); }); })(window.__dbg.getRoot().tree); return hit; }, name);
// Export, with this playlist open in Edit Playlists; picks the row of the list whose words match.
async function openExport(p, playlistId, pickRe){
  await closeSettings(p);
  await p.evaluate((id)=>{ window.__dbg.setMode('editing'); window.__edLib.setEditing(id); }, playlistId); await sleep(300);
  await p.evaluate(()=> window.__exp.dialog()); await sleep(300);
  if(pickRe) await p.evaluate((src)=>{ const sel = document.getElementById('exportWhat'), re = new RegExp(src); const i = [...sel.options].findIndex(o=> re.test(o.textContent.trim())); sel.selectedIndex = i; sel.dispatchEvent(new Event('change')); }, pickRe);
  await sleep(150);
}
const offerRow = p=> p.evaluate(()=>{ const r = document.querySelector('input[name="exportFmt"][value="offering"]'); return r ? {disabled: r.disabled, why: document.getElementById('exportOfferWhy').textContent, btn: document.getElementById('exportGo').textContent, checked: r.checked} : null; });
const chooseOffer = p=> p.evaluate(()=>{ const r = document.querySelector('input[name="exportFmt"][value="offering"]'); r.checked = true; r.dispatchEvent(new Event('change')); });
const offeringsText = p=> p.evaluate(()=> document.getElementById('shOfferings')?.innerText || '');
const rows = p=> p.evaluate(()=> [...document.querySelectorAll('#shOfferings tr')].map(tr=> ({id: tr.dataset.offering, state: tr.dataset.state, text: tr.innerText.replace(/\s+/g, ' ').trim(), acts: [...tr.querySelectorAll('button')].map(b=> b.textContent.trim())})));
(async()=>{
  const cfgFile = path.join(__dirname, 'syncdata', 'google-config.php');
  fs.mkdirSync(path.dirname(cfgFile), {recursive: true});
  fs.writeFileSync(cfgFile, `<?php\ndefine('GOOGLE_CLIENT_ID', 'test-client');\ndefine('GOOGLE_CLIENT_SECRET', 'test-secret');\ndefine('ALLOWED_ORIGINS', ['http://localhost:8861']);\ndefine('TOKEN_URL', '${TOKEN}');\n`);
  const php = spawn('php', ['-S', '127.0.0.1:8871', '-t', '..'], {cwd: __dirname, env: Object.assign({}, process.env, {P37_GOOGLE_CONFIG: cfgFile, P37_GOOGLE_TOKEN_ENDPOINT: DRIVE + '/token', P37_GOOGLE_AUTH_ENDPOINT: DRIVE + '/o/oauth2/v2/auth'}), stdio: 'ignore'});
  const g = google.start(8872);
  // the second site
  const page2 = ()=> fs.readFileSync(path.join(__dirname, 'www', '37-player.html'));
  const site2 = require('http').createServer((req, res)=>{ const u = req.url.split('?')[0]; if(u === '/offering' || u === '/37-player.html'){ res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); res.end(page2()); } else { res.writeHead(404); res.end(); } }).listen(8862, '127.0.0.1');
  await sleep(800);
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'], protocolTimeout: 120000});
  const inFolder = id=> [...g.files.values()].filter(f=> f.parents.includes(id));
  try{
    // ---- A: a library with a folder of two playlists, and one playlist beside it
    const A = await device(b, 'A'); await settle(A);
    await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
    await A.evaluate((files)=>{ const list = files.map(([rel,b64])=>{ const f = new File([Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], rel.split('/').pop()); Object.defineProperty(f,'webkitRelativePath',{value: rel}); return f; }); window.__dbg.bulkImportFolder(list); }, files);
    await sleep(2500); await A.evaluate(()=>{ const b=[...document.querySelectorAll('.modal .btn.primary')].pop(); b && b.click(); }); await sleep(4000);
    await A.evaluate(()=> document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(b=>b.click())); await sleep(500);
    // "Retreat" holds One and Two; "Apart" holds a third playlist of the second track only.
    await A.evaluate(async()=>{
      const r = window.__dbg.getRoot(), pls = [];
      (function w(a){ (a||[]).forEach(n=>{ if(n.kind === 'playlist') pls.push(n); if(n.children) w(n.children); }); })(r.tree);
      const one = pls.find(p=> p.name === 'One'), two = pls.find(p=> p.name === 'Two');
      const second = r.library.find(t=> /loud/.test(t.filename || t.name)) || r.library[1];
      r.library.forEach(t=>{ t.album = t === second ? 'Second Album' : 'First Album'; }); // (2.12.002: the card's list of albums)
      one.items.push({id: 'sil1', kind: 'silence', seconds: 5, name: 'A breath', order: one.items.length});
      r.tree = [{id: 'fRetreat', kind: 'folder', name: 'Retreat', order: 0, children: [Object.assign(one, {order: 0}), Object.assign(two, {order: 1})]},
                {id: 'pApart', kind: 'playlist', name: 'Apart', order: 1, items: [{id: 'ap1', kind: 'track', refId: second.id, order: 0}]}];
      await window.__dbg.saveState();
    });
    const one = await node(A, 'One'), retreat = await node(A, 'Retreat'), apart = await node(A, 'Apart');
    ok(one && retreat && apart && retreat.kind === 'folder', 'the library: a folder "Retreat" with two playlists, and "Apart" beside it');
    // Not shared yet: the third choice is there, and says what it needs
    await openExport(A, one.id, '^Playlist: One · ');
    let row = await offerRow(A);
    // (2.13.017: it can be chosen, to give from this device over local Wi-Fi; the shared library's way is closed there, and says why.)
    ok(row && !row.disabled && !row.why, 'Export, a library that isn\'t shared: "A link (an offering)" is there, and can be chosen');
    await chooseOffer(A); await sleep(100);
    const from = await A.evaluate(()=>{ const q = v=> document.querySelector('input[name="offerFrom"][value="' + v + '"]'); return {cloud: q('cloud').disabled, why: document.getElementById('offerFromCloudWhy').textContent, near: q('near').checked}; });
    ok(from.cloud && from.why === 'For a library that is shared (Settings → Shared library).' && from.near, 'chosen: its recordings can\'t come from a shared library, which says why, so "This device" is the choice: ' + from.why);
    ok(/A link \(an offering\)/.test(await modal(A)), 'its words: A link (an offering)');
    ok(await A.evaluate(()=>{ const w = document.getElementById('offerFromCloudWhy'), r = document.getElementById('offerFromCloudRow'); return !r.contains(w) && w.offsetParent !== null && getComputedStyle(r).opacity === '0.6' && getComputedStyle(w).opacity === '1' && +getComputedStyle(w).fontWeight >= 600; }), 'the reason is on a line of its own, at full strength, not dimmed with the row (2.11.039)');
    await A.evaluate(()=> document.querySelector('.modal [data-close]').click());
    // onto Google Drive
    await openShared(A);
    await A.evaluate(()=> document.getElementById('shJoinOrCreate').click()); await sleep(300);
    await A.evaluate(()=>{ document.querySelector('input[name=sjWhere][value=gdrive]').click(); document.getElementById('sjNext').click(); }); await sleep(300);
    await signIn(A, ()=> document.getElementById('sjGo').click());
    await A.evaluate(()=>{ document.getElementById('drName').value = 'IKRC'; document.getElementById('drDevice').value = 'Laptop'; document.getElementById('drGo').click(); });
    for(let k=0; k<40; k++){ if(await clickText(A, '.modal button', '^Do it now$')) break; await sleep(250); }
    await sleep(1000); console.log('A:', JSON.stringify(await waitIdle(A)));
    const cfgA = await A.evaluate(()=> window.__dbg.getRoot().settings.sharedLibrary);
    const top = g.files.get(cfgA.folderId);
    ok(cfgA && cfgA.kind === 'gdrive' && top, 'A\'s library is on Google Drive');
    const audio0 = inFolder(top.appProperties.au), art0 = inFolder(top.appProperties.ar), peaks0 = inFolder(top.appProperties.pk);
    ok(audio0.length === 2, 'its two recordings are in Drive (' + audio0.length + '; artwork ' + art0.length + ', waveforms ' + peaks0.length + ')');
    // ---- Settings → Shared library → Offerings: none yet
    await openShared(A);
    await waitFor(A, ()=> /None\./.test(document.getElementById('shOfferings')?.innerText || ''), 5000);
    let ot = await offeringsText(A);
    ok(/None\. To offer a playlist or a folder/.test(ot) && /A link \(an offering\)/.test(ot), 'Settings → Shared library → Offerings: none, and where to make one: ' + ot.replace(/\n/g, ' '));
    ok(![...g.files.values()].some(f=> f.name === 'Offerings'), 'looking makes no Offerings folder');
    // ---- Export from Playing (2.12.012): the playlist chosen on the rail and the folder above it are in the list
    await closeSettings(A);
    await A.evaluate(()=> window.__dbg.setMode('playing')); await sleep(300);
    const railRow = (name)=> A.evaluate((name)=>{ const el = [...document.querySelectorAll('#rail .folder-head .fname, #rail .playlist-row .pname')].find(e=> e.textContent === name); if(el) el.parentElement.click(); return !!el; }, name);
    if(!(await A.evaluate(()=> [...document.querySelectorAll('#rail .playlist-row .pname')].some(e=> e.textContent === 'Two')))){ await railRow('Retreat'); await sleep(400); } // (its folder, if it is shut on the rail)
    await railRow('Two'); await sleep(500);
    await A.evaluate(()=> window.__exp.dialog()); await sleep(300);
    const ep = await A.evaluate(()=>{ const sel = document.getElementById('exportWhat'); return {opts: [...sel.options].map(o=> o.textContent.trim()), chosen: sel.options[sel.selectedIndex].textContent.trim()}; });
    // Each says how many tracks it holds, one in it twice counted once (2.13.026).
    const want = await A.evaluate(()=>{ const n = {}; (function w(a, inR){ a.forEach(x=>{ if(x.kind === 'playlist'){ const ids = x.items.filter(i=> i.kind === 'track').map(i=> i.refId); if(x.name === 'Two') n.two = new Set(ids).size; if(inR) n.r = (n.r || []).concat(ids); } else w(x.children || [], inR || x.name === 'Retreat'); }); })(window.__dbg.getRoot().tree, false); return {two: n.two, folder: new Set(n.r).size}; });
    const nTr = k=> k === 1 ? '1 track' : k + ' tracks';
    ok(ep.opts.join('|') === 'Entire library|All playlists|Folder: Retreat · ' + nTr(want.folder) + '|Playlist: Two · ' + nTr(want.two) && ep.chosen === 'Playlist: Two · ' + nTr(want.two), 'Export from Playing lists the playlist chosen on the rail and the folder it is in, the playlist chosen to begin with: ' + ep.opts.join(' | ') + ' (' + ep.chosen + ')');
    ok(!(await offerRow(A)).disabled, 'and it can be offered from there');
    await A.evaluate(()=> document.querySelector('.modal [data-close]').click()); await sleep(200);
    // ---- Export: what can be offered
    await openExport(A, one.id, '^Entire library$');
    row = await offerRow(A);
    ok(row.disabled && /one playlist or one folder/.test(row.why), 'the entire library can\'t be offered: ' + row.why);
    await A.evaluate(()=>{ const sel = document.getElementById('exportWhat'); sel.selectedIndex = [...sel.options].findIndex(o=> /^Playlist: One · /.test(o.textContent.trim())); sel.dispatchEvent(new Event('change')); }); await sleep(100);
    row = await offerRow(A);
    ok(!row.disabled && !row.why && row.btn === 'Export', 'a playlist can: the choice is open, and the button still says Export');
    ok(await A.evaluate(()=> document.getElementById('exportOfferWhy').offsetParent === null), 'with nothing to say, the reason\'s line isn\'t there');
    await chooseOffer(A); await sleep(100);
    row = await offerRow(A);
    ok(row.checked && row.btn === 'Make the link' && await A.evaluate(()=> document.getElementById('exportConvertRow').style.display === 'none' && document.getElementById('exportSaveAs').style.display === 'none'), 'chosen: the button says "Make the link", and the file choices are away');
    await A.screenshot({path: 'shots/offering-export.png'});
    // ---- the sentence before a first offering, once
    g.shares.length = 0; g.slowDown = 2; // Google says "slow down" twice on the way
    await A.evaluate(()=> document.getElementById('exportGo').click());
    let m = await waitModal(A, /Before your first offering/);
    ok(/Before your first offering/.test(m) && /Anyone who has the link can copy these recordings\. Offer only what is yours to offer\./.test(m), 'before a first offering, the sentence: ' + m.replace(/\n/g, ' | ').slice(0, 160));
    ok(![...g.files.values()].some(f=> f.name === 'Offerings') && !g.shares.length, 'nothing is made or opened before it\'s answered');
    await clickText(A, '.modal button', '^Cancel$'); await sleep(600);
    ok(!g.shares.length && !(await A.evaluate(()=> localStorage.getItem(window.__offer.saidKey))), 'Cancel: nothing made, and it will be said again');
    await openExport(A, one.id, '^Playlist: One · '); await chooseOffer(A);
    await A.evaluate(()=> document.getElementById('exportGo').click());
    await waitModal(A, /Before your first offering/);
    await clickText(A, '.modal button', '^Offer it$');
    m = await waitModal(A, /The offering is ready/, 30000);
    ok(/The offering is ready/.test(m) && /One/.test(m) && /A playlist\. Tracks: 1\./.test(m) && /Edition 1/.test(m), 'then the link\'s dialog: ' + m.replace(/\n/g, ' | ').slice(0, 220));
    ok(/A copy can also be given as a file: Import \/ Export → Export, “Native”/.test(m), 'which mentions that a copy can be given as a file');
    const link1 = await A.evaluate(()=> document.getElementById('offerLink').value);
    await A.screenshot({path: 'shots/offering-link.png'});
    // its own file, in an Offerings folder the library's folder names
    const offDir = [...g.files.values()].find(f=> f.name === 'Offerings' && f.mimeType === 'application/vnd.google-apps.folder');
    ok(offDir && offDir.parents.includes(cfgA.folderId) && g.files.get(cfgA.folderId).appProperties.of === offDir.id, 'an Offerings folder in the library\'s folder, which names it');
    let offs = inFolder(offDir.id);
    const f1 = offs[0], d1 = f1 && JSON.parse(f1.data.toString());
    ok(offs.length === 1 && /^[\w-]+\.json$/.test(f1.name) && f1.appProperties.p37 === 'offering' && f1.appProperties.st === 'open', 'the offering\'s own file is in it, marked open: ' + (f1 && f1.name));
    ok(link1 === LINK_BASE + '#g.' + f1.id, 'the link is …/offering#g.<its file>, the offering named after "#": ' + link1);
    ok(d1.p37 === 'offering' && d1.format === 1 && d1.name === 'One' && d1.from === 'IKRC' && d1.edition === 1 && Math.abs(d1.published - Date.now()) < 120000, 'it says its name, whose library, edition 1 and the date');
    ok(d1.covers.kind === 'playlist' && d1.covers.id === one.id && d1.covers.playlists === 1 && d1.covers.tracks === 1 && d1.covers.bytes === audio0.find(f=> f.name.startsWith(d1.tracks[0].id)).data.length, 'what it covers: ' + JSON.stringify(d1.covers));
    ok(d1.tree.length === 1 && d1.tree[0].id === one.id && d1.tree[0].items.length === 2 && d1.tree[0].items.some(it=> it.kind === 'silence' && it.seconds === 5), 'the playlist as it is, its silence too');
    ok(d1.tracks.length === 1 && d1.tracks.every(t=> t.id && t.name && t.fileSize && !('peaks' in t) && !('audioFrom' in t)), 'the tracks\' details, without waveforms or who sends what: ' + JSON.stringify(d1.tracks[0]).slice(0, 400));
    const listed = k=> Object.entries(d1.files[k]);
    ok(listed('audio').length === 1 && listed('audio').every(([n, v])=>{ const f = g.files.get(v[0]); return f && f.name === n && f.data.length === v[1] && f.parents.includes(top.appProperties.au); }), 'each recording it uses, by its Drive file and size');
    ok(listed('peaks').length === peaks0.filter(f=> f.name.startsWith(d1.tracks[0].id)).length && listed('peaks').length === 1 && listed('artwork').length === art0.filter(f=> f.name.startsWith(d1.tracks[0].id)).length, 'and each waveform and artwork file (' + listed('peaks').length + ', ' + listed('artwork').length + ')');
    const sharedNow = ()=> [...g.files.values()].filter(f=> f.anyone).map(f=> f.id).sort();
    const want1 = [f1.id, ...listed('audio').map(x=> x[1][0]), ...listed('peaks').map(x=> x[1][0]), ...listed('artwork').map(x=> x[1][0])].sort();
    ok(JSON.stringify(sharedNow()) === JSON.stringify(want1), 'those files, and its own, are open to anyone with the link; nothing else is (' + sharedNow().length + ' files)');
    ok(g.shares[g.shares.length - 1] === 'on ' + f1.name, 'its own file was opened last, when all it lists could be read');
    ok(!g.files.get(cfgA.folderId).anyone && !g.files.get(top.appProperties.au).anyone && !inFolder(top.appProperties.st).some(f=> f.anyone), 'no folder is opened, nor any version of the library');
    ok(g.slowDown === 0, 'Google\'s "slow down", twice, was waited out');
    const log = await A.evaluate(()=> window.__bglog().join('\n'));
    ok(/making an offering: 1 playlist, 1 tracks/.test(log) && /an offering was made: \d+ files opened in/.test(log), 'the background log says what was made');
    // Copy
    await A.evaluate(()=>{ window.__copied = null; navigator.clipboard.writeText = async (x)=>{ window.__copied = x; }; });
    await A.evaluate(()=> document.getElementById('offerCopy').click()); await sleep(300);
    ok(await A.evaluate(()=> window.__copied) === link1 && /The link is copied/.test(await modal(A)), 'Copy puts the link on the clipboard and says so');
    // 2.12.002: the button itself says "Copied" for a moment, and the albums are listed for the giver
    ok(/^Copied/.test(await A.evaluate(()=> document.getElementById('offerCopy').textContent)), 'the Copy button says "Copied" for a moment');
    await sleep(1600);
    ok(await A.evaluate(()=> document.getElementById('offerCopy').textContent) === 'Copy', 'and then says Copy again');
    // 2.12.005: a message to send, with the steps for an iPhone or iPad's Home Screen app
    await A.evaluate(()=> document.getElementById('offerCopyMsg').click()); await sleep(300);
    const msg = await A.evaluate(()=> window.__copied);
    ok(/^“One”, an offering for PujaPlayer:\n/.test(msg) && msg.includes('\n' + link1 + '\n') && /Open the link to take it\. If PujaPlayer is on your iPhone or iPad's Home Screen, open PujaPlayer there instead, then ☰ → Import \/ Export → Open an offering, and paste the link\.$/.test(msg) && /The message is copied/.test(await modal(A)), '"Copy a message to send": the link with how to open it, the Home Screen steps too: ' + JSON.stringify(msg));
    await sleep(1600);
    const givAlbums = await A.evaluate(()=> [...document.querySelectorAll('#offerAlbumsList li')].map(li=> li.textContent));
    ok(givAlbums.length >= 1 && givAlbums.every(a=> /^(First|Second) Album$/.test(a)) && /The people who take it are shown this list/.test(await modal(A)), 'the giver sees the albums in the offering, and that takers are shown them: ' + givAlbums.join(', '));
    await A.evaluate(()=> document.getElementById('offerAlbumsCopy').click()); await sleep(300);
    ok(await A.evaluate(()=> window.__copied) === givAlbums.join('\n') && /^Copied/.test(await A.evaluate(()=> document.getElementById('offerAlbumsCopy').textContent)), 'Copy the list puts the albums on the clipboard, one to a line, and says Copied');
    await clickText(A, '.modal button', '^Close$'); await sleep(300);
    // ---- a second offering: the folder; no sentence this time
    await openExport(A, one.id, '^Folder: Retreat · '); await chooseOffer(A);
    await A.evaluate(()=> document.getElementById('exportGo').click());
    m = await waitModal(A, /The offering is ready|Before your first/, 30000);
    ok(/The offering is ready/.test(m) && /Retreat/.test(m) && /A folder\. Playlists: 2\. Tracks: 2\./.test(m), 'a folder offered, with no sentence the second time: ' + m.replace(/\n/g, ' | ').slice(0, 160));
    const link2 = await A.evaluate(()=> document.getElementById('offerLink').value);
    await clickText(A, '.modal button', '^Close$'); await sleep(300);
    offs = inFolder(offDir.id);
    const f2 = offs.find(f=> f.id !== f1.id), d2 = JSON.parse(f2.data.toString());
    ok(offs.length === 2 && d2.covers.kind === 'folder' && d2.tree[0].id === retreat.id && d2.tree[0].children.length === 2 && link2 === LINK_BASE + '#g.' + f2.id, 'its file holds the folder with both playlists');
    // ---- the list, on this device and on another of the library
    await openShared(A);
    await waitFor(A, ()=> document.querySelectorAll('#shOfferings tr').length === 2, 8000);
    let rs = await rows(A);
    ok(rs.length === 2 && rs[0].id === f2.id && /Retreat/.test(rs[0].text) && /A folder\. Playlists: 2\. Tracks: 2\./.test(rs[0].text) && /Edition 1/.test(rs[0].text) && /One/.test(rs[1].text), 'Settings lists both, the newest first: ' + rs.map(r=> r.text).join(' || '));
    ok(rs.every(r=> r.state === 'open' && r.acts.join('|') === 'Publish edition 2|What it holds…|Copy link|Link with instructions|Turn off'), 'each with Publish edition 2 (2.12.006), Copy link, Link with instructions (2.12.012) and Turn off: ' + rs.map(r=> r.acts.join('|')).join(' || '));
    ok(rs.every(r=> !/Changed since|Expires/.test(r.text)), 'nothing changed since, and no expiry: neither is said');
    await A.screenshot({path: 'shots/offering-list.png', fullPage: true});
    await A.evaluate((id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringCopyLink"]').click(), f1.id); await sleep(300);
    ok(await A.evaluate(()=> window.__copied) === link1, 'Copy link there gives the same link');
    await A.evaluate((id)=>{ window.__copied = null; document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringCopyMessage"]').click(); }, f1.id); await sleep(300);
    const msg1 = await A.evaluate(()=> window.__copied);
    ok(typeof msg1 === 'string' && msg1.startsWith('“One”, an offering for PujaPlayer:\n' + link1 + '\nOpen the link to take it.') && /Import \/ Export → Open an offering, and paste the link\.$/.test(msg1), 'Link with instructions there gives the message "Copy a message to send" gives, with the same link: ' + String(msg1).replace(/\n/g, ' | ').slice(0, 120));
    const B = await device(b, 'B');
    await clickText(B, '.modal button', '^English$'); await sleep(400);
    await B.evaluate(()=> window.__joinFromWelcome()); await sleep(400);
    await B.evaluate(()=>{ document.querySelector('input[name=sjWhere][value=gdrive]').click(); document.getElementById('sjNext').click(); }); await sleep(300);
    await signIn(B, ()=> document.getElementById('sjGo').click());
    await B.evaluate(()=>{ document.getElementById('drDevice').value = 'iPad'; { const sel = document.getElementById('drLib'); sel.value = [...sel.options].find(o=> o.textContent === 'IKRC').value; sel.dispatchEvent(new Event('change')); } document.getElementById('drGo').click(); });
    for(let k=0; k<40; k++){ if(await clickText(B, '.modal button', '^Do it now$') || await B.evaluate(()=> window.__radio('^Use the shared library here'))) break; await sleep(250); }
    await sleep(1000); console.log('B:', JSON.stringify(await waitIdle(B)));
    await B.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
    await openShared(B);
    await waitFor(B, ()=> document.querySelectorAll('#shOfferings tr').length === 2, 8000);
    rs = await rows(B);
    ok(rs.length === 2 && rs.every(r=> r.acts.join('|') === 'Publish edition 2|What it holds…|Copy link|Link with instructions|Turn off'), 'another device of the library lists them too: ' + rs.map(r=> r.text.slice(0, 30)).join(' || '));
    // the card in the very library it was offered from says so (2.11.039)
    await B.evaluate((tk)=> window.__offerTake.open(tk), 'g.' + f2.id);
    m = await waitModal(B, /Import now/, 15000);
    ok(/“IKRC” is the library it was offered from: importing it only copies its playlists again, into “Received”\./.test(m) && !/Tracks there now/.test(m), 'opened in the library it was offered from, the card says that importing it only copies its playlists again: ' + m.replace(/\n/g, ' | ').slice(150, 330));
    await clickText(B, '.modal button', '^Close$'); await sleep(300);
    // a device that only receives can't make one
    await B.evaluate(async()=>{ window.__dbg.getRoot().settings.sharedLibrary.receiveOnly = true; await window.__dbg.saveState(); });
    const oneB = await node(B, 'One');
    await openExport(B, oneB.id, '^Playlist: One · ');
    row = await offerRow(B);
    await chooseOffer(B); await sleep(100);
    const fromB = await B.evaluate(()=>{ const q = v=> document.querySelector('input[name="offerFrom"][value="' + v + '"]'); return {cloud: q('cloud').disabled, why: document.getElementById('offerFromCloudWhy').textContent, near: q('near').checked}; });
    ok(!row.disabled && fromB.cloud && /only receives updates/.test(fromB.why) && fromB.near, 'a device that only receives updates can\'t offer from the shared library (from this device it can, 2.13.017): ' + fromB.why);
    await B.evaluate(()=> document.querySelector('.modal [data-close]').click());
    await B.evaluate(async()=>{ delete window.__dbg.getRoot().settings.sharedLibrary.receiveOnly; await window.__dbg.saveState(); });

    // ================= Taking one (2.11.038) =================
    // ---- a browser that has never had 37 Player, opened by the folder's link
    g.keyReads.length = 0;
    const C = await taker(b, 'C', link2, {welcome: true});
    m = await modal(C);
    console.log('C first:', m.replace(/\n/g, ' | ').slice(0, 120));
    ok(await C.evaluate(()=> location.pathname === '/37-player.html' && !location.hash), 'the link opens 37 Player\'s page, and the address is the app\'s own at once, the offering\'s name out of it: ' + await C.evaluate(()=> location.href));
    ok(await C.evaluate(()=> window.__offerTake.atStart()) === 'g.' + f2.id, 'the page knows which offering it was opened with');
    // (Safari or Firefox on a computer suggests Chrome or Edge first: 'Try it here' goes on; that dialog has its own part below)
    for(let k = 0; k < 8 && !/An offering/.test(await modal(C)); k++){ (await clickText(C, '.modal button', '^English$')) || (await clickText(C, '.modal button', '^Try it here$')); await sleep(600); }
    m = await waitModal(C, /Import now/, 15000);
    ok(/An offering/.test(m) && !/Try it out|Install/.test(m), 'a first visit: after the language, the welcome is answered as trying it out, and the card comes: ' + m.replace(/\n/g, ' | ').slice(0, 100));
    ok(/Retreat/.test(m) && /From the library “IKRC”\./.test(m) && /Playlists: 2\. Tracks: 2\./.test(m) && /Edition 1/.test(m), 'the card: its name, whose library, playlists, tracks, size, edition: ' + m.replace(/\n/g, ' | ').slice(0, 260));
    ok(/Please buy your own copy of any recording here that is for sale\. Stealing creates the karma for poverty\./.test(m), 'the note about buying the originals, in kr37\'s words');
    // 2.12.002: with the note, the albums to check, and a Copy of their own
    const takAlbums = await C.evaluate(()=> [...document.querySelectorAll('#offerNote #offerAlbumsList li')].map(li=> li.textContent));
    ok(takAlbums.slice().sort().join('|') === 'First Album|Second Album' && /Albums in this offering/.test(m), 'the card lists the offering\'s albums with the note: ' + takAlbums.join(', '));
    await C.evaluate(()=>{ window.__copied = null; navigator.clipboard.writeText = async (x)=>{ window.__copied = x; }; document.getElementById('offerAlbumsCopy').click(); }); await sleep(300);
    ok(await C.evaluate(()=> window.__copied) === takAlbums.join('\n') && /^Copied/.test(await C.evaluate(()=> document.getElementById('offerAlbumsCopy').textContent)), 'its Copy puts the list on the clipboard and says Copied');
    const libLine = await C.evaluate(()=> document.querySelector('.modal [data-act="offerUseHere"]').nextElementSibling.textContent);
    ok(/this browser's library: “[^”]+”\. Tracks there now: \d+\./.test(libLine), '"Import now" says what this browser holds: ' + libLine);
    // "Open in the PujaPlayer app" (2.12.001): a link to the app's own address for this offering
    const appA = await C.evaluate(()=>{ const a = document.querySelector('.modal a[data-act="offerOpenInApp"]'); return a ? {href: a.getAttribute('href'), text: a.textContent, note: a.nextElementSibling.textContent, line: getComputedStyle(a).textDecorationLine} : null; });
    ok(appA && /^player37:\/\/offering\/g\.[\w-]{5,}$/.test(appA.href) && link2.endsWith('#' + appA.href.split('/').pop()) && /^Open in the PujaPlayer app$/.test(appA.text) && /If the PujaPlayer app is on this device/.test(appA.note) && /Without the app, nothing happens/.test(appA.note) && appA.line === 'none', 'in a browser the card offers "Open in the PujaPlayer app", a link to the app\'s own address for the offering: ' + JSON.stringify(appA && appA.href));
    ok(/Copy the link/.test(m) && /☰ → Import \/ Export → Open an offering/.test(m), '"Copy the link", with where to paste it elsewhere (☰ named: 2.12.005)');
    ok(await C.evaluate(()=>{ const bs = [...document.querySelectorAll('#offerCardBody [data-act]')].map(b=> b.dataset.act + (b.classList.contains('primary') ? '*' : '')); return bs.join(','); }) === 'offerUseHere*,offerFollowBtn,offerOpenInApp,offerCopyLinkBtn', 'in a browser elsewhere, "Use it here" comes first');
    await C.screenshot({path: 'shots/offering-card.png'});
    await C.evaluate(()=>{ window.__copied = null; navigator.clipboard.writeText = async (x)=>{ window.__copied = x; }; });
    await C.evaluate(()=> document.querySelector('.modal [data-act="offerCopyLinkBtn"]').click()); await sleep(300);
    ok(await C.evaluate(()=> window.__copied) === link2, 'Copy the link gives the link as it was sent');
    // ---- a first visit in a browser without folder access (Safari or Firefox on a computer; 2.12.029): the trial's
    // suggestion of Chrome or Edge comes before the card, and its Copy gives the offering's link, not the app's address alone
    {
      const N = await taker(b, 'N', link2, {welcome: true, noFolder: true});
      for(let k = 0; k < 6 && !/works best in Chrome or Edge/.test(await modal(N)); k++){ await clickText(N, '.modal button', '^English$'); await sleep(600); }
      let mn = await modal(N);
      ok(/works best in Chrome or Edge/.test(mn) && !/An offering/.test(mn), 'a first visit with no folder access: Chrome or Edge is suggested before the card: ' + mn.replace(/\n/g, ' | ').slice(0, 90));
      await N.evaluate(()=>{ window.__copied = null; navigator.clipboard.writeText = async (x)=>{ window.__copied = x; }; });
      await clickText(N, '.modal button', '^Copy the address');
      mn = await waitModal(N, /paste it into the address bar/, 5000);
      const copiedN = await N.evaluate(()=> window.__copied);
      ok(copiedN === link2 && /paste it into the address bar/.test(mn), 'its Copy the address gives the offering\'s link, so the offering opens in Chrome or Edge too: ' + copiedN);
      await clickText(N, '.modal button', '^OK$');
      mn = await waitModal(N, /Import now/, 15000);
      ok(/An offering/.test(mn) && /Retreat/.test(mn), 'and the card still comes here');
      await N.__ctx.close();
    }
    // ---- Safari on an iPad, not the Home Screen app (2.12.005): copying the link comes first, with the Home Screen steps
    {
      const I = await taker(b, 'I', SITE2 + '/37-player.html', {ua: 'Mozilla/5.0 (iPad; CPU OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1'}); await settle(I);
      await I.evaluate((tk)=> window.__offerTake.open(tk), 'g.' + f2.id);
      const im = await waitModal(I, /Import now/, 15000);
      const order = await I.evaluate(()=> [...document.querySelectorAll('#offerCardBody [data-act]')].map(b=> b.dataset.act + (b.classList.contains('primary') ? '*' : '')).join(','));
      ok(order === 'offerCopyLinkBtn*,offerUseHere,offerFollowBtn,offerOpenInApp', 'on an iPad in Safari, "Copy the link" comes first and is the main choice, "Import now" second: ' + order);
      ok(/PujaPlayer on this iPhone or iPad's Home Screen can't be opened by a link, and keeps a library apart from Safari's\. To use the offering there: copy the link, open PujaPlayer from the Home Screen, then ☰ → Import \/ Export → Open an offering, and paste it\./.test(im) && /this browser's library/.test(im), 'with the Home Screen steps, and "Use it here" still saying what Safari holds');
      g.keyReads.length = 1; // (its read of the offering's file isn't the taker's below)
      await I.__ctx.close();
    }
    ok(g.keyReads.length === 1 && g.keyReads[0] === 'GET /drive/v3/files/' + f2.id + '?alt=media', 'so far one read, of the offering\'s own file, with the key: ' + g.keyReads.join(', '));
    // Import now: recordings held back at first, so what shows before they arrive can be seen
    g.keyHoldParent = top.appProperties.au;
    const libBefore = await C.evaluate(()=> window.__dbg.getRoot().library.length);
    await C.evaluate(()=> window.__offerTake.setRail('another-library')); // as if another library's header were the open one on Playing
    await C.evaluate(()=> document.querySelector('.modal [data-act="offerUseHere"]').click());
    await waitFor(C, ()=> window.__dbg.getRoot().tree.some(n=> n.name === 'Received'), 15000);
    await sleep(600);
    let tr = await tree(C);
    ok(/f:Received\n  f:Retreat\n    p:One\[2\]\n    p:Two\[2\]/.test(tr), 'it lands in a Received folder, by its own name, with its playlists as they were:\n' + tr);
    ok(/“Retreat” is in “Received”\. Recordings still to arrive: 2\./.test(await toast(C)), 'and says so: ' + await toast(C));
    const shown = await C.evaluate(()=>{ const r = window.__dbg.getRoot(); let first = null; (function w(a){ (a||[]).slice().sort((x, y)=> x.order - y.order).forEach(n=>{ if(n.kind === 'playlist' && !first) first = n; if(n.children) w(n.children); }); })(r.tree.filter(n=> n.name === 'Received')); return {rail: window.__offerTake.rail(), lib: window.__offerTake.libId(), viewed: window.__offerTake.viewed(), first: first && first.id, firstName: first && first.name, session: r.session && r.session.viewedPlaylistId, title: document.getElementById('playerTitle')?.textContent || ''}; });
    ok(shown.rail === shown.lib && shown.viewed === shown.first && shown.session === shown.first && shown.firstName === 'One', 'on Playing, the header of the library it went into is the open one, and its first playlist is the one shown (2.11.039): ' + JSON.stringify([shown.firstName, shown.rail === shown.lib]));
    await waitFor(C, ()=> /Receiving an offering's recordings/.test(window.__ad.bar()), 8000);
    const bar = await C.evaluate(()=> window.__ad.bar());
    ok(/Receiving an offering's recordings: 1 of 2: /.test(bar), 'the status bar counts recordings, as the toast did, not files (2.11.039): ' + bar);
    const libC = await C.evaluate(()=> window.__dbg.getRoot().library.map(t=> ({id: t.id, name: t.name, peaks: (t.peaks || []).length, from: t.audioFrom, size: t.fileSize})));
    const newC = libC.filter(t=> d2.tracks.some(x=> x.id === t.id));
    ok(libC.length === libBefore + 2 && newC.length === 2 && newC.every(t=> t.peaks > 10 && !t.from), 'its two tracks are in the library at once, under their own IDs, with their waveforms: ' + JSON.stringify(newC.map(t=> [t.name, t.peaks])));
    ok(await C.evaluate(()=>{ const r = window.__dbg.getRoot(); let ids = []; (function w(a){ (a||[]).forEach(n=>{ ids.push(n.id); (n.items||[]).forEach(i=> ids.push(i.id)); if(n.children) w(n.children); }); })(r.tree.filter(n=> n.name === 'Received')); return ids; }).then(ids=> !ids.includes(retreat.id) && !ids.includes(one.id)), 'the playlists are the taker\'s own, with IDs of their own');
    let pend = await C.evaluate(()=> window.__offerTake.pending());
    ok(Object.keys(pend.audio).length === 2 && newC.every(t=> pend.from[t.id] === 'g.' + f2.id), 'their recordings are on the list of what\'s still to come from the offering');
    // shown as on their way
    const plOneC = await C.evaluate(()=>{ let hit = null; (function w(a){ (a||[]).forEach(n=>{ if(n.kind === 'playlist' && n.name === 'One') hit = n; if(n.children) w(n.children); }); })(window.__dbg.getRoot().tree); return {id: hit.id, item: hit.items.find(i=> i.kind === 'track').id, ref: hit.items.find(i=> i.kind === 'track').refId}; });
    await C.evaluate((id)=>{ window.__dbg.setMode('editing'); window.__edLib.setEditing(id); }, plOneC.id); await sleep(500);
    const noteC = await C.evaluate(()=> [...document.querySelectorAll('.not-here-note')].map(e=> e.textContent).join(' | '));
    ok(/on its way from an offering/.test(noteC), 'until one arrives its row says where it comes from: ' + noteC);
    await C.screenshot({path: 'shots/offering-received.png'});
    // a pressed track is fetched first, and plays
    g.keyHoldParent = null; g.keyHoldRelease();
    await C.evaluate(()=> window.__dbg.setMode('playing')); await sleep(300);
    await C.evaluate((id)=> window.__play(id), plOneC.item);
    await waitFor(C, (id)=> !window.__offerTake.missing(id), 15000, plOneC.ref);
    await waitFor(C, ()=>{ const a = document.querySelector('audio'); return window.__edLib && a && !a.paused; }, 8000);
    ok(await C.evaluate((id)=> !window.__offerTake.missing(id), plOneC.ref), 'a pressed track is fetched from the offering');
    await waitFor(C, ()=>{ const x = window.__offerTake.pending(); return !Object.keys(x.audio).length && !Object.keys(x.art).length && !window.__offerTake.downloading(); }, 30000);
    let st = await stored(C);
    ok(newC.every(t=> st[t.id] === t.size && t.size > 0), 'the rest follow in the background: every recording is here, whole (' + newC.map(t=> st[t.id]).join(', ') + ' bytes)');
    ok(await pendingN(C) === 0, 'and nothing is left on the list');
    const audioReads = g.keyReads.filter(r=> d2.files.audio && Object.values(d2.files.audio).some(v=> r.includes(v[0])));
    ok(audioReads.length >= 2, 'all read with the key, nobody signed in (' + g.keyReads.length + ' reads with the key)');
    const logC = await C.evaluate(()=> window.__bglog().join('\n'));
    ok(/an offering was brought in: 2 playlists, 2 tracks to fetch/.test(logC) && /received 2 files of an offering|received 1 files of an offering/.test(logC), 'the background log says what came');
    ok(!logC.includes(f2.id), 'and never names the offering\'s file, which is its link');
    // ---- again, pasted into Import / Export → Open an offering: nothing fetched twice
    const readsBefore = g.keyReads.length;
    await C.evaluate(()=> document.getElementById('btnImportExport').click()); await sleep(300);
    m = await modal(C);
    ok(/Open an offering/.test(m) && /Paste a link someone gave you/.test(m), 'Import / Export has "Open an offering"');
    await C.evaluate(()=> document.getElementById('ieOffering').click()); await sleep(300);
    await C.evaluate(()=>{ document.getElementById('offerPaste').value = 'not a link'; document.getElementById('offerPasteGo').click(); }); await sleep(200);
    ok(/That isn't an offering's link/.test(await modal(C)), 'something that isn\'t a link is refused in words');
    // 2.12.007: the whole message the giver copied, not only its link (a field that keeps its lines)
    const found = await C.evaluate((l, msg, l1)=>{ const f = window.__offer.findLink, tok = l.split('#')[1]; return {
      msg: f(msg.replace(l1, l)) === tok, plain: f('  ' + l + ' ') === tok, bare: f(tok) === tok,
      wrapped: f('Here it is: <' + l + '>. Enjoy!') === tok, said: f('the link (' + l + '), from kr37') === tok,
      app: f('or open player37://offering/' + tok + ' in the app') === tok, twoFirst: f(l + '\nand ' + l.replace(tok, 'g.another12345')) === tok,
      words: f('see e.g.something here, or i.e.abcdefgh') === null, none: f('not a link') === null,
      tag: document.getElementById('offerPaste').tagName}; }, link2, msg, link1);
    ok(Object.entries(found).every(([k, v])=> k === 'tag' ? v === 'TEXTAREA' : v), 'Open an offering finds the link in a whole message, in brackets, after words, the app\'s address, the first of two; a word in the message isn\'t taken for one; the field keeps lines: ' + JSON.stringify(found));
    await C.evaluate((l, msg, l1)=>{ document.getElementById('offerPaste').value = msg.replace(l1, l); document.getElementById('offerPasteGo').click(); }, link2, msg, link1);
    m = await waitModal(C, /Import now/, 15000);
    ok(/Retreat/.test(m) && /Tracks there now: \d+/.test(m), 'the whole message pasted shows the same card');
    // while something plays, with another library's header open: the header opens, the list being followed stays
    const viewedWas = await C.evaluate(()=>{ window.__offerTake.setRail('another-library'); window.__board.bridge(true); return window.__offerTake.viewed(); });
    await C.evaluate(()=> document.querySelector('.modal [data-act="offerUseHere"]').click());
    await waitFor(C, ()=> /Retreat \(2\)/.test(JSON.stringify(window.__dbg.getRoot().tree)), 15000); await sleep(500);
    const whilePlaying = await C.evaluate(()=>{ const r = {rail: window.__offerTake.rail() === window.__offerTake.libId(), viewed: window.__offerTake.viewed()}; window.__board.bridge(false); return r; });
    ok(whilePlaying.rail && whilePlaying.viewed === viewedWas, 'taken while something plays: its library\'s header opens on the rail, and the playlist in view stays (2.11.039)');
    tr = await tree(C);
    ok(/f:Retreat \(2\)\n    p:One\[2\]\n    p:Two\[2\]/.test(tr) && /Its recordings were here already/.test(await toast(C)), 'taken a second time: a second folder, and its recordings were here already:\n' + tr);
    ok(g.keyReads.length === readsBefore + 1 && await pendingN(C) === 0, 'only the offering\'s own file was read again: tracks here by their IDs aren\'t fetched');
    // ---- Google not answering: nothing final is said
    g.keyDown = true;
    await C.evaluate((tk)=> window.__offerTake.open(tk), 'g.' + f1.id);
    m = await waitModal(C, /couldn't be read just now/, 15000);
    ok(/couldn't be read just now/.test(m) && /says nothing about the offering itself/.test(m) && /Try again/.test(m) && !/ended|no longer there/.test(m), 'Google failing: it couldn\'t be read just now, which says nothing about the offering: ' + m.replace(/\n/g, ' | ').slice(0, 200));
    g.keyDown = false;
    // ---- an answer the page isn't allowed to read (2.11.040): the card says the same, and the log says what did answer
    g.keyUnreadable = true; g.keyUnread = 0;
    await C.evaluate(()=> document.querySelector('.modal [data-act="offerTryAgain"]').click());
    await waitFor(C, ()=> /asked again to see why/.test(window.__bglog().join('\n')), 15000);
    m = await modal(C);
    const whyLine = await C.evaluate(()=> window.__bglog().filter(l=> /asked again to see why/.test(l)).pop());
    ok(/isn't letting this network download the offering just now/.test(m) && /Try again in a while, or from another network/.test(m) && /Try again/.test(m) && !/check the connection/.test(m), 'an answer the page may not read while the details read: the card says Google is holding back this network\'s downloads, not "check the connection" (2.11.043): ' + m.replace(/\n/g, ' | ').slice(0, 260));
    ok(/its details with the key: HTTP 200; its contents, without reading the answer: something answered that a page isn't allowed to read \(opaque\); the connection: online/.test(whyLine) && g.keyUnread === 3, 'and the log says what did answer: the details read, the contents answered unreadably: ' + whyLine);
    ok(!whyLine.includes(f1.id), 'the file\'s ID, which is its link, is not in the log');
    g.keyUnreadable = false;
    await C.evaluate(()=> document.querySelector('.modal [data-act="offerTryAgain"]').click());
    m = await waitModal(C, /Import now/, 15000);
    ok(/One/.test(m) && /Playlists: 1\. Tracks: 1\./.test(m), 'Try again, with Google back, shows the card');
    await clickText(C, '.modal button', '^Close$'); await sleep(300);
    // a link to nothing
    await C.evaluate(()=> window.__offerTake.open('g.nosuchfile123'));
    m = await waitModal(C, /no longer there/, 15000);
    ok(/This offering is no longer there/.test(m), 'a link whose file isn\'t there: no longer there');
    await clickText(C, '.modal button', '^Close$'); await sleep(300);
    // ---- with 37 Player already open in a tab, the link's tab stands aside and passes it on
    const C2 = await taker(b, 'C2', link1, {ctx: C.__ctx});
    await waitFor(C2, ()=> /waiting for you in the other tab/.test(document.getElementById('owOffer')?.textContent || ''), 10000);
    const asideText = await C2.evaluate(()=> document.getElementById('oneWindowPage')?.innerText || '');
    ok(/PujaPlayer is open in another tab or window/.test(asideText) && /This link's offering is waiting for you in the other tab or window/.test(asideText), 'a second tab opened by a link stands aside, and says its offering is in the other tab: ' + asideText.replace(/\n/g, ' | ').slice(0, 220));
    m = await waitModal(C, /Import now/, 10000);
    ok(/An offering/.test(m) && /One/.test(m) && /Playlists: 1\. Tracks: 1\./.test(m), 'the tab that has the library shows that offering\'s card');
    await C2.screenshot({path: 'shots/offering-aside.png'});
    ok(await C2.evaluate(()=> window.__offerTake.startToken()) === 'g.' + f1.id, 'the standing tab still holds the link, in case 37 Player opens there instead');
    await clickText(C, '.modal button', '^Close$'); await sleep(500);
    ok(await C2.evaluate(()=> window.__offerTake.startToken()) === null, 'once the card is answered in the other tab, it won\'t show again in this one');
    await C2.close();
    // ---- where it can't be read yet (the apps): it says so, and offers the browser
    const P = await taker(b, 'P', SITE2 + '/37-player.html', {noTake: true});
    await P.evaluate(()=> document.getElementById('btnImportExport').click()); await sleep(300);
    await P.evaluate(()=> document.getElementById('ieOffering').click()); await sleep(300);
    const readsApp = g.keyReads.length;
    await P.evaluate((l)=>{ document.getElementById('offerPaste').value = l; document.getElementById('offerPasteGo').click(); }, link2);
    m = await waitModal(P, /can't be opened here yet/, 8000);
    const browserLink = await P.evaluate(()=>{ const a = document.querySelector('.modal a[data-act="offerOpenInBrowser"]'); return a ? {href: a.href, target: a.target, text: a.textContent, line: getComputedStyle(a).textDecorationLine} : null; });
    ok(browserLink && browserLink.line === 'none', '"Open in the browser" looks like the other buttons, with no underline (2.11.039)');
    ok(/An offering can't be opened here yet/.test(m) && browserLink && browserLink.href === link2 && browserLink.target === '_blank' && /Open in the browser/.test(browserLink.text) && /Copy the link/.test(m), 'where the key can\'t be used (the apps): it says it can\'t yet, and offers the browser and the link');
    ok(g.keyReads.length === readsApp, 'and reads nothing');
    await P.close();
    // ---- in the apps whose shell reads offerings (2.12.000, shell 2.12.0): the same card, read by the shell with a key of its own; a recording's pieces go straight onto its file
    {
      const ctx = await b.createBrowserContext();
      const Q = await ctx.newPage(); await Q.setViewport({width: 1300, height: 900});
      await Q.evaluateOnNewDocument((d, l, shell)=>{
        window.__noAutoConverter = true; window.__p37DriveApi = d; window.__p37OfferingBase = l; window.__pressWaitMs = 6000;
        window.__p37DriveKey = 'the-website-key-is-no-use-here'; // the page's own key: Google (the fake one too) refuses it; only the shell's reads
        window.__fakeShellNoPlace = true; window.__fakeShellAppendAt = true; window.__fakeShellOffering = sessionStorage.getItem('__noOfferingShell') ? null : {api: d, key: 'test-key'};
        window.__fakeShellLinks = true; // it hands over links that opened the app (shell 2.12.1)
        window.__pieceBytes = 20000;
        (0, eval)(shell);
      }, DRIVE, LINK_BASE, fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8'));
      Q.on('pageerror', e=> console.log('Q PAGE ERROR:', e.message));
      Q.on('dialog', d=>{ console.log('Q ALERT:', d.message()); d.dismiss(); });
      await Q.goto(SITE2 + '/37-player.html', {waitUntil: 'domcontentloaded'});
      await waitModal(Q, /Where should your libraries live/, 15000);
      await clickText(Q, '.modal button', '^Use this place$'); await sleep(1500);
      await settle(Q); await sleep(1200);
      g.keyReads.length = 0;
      await Q.evaluate(()=> document.getElementById('btnImportExport').click()); await sleep(300);
      await Q.evaluate(()=> document.getElementById('ieOffering').click()); await sleep(300);
      await Q.evaluate((l)=>{ document.getElementById('offerPaste').value = l; document.getElementById('offerPasteGo').click(); }, link2);
      m = await waitModal(Q, /Import now|can't be opened here yet/, 15000);
      ok(/Retreat/.test(m) && /From the library “IKRC”\./.test(m) && /Playlists: 2\. Tracks: 2\./.test(m) && /Please buy your own copy/.test(m) && !/can't be opened here yet/.test(m), 'in an app whose shell reads offerings, a pasted link shows the card: ' + m.replace(/\n/g, ' | ').slice(0, 200));
      const appLine = await Q.evaluate(()=> document.querySelector('.modal [data-act="offerUseHere"]')?.nextElementSibling.textContent);
      ok(await Q.evaluate(()=> !document.querySelector('.modal a[data-act="offerOpenInApp"]')), 'the app\'s own card doesn\'t offer "Open in the PujaPlayer app"');
      ok(/copied into the library open here: “[^”]+”\. Tracks there now: \d+\./.test(appLine) && !/browser/.test(appLine), 'and says which library it goes into, not "this browser\'s": ' + appLine);
      let qr = await Q.evaluate(()=> window.__fakeOfferingReads);
      ok(qr.length === 1 && qr[0].file === f2.id && !qr[0].path && g.keyReads.length === 1, 'read by the shell alone, once, with its own key (the page\'s key would have been refused): ' + JSON.stringify(qr.map(r=> r.status)));
      // Google's hold, which the shell sees for itself: the card says so, with nothing asked around
      await clickText(Q, '.modal button', '^Close$'); await sleep(300);
      await Q.evaluate((tk)=>{ window.__fakeOfferingHeld = true; window.__offerTake.open(tk); }, 'g.' + f2.id);
      m = await waitModal(Q, /isn't letting this network download|couldn't be read/, 15000);
      qr = await Q.evaluate(()=> window.__fakeOfferingReads);
      ok(/isn't letting this network download the offering just now/.test(m) && /Try again/.test(m) && qr.length === 2, 'Google holding back downloads, as the shell sees it: the card says so (as 2.11.043 does in a browser), with one read and no asking around: ' + m.replace(/\n/g, ' | ').slice(0, 160));
      await Q.evaluate(()=>{ window.__fakeOfferingHeld = false; document.querySelector('.modal [data-act="offerTryAgain"]').click(); });
      await waitModal(Q, /Import now/, 15000);
      await Q.evaluate(()=>{ window.__fakeOfferingReads.length = 0; window.__fakeShellWriteBytes = 0; });
      await Q.evaluate(()=> document.querySelector('.modal [data-act="offerUseHere"]').click());
      await waitFor(Q, ()=> window.__dbg.getRoot().tree.some(n=> n.name === 'Received'), 15000);
      await waitFor(Q, ()=>{ const x = window.__offerTake.pending(); return x && !Object.keys(x.audio).length && !Object.keys(x.art).length && !window.__offerTake.downloading(); }, 40000);
      const qLib = await Q.evaluate(()=> window.__dbg.getRoot().library.map(t=> ({id: t.id, size: t.fileSize, peaks: (t.peaks || []).length})));
      const qNew = qLib.filter(t=> d2.tracks.some(x=> x.id === t.id)), qSt = await stored(Q);
      ok(qNew.length === 2 && qNew.every(t=> t.peaks > 10 && qSt[t.id] === t.size && t.size > 0), 'Import now: its tracks with their waveforms, and every recording here, whole (' + qNew.map(t=> qSt[t.id]).join(', ') + ' bytes)');
      qr = await Q.evaluate(()=> window.__fakeOfferingReads);
      const sizes = Object.values(d2.files.audio).map(v=> v[1]), disk = qr.filter(r=> r.path);
      const perFile = {}; disk.forEach(r=>{ (perFile[r.file] = perFile[r.file] || []).push(r); });
      const inOrder = Object.values(perFile).every(rs=> rs.every((r, i)=> r.start === r.at && (i === 0 ? r.at === 0 : r.at === rs[i - 1].at + rs[i - 1].bytes) && r.end - r.start === 20000));
      ok(disk.length > 2 && disk.every(r=> /receiving\/.+\.part$/.test(r.path)) && inOrder && sizes.every(sz=> Object.values(perFile).some(rs=> rs.reduce((n, r)=> n + r.bytes, 0) === sz)), 'each recording came in pieces put straight onto its file by the shell, each piece saying the file\'s size before it (' + disk.length + ' pieces for ' + sizes.join(' and ') + ' bytes)');
      const written = await Q.evaluate(()=> window.__fakeShellWriteBytes || 0);
      ok(written < Math.min(...sizes), 'and no recording\'s bytes were written by the page (' + written + ' bytes written by the page meanwhile, the library\'s own small files)');
      const logQ = await Q.evaluate(()=> window.__bglog().join('\n'));
      ok(/an offering was brought in: 2 playlists, 2 tracks to fetch/.test(logQ) && /received \d files of an offering/.test(logQ) && !logQ.includes(f2.id), 'the background log says what came, without the offering\'s file');
      // ---- a link opens the app (2.12.001): handed over by the shell while it runs
      const tk2 = 'g.' + f2.id;
      await Q.evaluate((u)=> window.__fakeLink(u), 'player37://offering/' + tk2);
      m = await waitModal(Q, /Import now/, 15000);
      ok(/Retreat/.test(m) && /importing it only copies its playlists again|Tracks there now/.test(m), 'the app\'s own address, handed to the running app: the offering\'s card shows');
      ok(await Q.evaluate(()=> sessionStorage.getItem('37player.offeringLink')) === tk2, 'and the link is kept until the card is answered');
      await Q.evaluate((u)=> window.__fakeLink(u), 'player37://offering/' + tk2); await sleep(600);
      ok(await Q.evaluate(()=> document.querySelectorAll('#offerCardBody').length) === 1, 'the same link again while its card shows: still one card');
      await clickText(Q, '.modal button', '^Close$'); await sleep(300);
      ok(await Q.evaluate(()=> sessionStorage.getItem('37player.offeringLink')) === null, 'closed: the link is forgotten');
      await Q.evaluate((u)=> window.__fakeLink(u), 'https://37player.com/offering#' + tk2);
      m = await waitModal(Q, /Import now/, 15000);
      ok(/Retreat/.test(m), 'the offering\'s ordinary link, as a phone or tablet hands it to the app: the same card');
      await clickText(Q, '.modal button', '^Close$'); await sleep(300);
      await Q.evaluate(()=> window.__fakeLink('player37://something/else')); await sleep(600);
      ok(!(await modal(Q)) && /opened by a link that isn't an offering's/.test(await Q.evaluate(()=> window.__bglog().join('\n'))), 'a link that isn\'t an offering\'s: nothing shown, and the log says so');
      // started by a link: the card comes once the library is open
      await Q.evaluate((u)=> sessionStorage.setItem('__fakeLinkAtStart', u), 'player37://offering/' + tk2);
      await Q.reload({waitUntil: 'domcontentloaded'});
      m = await waitModal(Q, /Import now/, 20000);
      ok(/Retreat/.test(m) && await Q.evaluate(()=> document.querySelectorAll('#offerCardBody').length) === 1 && /the app was opened by an offering's link/.test(await Q.evaluate(()=> window.__bglog().join('\n'))), 'the app started by the link: one card, after the start, and the log says how it came');
      await clickText(Q, '.modal button', '^Close$'); await sleep(300);
      // a shell without the key (or one before 2.12.0): the browser is offered, as before
      await Q.evaluate(()=> sessionStorage.setItem('__noOfferingShell', '1'));
      await Q.reload({waitUntil: 'domcontentloaded'}); await sleep(2500);
      await Q.evaluate((tk)=> window.__offerTake.open(tk), 'g.' + f2.id);
      m = await waitModal(Q, /can't be opened here yet|Import now/, 10000);
      ok(/An offering can't be opened here yet/.test(m) && /Open in the browser/.test(m), 'a shell that can\'t read offerings: the card says it can\'t yet, and offers the browser');
      await Q.close();
    }
    // ---- the very same file, here under another ID: used, not fetched
    const S = await taker(b, 'S', SITE2 + '/37-player.html'); await settle(S);
    await S.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
    await S.evaluate((files)=>{ const list = files.map(([rel,b64])=>{ const f = new File([Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], rel.split('/').pop()); Object.defineProperty(f,'webkitRelativePath',{value: rel}); return f; }); window.__dbg.bulkImportFolder(list); }, files);
    await sleep(2500); await S.evaluate(()=>{ const b=[...document.querySelectorAll('.modal .btn.primary')].pop(); b && b.click(); }); await sleep(4000);
    await S.evaluate(()=> document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(b=>b.click())); await sleep(500);
    const ownIds = await S.evaluate(()=> window.__dbg.getRoot().library.map(t=> t.id));
    await S.evaluate(async()=>{ const r = window.__dbg.getRoot(), second = r.library.find(t=> /loud/.test(t.filename || t.name)) || r.library[1]; r.library.forEach(t=>{ t.album = t === second ? 'Second Album' : 'First Album'; }); await window.__dbg.saveState(); }); // as A's say (2.12.002)
    const sameBytes = await S.evaluate(async(sizes)=>{ let n = 0; for(const t of window.__dbg.getRoot().library){ const r = await window.__offerTake.get('audio', t.id); if(r && r.blob && sizes.includes(r.blob.size)) n++; } return n; }, Object.values(d2.files.audio).map(v=> v[1]));
    console.log('S: its own import has', ownIds.length, 'tracks,', sameBytes, 'the size of the offering\'s files');
    g.keyReads.length = 0;
    await S.evaluate((tk)=> window.__offerTake.open(tk), 'g.' + f2.id);
    await waitModal(S, /Import now/, 15000);
    await S.evaluate(()=> document.querySelector('.modal [data-act="offerUseHere"]').click());
    await waitFor(S, ()=> window.__dbg.getRoot().tree.some(n=> n.name === 'Received'), 15000); await sleep(800);
    const sLib = await S.evaluate(()=> window.__dbg.getRoot().library.map(t=> t.id));
    const sRefs = await S.evaluate(()=>{ const out = []; (function w(a){ (a||[]).forEach(n=>{ (n.items||[]).forEach(i=>{ if(i.refId) out.push(i.refId); }); if(n.children) w(n.children); }); })(window.__dbg.getRoot().tree.filter(n=> n.name === 'Received')); return out; });
    console.log('S:', JSON.stringify({sLib: sLib.length, own: ownIds.length, sRefs, pend: await pendingN(S)}), (await S.evaluate(()=> window.__bglog().join('\n'))).split('\n').filter(l=> /offering/.test(l)).join(' || '));
    if(sameBytes === 2){
      ok(sLib.length === ownIds.length && sRefs.length === 3 && sRefs.every(id=> ownIds.includes(id)) && await pendingN(S) === 0, 'the same recordings, here already under other IDs: the received playlists use them, and no track is added');
      ok(/Its recordings were here already/.test(await toast(S)), 'and it says they were here already');
      const logS = await S.evaluate(()=> window.__bglog().join('\n'));
      ok(/2 here as the very same file/.test(logS), 'the log: 2 here as the very same file');
    } else console.log('S: this import stores other bytes than A\'s, so the same-file check has nothing to compare (skipped)');
    await S.close();
    // ---- Google holding back this network's downloads, met by the recordings' pass: it stops, and the rows say why (2.11.043)
    const F = await taker(b, 'F', SITE2 + '/37-player.html'); await settle(F);
    await F.evaluate((tk)=> window.__offerTake.open(tk), 'g.' + f2.id);
    await waitModal(F, /Import now/, 15000);
    g.keyUnreadableParent = top.appProperties.au; g.keyUnreadableNext = 1;
    await F.evaluate(()=> document.querySelector('.modal [data-act="offerUseHere"]').click());
    await waitFor(F, ()=> /Received/.test(JSON.stringify(window.__dbg.getRoot().tree)) && !window.__offerTake.downloading() && /asked again to see why/.test(window.__bglog().join('\n')), 30000);
    let fLog = await F.evaluate(()=> window.__bglog().join('\n')), fPend = await F.evaluate(()=> window.__offerTake.pending());
    const heldNote = await F.evaluate(()=>{ const id = Object.keys(window.__offerTake.pending().audio)[0]; return window.__offerTake.note(id); });
    // (The failure's own words are the engine's: Chrome's "Failed to fetch", WebKit's "Load failed", Firefox's "NetworkError when attempting to fetch resource.")
    ok(/didn't come: TypeError: (Failed to fetch|Load failed|NetworkError[^(]*?) \(Google is holding back downloads from this network\); stopped, and tried again later/.test(fLog) && !/received \d+ files of an offering/.test(fLog) && Object.keys(fPend.audio).length === 2, 'Google holding back: the pass stops at once, both still to come: ' + (fLog.match(/an offering's recordings: [^\n]*/) || [''])[0]);
    ok(/Google is holding back downloads from this network for a while/.test(heldNote), 'and their rows say why: ' + heldNote);
    ok(/asked again to see why: its details with the key: HTTP 200/.test(fLog), 'and the log says what answered');
    // ---- one that fails some other way (a readable error) is passed by, and the pass goes on (2.11.041)
    g.keyDownParent = top.appProperties.au; g.keyDownNext = 1;
    await F.evaluate(()=> window.__offerTake.down());
    await waitFor(F, ()=> !window.__offerTake.downloading() && /the next one, and this one again later/.test(window.__bglog().join('\n')), 20000);
    fLog = await F.evaluate(()=> window.__bglog().join('\n')); fPend = await F.evaluate(()=> window.__offerTake.pending());
    const backNote = await F.evaluate(()=>{ const id = Object.keys(window.__offerTake.pending().audio)[0]; return id ? window.__offerTake.note(id) : ''; });
    ok(/didn't come: download 503; the next one, and this one again later/.test(fLog) && /received 1 files of an offering, 1 still to come/.test(fLog) && Object.keys(fPend.audio).length === 1, 'one that fails another way is passed by: the other came, that one is still to come: ' + (fLog.match(/an offering's recordings: [^\n]*503[^\n]*/) || [''])[0]);
    ok(/on its way from an offering/.test(backNote), 'once one came, the rows no longer speak of Google holding back: ' + backNote);
    await F.evaluate(()=> window.__offerTake.down());
    await waitFor(F, ()=> !Object.keys(window.__offerTake.pending().audio).length && !window.__offerTake.downloading(), 20000);
    ok(true, 'the next pass brings it');
    await F.close();
    // ---- into a shared library (the droplet's kind): the tracks are this device's to send on, and reach its other device
    const D = await taker(b, 'D', SITE2 + '/37-player.html'); await settle(D);
    await D.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
    await D.evaluate((c, u)=> window.__dbg3.join(u, c, 'Desk'), process.argv[2] || '', SYNC).catch(e=> console.log('D join:', e.message)); await sleep(800);
    await D.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
    const joinedD = await D.evaluate(()=> !!window.__dbg.getRoot().settings.sharedLibrary);
    if(joinedD){
      await waitIdle(D);
      const E = await taker(b, 'E', SITE2 + '/37-player.html'); await settle(E);
      await E.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
      await E.evaluate((c, u)=> window.__dbg3.join(u, c, 'Hall'), process.argv[2] || '', SYNC).catch(e=> console.log('E join:', e.message)); await sleep(800);
      await E.evaluate(()=> window.__radio && window.__radio('^Use the shared library here'));
      await E.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
      await waitIdle(E);
      await D.evaluate((tk)=> window.__offerTake.open(tk), 'g.' + f1.id);
      await waitModal(D, /Import now/, 15000);
      g.keyHoldParent = top.appProperties.au; // its recording is slow to come: the shared library's rounds go by meanwhile
      await D.evaluate(()=> document.querySelector('.modal [data-act="offerUseHere"]').click());
      await waitFor(D, ()=> window.__dbg.getRoot().tree.some(n=> n.name === 'Received'), 15000);
      const dTrack = await D.evaluate(()=> window.__dbg.getRoot().library.map(t=> ({id: t.id, from: t.audioFrom, rev: t.audioRev}))[0]);
      ok(dTrack && dTrack.from === 'Desk', 'in a shared library the track is named as this device\'s to send on: ' + JSON.stringify(dTrack));
      // 2.11.041 (report 2026-12-21-044315-a1aed3): while it's still coming from the offering, the shared library's own rounds don't list it to fetch as well
      // (the other device changes something, so this one's next round takes changes in)
      await D.evaluate(()=> window.__dbg3.sync()); await sleep(1500);
      await E.evaluate(()=> window.__dbg3.sync()); await sleep(1500);
      await E.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree.push({id: 'f-extra', kind: 'folder', name: 'Extra', children: [], order: 50}); await window.__dbg.saveState(); });
      await E.evaluate(()=> window.__dbg3.sync()); await sleep(1500);
      for(let i = 0; i < 2; i++){ await D.evaluate(()=> window.__dbg3.sync()); await sleep(1500); }
      ok(/f:Extra/.test(await tree(D)), '(the other device\'s change came in meanwhile)');
      const spD = await D.evaluate(()=> window.__offerTake.sharedPending());
      ok(spD.audio[dTrack.id] === undefined && Object.keys((await D.evaluate(()=> window.__offerTake.pending())).audio).length === 1, 'still coming from the offering, it isn\'t on the shared library\'s own list to fetch as well: ' + JSON.stringify(spD.audio));
      g.keyHoldParent = null; g.keyHoldRelease();
      await waitFor(D, ()=>{ const x = window.__offerTake.pending(); return !Object.keys(x.audio).length && !window.__offerTake.downloading(); }, 30000);
      for(let i = 0; i < 3; i++){ await D.evaluate(()=> window.__dbg3.sync()); await waitIdle(D); }
      await waitIdle(E); await E.evaluate(()=> window.__dbg3.sync()); await waitIdle(E);
      const eTree = await tree(E), eSt = await stored(E);
      ok(/f:Received\n  p:One\[2\]/.test(eTree) && eSt[dTrack.id] === d1.files.audio[Object.keys(d1.files.audio)[0]][1], 'and the shared library\'s other device gets the playlist and its recording (' + eSt[dTrack.id] + ' bytes):\n' + eTree);
      const logD = await D.evaluate(()=> window.__bglog().join('\n'));
      const dAfter = await D.evaluate((id)=> window.__dbg.getRoot().library.filter(t=> t.id === id).map(t=> t.audioRev)[0], dTrack.id);
      ok(!/a copy that never came|still on their way/.test(logD) && dAfter === dTrack.rev, 'it is sent on as the revision it came as, once: nothing "waited for a copy that never came"');
      ok(!/can't be read on this device/.test(logD), 'with nothing said about a file that can\'t be read while it was still coming');
      await E.close();
    } else console.log('D: no shared library to join (run through run-all.sh for its join codes): the shared-library part is skipped');
    await D.close();
    // ---- a track that hasn't reached the shared library can't be offered yet
    const apartTrack = await A.evaluate((id)=>{ const r = window.__dbg.getRoot(); let pl = null; (function w(a){ (a||[]).forEach(n=>{ if(n.id === id) pl = n; if(n.children) w(n.children); }); })(r.tree); return pl.items[0].refId; }, apart.id);
    const apartAudio = inFolder(top.appProperties.au).find(f=> f.name.startsWith(apartTrack));
    const kept = Object.assign({}, apartAudio); g.files.delete(apartAudio.id);
    const before = inFolder(offDir.id).length;
    await openExport(A, apart.id, '^Playlist: Apart · '); await chooseOffer(A);
    await A.evaluate(()=> document.getElementById('exportGo').click());
    m = await waitModal(A, /Not all of it is in the shared library yet/, 15000);
    ok(/Not all of it is in the shared library yet/.test(m) && /One of its tracks hasn't reached the shared library yet/.test(m) && /try again when sending has finished/.test(m), 'a track Drive doesn\'t have yet: it says so: ' + m.replace(/\n/g, ' | ').slice(0, 200));
    ok(inFolder(offDir.id).length === before, 'and nothing is made');
    await clickText(A, '.modal button', '^OK$'); await sleep(300);
    g.files.set(kept.id, kept);
    // ---- interrupted part-way: shown as unfinished, to finish or remove
    g.shareFailAfter = 1;
    await openExport(A, apart.id, '^Playlist: Apart · '); await chooseOffer(A);
    await A.evaluate(()=> document.getElementById('exportGo').click());
    m = await waitModal(A, /The offering wasn't finished/, 20000);
    ok(/The offering wasn't finished/.test(m) && /finished or removed in Settings → Shared library → Offerings/.test(m), 'opening its files fails part-way: it says the offering wasn\'t finished, and where to settle it');
    await clickText(A, '.modal button', '^OK$'); await sleep(300);
    g.shareFailAfter = null;
    let f3 = inFolder(offDir.id).find(f=> f.id !== f1.id && f.id !== f2.id);
    ok(f3 && f3.appProperties.st === 'making' && !f3.anyone, 'its own file is there, marked as being made, and not open: its link doesn\'t work');
    await openShared(A);
    await waitFor(A, ()=> document.querySelectorAll('#shOfferings tr').length === 3, 8000);
    rs = await rows(A);
    let r3 = rs.find(r=> r.id === f3.id);
    ok(r3 && r3.state === 'making' && /Not finished/.test(r3.text) && r3.acts.join('|') === 'Finish|Remove', 'the list shows it unfinished, with Finish and Remove: ' + (r3 && r3.text));
    await A.evaluate((id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringFinish"]').click(), f3.id);
    m = await waitModal(A, /The offering is ready/, 20000);
    ok(/The offering is ready/.test(m) && /Apart/.test(m) && f3.appProperties.st === 'open' && f3.anyone, 'Finish opens the rest and gives its link');
    await clickText(A, '.modal button', '^Close$'); await sleep(300);
    // one left unfinished and removed: its files closed again, unless another offering lists them
    g.shareFailAfter = 1;
    const twoN = await node(A, 'Two');
    await openExport(A, twoN.id, '^Playlist: Two · '); await chooseOffer(A);
    await A.evaluate(()=> document.getElementById('exportGo').click());
    await waitModal(A, /The offering wasn't finished/, 20000);
    await clickText(A, '.modal button', '^OK$'); await sleep(300);
    g.shareFailAfter = null;
    const f4 = inFolder(offDir.id).find(f=> ![f1.id, f2.id, f3.id].includes(f.id));
    await openShared(A);
    await waitFor(A, ()=> document.querySelectorAll('#shOfferings tr').length === 4, 8000);
    const openBefore = sharedNow();
    await A.evaluate((id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringRemove"]').click(), f4.id);
    await waitFor(A, ()=> document.querySelectorAll('#shOfferings tr').length === 3 && !window.__offer.running(), 15000);
    ok(!g.files.has(f4.id) && JSON.stringify(sharedNow()) === JSON.stringify(openBefore), 'Remove deletes an unfinished one\'s file; the files the other offerings list stay open');
    // ---- Free up space keeps what an offering lists
    // "Two" and its track leave the library; a new track comes and goes too.
    const lp = d2.tracks.find(t=> !/loud/.test(t.filename || t.name)) || d2.tracks[0];
    await A.evaluate(async(apartId)=>{
      const r = window.__dbg.getRoot();
      r.tree = r.tree.filter(n=> n.id === apartId); // only Apart stays: Retreat, One and Two go
      const used = new Set(); r.tree.forEach(n=> (n.items || []).forEach(it=>{ if(it.refId) used.add(it.refId); }));
      r.library = r.library.filter(t=> used.has(t.id));
      await window.__dbg.saveState();
    }, apart.id);
    await A.evaluate(()=> window.__dbg3.sync()); await waitIdle(A);
    // a file nothing uses, beside them
    const stray = {id: 'stray1', name: 'gone.0', mimeType: 'application/octet-stream', parents: [top.appProperties.au], createdTime: new Date().toISOString(), modifiedTime: new Date().toISOString(), data: Buffer.alloc(5000, 1), trashed: false};
    g.files.set(stray.id, stray);
    g.ageAll(3 * 86400000);
    const plan = await A.evaluate(()=> window.__offer.tidyPlan(0).then(p=> p && {files: p.files.map(f=> f.name), versions: p.versions.length}));
    const lpName = Object.keys(d2.files.audio).find(n=> n.startsWith(lp.id));
    ok(plan && plan.files.includes('gone.0') && !plan.files.includes(lpName) && !plan.files.some(n=> Object.keys(d2.files.audio).includes(n) || Object.keys(d2.files.peaks).includes(n) || Object.keys(d2.files.artwork).includes(n)),
      'Free up space, current version only, with the offered playlists deleted from the library: an unused file goes, what the offerings list stays (' + (plan && plan.files.join(',')) + ')');
    await openShared(A);
    await waitFor(A, ()=> !!document.querySelector('#shDriveSpace button'), 8000);
    await A.evaluate(()=> document.querySelector('#shDriveSpace button').click()); await sleep(400);
    await A.evaluate(()=>{ const r = document.querySelector('input[name="tidyDays"][value="0"]'); r.checked = true; r.dispatchEvent(new Event('change')); });
    await waitFor(A, ()=> !document.getElementById('tidyGo').disabled, 15000);
    await A.evaluate(()=> document.getElementById('tidyGo').click());
    await waitFor(A, ()=> /freed space in the shared library/.test(window.__bglog().join('\n')), 20000);
    ok(!g.files.has('stray1') && Object.values(d2.files.audio).every(v=> g.files.has(v[0])) && Object.values(d2.files.peaks).every(v=> g.files.has(v[0])) && Object.values(d2.files.artwork).every(v=> g.files.has(v[0])), 'and after it runs, every file of the offerings is still in Drive');
    await A.evaluate(()=> window.__dbg3.sync()); await waitIdle(A);
    // ---- Turn off: asks once; closes the files no other offering lists; its own file stays, saying it ended
    await openShared(A);
    await waitFor(A, ()=> document.querySelectorAll('#shOfferings tr').length === 3, 8000);
    await A.evaluate((id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringTurnOff"]').click(), f2.id);
    m = await waitModal(A, /Turn off this offering\?/);
    ok(/Turn off this offering\?/.test(m) && /Retreat/.test(m) && /its link stops working for everyone who has it/.test(m) && /What people have already copied stays with them/.test(m), 'Turn off asks first: ' + m.replace(/\n/g, ' | ').slice(0, 200));
    await clickText(A, '.modal button', '^Cancel$'); await sleep(400);
    ok(f2.appProperties.st === 'open' && f2.anyone, 'Cancel leaves it as it is');
    await A.evaluate((id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringTurnOff"]').click(), f2.id);
    await waitModal(A, /Turn off this offering\?/);
    await clickText(A, '.modal button', '^Turn off$');
    await waitFor(A, ()=> [...document.querySelectorAll('#shOfferings tr')].some(tr=> tr.dataset.state === 'ended') && !window.__offer.running(), 15000);
    const d2after = JSON.parse(f2.data.toString());
    ok(f2.appProperties.st === 'ended' && f2.anyone, 'turned off: its own file stays open to the link, marked ended');
    ok(d2after.ended && Math.abs(d2after.ended - Date.now()) < 120000 && d2after.name === 'Retreat' && d2after.edition === 1 && !d2after.tracks && !d2after.tree && !d2after.files, 'and says only that it ended and when: ' + JSON.stringify(d2after).slice(0, 160));
    // One (f1) and Apart (f3) still list both recordings between them, so those stay open
    const stillWanted = new Set([f1.id, f2.id, f3.id, ...[d1, JSON.parse(f3.data.toString())].flatMap(d=> ['audio', 'peaks', 'artwork'].flatMap(k=> Object.values(d.files[k]).map(v=> v[0])))]);
    ok(JSON.stringify(sharedNow()) === JSON.stringify([...stillWanted].sort()), 'the files other offerings list stay open');
    rs = await rows(A);
    const rEnded = rs.find(r=> r.id === f2.id);
    ok(rEnded && rEnded.state === 'ended' && /Turned off/.test(rEnded.text) && !rEnded.acts.length, 'the list says it was turned off, with nothing more to press: ' + (rEnded && rEnded.text));
    // ---- an ended offering, at its link
    await C.evaluate((tk)=> window.__offerTake.open(tk), 'g.' + f2.id);
    m = await waitModal(C, /has ended/, 15000);
    ok(/The offering “Retreat” has ended: it was turned off on/.test(m) && /nothing to copy any more/.test(m) && !/Import now/.test(m), 'its link now says it has ended, and when, and offers nothing: ' + m.replace(/\n/g, ' | ').slice(0, 200));
    await clickText(C, '.modal button', '^Close$'); await sleep(300);
    // ---- an offering that ends while a taker's recordings are still to come
    const X = await taker(b, 'X', SITE2 + '/37-player.html'); await settle(X);
    g.keyHoldParent = top.appProperties.au;
    await X.evaluate((tk)=> window.__offerTake.open(tk), 'g.' + f1.id);
    await waitModal(X, /Import now/, 15000);
    await X.evaluate(()=> document.querySelector('.modal [data-act="offerUseHere"]').click());
    await waitFor(X, ()=> window.__dbg.getRoot().tree.some(n=> n.name === 'Received'), 15000); await sleep(500);
    ok(await pendingN(X) >= 1, 'another taker has brought in "One", its recording still to come');
    // the last two: every file closes again
    for(const f of [f1, f3]){
      await A.evaluate((id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringTurnOff"]').click(), f.id);
      await waitModal(A, /Turn off this offering\?/);
      await clickText(A, '.modal button', '^Turn off$');
      await waitFor(A, (id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"]')?.dataset.state === 'ended' && !window.__offer.running(), 15000, f.id);
    }
    ok(JSON.stringify(sharedNow()) === JSON.stringify([f1.id, f2.id, f3.id].sort()), 'with every offering turned off, only their own three files are open; every recording is closed again');
    ok(/an offering was turned off/.test(await A.evaluate(()=> window.__bglog().join('\n'))), 'the background log says so');
    // the taker whose recording hadn't come: told it has ended, and what's here stays
    g.keyHoldParent = null; g.keyHoldRelease(); await sleep(1500);
    await X.evaluate(()=> window.__offerTake.down()); // (as housekeeping does, if the pass had given up waiting meanwhile)
    await waitFor(X, ()=>{ const x = window.__offerTake.pending(); return Object.values(x.ended).length > 0 && !window.__offerTake.downloading(); }, 30000);
    const xTrack = await X.evaluate(()=>{ const x = window.__offerTake.pending(); const id = Object.keys(x.ended)[0]; return {id, missing: window.__offerTake.missing(id), inLib: !!window.__dbg.getRoot().library.find(t=> t.id === id)}; });
    ok(xTrack.inLib && xTrack.missing && xTrack.missing.ended, 'the offering ended before the recording came: the track stays, marked as one that won\'t arrive');
    ok(/The offering “One” has ended\. What had arrived stays; the rest won't come\./.test(await toast(X)), 'and the taker is told: ' + await toast(X));
    const xPl = await X.evaluate(()=>{ let hit = null; (function w(a){ (a||[]).forEach(n=>{ if(n.kind === 'playlist' && n.name === 'One') hit = n; if(n.children) w(n.children); }); })(window.__dbg.getRoot().tree); return {id: hit.id, item: hit.items.find(i=> i.kind === 'track').id}; });
    await X.evaluate((id)=>{ window.__dbg.setMode('editing'); window.__edLib.setEditing(id); }, xPl.id); await sleep(500);
    ok(/its offering ended before it arrived/.test(await X.evaluate(()=> [...document.querySelectorAll('.not-here-note')].map(e=> e.textContent).join(' | '))), 'its row says its offering ended before it arrived');
    await X.evaluate(()=> window.__dbg.setMode('playing')); await sleep(300);
    await X.evaluate((id)=> window.__play(id), xPl.item);
    m = await waitModal(X, /never arrived/, 10000);
    ok(/never arrived: the offering it came from has ended/.test(m), 'pressed, it says why it can\'t play: ' + m.replace(/\n/g, ' | ').slice(0, 160));
    const logX = await X.evaluate(()=> window.__bglog().join('\n'));
    ok(/an offering has ended \(ended\)/.test(logX), 'the background log says the offering ended');
    await X.close();
    await A.screenshot({path: 'shots/offering-ended.png', fullPage: true});
    // ---- the library's folder shared by link in Drive (2.11.044): said before an offering is made, and when Turn off can't close its files
    top.anyone = true; // as a person does in Drive: Share, Anyone with the link
    await openExport(A, apart.id, '^Playlist: Apart · ');
    await chooseOffer(A);
    await A.evaluate(()=> document.getElementById('exportGo').click());
    m = await waitModal(A, /is shared with anyone who has its link/, 15000);
    ok(/The folder “37 Player – IKRC” in your Google Drive is shared with anyone who has its link/.test(m) && /set General access to Restricted/.test(m) && /couldn't be closed by Turn off while that stays so/.test(m) && /Offer anyway/.test(m), 'the library\'s folder open by link in Drive: said before an offering is made, with what to do: ' + m.replace(/\n/g, ' | ').slice(0, 200));
    await clickText(A, '.modal button', '^Offer anyway$');
    m = await waitModal(A, /The offering is ready/, 30000);
    await clickText(A, '.modal button', '^Close$'); await sleep(300);
    const f5 = inFolder(offDir.id).find(f=> ![f1.id, f2.id, f3.id].includes(f.id) && !f.trashed);
    await openShared(A);
    await waitFor(A, (id)=> !!document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringTurnOff"]'), 8000, f5.id);
    await A.evaluate((id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringTurnOff"]').click(), f5.id);
    await waitModal(A, /Turn off this offering\?/);
    await clickText(A, '.modal button', '^Turn off$');
    m = await waitModal(A, /its link now says that it has ended/, 15000);
    ok(/“Apart” is turned off: its link now says that it has ended\./.test(m) && /The folder “37 Player – IKRC” in your Google Drive is shared with anyone who has its link/.test(m) && /press the button on the offering's row again/.test(m) && !/authenticated user/.test(m), 'Turn off there: in words, not Google\'s, what is and isn\'t done and what to do: ' + m.replace(/\n/g, ' | ').slice(0, 220));
    await clickText(A, '.modal button', '^OK$'); await sleep(400);
    const r5 = (await rows(A)).find(r=> r.id === f5.id);
    ok(r5 && r5.state === 'ending' && r5.acts.includes('Finish') && !!JSON.parse(g.files.get(f5.id).data.toString()).ended, 'it stays turned off but unfinished: its link says ended, its row has Finish: ' + (r5 && r5.text));
    top.anyone = false; // the person restricts the folder in Drive
    await A.evaluate((id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringFinish"]').click(), f5.id);
    await waitFor(A, (id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"]')?.dataset.state === 'ended' && !window.__offer.running(), 15000, f5.id);
    // (2.12.003: the fake now does as Drive did on 21 Dec 2026: a file "opened" under a folder shared by link gets nothing of its own, so f5's own file closed with the folder.)
    ok(JSON.stringify(sharedNow()) === JSON.stringify([f1.id, f2.id, f3.id, f5.id].sort()), 'with the folder restricted, Finish closes its recordings: only the offerings\' own files are open, its own opened again so its link says ended (2.12.004)');
    // ---- 2.12.003 (reports 2026-12-21-142807-fd2fcb and 142834-0d85e9)
    await A.evaluate(()=>{ document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()); window.__offerFix.sureWaits([0, 50, 50]); }); await sleep(300);
    // Drive answers "done" for two files and opens nothing: looked at after opening, and opened again
    g.shareLies = 2; g.shares.length = 0;
    await openExport(A, apart.id, '^Playlist: Apart · '); await chooseOffer(A);
    await A.evaluate(()=> document.getElementById('exportGo').click());
    m = await waitModal(A, /The offering is ready/, 30000);
    const f6 = inFolder(offDir.id).find(f=> ![f1.id, f2.id, f3.id, f5.id].includes(f.id) && !f.trashed);
    const ids6 = (d=> ['audio', 'artwork', 'peaks'].flatMap(k=> Object.values(d.files[k] || {}).map(v=> v[0])))(JSON.parse(g.files.get(f6.id).data.toString()));
    ok(ids6.length >= 1 && ids6.every(id=> g.files.get(id).anyone) && g.files.get(f6.id).anyone && f6.appProperties.st === 'open', 'two files Drive said were opened and weren\'t: the offering is ready only with every file truly open (' + ids6.length + ' files)');
    ok(/an offering's files: 2 of \d+ weren't shared by link after opening; opened again/.test(await A.evaluate(()=> window.__bglog().join('\n'))), 'and the log says two were opened again');
    await clickText(A, '.modal button', '^Close$'); await sleep(300);
    // A file closed afterwards (a folder restricted in Drive): the row says so and opens it again
    g.files.get(ids6[0]).anyone = false; g.files.get(f6.id).anyone = false; // a recording, and the offering's own file (2.12.004)
    await openShared(A);
    ok(await waitFor(A, (id)=> !!document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringReopen"]'), 15000, f6.id), 'an open offering with a file no longer shared by link: its row gets "Open them again"');
    const r6 = (await rows(A)).find(r=> r.id === f6.id);
    ok(r6 && /2 of its files \(recordings, artwork, waveforms\) are no longer shared by link, so people who take it won't get them\./.test(r6.text) && r6.acts.includes('Open them again'), 'and says so: ' + (r6 && r6.text));
    await A.screenshot({path: 'shots/offering-reopen.png', fullPage: true});
    await A.evaluate((id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringReopen"]').click(), f6.id);
    await waitFor(A, (id)=> !window.__offer.running() && !document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringReopen"]'), 15000, f6.id);
    ok(g.files.get(ids6[0]).anyone && g.files.get(f6.id).anyone && /an offering's files were opened again: 2 of/.test(await A.evaluate(()=> window.__bglog().join('\n'))) && /all its files are shared by link again/.test(await toast(A)), 'pressed: the file is open again, the row no longer offers it, and it is said: ' + await toast(A));
    // Finish pressed three times runs once
    await A.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await sleep(300);
    g.shareFailAfter = 0;
    await openExport(A, apart.id, '^Playlist: Apart · '); await chooseOffer(A);
    await A.evaluate(()=> document.getElementById('exportGo').click());
    m = await waitModal(A, /is offered already/, 15000);
    ok(/“Apart” is offered already/.test(m) && /Its link gives edition 1, published/.test(m) && await A.evaluate(()=> window.__radioChecked()) === 'Publish edition 2', 'offered again from Export while it is open: asked whether to publish edition 2 under the same link (chosen to begin with) or make a new offering (2.12.006): ' + m.replace(/\n/g, ' | ').slice(0, 220));
    await A.evaluate(()=> window.__radio('^Make a new offering'));
    await waitModal(A, /The offering wasn't finished/, 20000);
    await clickText(A, '.modal button', '^OK$'); await sleep(300);
    g.shareFailAfter = null;
    const f7 = inFolder(offDir.id).find(f=> ![f1.id, f2.id, f3.id, f5.id, f6.id].includes(f.id) && !f.trashed);
    const logLen = await A.evaluate(()=> window.__bglog().length);
    await A.evaluate((id)=>{ window.__offerFix.finish(id); window.__offerFix.finish(id); window.__offerFix.finish(id); }, f7.id);
    await waitModal(A, /The offering is ready/, 30000); await sleep(1500);
    const fin = await A.evaluate((n)=> window.__bglog().slice(n).filter(l=> /an unfinished offering was finished/.test(l)).length, logLen);
    ok(fin === 1 && f7.appProperties.st === 'open', 'Finish asked for three times at once finishes it once (said ' + fin + ' time)');
    await clickText(A, '.modal button', '^Close$'); await sleep(300);
    ok(!(await modal(A)) || !/The offering is ready/.test(await modal(A)), 'and one "ready" dialog, not three');
    // The taker: a file not there while the offering is open is asked for again later, not given up
    const ids7 = (d=> Object.values(d.files.audio).map(v=> v[0]))(JSON.parse(g.files.get(f7.id).data.toString()));
    g.files.get(ids7[0]).anyone = false; // closed by mistake, the offering still open
    const Y = await taker(b, 'Y', SITE2 + '/37-player.html'); await settle(Y);
    await Y.evaluate(()=> window.__offerFix.missing(3600000, 7 * 86400000));
    await Y.evaluate((tk)=> window.__offerTake.open(tk), 'g.' + f7.id);
    await waitModal(Y, /Import now/, 15000);
    await Y.evaluate(()=> document.querySelector('.modal [data-act="offerUseHere"]').click());
    await waitFor(Y, ()=> window.__dbg.getRoot().tree.some(n=> n.name === 'Received'), 15000);
    await waitFor(Y, ()=> /isn't there now, though the offering is open/.test(window.__bglog().join('\n')) && !window.__offerTake.downloading(), 20000);
    let yp = await Y.evaluate(()=>{ const x = window.__offerTake.pending(); return {ended: Object.keys(x.ended).length, missing: Object.keys(x.missing || {}).length, audio: Object.keys(x.audio).length}; });
    ok(yp.ended === 0 && yp.missing === 1 && yp.audio === 1, 'a recording not there while its offering is open: not marked as never coming, kept to ask for again: ' + JSON.stringify(yp));
    const asks = g.keyReads.length;
    await Y.evaluate(()=> window.__offerTake.down()); await sleep(1500);
    ok(g.keyReads.length === asks, 'within the hour it isn\'t asked for again (nothing more toward Google\'s hold)');
    g.files.get(ids7[0]).anyone = true; // the giver mends it ("Open them again")
    await Y.evaluate(()=> window.__offerFix.missing(0, 7 * 86400000));
    await Y.evaluate(()=> window.__offerTake.down());
    await waitFor(Y, ()=>{ const x = window.__offerTake.pending(); return !Object.keys(x.audio).length && !window.__offerTake.downloading(); }, 20000);
    yp = await Y.evaluate(()=>{ const x = window.__offerTake.pending(); return {ended: Object.keys(x.ended).length, missing: Object.keys(x.missing || {}).length, audio: Object.keys(x.audio).length}; });
    ok(yp.audio === 0 && yp.missing === 0 && yp.ended === 0, 'once the offering is mended, the next asking brings it: ' + JSON.stringify(yp));
    await Y.close();
    // 2.12.004: given up on (as 2.12.001 did at once), then the offering mended and taken again: asked for again
    g.files.get(ids7[0]).anyone = false;
    const Z = await taker(b, 'Z', SITE2 + '/37-player.html'); await settle(Z);
    await Z.evaluate(()=> window.__offerFix.missing(0, 0)); // a week passed at once: taken as gone
    await Z.evaluate((tk)=> window.__offerTake.open(tk), 'g.' + f7.id);
    await waitModal(Z, /Import now/, 15000);
    await Z.evaluate(()=> document.querySelector('.modal [data-act="offerUseHere"]').click());
    await waitFor(Z, ()=> Object.keys(window.__offerTake.pending().ended).length > 0 && !window.__offerTake.downloading(), 20000);
    let zp = await Z.evaluate(()=> ({ended: Object.keys(window.__offerTake.pending().ended).length}));
    ok(zp.ended === 1, 'a file given up on: marked as not coming: ' + JSON.stringify(zp));
    g.files.get(ids7[0]).anyone = true;
    await Z.evaluate(()=> window.__offerFix.missing(3600000, 7 * 86400000));
    await Z.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await sleep(300);
    await Z.evaluate((tk)=> window.__offerTake.open(tk), 'g.' + f7.id);
    await waitModal(Z, /Import now/, 15000);
    await Z.evaluate(()=> document.querySelector('.modal [data-act="offerUseHere"]').click());
    await waitFor(Z, ()=>{ const x = window.__offerTake.pending(); return !Object.keys(x.audio).length && !window.__offerTake.downloading(); }, 20000);
    zp = await Z.evaluate(()=>{ const x = window.__offerTake.pending(); return {ended: Object.keys(x.ended).length, audio: Object.keys(x.audio).length, log: /1 that hadn't come asked for again/.test(window.__bglog().join('\n'))}; });
    ok(zp.ended === 0 && zp.audio === 0 && zp.log, 'taken again once mended: what hadn\'t come is asked for again, and comes: ' + JSON.stringify(zp));
    await Z.close();

    // ================= Editions and expiry (2.12.006; TODO.md #15, step 2, part a) =================
    const docOf = id=> JSON.parse(g.files.get(id).data.toString());
    const firstId = d1.tracks[0].id;
    const secondId = await A.evaluate(()=>{ let hit = null; (function w(a){ (a||[]).forEach(n=>{ if(n.id === 'pApart') hit = n.items.find(i=> i.kind === 'track').refId; if(n.children) w(n.children); }); })(window.__dbg.getRoot().tree); return hit; });
    const filesOfTrack = (d, id)=> ['audio', 'artwork', 'peaks'].flatMap(k=> Object.entries(d.files[k] || {}).filter(([n])=> n.startsWith(id + '.')).map(([, v])=> v[0]));
    await A.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
    // (Free up space's test left only Apart's track in the library: "One"'s comes back, its files still on Drive since offerings listed them)
    await A.evaluate(async(sid, t1)=>{ const r = window.__dbg.getRoot(); if(!r.library.some(t=> t.id === t1.id)) r.library.push(t1); r.tree.push({id: 'pDaily', kind: 'playlist', name: 'Daily', order: 9, items: [{id: 'dy1', kind: 'track', refId: sid, order: 0}]}); await window.__dbg.saveState(); }, secondId, d1.tracks[0]);
    // ---- Export: the expiry, "None" to begin with (kr37, 21 Dec 2026)
    await openExport(A, 'pDaily', '^Playlist: Daily · ');
    ok(await A.evaluate(()=> document.getElementById('exportOfferLasts').style.display === 'none'), 'Export: the expiry isn\'t shown until a link is chosen');
    await chooseOffer(A); await sleep(100);
    const lastsUi = await A.evaluate(()=> ({shown: document.getElementById('exportOfferLasts').style.display !== 'none', choices: [...document.querySelectorAll('input[name="offerLasts"]')].map(r=> r.closest('label').textContent.trim()), checked: document.querySelector('input[name="offerLasts"]:checked').value, text: document.getElementById('exportOfferLasts').innerText}));
    ok(lastsUi.shown && lastsUi.choices.join('|') === 'None|A week|A month|Three months|A year' && lastsUi.checked === 'none' && /Expiry/.test(lastsUi.text) && /With none, the link works until the offering is turned off/.test(lastsUi.text), 'chosen, its expiry: None (chosen to begin with), a week, a month, three months, a year: ' + lastsUi.choices.join(', '));
    await A.screenshot({path: 'shots/offering-expiry.png'});
    await A.evaluate(()=>{ const r = document.querySelector('input[name="offerLasts"][value="week"]'); r.checked = true; document.getElementById('exportGo').click(); });
    m = await waitModal(A, /The offering is ready/, 30000);
    const fD = inFolder(offDir.id).find(f=> !f.trashed && JSON.parse(f.data.toString()).name === 'Daily');
    let dD = docOf(fD.id);
    const linkD = await A.evaluate(()=> document.getElementById('offerLink').value);
    const week = await A.evaluate((at)=> window.__offer.expiresFrom('week', at), dD.published);
    ok(dD.expires === week && fD.appProperties.ex === String(dD.expires) && dD.edition === 1, 'a week: its file says when it expires, and so do its appProperties (' + new Date(dD.expires).toISOString().slice(0, 10) + ')');
    ok(/Expires /.test(m), 'the link\'s dialog says when it expires: ' + m.replace(/\n/g, ' | ').slice(0, 140));
    await clickText(A, '.modal button', '^Close$'); await sleep(300);
    // ---- Settings: its row, nothing changed yet
    await openShared(A);
    await waitFor(A, (id)=> !!document.querySelector('#shOfferings tr[data-offering="' + id + '"]'), 15000, fD.id);
    let rD = (await rows(A)).find(r=> r.id === fD.id);
    ok(rD && /Expires /.test(rD.text) && !/Changed since/.test(rD.text) && rD.acts.join('|') === 'Publish edition 2|What it holds…|Copy link|Link with instructions|Turn off', 'its row says when it expires, nothing about changes, with Publish edition 2: ' + (rD && rD.text + ' / ' + rD.acts.join('|')));
    ok(await A.evaluate((id)=> !document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringPublish"]').classList.contains('primary'), fD.id), 'unchanged, Publish isn\'t the main button');
    // what 37 Player fills in by itself isn't a change
    await closeSettings(A);
    await A.evaluate(async(sid)=>{ const t = window.__dbg.getRoot().library.find(x=> x.id === sid); t.loudness = -21.5; t.duration = (t.duration || 1) + 0.25; await window.__dbg.saveState(); }, secondId);
    await openShared(A); await sleep(400);
    rD = (await rows(A)).find(r=> r.id === fD.id);
    ok(rD && !/Changed since/.test(rD.text), 'a track\'s loudness and length filled in again: not counted as a change');
    // a change a person makes
    await closeSettings(A);
    await A.evaluate(async(fid)=>{ const r = window.__dbg.getRoot(); const pl = r.tree.find(n=> n.id === 'pDaily'); pl.items.push({id: 'dy2', kind: 'track', refId: fid, order: 1}); await window.__dbg.saveState(); }, firstId);
    await openShared(A); await sleep(400);
    rD = (await rows(A)).find(r=> r.id === fD.id);
    ok(rD && /Changed since edition 1\./.test(rD.text) && await A.evaluate((id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringPublish"]').classList.contains('primary'), fD.id), 'a track added to the playlist: its row says "Changed since edition 1.", and Publish edition 2 is the main button: ' + (rD && rD.text));
    await A.screenshot({path: 'shots/offering-changed.png', fullPage: true});
    // ---- Publish edition 2: asked, with the expiry "as now" first
    await A.evaluate((id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringPublish"]').click(), fD.id);
    m = await waitModal(A, /Publish edition 2 of “Daily”\?/, 15000);
    const radios = await A.evaluate(()=> [...document.querySelectorAll('#askRadios label strong')].map(x=> x.textContent));
    ok(/It has changed since edition 1/.test(m) && /Under the same link: whoever opens it from now on gets edition 2/.test(m) && radios.join('|') === 'As now|None|A week|A month|Three months|A year' && await A.evaluate(()=> window.__radioChecked()) === 'As now' && await A.evaluate(()=> document.getElementById('askGo').textContent) === 'Publish edition 2', 'Publish asks: changed since edition 1, the same link, the expiry with "As now" chosen: ' + m.replace(/\n/g, ' | ').slice(0, 260));
    ok(/As now\s*\n?\s*until /.test(m), '"As now" says until when');
    await A.screenshot({path: 'shots/offering-edition.png'});
    g.shares.length = 0;
    await A.evaluate(()=> window.__radio('^A month$'));
    m = await waitModal(A, /Edition 2 is published/, 30000);
    let dD2 = docOf(fD.id);
    const month = await A.evaluate((at)=> window.__offer.expiresFrom('month', at), dD2.published);
    ok(dD2.edition === 2 && dD2.id === dD.id && dD2.tracks.length === 2 && dD2.tree[0].items.length === 2 && !dD2.loose && await A.evaluate(()=> document.getElementById('offerLink').value) === linkD, 'edition 2 is in the same file, under the same link, with both tracks: ' + JSON.stringify({edition: dD2.edition, tracks: dD2.tracks.length}));
    ok(dD2.expires === month && g.files.get(fD.id).appProperties.ex === String(month) && g.files.get(fD.id).appProperties.st === 'open', 'its expiry is now a month, in the file and its appProperties: ' + JSON.stringify({expires: dD2.expires, month, ap: g.files.get(fD.id).appProperties}));
    ok(filesOfTrack(dD2, firstId).length >= 1 && filesOfTrack(dD2, firstId).every(id=> g.files.get(id).anyone) && g.files.get(fD.id).anyone, 'the files new in edition 2 are open to the link');
    ok(/The link is the same as before, so it needn't be sent again\. Whoever opens it from now on gets this edition, and the people who follow it get it by themselves\./.test(m), 'its dialog says the link is the same and needn\'t be sent again: ' + m.replace(/\n/g, ' | ').slice(0, 200));
    ok(await A.evaluate(()=>{ const n = document.getElementById('offerReadyNote'), l = document.getElementById('offerLink'); return !!n && !!(n.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING) && !n.classList.contains('settings-note') && document.querySelectorAll('#offerReadyNote').length === 1; }), 'and says it before the link, in the dialog\'s own words, not as a small note under the buttons (2.12.012)');
    ok(/edition 2 of an offering was published: \d+ files opened, 0 closed/.test(await A.evaluate(()=> window.__bglog().join('\n'))), 'the background log says so');
    ok((await A.evaluate((tk)=> window.__offerTake.read(tk), 'g.' + fD.id)).doc.edition === 2, 'its link now gives edition 2');
    await clickText(A, '.modal button', '^Close$'); await sleep(300);
    await openShared(A); await sleep(400);
    rD = (await rows(A)).find(r=> r.id === fD.id);
    ok(rD && /Edition 2/.test(rD.text) && !/Changed since/.test(rD.text) && rD.acts[0] === 'Publish edition 3', 'its row: edition 2, not changed since, Publish edition 3: ' + (rD && rD.text));
    // ---- edition 3: the first track taken out, no expiry: its files closed, unless another offering lists them
    await closeSettings(A);
    await A.evaluate(async()=>{ const pl = window.__dbg.getRoot().tree.find(n=> n.id === 'pDaily'); pl.items = pl.items.filter(i=> i.id !== 'dy2'); await window.__dbg.saveState(); });
    await openShared(A); await sleep(400);
    await A.evaluate((id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringPublish"]').click(), fD.id);
    await waitModal(A, /Publish edition 3 of “Daily”\?/, 15000);
    await A.evaluate(()=> window.__radio('^None$'));
    await waitModal(A, /Edition 3 is published/, 30000);
    const dD3 = docOf(fD.id), firstFiles = filesOfTrack(dD2, firstId), secondFiles = filesOfTrack(dD2, secondId);
    ok(dD3.edition === 3 && dD3.tracks.length === 1 && !('expires' in dD3) && !('ex' in g.files.get(fD.id).appProperties), 'edition 3: one track, and no expiry, in the file or its appProperties');
    ok(firstFiles.length >= 1 && firstFiles.every(id=> !g.files.get(id).anyone), 'the files only earlier editions listed are closed again (' + firstFiles.length + ')');
    ok(secondFiles.every(id=> g.files.get(id).anyone), 'the files it still lists stay open');
    await clickText(A, '.modal button', '^Close$'); await sleep(300);
    // ---- an edition interrupted while opening: the link still gives the edition before, and its row offers to close what was opened
    await closeSettings(A);
    await A.evaluate(async(fid)=>{ const pl = window.__dbg.getRoot().tree.find(n=> n.id === 'pDaily'); pl.items.push({id: 'dy3', kind: 'track', refId: fid, order: 2}); await window.__dbg.saveState(); }, firstId);
    await openShared(A); await sleep(400);
    await A.evaluate((id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringPublish"]').click(), fD.id);
    await waitModal(A, /Publish edition 4 of “Daily”\?/, 15000);
    g.shareFailAfter = 1;
    await A.evaluate(()=> window.__radio('^None$'));
    m = await waitModal(A, /The edition wasn't published/, 30000);
    g.shareFailAfter = null;
    let dD4 = docOf(fD.id);
    ok(/The link still gives edition 3/.test(m) && dD4.edition === 3 && dD4.loose && dD4.loose.length === firstFiles.length && firstFiles.every(id=> dD4.loose.includes(id)), 'failing part-way: it says the link still gives edition 3, and its file names the files it was opening: ' + m.replace(/\n/g, ' | ').slice(0, 200));
    await clickText(A, '.modal button', '^OK$'); await sleep(300);
    await openShared(A);
    await waitFor(A, (id)=> !!document.querySelector('#shOfferings tr[data-offering="' + id + '"] [data-act="offeringLooseLine"]'), 15000, fD.id);
    rD = (await rows(A)).find(r=> r.id === fD.id);
    ok(rD && /An edition wasn't finished: \d+ files it opened, or was to close, are still shared by link\./.test(rD.text) && rD.acts[0] === 'Finish', 'its row says so, with Finish: ' + (rD && rD.text + ' / ' + rD.acts.join('|')));
    await A.evaluate((id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringFinish"]').click(), fD.id);
    await waitFor(A, (id)=> !window.__offer.running() && !document.querySelector('#shOfferings tr[data-offering="' + id + '"] [data-act="offeringLooseLine"]'), 15000, fD.id);
    dD4 = docOf(fD.id);
    ok(!dD4.loose && dD4.edition === 3 && firstFiles.every(id=> !g.files.get(id).anyone), 'Finish closes them and its file no longer names them');
    // ---- run out: the link says so; housekeeping closes it as Turn off does
    await A.evaluate((id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringPublish"]').click(), fD.id);
    await waitModal(A, /Publish edition 4 of “Daily”\?/, 15000);
    await A.evaluate(()=> window.__radio('^A week$'));
    await waitModal(A, /Edition 4 is published/, 30000);
    await clickText(A, '.modal button', '^Close$'); await sleep(300);
    const past = Date.now() - 60000, d5 = docOf(fD.id), listed5 = ['audio', 'artwork', 'peaks'].flatMap(k=> Object.values(d5.files[k] || {}).map(v=> v[0]));
    d5.expires = past; g.files.get(fD.id).data = Buffer.from(JSON.stringify(d5)); g.files.get(fD.id).appProperties.ex = String(past); g.files.get(fD.id).modifiedTime = new Date().toISOString();
    let rr = await A.evaluate((tk)=> window.__offerTake.read(tk), 'g.' + fD.id);
    ok(rr.how === 'ended', 'its expiry passed: a taker\'s 37 Player takes it as ended, before any device has closed it (' + rr.how + ')');
    await A.evaluate((tk)=> window.__offerTake.open(tk), 'g.' + fD.id);
    m = await waitModal(A, /has ended/, 15000);
    ok(/The offering “Daily” has ended: it ran out on /.test(m) && !/turned off/.test(m), 'its link says it ran out, and when: ' + m.replace(/\n/g, ' | ').slice(0, 160));
    await clickText(A, '.modal button', '^Close$'); await sleep(300);
    await openShared(A);
    await A.evaluate(()=> window.__offer.readAgain()); // (as after half a minute)
    await waitFor(A, (id)=> /Ran out/.test(document.querySelector('#shOfferings tr[data-offering="' + id + '"]')?.innerText || ''), 15000, fD.id);
    rD = (await rows(A)).find(r=> r.id === fD.id);
    ok(rD && /Ran out .*: its files are still to be closed\./.test(rD.text) && rD.acts.join('|') === 'Finish', 'its row says it ran out and its files are still to be closed, with Finish only: ' + (rD && rD.text + ' / ' + rD.acts.join('|')));
    ok(await A.evaluate(()=> window.__offer.housekeepingLine()) === 'offerings that ran out, closed', 'housekeeping has a line for it');
    await A.evaluate((k)=> localStorage.removeItem(k), await A.evaluate(()=> window.__offer.ranOutKey()));
    await A.evaluate(()=> window.__offer.ranOut());
    await waitFor(A, ()=> !window.__offer.running(), 15000);
    const fDe = g.files.get(fD.id), dEnd = docOf(fD.id);
    ok(fDe.appProperties.st === 'ended' && dEnd.ended === past && dEnd.expires === past && !dEnd.tracks && fDe.anyone, 'housekeeping closed it as Turn off does: ended at its expiry, saying only that, its own file still open to the link');
    ok(listed5.filter(id=> !secondFiles.includes(id)).every(id=> !g.files.get(id).anyone) && secondFiles.every(id=> g.files.get(id).anyone), 'its files closed, except those another offering lists');
    ok(+(await A.evaluate((k)=> localStorage.getItem(k), await A.evaluate(()=> window.__offer.ranOutKey()))) > Date.now() - 60000, 'when this device last looked is kept');
    ok(/offerings that ran out: 1 to close/.test(await A.evaluate(()=> window.__bglog().join('\n'))) && /an offering that ran out was closed/.test(await A.evaluate(()=> window.__bglog().join('\n'))), 'and the background log says so');
    const quietNow = g.shares.length;
    await A.evaluate(()=> window.__offer.ranOut()); await sleep(800);
    ok(g.shares.length === quietNow, 'looked again: nothing more to do, nothing done');
    await A.evaluate((tk)=> window.__offerTake.open(tk), 'g.' + fD.id);
    m = await waitModal(A, /has ended/, 15000);
    ok(/it ran out on /.test(m), 'its link still says it ran out: ' + m.replace(/\n/g, ' | ').slice(0, 140));
    await clickText(A, '.modal button', '^Close$'); await sleep(300);
    await openShared(A); await sleep(400);
    rD = (await rows(A)).find(r=> r.id === fD.id);
    ok(rD && rD.state === 'ended' && /^Daily Ran out /.test(rD.text) && !rD.acts.length, 'its row: "Ran out" and the date, nothing to press: ' + (rD && rD.text));
    // ---- an offered playlist deleted from the library: no new edition can be published
    await closeSettings(A);
    await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = r.tree.filter(n=> n.id !== 'pApart'); await window.__dbg.saveState(); });
    await openShared(A); await sleep(400);
    const r7 = (await rows(A)).find(r=> r.id === f7.id);
    ok(r7 && /Not in this library any more, so no new edition can be published\./.test(r7.text) && !r7.acts.includes('Publish edition 2') && r7.acts.includes('Copy link'), 'an offered playlist deleted from the library: its row says no new edition can be published, and offers none: ' + (r7 && r7.text));
    await A.screenshot({path: 'shots/offering-editions-list.png', fullPage: true});
  } finally { await b.close(); php.kill(); g.close(); site2.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
