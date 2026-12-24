// Receive updates only: a followed library's manners (2.12.013; kr37, 22 Dec
// 2026: "I could see possibly treating a local 'Receive updates only'
// library the same as a follow"). Until then a device that only receives
// let every change be made and put it back at the next round.
// - switched on from Edit Playlists: the editing tabs dim at once, Settings
//   stays, and closing it lands on Playing;
// - the lock on its header (with a second library here) is shut, and its
//   press says what this is and how to make changes (kr37's words,
//   2.12.014), with View settings for the switch;
// - Edit Playlists, Library, an import by either door and a conversion are
//   refused with the same words, and what plays goes on playing;
// - Import / Export keeps what reads, and Shared library; Settings keeps
//   History and Backups, and Library cleanup and File conversion say it;
// - the round still writes: another device's change arrives;
// - with a PIN, the way to the switch asks for it; switched off, the lock
//   opens and Edit Playlists does;
// - a reload that was in Edit Playlists comes back on Playing.
//   node receiveonly.js <join code>   (needs serve.sh: the app on 8861, sync.php on 8870)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), os = require('os'), {execFileSync} = require('child_process');
const APP = 'http://localhost:8861/37-player.html', CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modal = p=> p.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') ? (document.querySelector('.modal')?.innerText || '') : '').catch(()=> '');
const waitFor = async (p, fn, ms, arg)=>{ for(let k=0; k<ms/200; k++){ try{ if(await p.evaluate(fn, arg)) return true; }catch(err){} await sleep(200); } return false; };
const waitModal = async (p, re, ms)=>{ for(let k=0; k<(ms||8000)/200; k++){ const m = await modal(p); if(re.test(m)) return m; await sleep(200); } return await modal(p); };
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer, pend: Object.keys((window.__dbg3.pending()||{audio:{}}).audio).length})); if((s.st==='idle'||s.st==='error') && !s.tr && !s.pend) return s; await sleep(250); } return 'timeout'; };
const settle = async p=>{ for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); } await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p37-receiveonly-'));
const tone = (f, d)=>{ const out = path.join(tmp, f + '-' + d + '.mp3'); execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=' + f + ':d=' + d, '-c:a', 'libmp3lame', '-b:a', '64k', out]); return fs.readFileSync(out).toString('base64'); };
const TONE = tone(300, 30), OTHER = tone(500, 5);
async function device(b, name){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  await p.evaluateOnNewDocument(()=>{ window.__nextReadyMs = 300; window.__playableCheckMs = 600000; window.__noAutoConverter = true; window.__noHeadsUp = true; try{ localStorage.setItem('37player.playingAutoHide', '0'); }catch(e){} });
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
const railNow = p=> p.evaluate(()=>{
  const rail = document.getElementById('rail');
  return {heads: [...rail.querySelectorAll('.rail-lib-head')].map(h=>({name: h.querySelector('.rail-lib-name').textContent, open: h.classList.contains('open'), lock: (l=> l ? l.dataset.lock + ':' + l.tagName : '')(h.querySelector('.rail-lib-lock')), title: (h.querySelector('.rail-lib-lock') || {}).title || ''})),
    rows: [...rail.querySelectorAll('.folder-head .fname, .playlist-row .pname')].map(x=> x.textContent)};
});
const clickRail = (p, name)=> p.evaluate((name)=>{ const el = [...document.querySelectorAll('#rail .folder-head .fname, #rail .playlist-row .pname')].find(e=> e.textContent === name); if(!el) return false; el.parentElement.dispatchEvent(new MouseEvent('click', {bubbles: true})); return true; }, name);
const screen = p=> p.evaluate(()=>({playing: document.getElementById('tabPlaying').classList.contains('active'), editor: document.getElementById('editorScreen').style.display !== 'none', library: document.getElementById('libraryScreen').style.display !== 'none',
  settings: !!document.getElementById('settingsPage'), dim: getComputedStyle(document.getElementById('tabEditing')).opacity + '/' + getComputedStyle(document.getElementById('tabLibrary')).opacity, mark: document.body.classList.contains('lib-read-only')}));
const buttons = p=> p.evaluate(()=> [...document.querySelectorAll('.modal .ask-buttons button')].map(b=> b.textContent).join('|'));
const toShared = async p=>{ await p.evaluate(()=>{ const n = [...document.querySelectorAll('.settings-nav-item')].find(x=> /^Shared library$/.test(x.textContent.trim())); n.click(); }); await sleep(400); await p.evaluate(()=>{ const d = document.getElementById('shMore'); if(d && !d.open) d.open = true; }); await sleep(200); };
const SENTENCE = /This device only receives this shared library: it sends no changes\./;
const NOEDIT = /To make changes, either turn off the read-only setting “Receive updates only”, or make the changes on a device that’s set to read-write\./; // (kr37's words, 2.12.014)
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', ...(process.env.CHROME_ARGS || '').split(' ').filter(Boolean)]});
  try{
    // ---- a device that sends: a track and two playlists, shared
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
    ok(await waitFor(S, ()=> window.__dbg3.status().version >= 1 && window.__dbg3.status().state === 'idle', 30000), 'the device that sends shared its library: version ' + await S.evaluate(()=> window.__dbg3.status().version));
    await waitIdle(S);
    // ---- the room's laptop joins, and has a library of its own beside it
    const R = await device(b, 'R');
    await R.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
    await R.evaluate((c,u)=> window.__dbg3.join(u, c, 'Room laptop'), CODE, URL_SYNC); await waitIdle(R);
    ok(await waitFor(R, ()=> window.__dbg.getRoot().library.length === 1 && window.__dbg.getRoot().tree.length === 2, 30000), 'the room\'s laptop has the shared library: one track, two playlists');
    await waitIdle(R); await sleep(1500); await waitIdle(R);
    const shared = await R.evaluate(()=> window.__lib.id());
    await reloading(R, ()=>{ R.evaluate(()=>{ window.__lib.create('Own'); }).catch(()=>{}); }); await settle(R);
    await R.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.library = []; r.tree = [{id: 'plO', kind: 'playlist', name: 'Mine', order: 0, items: [{id: 'o1', kind: 'silence', seconds: 30, name: 'Sit', order: 1}]}]; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
    await reloading(R, ()=>{ R.evaluate((id)=>{ window.__lib.switchTo(id); }, shared).catch(()=>{}); }); await settle(R);
    await R.evaluate(()=> window.__dbg.setMode('playing')); await sleep(400);
    let r = await railNow(R);
    ok(r.heads.length === 2 && r.heads[0].lock === 'open:SPAN' && r.heads[1].lock === 'shut:BUTTON' && await R.evaluate(()=> window.__follow.canEdit()) === true, 'sending its changes as every device does to begin with: its lock is open, the other library\'s shut: ' + r.heads.map(h=> h.name + ' ' + h.lock).join(', '));

    // ---- switched on from Edit Playlists
    await R.evaluate(()=>{ window.__dbg.setMode('editing'); document.getElementById('btnSettings').click(); }); await sleep(500);
    await toShared(R);
    await R.evaluate(()=> document.getElementById('shReceiveOnly').click()); await sleep(400);
    let s = await screen(R);
    ok(s.mark && s.dim === '0.5/0.5' && s.settings && s.editor, 'Receive updates only switched on: the two editing tabs dim at once, and Settings stays open where it was: ' + JSON.stringify(s));
    const note = await R.evaluate(()=> document.getElementById('shReceiveOnly').closest('.settings-row').nextElementSibling.textContent);
    ok(/takes the shared library as it is and sends nothing\. While this is on, nothing in the library can be changed here: Edit Playlists, Library and Import say so instead of opening\./.test(note), 'the switch\'s note says what it closes: ' + note);
    await R.screenshot({path: 'shots/receiveonly-switch.png'});
    await R.evaluate(()=> document.getElementById('settingsClose').click()); await sleep(600);
    s = await screen(R);
    ok(s.playing && !s.editor && !s.library && !s.settings && !(await modal(R)), 'Settings closed: Playing, where such a library lives, with nothing said: ' + JSON.stringify(s));
    ok(await R.evaluate(()=> window.__follow.canEdit()) === false, 'asked of the library: it can\'t be edited here');

    // ---- the lock
    r = await railNow(R);
    ok(r.heads[0].lock === 'shut:BUTTON' && SENTENCE.test(r.heads[0].title) && r.heads[1].lock === 'shut:BUTTON' && r.rows.join() === 'Morning,Evening', 'its lock is shut, the open library though it is, and says why: ' + r.heads[0].title);
    await R.evaluate(()=> document.querySelector('#rail .rail-lib-head .rail-lib-lock').click());
    let m = await waitModal(R, SENTENCE);
    ok(/^Receive updates only/.test(m) && SENTENCE.test(m) && NOEDIT.test(m) && !/next sync/.test(m), 'the lock\'s press says what this is and how to make changes, in kr37\'s words: ' + m.replace(/\n/g, ' | ').slice(0, 330));
    const em = await R.evaluate(()=>{ const e = document.querySelector('.modal #receiveOnlySentence em'); return e ? e.textContent + ':' + getComputedStyle(e).fontStyle : ''; });
    ok(em === 'receives:italic' && !/[<>]/.test(r.heads[0].title), '"receives" is in italics there, and the lock\'s own title carries no markup: ' + em);
    ok(await buttons(R) === 'OK|View settings', 'with OK, and View settings for the switch: ' + await buttons(R));
    await R.screenshot({path: 'shots/receiveonly-lock.png'});
    await clickText(R, '.modal button', '^OK$'); await sleep(800);
    ok((await railNow(R)).heads[0].open && (await screen(R)).playing, 'the lock\'s press wasn\'t the header\'s: its list stays open');

    // ---- playing, and every door that would change it
    await clickRail(R, 'Morning'); await sleep(500);
    ok(await R.evaluate(()=> !document.getElementById('btnEditThisPlaylist')), 'a playlist of it on Playing has no Edit');
    await R.evaluate(()=> document.getElementById('btnStartPlaylist').click());
    ok(await waitFor(R, ()=> !window.__st().paused && window.__st().t > 0.15, 10000), 'Play plays it');
    await R.evaluate(()=> document.getElementById('tabEditing').click());
    m = await waitModal(R, SENTENCE);
    s = await screen(R);
    ok(SENTENCE.test(m) && NOEDIT.test(m) && s.playing && !s.editor && await R.evaluate(()=> !window.__st().paused), 'Edit Playlists doesn\'t open: the same words, Playing stays, and what plays goes on playing');
    await clickText(R, '.modal button', '^OK$'); await sleep(800);
    await R.evaluate(()=> document.getElementById('tabLibrary').click());
    m = await waitModal(R, SENTENCE);
    ok(SENTENCE.test(m) && !(await screen(R)).library, 'Library says the same and doesn\'t open');
    await clickText(R, '.modal button', '^OK$'); await sleep(800);
    const before = await R.evaluate(()=> JSON.stringify(window.__dbg.getRoot().library.map(t=> [t.id, t.filename, t.name])));
    const hand = (how)=> R.evaluate((b64, how)=>{ const f = [new File([Uint8Array.from(atob(b64), c=> c.charCodeAt(0))], 'new.mp3', {type: 'audio/mpeg'})]; if(how === 'folder') window.__dbg.bulkImportFolder(f); else window.__follow.importFiles(f); }, OTHER, how);
    await hand('folder'); m = await waitModal(R, SENTENCE);
    ok(SENTENCE.test(m), 'a folder handed to it to import is refused with the same words');
    await clickText(R, '.modal button', '^OK$'); await sleep(800);
    await hand('files'); m = await waitModal(R, SENTENCE);
    ok(SENTENCE.test(m), 'and so are files');
    await clickText(R, '.modal button', '^OK$'); await sleep(800);
    await R.evaluate(()=> window.__follow.convert(window.__dbg.getRoot().library.map(t=> t.id))); await sleep(400);
    ok(await R.evaluate(()=> JSON.stringify(window.__dbg.getRoot().library.map(t=> [t.id, t.filename, t.name]))) === before && !(await modal(R)), 'nothing was imported, and a conversion asked for does nothing and asks nothing');
    ok(await R.evaluate(()=> !window.__st().paused), 'still playing through all of it');

    // ---- Import / Export keeps what reads, and the way to the switch
    await R.evaluate(()=> window.__copyLib.ie()); await sleep(300);
    const ie = await R.evaluate(()=>({ids: [...document.querySelectorAll('.modal .ie-action')].map(x=> x.id).join(), note: (document.getElementById('ieReceiveOnly') || {}).textContent || ''}));
    ok(ie.ids === 'ieExport,ieOffering,ieCopyLib,ieShared' && SENTENCE.test(ie.note) && !/[<>]/.test(ie.note), 'Import / Export: Export, Open an offering, Copy to another library and Shared library; no Import, no restore: ' + ie.ids);
    await R.screenshot({path: 'shots/receiveonly-ie.png'});
    await R.evaluate(()=> document.getElementById('ieShared').click()); await sleep(700);
    s = await screen(R);
    ok(s.settings && s.playing && !s.editor && await R.evaluate(()=> window.__follow.section()) === 'shared' && await R.evaluate(()=> !!document.getElementById('shReceiveOnly') && document.getElementById('shReceiveOnly').checked), 'its Shared library opens Settings there, over Playing: no Edit Playlists to go through');
    // ---- Settings: all of it stays; Library cleanup and File conversion say it
    const nav = await R.evaluate(()=> [...document.querySelectorAll('.settings-nav-item')].map(x=> x.textContent.trim()));
    ok(['Undo history', 'Library', 'Shared library', 'Playback', 'Library cleanup', 'File conversion', 'Backups'].every(x=> nav.includes(x)), 'Settings keeps every section: ' + nav.join(', '));
    for(const [id, name] of [['cleanup', 'Library cleanup'], ['standardization', 'File conversion']]){
      await R.evaluate((id)=> window.__follow.goSection(id), id); await sleep(500);
      const t = await R.evaluate(()=>({text: document.getElementById('settingsBody').innerText, go: (document.getElementById('receiveOnlyGo') || {}).textContent || '', n: document.querySelectorAll('#settingsBody button, #settingsBody input, #settingsBody select').length}));
      ok(SENTENCE.test(t.text) && NOEDIT.test(t.text) && t.go === 'Shared library' && t.n === 1, name + ' says the same instead of its controls, with one button, Shared library, to the switch');
    }
    await R.screenshot({path: 'shots/receiveonly-cleanup.png'});
    await R.evaluate(()=> document.getElementById('receiveOnlyGo').click()); await sleep(600);
    ok(await R.evaluate(()=> window.__follow.section()) === 'shared' && await R.evaluate(()=> document.getElementById('shMore').open && document.getElementById('shReceiveOnly').checked), 'that button opens Shared library with More unfolded, the switch in sight');
    await R.evaluate(()=> window.__follow.goSection('backups')); await sleep(500);
    ok(await R.evaluate(()=> document.querySelector('#settingsContent .settings-h2').textContent) === 'Backups' && !SENTENCE.test(await R.evaluate(()=> document.getElementById('settingsBody').innerText)), 'Backups is its own page still');
    await R.evaluate(()=>{ const n = [...document.querySelectorAll('.settings-nav-item')].find(x=> /^Undo history$/.test(x.textContent.trim())); n.click(); });
    ok(await waitFor(R, ()=> !!document.getElementById('historyPage'), 8000), 'and History opens, to look');
    await R.evaluate(()=> document.getElementById('histClose').click()); await sleep(600);
    ok(!(await screen(R)).settings && (await screen(R)).playing, '(History takes Settings\' place; closed, Playing is there)');

    // ---- the round still writes it: another device's change arrives, and playing goes on
    await S.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.library[0].name = 'Renamed at the office'; r.tree.push({id: 'plC', kind: 'playlist', name: 'Noon', order: 2, items: [{id: 'c1', kind: 'silence', seconds: 5, name: 'gap', order: 0}]}); await window.__dbg.saveState(); });
    await S.evaluate(()=> window.__dbg3.sync()); await waitIdle(S);
    await R.evaluate(()=> window.__dbg3.sync()); await waitIdle(R); await sleep(800);
    ok(await R.evaluate(()=> window.__dbg.getRoot().library[0].name === 'Renamed at the office' && window.__dbg.getRoot().tree.some(n=> n.name === 'Noon')), 'a change made on the device that sends arrives here as before');
    ok(await waitFor(R, ()=> [...document.querySelectorAll('#rail .playlist-row .pname')].some(x=> x.textContent === 'Noon'), 6000), 'and shows on the rail');
    ok(await R.evaluate(()=> !window.__st().paused), 'what was playing still plays');

    // ---- with a PIN: the way to the switch asks for it
    await R.evaluate(async()=>{ window.__dbg.getRoot().settings.pin = '1234'; await window.__dbg.saveState(); });
    await reloading(R, ()=> R.reload()); await settle(R);
    s = await screen(R);
    ok(s.playing && s.mark && s.dim === '0.5/0.5' && !(await modal(R)), 'after a reload: Playing, the tabs dimmed from the start: ' + JSON.stringify(s));
    await R.evaluate(()=> document.querySelector('#rail .rail-lib-head .rail-lib-lock').click());
    m = await waitModal(R, SENTENCE);
    ok(SENTENCE.test(m), 'with a PIN set, the lock says the same, no word about the PIN');
    await clickText(R, '.modal button', '^View settings$');
    ok(await waitFor(R, ()=> !!document.getElementById('pinInput2'), 6000) && !(await screen(R)).settings, 'View settings from there asks for the PIN first');
    await R.evaluate(()=>{ document.getElementById('pinInput2').value = '1234'; document.getElementById('pinGo2').click(); }); await sleep(800);
    ok((await screen(R)).settings && await R.evaluate(()=> window.__follow.section()) === 'shared' && await R.evaluate(()=> document.getElementById('shMore').open), 'the PIN entered: Settings → Shared library, More unfolded');
    // ---- switched off: the lock opens and Edit Playlists does
    await R.evaluate(()=> document.getElementById('shReceiveOnly').click()); await sleep(400);
    s = await screen(R);
    ok(!s.mark && s.dim === '1/1', 'switched off: the tabs are whole again at once: ' + s.dim);
    await R.evaluate(()=> document.getElementById('settingsClose').click()); await sleep(600);
    r = await railNow(R);
    ok(r.heads[0].lock === 'open:SPAN' && await R.evaluate(()=> window.__follow.canEdit()) === true, 'its lock is open again');
    await R.evaluate(()=> document.getElementById('tabEditing').click()); await sleep(600);
    s = await screen(R);
    ok(s.editor && !(await modal(R)), 'and Edit Playlists opens');

    // ---- a reload that was in Edit Playlists, with the switch on meanwhile: Playing
    await R.evaluate(async()=>{ window.__dbg.getRoot().settings.sharedLibrary.receiveOnly = true; await window.__dbg.saveState(); });
    await reloading(R, ()=> R.reload()); await sleep(1200);
    s = await screen(R);
    m = await modal(R);
    ok(s.playing && !s.editor && s.mark && !/PIN/.test(m) && !SENTENCE.test(m), 'reloaded from Edit Playlists with Receive updates only on: Playing, with no PIN asked and nothing said: ' + JSON.stringify(s) + ' ' + JSON.stringify(m.slice(0, 80)));

    // ---- a copy into it from the other library here (2.12.030): refused before anything is handed over
    const own = await R.evaluate(()=> window.__lib.list().list.find(l=> l.name === 'Own').id);
    await reloading(R, ()=>{ R.evaluate((id)=>{ window.__lib.switchTo(id); }, own).catch(()=>{}); }); await settle(R);
    const copyInto = async ()=>{
      await R.evaluate(()=> window.__copyLib.open()); await sleep(300);
      const name = await R.evaluate((id)=>{ const to = document.getElementById('copyTo'), i = [...to.options].findIndex(o=> o.value === id); to.selectedIndex = i; to.dispatchEvent(new Event('change')); return i > 0 ? to.options[i].textContent : null; }, shared);
      await R.evaluate(()=> document.getElementById('copyGo').click());
      return name;
    };
    const sharedName = await copyInto();
    m = await waitModal(R, /only receives its shared library on this device/);
    ok(sharedName && /^Receive updates only/.test(m.trim()) && m.includes('“' + sharedName + '” only receives its shared library on this device, so nothing can be copied into it here.') && /turn off the read-only setting “Receive updates only”/.test(m), 'a copy into it from the other library here is refused, the library named: ' + m.replace(/\n/g, ' | ').slice(0, 230));
    ok(await R.evaluate(()=> document.querySelector('#copyReceiveOnlySentence em')?.textContent) === 'receives' && !/PIN/.test(m), 'the same lean on "receives", and its PIN isn\'t asked for first');
    await R.screenshot({path: 'shots/receiveonly-copy.png'});
    ok(await R.evaluate((id)=> window.__copyLib.waitingIn(id), shared) === 0, 'nothing was handed over to it');
    await clickText(R, '.modal button', '^OK$'); await sleep(400);
    ok(!(await modal(R)) && await R.evaluate(()=> window.__lib.id()) === own, 'OK: back in the library it was copied from, nothing else said');
    ok(await R.evaluate(()=> window.__dlogs.bg().some(e=> /receive updates only: a copy into “.+” was asked for and refused/.test(e.l))), 'the background log notes the copy refused');
    await copyInto();
    m = await waitModal(R, /only receives its shared library on this device/);
    await reloading(R, ()=>{ clickText(R, '.modal button', '^Open “').catch(()=>{}); }); await settle(R);
    ok(await R.evaluate(()=> window.__lib.id()) === shared && (await screen(R)).mark, 'its other button opens that library, where the lock leads to the switch');
    // with the switch off there, the copy goes
    await R.evaluate(async()=>{ delete window.__dbg.getRoot().settings.sharedLibrary.receiveOnly; await window.__dbg.saveState(); });
    await reloading(R, ()=>{ R.evaluate((id)=>{ window.__lib.switchTo(id); }, own).catch(()=>{}); }); await settle(R);
    await copyInto();
    m = await waitModal(R, /PIN|Copied to/, 15000);
    if(/PIN/.test(m)){ await R.evaluate(()=>{ document.getElementById('otherPinInput').value = '1234'; document.getElementById('otherPinGo').click(); }); m = await waitModal(R, /Copied to/, 15000); }
    ok(/Copied to/.test(m) && await R.evaluate((id)=> window.__copyLib.waitingIn(id), shared) === 1, 'with the switch off there, the copy goes (past its PIN): ' + m.replace(/\n/g, ' | ').slice(0, 90));
  }catch(err){ console.log('FAIL threw: ' + (err && err.stack || err)); fails++; }
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close();
})();
