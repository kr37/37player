// Playing's own library (2.11.020; TODO #14, step 1's first part): Playing
// plays from a library that isn't the active one, from a read-only copy of
// its library record whose IDs carry the library ("~<library>~<id>"). Two
// libraries here share IDs on purpose (a track m0 and a playlist plM in
// each, as copied tracks and playlists do), with different recordings.
// - nothing of another library is read until it's asked for;
// - its copy: its own track and playlist under the shared IDs, the active
//   library's untouched; its album's loudness is its own;
// - one of its tracks plays its own recording; the log's lines carry its ID;
//   no Edit on Playing; the address is kept under the ID with its library;
// - at a track's end, a track with no recording here is passed by (never
//   fetched), a silence runs, the next track plays; pressed itself, a dialog
//   says where it is and what plays carries on;
// - nothing of it can be written (a put is refused);
// - a reload puts the session back, its library read again;
// - back in the active library, the copy is let go;
// - its library removed: nothing put back, and the start goes on.
//   node playlib.js        (needs only the http server of serve.sh; also STORE=opfs and STORE=desktop)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), os = require('os'), {execFileSync} = require('child_process');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p37-playlib-'));
const tone = (f, d)=>{ const out = path.join(tmp, f + '-' + d + '.mp3'); execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=' + f + ':d=' + d, '-c:a', 'libmp3lame', '-b:a', '64k', out]); return fs.readFileSync(out).toString('base64'); };
const MAIN = tone(300, 6), TWO_A = tone(500, 2), TWO_B = tone(600, 3);
const settle = async p=>{ for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); } await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); };
async function reloading(p, fn, arg){
  const nav = p.waitForNavigation({waitUntil: 'networkidle0', timeout: 20000});
  p.evaluate(fn, arg).catch(()=>{});
  await nav; await sleep(900);
}
const until = async (p, fn, arg, tries = 60)=>{ for(let i = 0; i < tries; i++){ if(await p.evaluate(fn, arg)) return true; await sleep(250); } return false; };
const errors = [];
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', ...(process.env.CHROME_ARGS || '').split(' ').filter(Boolean)]});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); errors.push(e.message); });
  p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__nextReadyMs = 300; window.__playableCheckMs = 600000; window.__noAutoConverter = true; });
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800); await settle(p);
  const mk = async (tracks, tree)=> p.evaluate(async(tracks, tree)=>{
    const R = window.__dbg.getRoot(), now = Date.now();
    R.tree = tree; R.library = []; delete R.settings.starterPlaylistId; R.settings.levelMode = 'album';
    for(const x of tracks){
      R.library.push({id: x.id, name: x.name, album: 'Alb', artist: 'Art', filename: x.id + '.mp3', duration: x.d, peaks: new Array(100).fill(0.4), loudness: {i: x.lufs, peak: 0.1}, addedAt: now});
      if(x.b64) await window.__dbg3.put('audio', {id: x.id, blob: new File([Uint8Array.from(atob(x.b64), c=> c.charCodeAt(0))], x.id + '.mp3', {type: 'audio/mpeg'})});
    }
    await window.__dbg.saveState();
  }, tracks, tree);
  // The first library: a track m0 (6 s) in a playlist plM.
  await mk([{id: 'm0', name: 'Main tone', d: 6, lufs: -10, b64: MAIN}],
    [{id: 'plM', kind: 'playlist', name: 'Main list', order: 0, items: [{id: 'i1', kind: 'track', refId: 'm0', order: 1}]}]);
  // A second library, "Two", with the same IDs for another track and playlist.
  await reloading(p, ()=> window.__lib.create('Two')); await settle(p);
  const two = await p.evaluate(()=> window.__lib.id());
  ok(two !== 'main', 'a second library, "Two" (' + two + ')');
  await mk([{id: 'm0', name: 'Two tone', d: 2, lufs: -30, b64: TWO_A}, {id: 't1', name: 'Gone', d: 5, lufs: -30, b64: null}, {id: 't2', name: 'Two last', d: 3, lufs: -30, b64: TWO_B}],
    [{id: 'fT', kind: 'folder', name: 'Folder', order: 0, children: [{id: 'plM', kind: 'playlist', name: 'Two list', order: 0, items: [
      {id: 'i1', kind: 'track', refId: 'm0', order: 1}, {id: 'i2', kind: 'track', refId: 't1', order: 2},
      {id: 'i3', kind: 'silence', seconds: 1, name: 'Breath', order: 3}, {id: 'i4', kind: 'track', refId: 't2', order: 4}]}]}]);
  await reloading(p, ()=> window.__lib.switchTo('main')); await settle(p);
  ok(await p.evaluate(()=> window.__lib.id()) === 'main', 'back in the first library');
  await p.evaluate(()=> window.__dbg.setMode('playing')); await sleep(400);
  ok((await p.evaluate(()=> window.__playLib.loaded())).length === 0, 'nothing of another library is read until it\'s asked for');

  // Its copy, and the lookups.
  const Q = (id)=> '~' + two + '~' + id;
  const c = await p.evaluate(async(two)=>{
    const L = window.__playLib, o = await L.load(two);
    return {loaded: L.loaded(), name: o.name, tracks: o.library.length, other: L.ctx(L.id(two, 'i1')), own: L.ctx('i1'), tOther: L.track(L.id(two, 'm0')), tOwn: L.track('m0'),
      node: L.node(L.id(two, 'plM')), ownNode: L.node('plM'), folder: L.node(L.id(two, 'fT')), here: L.here(two), id: L.id(two, 'i1'), ownId: L.id('main', 'i1'),
      parts: L.parts(L.id(two, 'i1')), lvlOther: L.level(L.id(two, 'm0')), lvlOwn: L.level('m0'), edit: [L.canEdit('main'), L.canEdit(two)]};
  }, two);
  console.log(JSON.stringify(c));
  ok(c.loaded.join() === two && c.name === 'Two' && c.tracks === 3, 'the copy of "Two" is loaded: its name and its 3 tracks');
  ok(c.id === Q('i1') && c.ownId === 'i1' && c.parts.lib === two && c.parts.id === 'i1', 'an ID of another library carries its library (' + c.id + '); the active library\'s is as it was');
  ok(c.other && c.other.pl === Q('plM') && c.other.plName === 'Two list' && c.other.ref === Q('m0'), 'its item is found in its own playlist, its track named by library too');
  ok(c.own && c.own.pl === 'plM' && c.own.plName === 'Main list' && c.own.ref === 'm0', 'the same ID in the active library still finds the active library\'s');
  ok(c.tOther && c.tOther.name === 'Two tone' && c.tOwn && c.tOwn.name === 'Main tone', 'one track ID, two libraries, two tracks: “Two tone” there, “Main tone” here');
  ok(c.node === 'Two list' && c.ownNode === 'Main list' && c.folder === 'Folder', 'its playlists and folders are found by their IDs');
  ok(c.here && c.here.join() === 'm0,t2', 'which of its recordings are on this device is known: ' + (c.here || []).join());
  ok(Math.abs(c.lvlOther - 12) < 0.01 && Math.abs(c.lvlOwn - (-8)) < 0.01, 'By album: its track takes its own library\'s album (+12 dB), the active one\'s its own (−8 dB): ' + c.lvlOther + ', ' + c.lvlOwn);
  ok(c.edit[0] === true && c.edit[1] === false, 'only the active library may be edited from here');

  // Playing from it.
  await p.evaluate((pl, it)=>{ window.__playLib.view(pl); return window.__playLib.play(it); }, Q('plM'), Q('i1'));
  await until(p, ()=> !window.__st().paused && window.__st().t > 0.15);
  const s1 = await p.evaluate(()=>({st: window.__st(), cur: window.__playLib.cur(), title: (document.querySelector('.now-playing-title') || {}).textContent || '', track: (document.querySelector('.now-playing-current-track') || {}).textContent || '',
    edit: !!document.getElementById('btnEditThisPlaylist'), rows: [...document.querySelectorAll('#playingTrackList .item-row .tn')].map(x=> x.firstChild.textContent), urls: window.__playLib.urls(), sess: window.__playLib.session(), banner: !!document.querySelector('.mismatch-banner'),
    log: window.__playLib.entries().filter(e=> /start “/.test(e.l)).slice(-1)[0]}));
  console.log(JSON.stringify(s1));
  ok(s1.cur === Q('i1') && !s1.st.paused, 'another library\'s item is the one playing (' + s1.cur + ')');
  ok(Math.abs(s1.st.d - 2) < 0.3, 'its own recording plays (2 s long; the active library\'s under the same ID is 6 s): ' + s1.st.d);
  ok(/Two list/.test(s1.title) && s1.track === 'Two tone' && s1.rows.join('|') === 'Two tone|Gone|Breath|Two last' && !s1.banner, 'Playing shows its playlist and its tracks');
  ok(!s1.edit, 'no Edit on Playing for another library\'s playlist');
  ok(s1.urls.includes(Q('m0')) && !s1.urls.includes('m0'), 'its address is kept under its ID with its library: ' + s1.urls.join());
  ok(s1.log && /start “Two tone”/.test(s1.log.l) && s1.log.b === two, 'the log\'s start line carries that library\'s ID (' + (s1.log && s1.log.b) + ')');
  ok(s1.sess.currentItemId === Q('i1') && s1.sess.viewedPlaylistId === Q('plM'), 'the session is kept with its library');

  // The track's end: "Gone" (no recording here) is passed by, the silence runs, "Two last" plays.
  const moved = await until(p, (it)=> window.__playLib.cur() === it && !window.__st().paused && window.__st().t > 0.15, Q('i4'), 80);
  const s2 = await p.evaluate(()=>({cur: window.__playLib.cur(), d: window.__st().d, modal: !!document.querySelector('.modal-backdrop.show .modal, .modal.show'), passed: window.__playLib.entries().filter(e=> /passed by/.test(e.l)), bg: window.__bglog().filter(l=> /Gone|fetch/.test(l))}));
  console.log(JSON.stringify(s2));
  ok(moved && Math.abs(s2.d - 3) < 0.3, 'at the track\'s end the playlist went on to “Two last”, past the silence');
  ok(s2.passed.length === 1 && /passed by “Gone”/.test(s2.passed[0].l) && s2.passed[0].b === two, 'the track with no recording here was passed by, said once in the log under its library: ' + (s2.passed[0] || {}).l);
  ok(!s2.bg.length, 'nothing was fetched for it');
  // Pressed itself: a dialog, and what plays carries on.
  await p.evaluate((it)=> window.__playLib.play(it), Q('i2')); await sleep(600);
  const s3 = await p.evaluate(()=>({cur: window.__playLib.cur(), paused: window.__st().paused, body: (document.getElementById('audioMissingBody') || {}).textContent || ''}));
  console.log(JSON.stringify(s3));
  ok(/“Gone” has no recording on this device/.test(s3.body) && /“Two”/.test(s3.body), 'pressed itself, a dialog says it isn\'t on this device and names its library');
  ok(s3.cur === Q('i4') && !s3.paused, 'and what was playing carries on');
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  // Next from the first track passes it by too (paused: queued).
  await p.evaluate(()=> document.getElementById('audioEl').pause()); await sleep(200);
  await p.evaluate((it)=> window.__playLib.queue(it), Q('i1')); await sleep(500);
  await p.evaluate(()=> window.__playLib.userSkip(1)); await sleep(700);
  ok(await p.evaluate(()=> window.__playLib.cur()) === Q('i3'), 'Next from the first track passes it by: the silence is queued');
  // Read-only.
  const put = await p.evaluate((id)=> window.__dbg3.put('audio', {id, blob: new Blob(['x'])}).then(()=> 'written', e=> String(e && e.message)), Q('m0'));
  ok(/aren't changed from here/.test(put), 'nothing of another library can be written from here: ' + put);

  // A reload puts the session back, its library read again.
  await p.evaluate((it)=> window.__playLib.play(it), Q('i4'));
  await until(p, ()=> !window.__st().paused && window.__st().t > 0.6);
  await p.evaluate(()=> document.getElementById('audioEl').pause()); await sleep(700);
  await p.reload({waitUntil: 'networkidle0'}); await sleep(1500); await settle(p);
  await p.evaluate(()=> window.__dbg.setMode('playing')); await sleep(500);
  const s4 = await p.evaluate(()=>({lib: window.__lib.id(), cur: window.__playLib.cur(), viewed: window.__playLib.viewed(), loaded: window.__playLib.loaded(), st: window.__st(), title: (document.querySelector('.now-playing-title') || {}).textContent || '', banner: !!document.querySelector('.mismatch-banner')}));
  console.log(JSON.stringify(s4));
  ok(s4.lib === 'main' && s4.cur === Q('i4') && s4.viewed === Q('plM') && s4.loaded.join() === two, 'after a reload, still in the first library, the other library\'s item is put back');
  ok(/Two list/.test(s4.title) && !s4.banner && s4.st.paused && Math.abs(s4.st.d - 3) < 0.3 && s4.st.t > 0.3, 'its playlist is shown and its recording is in the player, paused where it was (' + s4.st.t.toFixed(1) + ' s)');
  await p.evaluate(()=> document.getElementById('btnPlay').click());
  ok(await until(p, ()=> !window.__st().paused), 'Play plays it on');

  // Back in the active library: the copy is let go.
  await p.evaluate(()=>{ window.__playLib.view('plM'); return window.__playLib.play('i1'); });
  await until(p, ()=> !window.__st().paused && window.__st().t > 0.15);
  await p.evaluate(()=>{ window.__dbg.render(); window.__dbg.render(); });
  ok((await p.evaluate(()=> window.__playLib.loaded())).join() === two && await p.evaluate(()=> window.__playLib.railOpen()) === two, 'its copy stays while its header is the open one on the rail (2.11.021)');
  await p.evaluate(()=> window.__playLib.press('main')); await sleep(300);
  const s5 = await p.evaluate(()=>({cur: window.__playLib.cur(), loaded: window.__playLib.loaded(), d: window.__st().d, edit: !!document.getElementById('btnEditThisPlaylist'), urls: window.__playLib.urls(), log: window.__playLib.entries().filter(e=> /start “Main tone”/.test(e.l)).slice(-1)[0], bg: window.__bglog().filter(l=> /Playing: /.test(l)).slice(-2), bgTags: window.__playLib.bgEntries().filter(e=> /Playing: /.test(e.l)).map(e=> e.b)}));
  console.log(JSON.stringify(s5));
  ok(s5.cur === 'i1' && Math.abs(s5.d - 6) < 0.3 && s5.edit, 'the active library\'s own playlist plays its own recording (6 s), with Edit');
  ok(s5.log && s5.log.b === 'main', 'its log line carries the active library\'s ID');
  ok(!s5.loaded.length && s5.urls.join() === 'm0', 'the other library\'s copy and its address are let go: ' + s5.bg.join(' / '));
  ok(s5.bgTags.length > 0 && s5.bgTags.every(x=> x === two), 'the background log\'s lines about that library are under its own ID (2.11.024), so its name goes only with its own logs');

  // Its library removed while the session points into it: nothing put back.
  await p.evaluate(()=> document.getElementById('audioEl').pause());
  await p.evaluate(async(pl, it)=>{ await window.__playLib.load(window.__playLib.parts(it).lib); window.__playLib.view(pl); await window.__playLib.play(it); }, Q('plM'), Q('i4'));
  await until(p, ()=> !window.__st().paused && window.__st().t > 0.3);
  await p.evaluate(()=> document.getElementById('audioEl').pause()); await sleep(700);
  ok(await p.evaluate(()=> window.__playLib.session().currentItemId) === Q('i4'), 'the session points into the other library again');
  await p.evaluate((two)=>{ const reg = window.__lib.list(); reg.list = reg.list.filter(l=> l.id !== two); reg.deleted = (reg.deleted || []).concat(two); localStorage.setItem('37player.libraries', JSON.stringify(reg)); }, two);
  const before = errors.length;
  await p.reload({waitUntil: 'networkidle0'}); await sleep(1500); await settle(p);
  await p.evaluate(()=> window.__dbg.setMode('playing')); await sleep(400);
  const s6 = await p.evaluate(()=>({cur: window.__playLib.cur(), viewed: window.__playLib.viewed(), loaded: window.__playLib.loaded(), log: window.__playLib.entries().filter(e=> /nothing put back/.test(e.l)).slice(-1)[0], rail: !!document.querySelector('nav.rail .playlist-row')}));
  console.log(JSON.stringify(s6));
  ok(s6.cur === null && !s6.loaded.length && errors.length === before, 'its library gone: nothing is put back, no error, and the start goes on');
  ok(s6.log && /nothing put back from another library/.test(s6.log.l) && s6.rail, 'the log says why, and Playing shows the active library');
  ok(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
