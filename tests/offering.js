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
//   node offering.js        (needs the app server from serve.sh on 8861)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), {spawn} = require('child_process');
const google = require('./fake-google');
const APP = 'http://localhost:8861/37-player.html', TOKEN = 'http://127.0.0.1:8871/token.php', DRIVE = 'http://127.0.0.1:8872';
const LINK_BASE = 'http://localhost:8861/offering';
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
  await p.evaluateOnNewDocument((t, d, l)=>{ window.__noAutoConverter = true; window.__p37TokenUrl = t; window.__p37DriveApi = d; window.__p37OfferingBase = l; window.__p37DriveChunk = 1024 * 1024; window.__p37DriveSimpleMax = 1024 * 1024; }, TOKEN, DRIVE, LINK_BASE);
  p.on('pageerror', e=> console.log(name, 'PAGE ERROR:', e.message));
  p.on('dialog', d=>{ console.log(name, 'ALERT:', d.message()); d.dismiss(); });
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700);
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
      one.items.push({id: 'sil1', kind: 'silence', seconds: 5, name: 'A breath', order: one.items.length});
      r.tree = [{id: 'fRetreat', kind: 'folder', name: 'Retreat', order: 0, children: [Object.assign(one, {order: 0}), Object.assign(two, {order: 1})]},
                {id: 'pApart', kind: 'playlist', name: 'Apart', order: 1, items: [{id: 'ap1', kind: 'track', refId: second.id, order: 0}]}];
      await window.__dbg.saveState();
    });
    const one = await node(A, 'One'), retreat = await node(A, 'Retreat'), apart = await node(A, 'Apart');
    ok(one && retreat && apart && retreat.kind === 'folder', 'the library: a folder "Retreat" with two playlists, and "Apart" beside it');
    // Not shared yet: the third choice is there, and says what it needs
    await openExport(A, one.id, '^Playlist: One$');
    let row = await offerRow(A);
    ok(row && row.disabled && /shared on Google Drive/.test(row.why), 'Export, a library that isn\'t shared: "A link (an offering)" is there, not to be chosen, and says why: ' + (row && row.why));
    ok(/A link \(an offering\)/.test(await modal(A)), 'its words: A link (an offering)');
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
    // ---- Export: what can be offered
    await openExport(A, one.id, '^Entire library$');
    row = await offerRow(A);
    ok(row.disabled && /one playlist or one folder/.test(row.why), 'the entire library can\'t be offered: ' + row.why);
    await A.evaluate(()=>{ const sel = document.getElementById('exportWhat'); sel.selectedIndex = [...sel.options].findIndex(o=> /^Playlist: One$/.test(o.textContent.trim())); sel.dispatchEvent(new Event('change')); }); await sleep(100);
    row = await offerRow(A);
    ok(!row.disabled && !row.why && row.btn === 'Export', 'a playlist can: the choice is open, and the button still says Export');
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
    await openExport(A, one.id, '^Playlist: One$'); await chooseOffer(A);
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
    await clickText(A, '.modal button', '^Close$'); await sleep(300);
    // ---- a second offering: the folder; no sentence this time
    await openExport(A, one.id, '^Folder: Retreat$'); await chooseOffer(A);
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
    ok(rs.every(r=> r.state === 'open' && r.acts.join('|') === 'Copy link|Turn off'), 'each with Copy link and Turn off');
    await A.screenshot({path: 'shots/offering-list.png', fullPage: true});
    await A.evaluate((id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringCopyLink"]').click(), f1.id); await sleep(300);
    ok(await A.evaluate(()=> window.__copied) === link1, 'Copy link there gives the same link');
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
    ok(rs.length === 2 && rs.every(r=> r.acts.join('|') === 'Copy link|Turn off'), 'another device of the library lists them too: ' + rs.map(r=> r.text.slice(0, 30)).join(' || '));
    // a device that only receives can't make one
    await B.evaluate(async()=>{ window.__dbg.getRoot().settings.sharedLibrary.receiveOnly = true; await window.__dbg.saveState(); });
    const oneB = await node(B, 'One');
    await openExport(B, oneB.id, '^Playlist: One$');
    row = await offerRow(B);
    ok(row.disabled && /only receives updates/.test(row.why), 'a device that only receives updates can\'t offer: ' + row.why);
    await B.evaluate(()=> document.querySelector('.modal [data-close]').click());
    await B.evaluate(async()=>{ delete window.__dbg.getRoot().settings.sharedLibrary.receiveOnly; await window.__dbg.saveState(); });
    // ---- a track that hasn't reached the shared library can't be offered yet
    const apartTrack = await A.evaluate((id)=>{ const r = window.__dbg.getRoot(); let pl = null; (function w(a){ (a||[]).forEach(n=>{ if(n.id === id) pl = n; if(n.children) w(n.children); }); })(r.tree); return pl.items[0].refId; }, apart.id);
    const apartAudio = inFolder(top.appProperties.au).find(f=> f.name.startsWith(apartTrack));
    const kept = Object.assign({}, apartAudio); g.files.delete(apartAudio.id);
    const before = inFolder(offDir.id).length;
    await openExport(A, apart.id, '^Playlist: Apart$'); await chooseOffer(A);
    await A.evaluate(()=> document.getElementById('exportGo').click());
    m = await waitModal(A, /Not all of it is in the shared library yet/, 15000);
    ok(/Not all of it is in the shared library yet/.test(m) && /One of its tracks hasn't reached the shared library yet/.test(m) && /try again when sending has finished/.test(m), 'a track Drive doesn\'t have yet: it says so: ' + m.replace(/\n/g, ' | ').slice(0, 200));
    ok(inFolder(offDir.id).length === before, 'and nothing is made');
    await clickText(A, '.modal button', '^OK$'); await sleep(300);
    g.files.set(kept.id, kept);
    // ---- interrupted part-way: shown as unfinished, to finish or remove
    g.shareFailAfter = 1;
    await openExport(A, apart.id, '^Playlist: Apart$'); await chooseOffer(A);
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
    await openExport(A, twoN.id, '^Playlist: Two$'); await chooseOffer(A);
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
    // the last two: every file closes again
    for(const f of [f1, f3]){
      await A.evaluate((id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"] button[data-act="offeringTurnOff"]').click(), f.id);
      await waitModal(A, /Turn off this offering\?/);
      await clickText(A, '.modal button', '^Turn off$');
      await waitFor(A, (id)=> document.querySelector('#shOfferings tr[data-offering="' + id + '"]')?.dataset.state === 'ended' && !window.__offer.running(), 15000, f.id);
    }
    ok(JSON.stringify(sharedNow()) === JSON.stringify([f1.id, f2.id, f3.id].sort()), 'with every offering turned off, only their own three files are open; every recording is closed again');
    ok(/an offering was turned off/.test(await A.evaluate(()=> window.__bglog().join('\n'))), 'the background log says so');
    await A.screenshot({path: 'shots/offering-ended.png', fullPage: true});
  } finally { await b.close(); php.kill(); g.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
