// Shared libraries on Google Drive, against a fake Google (fake-google.js)
// and the real token.php: signing in (the redirect there and back), making
// a library folder, a second device joining it, changes both ways, saving
// at the same moment on two devices, an access token expiring, a revoked
// sign-in and signing in again, and a big file sent in pieces. The account:
// remembered on joining, offered first when signing in again, a different
// one refused with a plain message, and learned by a library that lacks it.
// Its newest version put in Drive's trash: nothing synced, and Free up space
// deletes nothing (2.8.006). Two devices saving one version while Drive's
// list is behind: both changes kept (2.8.007). Versions deleted for good:
// it asks, and puts its library up after the version it had (2.8.008).
// Joining while Drive lists no versions of a library with recordings: not
// taken for a new one (2.8.009).
//   node drive.js        (needs the app server from serve.sh on 8861)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), {spawn} = require('child_process');
const google = require('./fake-google');
const APP = 'http://localhost:8861/37-player.html', TOKEN = 'http://127.0.0.1:8871/token.php', DRIVE = 'http://127.0.0.1:8872';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modal = p=> p.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') ? (document.querySelector('.modal')?.innerText || '') : '');
const waitFor = async (p, fn, ms)=>{ for(let k=0; k<ms/200; k++){ try{ if(await p.evaluate(fn)) return true; }catch(err){} await sleep(200); } return false; };
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer, pend: Object.keys((window.__dbg3.pending()||{audio:{}}).audio).length})); if(s.st!=='syncing' && !s.tr && s.pend===0) return s; await sleep(200); } return 'timeout'; };
const names = p=> p.evaluate(()=>{ const out=[]; (function w(a){ (a||[]).forEach(n=>{ if(n.kind==='playlist') out.push(n.name); if(n.children) w(n.children); }); })(window.__dbg.getRoot().tree); return out.sort().join('|'); });
const base = 'www/ovt'; const files = [];
(function walk(d){ for(const n of fs.readdirSync(d)){ const f = path.join(d,n); if(fs.statSync(f).isDirectory()) walk(f); else files.push([path.relative(base,f), fs.readFileSync(f).toString('base64')]); } })(base);
async function device(b, name, old){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  await p.evaluateOnNewDocument((t, d, o)=>{ window.__noAutoConverter = true; window.__p37TokenUrl = t; window.__p37DriveApi = d; window.__p37DriveChunk = 1024 * 1024; window.__p37DriveSimpleMax = 1024 * 1024; if(o.oldWebKit){ delete window.DecompressionStream; delete window.CompressionStream; } }, TOKEN, DRIVE, {oldWebKit: !!old});
  p.on('pageerror', e=> console.log(name, 'PAGE ERROR:', e.message));
  p.on('dialog', d=>{ console.log(name, 'ALERT:', d.message()); d.dismiss(); });
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700);
  return p;
}
const settle = async p=>{ for(const x of ['^English$', '^Start a library on this device$','^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); } await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); };
// Clicks something that leaves for Google's sign-in, and waits until 37 Player is back.
async function signIn(p, clickFn){
  const nav = p.waitForNavigation({waitUntil: 'networkidle0', timeout: 30000});
  await p.evaluate(clickFn);
  await nav; await sleep(1200);
  // Back on 37 Player (the sign-in is two navigations, there and back; the first may be all that was waited for).
  for(let i = 0; i < 60; i++){ if(await p.evaluate(()=> !!(window.__dbg && document.getElementById('btnSettings'))).catch(()=> false)) break; await sleep(250); }
  await sleep(600);
}
// (Settings may be open from a step before: then its button would close it.)
const openShared = async p=>{ await p.evaluate(()=>{ window.__dbg.setMode('editing'); if(!document.getElementById('settingsPage')) document.getElementById('btnSettings').click(); }); await sleep(400); await p.evaluate(()=> [...document.querySelectorAll('#settingsNav .settings-nav-item')].find(e=> e.textContent === 'Shared library').click()); await sleep(400); };
(async()=>{
  // token.php under PHP, set up for the fake Google
  const cfgFile = path.join(__dirname, 'syncdata', 'google-config.php');
  fs.mkdirSync(path.dirname(cfgFile), {recursive: true});
  fs.writeFileSync(cfgFile, `<?php\ndefine('GOOGLE_CLIENT_ID', 'test-client');\ndefine('GOOGLE_CLIENT_SECRET', 'test-secret');\ndefine('ALLOWED_ORIGINS', ['http://localhost:8861']);\ndefine('TOKEN_URL', '${TOKEN}');\n`);
  const php = spawn('php', ['-S', '127.0.0.1:8871', '-t', '..'], {cwd: __dirname, env: Object.assign({}, process.env, {P37_GOOGLE_CONFIG: cfgFile, P37_GOOGLE_TOKEN_ENDPOINT: DRIVE + '/token', P37_GOOGLE_AUTH_ENDPOINT: DRIVE + '/o/oauth2/v2/auth'}), stdio: 'ignore'});
  const g = google.start(8872);
  await sleep(800);
  // The desktop app's sign-in (2.0): token.php sends the person back to the
  // shell's one-time address on their computer, and accepts the app's page.
  {
    const start = ret=> fetch(TOKEN + '?op=start&return=' + encodeURIComponent(ret) + '&nonce=abcdefgh12', {redirect: 'manual'});
    ok((await start('http://127.0.0.1:53123/p37auth')).status === 302, 'token.php: the desktop app\'s one-time address on the computer is a place to come back to');
    ok((await start('http://127.0.0.1:53123/elsewhere')).status === 400 && (await start('http://evil.example/p37auth')).status === 400, 'token.php: nothing else there, or anywhere else');
    const o = await fetch(TOKEN, {method: 'OPTIONS', headers: {Origin: 'tauri://localhost'}});
    const w = await fetch(TOKEN, {method: 'OPTIONS', headers: {Origin: 'http://tauri.localhost'}});
    ok(o.headers.get('access-control-allow-origin') === 'tauri://localhost' && w.headers.get('access-control-allow-origin') === 'http://tauri.localhost', 'token.php: the desktop app\'s page may refresh its access (Mac, Windows)');
  }
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'], protocolTimeout: 120000});
  try{
    // ---- A: a library, then onto Google Drive
    const A = await device(b, 'A'); await settle(A);
    await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
    await A.evaluate((files)=>{ const list = files.map(([rel,b64])=>{ const f = new File([Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], rel.split('/').pop()); Object.defineProperty(f,'webkitRelativePath',{value: rel}); return f; }); window.__dbg.bulkImportFolder(list); }, files);
    await sleep(2500); await A.evaluate(()=>{ const b=[...document.querySelectorAll('.modal .btn.primary')].pop(); b && b.click(); }); await sleep(4000);
    await A.evaluate(()=> document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(b=>b.click())); await sleep(500);
    const all = await names(A); console.log('A playlists:', all);
    await openShared(A);
    // "Where the shared library is kept": the server's fields first, Google Drive's once chosen.
    // One button; then where it's kept (a join code at first), then only that one's part.
    ok(await A.evaluate(()=> !!document.getElementById('shJoinOrCreate') && !document.getElementById('sjCode')), 'Shared library, not joined: one button, no fields');
    await A.evaluate(()=> document.getElementById('shJoinOrCreate').click()); await sleep(300);
    ok(await A.evaluate(()=> document.querySelector('input[name=sjWhere]:checked')?.value) === 'server', 'it asks where the library is kept, a join code chosen at first');
    await A.evaluate(()=>{ document.querySelector('input[name=sjWhere][value=gdrive]').click(); document.getElementById('sjNext').click(); }); await sleep(300);
    let sec = await modal(A);
    ok(/Use Google Drive/.test(sec) && !/Join code/i.test(sec), 'choosing Google Drive shows only its part (' + sec.slice(0, 200).replace(/\n/g, ' | ') + ')');
    await signIn(A, ()=> document.getElementById('sjGo').click());
    let m = await modal(A);
    ok(/PujaPlayer libraries on Google Drive/.test(m) && /no PujaPlayer libraries/.test(m), 'back from signing in: the Drive chooser, with nothing there yet');
    ok(/Signed in as center@example\.org/.test(m), 'the chooser names the account signed in');
    await A.screenshot({path: 'shots/drive-chooser-empty.png'});
    ok(await A.evaluate(()=> document.getElementById('drLib').value === 'new' && document.getElementById('drNewBox').style.display !== 'none' && document.getElementById('drGo').textContent === 'Next'), 'nothing there yet: "Make a new library" chosen, its name field showing, one button');
    // Making one and backing out at the last step: its empty folders go to the trash (1.4.134; kept so on 7 Nov 2026, kr37: cleanest)
    await A.evaluate(()=>{ document.getElementById('drName').value = 'Chicken'; document.getElementById('drDevice').value = 'Laptop'; document.getElementById('drGo').click(); });
    let backedOut = false;
    let lastQ = '';
    for(let k=0; k<40 && !backedOut; k++){ if(await A.evaluate(()=> [...document.querySelectorAll('.modal button')].some(b=> /^Do it now$/.test(b.textContent.trim())))){ lastQ = await modal(A); backedOut = await clickText(A, '.modal button', '^Cancel$'); } else await sleep(250); }
    await sleep(1500);
    const chicken = [...g.files.values()].find(f=> f.name === '37 Player \u2013 Chicken');
    ok(/“Chicken” is set up on your Google Drive/.test(lastQ) && /taken off your Drive again/.test(lastQ), 'the last question says the new library is on the Drive, and goes again if cancelled');
    ok(backedOut && chicken && chicken.trashed, 'a new Drive library whose joining was cancelled goes to the trash: ' + JSON.stringify(chicken && {trashed: chicken.trashed}));
    ok(!(await A.evaluate(()=> window.__dbg.getRoot().settings.sharedLibrary)), 'and this device isn\'t joined');
    await openShared(A);
    await A.evaluate(()=> document.getElementById('shJoinOrCreate').click()); await sleep(300);
    await A.evaluate(()=>{ document.querySelector('input[name=sjWhere][value=gdrive]').click(); document.getElementById('sjNext').click(); }); await sleep(300);
    await signIn(A, ()=> document.getElementById('sjGo').click());
    ok(/no PujaPlayer libraries/.test(await modal(A)), 'the chooser doesn\'t list it');
    await A.evaluate(()=>{ document.getElementById('drName').value = 'IKRC'; document.getElementById('drDevice').value = 'Laptop'; document.getElementById('drGo').click(); });
    for(let k=0; k<40; k++){ if(await clickText(A, '.modal button', '^Do it now$')) break; await sleep(250); }
    await sleep(1000); console.log('A:', JSON.stringify(await waitIdle(A)));
    const cfgA = await A.evaluate(()=> window.__dbg.getRoot().settings.sharedLibrary);
    await A.evaluate(()=> window.__logs.send(true));
    const logsDir = [...g.files.values()].find(f=> f.name === 'logs' && f.mimeType === 'application/vnd.google-apps.folder');
    ok(logsDir && [...g.files.values()].some(f=> f.parents.includes(logsDir.id) && /^Laptop-[0-9a-f]{6}-background\.txt$/.test(f.name)), 'this device\'s logs go into a "logs" folder of the Drive library (1.4.137)');
    ok(cfgA && cfgA.kind === 'gdrive' && cfgA.folderId && cfgA.refreshToken, 'A is in a Drive library, with a lasting sign-in kept here');
    ok(cfgA.account === 'center@example.org', 'and remembers which Google account it is: ' + cfgA.account);
    ok(!/#p37auth/.test(await A.evaluate(()=> location.href)), 'the tokens are gone from the address');
    const top = g.files.get(cfgA.folderId);
    ok(top && top.name === '37 Player – IKRC' && top.appProperties.p37 === 'library', 'the folder "37 Player – IKRC" is in Drive, marked as a 37 Player library');
    const inFolder = id=> [...g.files.values()].filter(f=> f.parents.includes(id));
    const state = inFolder(top.appProperties.st);
    ok(state.filter(f=> !/\.changes\.json$/.test(f.name)).length === 1 && state.some(f=> f.name === '000001.json.gz') && state.length <= 2, 'version 1 saved as state/000001.json.gz (with what it changed beside it, 2.5.015): ' + state.map(f=> f.name).join(','));
    const audioN = inFolder(top.appProperties.au).length, libN = await A.evaluate(()=> window.__dbg.getRoot().library.length);
    ok(audioN === libN && libN > 0, `every audio file is in Drive (${audioN} of ${libN})`);
    ok(g.uploads.some(u=> u.kind === 'chunk') , 'a file over the one-request size went up in pieces (' + g.uploads.filter(u=> u.kind === 'chunk').length + ' pieces)');
    sec = await A.evaluate(()=> document.getElementById('settingsBody')?.innerText || '');
    // ---- B: joins from the welcome, in a WebKit without (De)CompressionStream
    // (the desktop app on macOS 12): A's state is gzipped, B reads it by hand.
    const B = await device(b, 'B', true);
    await clickText(B, '.modal button', '^English$'); await sleep(400);
    await B.evaluate(()=> window.__joinFromWelcome()); await sleep(400);
    await B.evaluate(()=>{ document.querySelector('input[name=sjWhere][value=gdrive]').click(); document.getElementById('sjNext').click(); }); await sleep(300);
    ok(await B.evaluate(()=> document.getElementById('sjGo').textContent === 'Use Google Drive…' && !document.getElementById('sjCode')), 'welcome join: Google Drive leads to Use Google Drive…, no code');
    await signIn(B, ()=> document.getElementById('sjGo').click());
    m = await modal(B);
    ok(/IKRC/.test(m), 'B, back from signing in, sees IKRC in the chooser');
    await B.screenshot({path: 'shots/drive-chooser.png'});
    ok(await B.evaluate(()=> document.getElementById('drNewBox').style.display === 'none' && document.getElementById('drGo').textContent === 'Next' && [...document.getElementById('drLib').options].map(o=> o.textContent).join('|') === 'IKRC|Make a new library on Google Drive'), 'the dropdown lists IKRC, then Make a new library; joining is one button, no name field');
    await B.evaluate(()=>{ document.getElementById('drDevice').value = 'iPad'; { const sel = document.getElementById('drLib'); sel.value = [...sel.options].find(o=> o.textContent === 'IKRC').value; sel.dispatchEvent(new Event('change')); document.getElementById('drGo').click(); } });
    for(let k=0; k<40; k++){ if(await clickText(B, '.modal button', '^Do it now$') || await B.evaluate(()=> window.__radio('^Use the shared library here'))) break; await sleep(250); }
    await sleep(1000); console.log('B:', JSON.stringify(await waitIdle(B)));
    await B.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
    ok(await names(B) === all, 'B has the library: ' + await names(B));
    const blobs = await B.evaluate(async()=>{ const r = window.__dbg.getRoot(); let n = 0; for(const t of r.library){ const db = await new Promise(res=>{ const q = indexedDB.open('temple-sound-library'); q.onsuccess=()=>res(q.result); }); const got = await new Promise(res=>{ const x = db.transaction('audio').objectStore('audio').get(t.id); x.onsuccess=()=>res(x.result); }); db.close(); if(got && got.blob && got.blob.size) n++; } return [n, r.library.length]; });
    ok(blobs[0] === blobs[1], `B downloaded every audio file (${blobs[0]} of ${blobs[1]})`);
    ok(await B.evaluate(()=> window.__dbg.getRoot().library.every(t=> t.peaks && t.peaks.length)), 'and their waveforms');
    // ---- changes both ways
    await B.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree.push({id:'pB', kind:'playlist', name:'From iPad', order:9, items:[]}); await window.__dbg.saveState(); });
    await B.evaluate(()=> window.__dbg3.sync()); await waitIdle(B);
    await A.evaluate(()=> window.__dbg3.sync()); await waitIdle(A);
    ok(/From iPad/.test(await names(A)), 'a playlist made on B reaches A');
    // ---- both save at the same moment
    await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree.push({id:'pA2', kind:'playlist', name:'A at once', order:10, items:[]}); await window.__dbg.saveState(); });
    await B.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree.push({id:'pB2', kind:'playlist', name:'B at once', order:11, items:[]}); await window.__dbg.saveState(); });
    await Promise.all([A.evaluate(()=> window.__dbg3.sync()), B.evaluate(()=> window.__dbg3.sync())]);
    await waitIdle(A); await waitIdle(B);
    for(let i = 0; i < 2; i++){ await A.evaluate(()=> window.__dbg3.sync()); await waitIdle(A); await B.evaluate(()=> window.__dbg3.sync()); await waitIdle(B); }
    const nA = await names(A), nB = await names(B);
    ok(nA === nB && /A at once/.test(nA) && /B at once/.test(nA), 'saving at the same moment: both changes kept, A and B agree: ' + nA);
    const stateNames = inFolder(top.appProperties.st).map(f=> f.name).sort();
    ok(new Set(stateNames).size === stateNames.length, 'no version number is left twice: ' + stateNames.join(' '));
    // ---- a true tie: two saves at the same version at the same moment
    const tie = await A.evaluate(async()=>{
      const cur = await window.__drive.fetch({op: 'state'}); const v = parseInt(cur.headers.get('X-Version'), 10);
      const doc = JSON.stringify(window.__drive.doc());
      const rs = await Promise.all([window.__drive.fetch({op: 'state', base: String(v)}, {method: 'POST', headers: {}, body: doc}), window.__drive.fetch({op: 'state', base: String(v)}, {method: 'POST', headers: {}, body: doc})]);
      return {v, statuses: rs.map(r=> r.status).sort()};
    });
    ok(JSON.stringify(tie.statuses) === '[200,409]', 'two saves at version ' + tie.v + ' at once: one wins, the other is told to try again: ' + tie.statuses);
    const stateNames2 = inFolder(top.appProperties.st).map(f=> f.name);
    ok(stateNames2.filter(n=> n.startsWith(String(tie.v + 1).padStart(6, '0'))).length === 1, 'and only one version ' + (tie.v + 1) + ' is left');
    ok(g.calls.some(c=> c.startsWith('DELETE')), 'the loser deleted its own');
    await A.evaluate(()=> window.__dbg3.sync()); await waitIdle(A); await B.evaluate(()=> window.__dbg3.sync()); await waitIdle(B);
    // ---- an access token expires: refreshed through token.php, quietly
    g.expireAccess();
    await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree.push({id:'pA3', kind:'playlist', name:'After expiry', order:12, items:[]}); await window.__dbg.saveState(); });
    await A.evaluate(()=> window.__dbg3.sync()); await waitIdle(A);
    ok(await A.evaluate(()=> window.__dbg3.status().state) !== 'error', 'after the hour is up, A gets a new access token by itself');
    await B.evaluate(()=> window.__dbg3.sync()); await waitIdle(B);
    ok(/After expiry/.test(await names(B)), 'and B gets the change');
    // ---- the sign-in is revoked: A asks to sign in again, and can
    g.revokeRefresh();
    await A.evaluate(()=> window.__dbg3.sync()); await sleep(1500);
    await openShared(A);
    const again = await A.evaluate(()=>{ const r = document.getElementById('shDriveAgainRow'); return r && r.style.display !== 'none'; });
    const st = await A.evaluate(()=> document.getElementById('shStatus').textContent);
    ok(again && /sign in again/.test(st), 'revoked: Settings says so and offers "Sign in to Google again": ' + st);
    ok(await A.evaluate(()=> document.getElementById('btnBackup').textContent) === 'Sign in to Google', 'and the top bar says "Sign in to Google", not "In sync"');
    await A.screenshot({path: 'shots/drive-signin-again.png'});
    // someone picks another account in Google's chooser: refused, plainly
    g.forceAccount = 'someone@gmail.com';
    await signIn(A, ()=> document.getElementById('shDriveAgain').click());
    ok(g.lastAuth && g.lastAuth.login_hint === 'center@example.org', 'signing in again offers the library\'s account first (login_hint): ' + (g.lastAuth && g.lastAuth.login_hint));
    m = await modal(A);
    ok(/A different Google account/.test(m) && /center@example\.org/.test(m) && /someone@gmail\.com/.test(m), 'another account: it says which the library needs and which was used: ' + m.replace(/\n/g, ' | ').slice(0, 200));
    await A.screenshot({path: 'shots/drive-wrong-account.png'});
    await clickText(A, '.modal button', '^Cancel$'); await sleep(500);
    const afterWrong = await A.evaluate(()=> window.__dbg.getRoot().settings.sharedLibrary);
    ok(afterWrong.account === 'center@example.org' && afterWrong.refreshToken === cfgA.refreshToken, 'and keeps nothing from that sign-in');
    g.forceAccount = null;
    await openShared(A);
    await signIn(A, ()=> document.getElementById('shDriveAgain').click());
    await A.evaluate(()=> document.getElementById('settingsClose')?.click());
    await A.evaluate(()=> window.__dbg3.sync()); await waitIdle(A);
    ok(await A.evaluate(()=> window.__dbg3.status().state) !== 'error', 'signed in again, A syncs');
    ok(await A.evaluate(()=> window.__dbg.getRoot().settings.sharedLibrary.refreshToken) !== cfgA.refreshToken, 'with the new sign-in kept');
    // a library joined before 1.4.124 learns its account, and Settings names it
    await A.evaluate(async()=>{ delete window.__dbg.getRoot().settings.sharedLibrary.account; await window.__dbg.saveState(); });
    await openShared(A);
    ok(await waitFor(A, ()=> window.__dbg.getRoot().settings.sharedLibrary.account === 'center@example.org', 8000), 'a Drive library without its account learns it');
    ok(await waitFor(A, ()=> /Stored in the Google Drive of center@example\.org/.test(document.getElementById('shJoined').textContent), 4000), 'Settings says whose Drive it is: ' + await A.evaluate(()=> document.getElementById('shJoined').textContent));
    await A.evaluate(()=> document.getElementById('settingsClose')?.click());
    // ---- C: Switch libraries → New library → Join a shared library → Google Drive…
    const C = await device(b, 'C'); await settle(C);
    await C.evaluate(()=> window.__lib.newDialog()); await sleep(400);
    await C.evaluate(()=>{ window.__dbg.getRoot().settings.sharedLastDevice = 'Laptop'; document.querySelector('input[name=libNewHow][value=join]').click(); document.querySelector('input[name=libNewWhere][value=browser]')?.click(); });
    ok(await C.evaluate(()=> document.getElementById('libNewGo').textContent) === 'Next' && await C.evaluate(()=> document.getElementById('libNewNameBox').style.display === 'none'), 'New library → Join a shared library: Continue, no name to give');
    await C.evaluate(()=> document.getElementById('libNewGo').click()); await sleep(300);
    ok(await C.evaluate(()=> !!document.querySelector('input[name=sjWhere][value=gdrive]')), 'it opens the same dialog, offering Google Drive');
    await C.evaluate(()=>{ document.querySelector('input[name=sjWhere][value=gdrive]').click(); document.getElementById('sjNext').click(); }); await sleep(300);
    await C.screenshot({path: 'shots/drive-newlib.png'});
    await C.evaluate(()=> document.getElementById('sjGo').click());
    let chooser = false;
    for(let k = 0; k < 120 && !chooser; k++){ await sleep(300); try{ chooser = await C.evaluate(()=> !!document.getElementById('drLib')); }catch(e){} }
    ok(chooser, 'the new library opens, signs in to Google and shows the Drive\'s libraries');
    ok(await C.evaluate(()=> document.getElementById('drDevice').value) === 'Laptop', 'with the device name carried over');
    ok(await C.evaluate(()=> window.__lib.id()) !== 'main', 'in the new library, not the first one');
    await C.evaluate(()=>{ const sel = document.getElementById('drLib'); sel.value = [...sel.options].find(o=> o.textContent === 'IKRC').value; sel.dispatchEvent(new Event('change')); document.getElementById('drGo').click(); });
    for(let k=0; k<40; k++){ if(await clickText(C, '.modal button', '^Do it now$') || await C.evaluate(()=> window.__radio('^Use the shared library here'))) break; await sleep(250); }
    await sleep(1000); await waitIdle(C);
    ok(await C.evaluate(()=> (window.__dbg.getRoot().settings.sharedLibrary || {}).kind) === 'gdrive' && /From iPad/.test(await names(C)), 'and joins it: ' + await names(C));
    ok(await C.evaluate(()=> window.__lib.list().list.find(l=> l.id === window.__lib.id()).name) === 'IKRC', 'taking its name');
    // ---- Google Drive full (1.4.140): said so, not "this device is full"; Settings shows how full
    g.full = true;
    await C.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree[0].name = r.tree[0].name + ' (full)'; await window.__dbg.saveState(); await window.__dbg3.sync(); });
    await sleep(800);
    const fullMsg = await C.evaluate(()=> window.__dbg3.status().message || '');
    ok(/Google Drive of center@example\.org is full/.test(fullMsg) && !/This device is full/.test(fullMsg), 'a full Google Drive is called that, naming the account: ' + fullMsg);
    await openShared(C); await sleep(800);
    const space = await C.evaluate(()=> document.getElementById('shDriveSpace')?.innerText || '');
    ok(/Google Drive: .* of .* used \(100%\)/.test(space) && /Free up space/.test(space), 'Settings → Shared library says how full the Drive is, with Free up space: ' + space);
    await C.evaluate(()=> document.getElementById('settingsClose')?.click());
    g.full = false;
    await C.evaluate(()=> window.__dbg3.sync()); await sleep(800);
    ok(!/full/.test(await C.evaluate(()=> window.__dbg3.status().message || '')), 'with room again, Sync now carries on: ' + await C.evaluate(()=> window.__dbg3.status().state));
    // ---- What each version changed (2.5.015): a small file beside each version, written by the device that saved it
    {
      const comps = [...g.files.values()].filter(f=> !f.trashed && /^\d{6}\.changes\.json$/.test(f.name));
      const vers = [...g.files.values()].filter(f=> !f.trashed && /^\d{6}\.json(\.gz)?$/.test(f.name));
      ok(comps.length >= vers.length - 1 && comps.length > 0, 'each version saved has its changes file beside it (' + comps.length + ' for ' + vers.length + ' versions)');
      const r = await C.evaluate(async()=>{ const x = await window.__hist.index({}); const pl = window.__dbg.getRoot().tree[0]; return {n: Object.keys(x.index.versions).length, missing: x.missing.length, kept: x.kept.length, of: window.__hist.versionsOf(x.index, 'n', pl.id)}; });
      console.log('index:', JSON.stringify(r));
      ok(r.n > 0 && r.n + r.missing + 1 >= r.kept && r.of.length > 0, 'the device\'s index has them, and finds the versions in which a playlist changed');
      ok(await C.evaluate(async()=> (await window.__hist.index({})).index === undefined) === false, 'asking again fetches only what is new');
    }
    // ---- Free up space (1.4.141): earlier versions and files no kept version uses, made before the cutoff
    // C's library: a track's audio replaced, so its old file is used only by older versions.
    const before = [...g.files.values()].filter(f=> !f.trashed).length;
    g.ageAll(10 * 86400000); // all of it ten days old
    await C.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree[0].name = r.tree[0].name + ' (tidy)'; await window.__dbg.saveState(); await window.__dbg3.sync(); });
    await sleep(800);
    await openShared(C); await sleep(1200);
    ok(await C.evaluate(()=> !!document.querySelector('#shDriveSpace button')), 'Settings → Shared library has Free up space…');
    await C.evaluate(()=> document.querySelector('#shDriveSpace button').click());
    let tidyMsg = '';
    for(let i = 0; i < 40; i++){ await sleep(250); tidyMsg = await C.evaluate(()=> document.getElementById('tidyMsg')?.textContent || ''); if(/Frees|Nothing/.test(tidyMsg)) break; }
    const m7 = /Frees .*: (\d+) earlier versions, (\d+) files/.exec(tidyMsg);
    ok(m7 && +m7[1] > 0, 'keeping 7 days: the versions older than that are offered (' + tidyMsg + ')');
    await C.evaluate(()=>{ document.querySelector('input[name=tidyDays][value="30"]').click(); }); 
    for(let i = 0; i < 40; i++){ await sleep(250); tidyMsg = await C.evaluate(()=> document.getElementById('tidyMsg')?.textContent || ''); if(/Frees|Nothing/.test(tidyMsg) && !/Looking/.test(tidyMsg)) break; }
    ok(/Nothing to free/.test(tidyMsg), 'keeping 30 days: nothing (' + tidyMsg + ')');
    await C.evaluate(()=>{ document.querySelector('input[name=tidyDays][value="1"]').click(); });
    for(let i = 0; i < 40; i++){ await sleep(250); tidyMsg = await C.evaluate(()=> document.getElementById('tidyMsg')?.textContent || ''); if(/Frees|Nothing/.test(tidyMsg) && !/Looking/.test(tidyMsg)) break; }
    const namesBefore = await names(C);
    await C.evaluate(()=> document.getElementById('tidyGo').click());
    for(let i = 0; i < 40; i++){ await sleep(250); if(!(await C.evaluate(()=> [...document.querySelectorAll('#globalOperationBar')].some(b=> b.offsetParent && /Deleting/.test(b.textContent))))) break; }
    await sleep(500);
    const states = [...g.files.values()].filter(f=> f.name.match(/^\d{6}\.json/) && g.files.has(f.id));
    const after = [...g.files.values()].length;
    ok(after < before, 'files deleted for good: ' + before + ' → ' + after);
    await C.evaluate(()=> window.__dbg3.sync()); await sleep(800);
    ok(await names(C) === namesBefore && await C.evaluate(()=> window.__dbg3.status().state) !== 'error', 'the library as it is now is untouched, and syncing carries on: ' + await names(C));
    // Current version only (1.4.146): versions made just now are offered too
    await C.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree[0].name = r.tree[0].name + '!'; await window.__dbg.saveState(); await window.__dbg3.sync(); }); await sleep(800);
    await openShared(C); await sleep(1200);
    await C.evaluate(()=> document.querySelector('#shDriveSpace button').click()); await sleep(300);
    await C.evaluate(()=> document.querySelector('input[name=tidyDays]:first-of-type').click());
    for(let i = 0; i < 40; i++){ await sleep(250); tidyMsg = await C.evaluate(()=> document.getElementById('tidyMsg')?.textContent || ''); if(/Frees|Nothing to/.test(tidyMsg) && !/Looking/.test(tidyMsg)) break; }
    ok(/Frees .*: [1-9]\d* earlier versions/.test(tidyMsg), 'Current version only: versions made just now are offered (' + tidyMsg + ')');
    await C.evaluate(()=> document.getElementById('tidyGo').click());
    await sleep(300); for(let i = 0; i < 60; i++){ await sleep(250); if(!(await C.evaluate(()=> [...document.querySelectorAll('#globalOperationBar')].some(b=> b.offsetParent && /Deleting/.test(b.textContent))))) break; }
    await sleep(500); const keptNames = await names(C); await C.evaluate(()=> window.__dbg3.sync()); await sleep(800);
    ok(await C.evaluate(()=> window.__dbg3.status().state) !== 'error' && (await names(C)) === keptNames, 'after Current version only, the library is untouched and syncing carries on: ' + await names(C));
    const left = [...g.files.values()].filter(f=> /^\d{6}\.json/.test(f.name)).length;
    ok(left === 1, 'only the current version is left: ' + left);
    await C.evaluate(()=> document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(b=> b.click()));
    // The newest version in Drive's trash (2.8.006): the library went back, as
    // the droplet's did on 29 Nov 2026 (report 2026-11-29-211719-bc7517): nothing
    // synced, and it says where to look; Free up space deletes nothing.
    await C.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree[0].name = r.tree[0].name + '+'; await window.__dbg.saveState(); await window.__dbg3.sync(); }); await sleep(1200);
    const newestState = [...g.files.values()].filter(f=> /^\d{6}\.json/.test(f.name) && !f.trashed).sort((x, y)=> y.name.localeCompare(x.name))[0];
    newestState.trashed = true;
    const beforeGone = await names(C);
    await C.evaluate(()=> window.__dbg3.sync()); await sleep(1500);
    const stGone = await C.evaluate(()=> ({state: window.__dbg3.status().state, message: window.__dbg3.status().message}));
    ok(stGone.state === 'error' && /Google Drive shows version \d+ as the shared library’s newest, but this device already had \d+/.test(stGone.message) && /Drive’s trash/.test(stGone.message), 'its newest version in Drive\'s trash: nothing synced, and it says to look in Drive\'s trash (' + stGone.message + ')');
    ok(await names(C) === beforeGone, 'nothing here changed');
    await openShared(C); await sleep(1200);
    await C.evaluate(()=> document.querySelector('#shDriveSpace button').click()); await sleep(300);
    for(let i = 0; i < 40; i++){ await sleep(250); tidyMsg = await C.evaluate(()=> document.getElementById('tidyMsg')?.textContent || ''); if(/Stopped|Frees|Nothing to/.test(tidyMsg) && !/Looking/.test(tidyMsg)) break; }
    ok(/Stopped: Google Drive lists version \d+ as the newest, but this device has already seen version \d+/.test(tidyMsg) && await C.evaluate(()=> document.getElementById('tidyGo').disabled), 'and Free up space deletes nothing (' + tidyMsg + ')');
    await C.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(b=> b.click()));
    newestState.trashed = false;
    await C.evaluate(()=> window.__dbg3.sync()); await sleep(1500);
    ok(await C.evaluate(()=> window.__dbg3.status().state) !== 'error', 'restored from the trash: syncing carries on');
    // The library's folder itself trashed, then deleted for good (2.9.068,
    // report 2026-10-31-223227): Settings said "sign in again", though nobody
    // was signed out. A joined device knows the folder for the session, so
    // forget it, as opening the page again would.
    const topF = g.files.get((await C.evaluate(()=> window.__dbg.getRoot().settings.sharedLibrary.folderId)));
    const goneMsg = async(forget)=>{ await C.evaluate((f)=>{ if(f) window.__drive.forget(); return window.__dbg3.sync(); }, !!forget); await sleep(1500); return C.evaluate(()=> ({state: window.__dbg3.status().state, message: window.__dbg3.status().message})); };
    // First with the page still knowing the folder (2.9.069; on 2.9.068 kr37
    // got "The shared library has gone back"): its files then list as none.
    topF.trashed = true;
    for(const f of g.files.values()) if(f.parents && f.parents.length) f.__wasTrashed = f.trashed, f.trashed = true;
    const stTrashed = await goneMsg(false);
    const wbOpen = await C.evaluate(()=> [...document.querySelectorAll('.modal h3')].some(h=> /gone back/.test(h.textContent)));
    ok(stTrashed.state === 'error' && /no longer on Google Drive/.test(stTrashed.message) && !/sign in/.test(stTrashed.message) && !wbOpen, 'the library\'s folder put in Drive\'s trash while the page knew it: it says the folder is gone, not to sign in, and not "gone back" (' + stTrashed.message + ')');
    // And it shows: the main window's button says "Not syncing" (2.9.070,
    // report 2026-12-16-040946-c1bac7), and Settings' words stand out.
    const ind = await C.evaluate(()=>{ const b = document.getElementById('btnBackup'); return {text: b.textContent.trim(), warn: b.classList.contains('warn'), title: b.title}; });
    ok(/Not syncing/.test(ind.text) && ind.warn && /no longer on Google Drive/.test(ind.title), 'the main window says "Not syncing", with why: ' + JSON.stringify(ind));
    await C.evaluate(()=> document.getElementById('btnBackup').click()); await sleep(800);
    const shErr = await C.evaluate(()=>{ const p = document.getElementById('shStatus'); return p ? {err: p.classList.contains('sh-error'), weight: getComputedStyle(p).fontWeight, text: p.textContent} : null; });
    ok(shErr && shErr.err && +shErr.weight >= 600 && /no longer on Google Drive/.test(shErr.text), 'pressing it opens Settings → Shared library, where the words stand out: ' + JSON.stringify(shErr));
    await C.keyboard.press('Escape'); await sleep(300); // (closeSettingsPage isn't a global in Firefox)
    for(const f of g.files.values()) if('__wasTrashed' in f){ f.trashed = f.__wasTrashed; delete f.__wasTrashed; }
    ok(/no longer on Google Drive/.test((await goneMsg(true)).message), 'and so after a new start');
    g.files.delete(topF.id);
    const stDeleted = await goneMsg(true);
    ok(stDeleted.state === 'error' && /no longer on Google Drive/.test(stDeleted.message), 'deleted for good (Drive says 404): the same (' + stDeleted.message + ')');
    g.files.set(topF.id, topF); topF.trashed = false;
    const stBack = await goneMsg(true);
    ok(stBack.state !== 'error', 'restored: syncing carries on (' + stBack.message + ')');
    ok(!/Not syncing/.test(await C.evaluate(()=> document.getElementById('btnBackup').textContent)), 'and the button no longer says "Not syncing"');
    // Two devices saved one version at once and Drive's list was behind, so
    // both counted the save as theirs (2.8.007): the other's file, made just
    // before this one's, counts. This device's next sync finds that out and
    // merges against the version before: both devices' changes stay.
    await C.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree[0].name = 'Saved here'; await window.__dbg.saveState(); await window.__dbg3.sync(); }); await sleep(1500);
    const own = await C.evaluate(async()=>{ const b = await window.__shr.loadBase(); return {version: b.version, own: !!b.own, id: b.versionId}; });
    ok(own.own && !!own.id && g.files.has(own.id), 'a version this device saved on Drive keeps its file\'s ID: ' + JSON.stringify(own));
    const mineF = g.files.get(own.id);
    const prevDoc = await C.evaluate(async(v)=> (await window.__drive.fetch({op: 'state', version: String(v)})).json(), own.version - 1);
    prevDoc.tracks[0].name = 'Named on the other device';
    const otherId = 'fother' + Date.now();
    g.files.set(otherId, Object.assign({}, mineF, {id: otherId, name: mineF.name.slice(0, 6) + '.json', mimeType: 'application/json', appProperties: {by: 'Other'}, createdTime: new Date(Date.parse(mineF.createdTime) - 5000).toISOString(), data: Buffer.from(JSON.stringify(prevDoc))}));
    await C.evaluate(()=> window.__dbg3.sync()); await sleep(1500); await waitIdle(C);
    const afterTie = await C.evaluate(()=>{ const r = window.__dbg.getRoot(); return {pl: r.tree[0].name, tr: r.library.find(t=> t.name === 'Named on the other device') ? 1 : 0, log: window.__sharedLog().filter(l=> /two devices saved version/.test(l)).join(' | ')}; });
    ok(/two devices saved version \d+ at once and the other one's counts .*merged against version \d+, so neither one's changes are lost/.test(afterTie.log), 'the next sync finds the other device\'s file counts: ' + afterTie.log);
    ok(afterTie.pl === 'Saved here' && afterTie.tr === 1, 'both changes kept here: this device\'s and the other\'s (' + JSON.stringify({pl: afterTie.pl, tr: afterTie.tr}) + ')');
    const newest = [...g.files.values()].filter(f=> /^\d{6}\.json/.test(f.name) && f.parents.join() === mineF.parents.join() && !f.trashed).sort((x, y)=> y.name.localeCompare(x.name))[0];
    ok(parseInt(newest.name, 10) === own.version + 1, 'and sent up as version ' + (own.version + 1) + ' (' + newest.name + ')');
    const settled = await C.evaluate(async()=>{ const b = await window.__shr.loadBase(); b.savedAt = 0; await window.__shr.saveBase(b); await window.__dbg3.sync(); await new Promise(r=> setTimeout(r, 1500)); const a = await window.__shr.loadBase(); return {own: !!a.own, version: a.version}; });
    ok(!settled.own, 'a version that counts is settled once Drive has had a minute: ' + JSON.stringify(settled));
    // The marker beside the base (2.9.009): gone once settled, and a round reads the base only while it's there.
    const marks = await C.evaluate(async()=>{
      const out = {after: !!(await window.__early.mark()), reads: [await window.__early.settle(), await window.__early.settle()]};
      const b = await window.__shr.loadBase(); b.own = true; b.versionId = 'fsomething'; b.savedAt = Date.now(); await window.__shr.saveBase(b);
      out.marked = (await window.__early.mark() || {}).versionId; out.readsMarked = await window.__early.settle();
      delete b.own; delete b.versionId; delete b.savedAt; await window.__shr.saveBase(b);
      out.cleared = !(await window.__early.mark());
      return out;
    });
    ok(!marks.after && marks.reads.join() === '0,0', 'settled: no marker, and a round doesn\'t read the base (' + JSON.stringify(marks) + ')');
    ok(marks.marked === 'fsomething' && marks.readsMarked === 1 && marks.cleared, 'a save of its own marks it, and the round reads the base; another save takes the marker away');
    // Its two newest versions deleted for good from Drive (2.8.008): this
    // device stops, explains, and puts its library up, numbered after the
    // version it had.
    const stateDir = mineF.parents.join();
    const stateFiles = ()=> [...g.files.values()].filter(f=> f.parents.join() === stateDir && /^\d{6}\.json/.test(f.name) && !f.trashed);
    const had = Math.max(...stateFiles().map(f=> parseInt(f.name, 10)));
    for(const f of [...g.files.values()]) if(f.parents.join() === stateDir && parseInt(f.name, 10) > had - 2) g.files.delete(f.id);
    await C.evaluate(()=> window.__dbg3.sync()); await sleep(2500);
    const wbText = await C.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') ? document.querySelector('.modal').innerText : '');
    ok(/The shared library has gone back/.test(wbText) && new RegExp('now has version ' + (had - 2) + ' as its newest, but this device had already synced version ' + had).test(wbText) && /Google Drive’s trash, restore them from there instead/.test(wbText), 'two versions deleted for good from Drive: it asks, and mentions Drive\'s trash first: ' + JSON.stringify(wbText.slice(0, 300)));
    await C.evaluate(()=>{ const b = [...document.querySelectorAll('.modal button')].find(x=> x.textContent.trim() === 'Put this device’s library up as the newest'); if(b) b.click(); }); await sleep(2500); await waitIdle(C);
    const top2 = Math.max(...stateFiles().map(f=> parseInt(f.name, 10)));
    ok(top2 === had + 1 && await C.evaluate(()=> window.__dbg3.status().state) !== 'error', 'put up as version ' + top2 + ', after the ' + had + ' it had, and syncing again');
    // Joining while Drive lists no versions (2.8.009): this device with no
    // base again, and every version out of Drive's list (in its trash): the
    // library has recordings, so that isn't taken for a new library.
    await C.evaluate(()=> window.__shr.saveBase(null));
    const libBefore = await names(C), countBefore = stateFiles().length;
    stateFiles().forEach(f=> f.trashed = true);
    await C.evaluate(()=> window.__dbg3.sync()); await sleep(1000); await waitIdle(C);
    const noV = await C.evaluate(()=> ({state: window.__dbg3.status().state, message: window.__dbg3.status().message}));
    const madeNow = [...g.files.values()].filter(f=> f.parents.join() === stateDir && /^\d{6}\.json/.test(f.name) && !f.trashed).length;
    ok(noV.state === 'error' && /Google Drive lists no versions of this shared library, though it has recordings, so nothing was synced/.test(noV.message), 'joining while Drive lists no versions but the library has recordings: not taken for a new one (' + noV.message + ')');
    ok(madeNow === 0 && await names(C) === libBefore, 'nothing sent up as a version 1, nothing changed here');
    // Drive lists them again while it's still looking: it carries on.
    const syncing = C.evaluate(()=> window.__dbg3.sync());
    await sleep(2000);
    [...g.files.values()].filter(f=> f.parents.join() === stateDir).forEach(f=> f.trashed = false);
    await syncing; await sleep(1000); await waitIdle(C);
    const back = await C.evaluate(()=> ({state: window.__dbg3.status().state, log: window.__sharedLog().filter(l=> /looked again: version/.test(l)).join(' | ')}));
    ok(back.state !== 'error' && /looked again: version \d+/.test(back.log) && stateFiles().length === countBefore && await names(C) === libBefore, 'listed again while it looked: it carries on as usual (' + back.log + ')');
  } finally {
    console.log(fails ? fails + ' FAILED' : 'ALL OK');
    await b.close(); g.close(); php.kill();
  }
})();
