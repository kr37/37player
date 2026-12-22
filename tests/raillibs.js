// Several libraries on Playing's rail (2.11.021; TODO #14, step 1's second
// part): a header for each library with a chevron, one open at a time, any
// library's playlists playable; only the active one edits.
// - one library: no headers at all;
// - two: the active one on top and open, the other closed; nothing of the
//   other is read until its header is pressed;
// - pressing it opens it and closes the first; its folders and playlists are
//   listed; a playlist of it shows on Playing with no Edit, a track with no
//   recording here marked; it plays;
// - with its header closed, the playing bars show on it; the active library's
//   playlist then opens in the overlay, and Play from here goes back to the
//   active library, whose bars-less header… and the other's copy is let go;
// - a reload with the other library's playlist queued opens its header;
// - a library that can't be read keeps its header, greyed, with a line saying
//   why; the header that was open stays open;
// - many libraries: past half the rail's height the whole rail scrolls;
// - removing a library that's playing says so in the question, and stops it;
// - a phone: the headers are in the drawer.
//   node raillibs.js        (needs only the http server of serve.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), os = require('os'), {execFileSync} = require('child_process');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p37-raillibs-'));
const tone = (f, d)=>{ const out = path.join(tmp, f + '-' + d + '.mp3'); execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=' + f + ':d=' + d, '-c:a', 'libmp3lame', '-b:a', '64k', out]); return fs.readFileSync(out).toString('base64'); };
const MAIN = tone(300, 30), TWO = tone(500, 30);
const settle = async p=>{ for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); } await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); };
async function reloading(p, fn, arg){
  const nav = p.waitForNavigation({waitUntil: 'networkidle0', timeout: 20000});
  p.evaluate(fn, arg).catch(()=>{});
  await nav; await sleep(900);
}
const until = async (p, fn, arg, tries = 60)=>{ for(let i = 0; i < tries; i++){ if(await p.evaluate(fn, arg)) return true; await sleep(250); } return false; };
const errors = [];
// The rail as it's drawn: each header (name, open, greyed, bars, the line under it) and the rows of the open list.
const railNow = p=> p.evaluate(()=>{
  const rail = document.getElementById('rail');
  const heads = [...rail.querySelectorAll('.rail-lib-head')].map(h=>({lib: h.dataset.lib, name: h.querySelector('.rail-lib-name').textContent, open: h.classList.contains('open'), grey: h.classList.contains('unreadable'), bars: !!h.querySelector('.playing-marker'), lock: (l=> l ? l.dataset.lock + ':' + l.tagName : '')(h.querySelector('.rail-lib-lock')), why: h.nextElementSibling && h.nextElementSibling.classList.contains('rail-lib-why') ? h.nextElementSibling.textContent : ''}));
  const body = rail.querySelector('.rail-lib-body');
  return {libs: rail.classList.contains('has-libs'), flow: rail.classList.contains('flow'), heads, bodyLib: body ? body.dataset.lib : null,
    rows: [...rail.querySelectorAll('.folder-head .fname, .playlist-row .pname')].map(x=> x.textContent), note: (rail.querySelector('.rail-lib-note') || {}).textContent || '',
    bodyScrolls: body ? getComputedStyle(body).overflowY : '', railScrolls: getComputedStyle(rail).overflowY};
});
const pressHead = (p, name)=> p.evaluate((name)=>{ const h = [...document.querySelectorAll('#rail .rail-lib-head')].find(h=> h.querySelector('.rail-lib-name').textContent === name); if(h) h.click(); return !!h; }, name);
const clickRail = (p, name, dbl)=> p.evaluate((name, dbl)=>{ const el = [...document.querySelectorAll('#rail .folder-head .fname, #rail .playlist-row .pname')].find(e=> e.textContent === name); if(!el) return false; const row = el.parentElement; row.dispatchEvent(new MouseEvent(dbl ? 'dblclick' : 'click', {bubbles: true})); return true; }, name, !!dbl);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', ...(process.env.CHROME_ARGS || '').split(' ').filter(Boolean)]});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); errors.push(e.message); });
  p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__nextReadyMs = 300; window.__playableCheckMs = 600000; window.__noAutoConverter = true; try{ localStorage.setItem('37player.playingAutoHide', '0'); }catch(e){} });
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800); await settle(p);
  const mk = async (tracks, tree)=> p.evaluate(async(tracks, tree)=>{
    const R = window.__dbg.getRoot(), now = Date.now();
    R.tree = tree; R.library = []; delete R.settings.starterPlaylistId;
    for(const x of tracks){
      R.library.push({id: x.id, name: x.name, album: 'Alb', artist: 'Art', filename: x.id + '.mp3', duration: x.d, peaks: new Array(100).fill(0.4), addedAt: now});
      if(x.b64) await window.__dbg3.put('audio', {id: x.id, blob: new File([Uint8Array.from(atob(x.b64), c=> c.charCodeAt(0))], x.id + '.mp3', {type: 'audio/mpeg'})});
    }
    await window.__dbg.saveState();
  }, tracks, tree);
  await mk([{id: 'm0', name: 'Main tone', d: 30, b64: MAIN}],
    [{id: 'plA', kind: 'playlist', name: 'Morning', order: 0, items: [{id: 'a1', kind: 'track', refId: 'm0', order: 1}]}, {id: 'plB', kind: 'playlist', name: 'Evening', order: 1, items: [{id: 'b1', kind: 'track', refId: 'm0', order: 1}]}]);
  await p.evaluate(()=> window.__dbg.setMode('playing')); await sleep(400);
  const r0 = await railNow(p);
  ok(!r0.libs && !r0.heads.length && r0.rows.join() === 'Morning,Evening', 'one library: no headers at all, the playlists as always');

  // A second library.
  await reloading(p, ()=> window.__lib.create('Two')); await settle(p);
  const two = await p.evaluate(()=> window.__lib.id());
  await mk([{id: 'm0', name: 'Two tone', d: 30, b64: TWO}, {id: 't1', name: 'Gone', d: 5, b64: null}],
    [{id: 'fT', kind: 'folder', name: 'Retreat', order: 0, children: [{id: 'plT', kind: 'playlist', name: 'Session one', order: 0, items: [{id: 'i1', kind: 'track', refId: 'm0', order: 1}, {id: 'i2', kind: 'track', refId: 't1', order: 2}]}]},
     {id: 'plU', kind: 'playlist', name: 'Loose', order: 1, items: [{id: 'u1', kind: 'silence', seconds: 30, name: 'Sit', order: 1}]}]);
  await reloading(p, ()=> window.__lib.switchTo('main')); await settle(p);
  await p.evaluate(()=> window.__dbg.setMode('playing')); await sleep(500);
  const Q = id=> '~' + two + '~' + id;
  const r1 = await railNow(p);
  console.log(JSON.stringify(r1));
  ok(r1.libs && r1.heads.length === 2 && r1.heads[0].lib === 'main' && r1.heads[0].open && r1.heads[1].name === 'Two' && !r1.heads[1].open, 'two libraries: a header each, the active one on top and open, the other closed');
  ok(r1.bodyLib === 'main' && r1.rows.join() === 'Morning,Evening' && r1.bodyScrolls === 'auto' && !r1.flow, 'the open library\'s playlists are listed under its header, scrolling between the headers');
  ok((await p.evaluate(()=> window.__playLib.loaded())).length === 0, 'nothing of the other library is read until its header is pressed');
  ok(r1.heads[0].lock === 'open:SPAN' && r1.heads[1].lock === 'shut:BUTTON', 'a lock at each header\'s right end (2.12.012): open and nothing to press on the active library, shut and a button on the other: ' + r1.heads.map(h=> h.lock).join(', '));
  const lockAt = await p.evaluate(()=> [...document.querySelectorAll('#rail .rail-lib-head')].map(h=>{ const r = h.getBoundingClientRect(), l = h.querySelector('.rail-lib-lock').getBoundingClientRect(), n = h.querySelector('.rail-lib-name').getBoundingClientRect(); return l.left >= n.right - 1 && l.right <= r.right + 1 && l.width >= 30 && l.height >= 30 && !!h.querySelector('.rail-lib-lock').title; }));
  ok(lockAt.every(Boolean), 'each lock is right of the name, inside its header, a finger\'s width, and says what it is');
  await p.evaluate(()=> document.querySelector('#rail .rail-lib-head .rail-lib-lock.is-open').click()); await sleep(300);
  const r1b = await railNow(p);
  ok(r1b.heads[0].open && !r1b.heads[1].open && await p.evaluate(()=> window.__lib.id()) === 'main', 'a press on the open lock does nothing: not the header\'s press either');
  await p.screenshot({path: 'shots/raillibs-1.png'});

  // Its header pressed.
  await pressHead(p, 'Two'); await until(p, ()=> !!document.querySelector('#rail .playlist-row, #rail .folder-head'));
  const r2 = await railNow(p);
  console.log(JSON.stringify(r2));
  ok(r2.heads[1].open && !r2.heads[0].open && r2.heads.filter(h=> h.open).length === 1, 'pressing the other header opens it and closes the first: one open at a time');
  // The open header pressed (2.12.012): it closes and the next library opens; from the last, the first.
  await pressHead(p, 'Two'); await sleep(400);
  const rc1 = await railNow(p);
  ok(rc1.heads[0].open && !rc1.heads[1].open && rc1.bodyLib === 'main' && rc1.rows.join() === 'Morning,Evening', 'the open header pressed: it closes and the next library opens, from the last one the first');
  await pressHead(p, 'My library'); await until(p, ()=>{ const b = document.querySelector('#rail .rail-lib-body'); return !!b && b.dataset.lib !== 'main' && !!b.querySelector('.playlist-row, .folder-head'); });
  const rc2 = await railNow(p);
  ok(rc2.heads[1].open && !rc2.heads[0].open && rc2.heads.filter(h=> h.open).length === 1, 'pressed on the first, the one below it opens: one is always open');
  ok(r2.bodyLib === two && r2.rows.join() === 'Retreat,Loose' && (await p.evaluate(()=> window.__playLib.loaded())).join() === two, 'its folders and playlists are listed, its copy read');
  await clickRail(p, 'Retreat'); await sleep(300);
  await clickRail(p, 'Session one'); await sleep(600);
  const s2 = await p.evaluate(()=>({title: (document.querySelector('.now-playing-title') || {}).textContent || '', edit: !!document.getElementById('btnEditThisPlaylist'), rows: [...document.querySelectorAll('#playingTrackList .item-row')].map(r=> r.querySelector('.tn').textContent), notHere: [...document.querySelectorAll('#playingTrackList .item-row.not-here .not-here-note')].map(x=> x.textContent), viewed: window.__playLib.viewed(), active: !!document.querySelector('#rail .playlist-row.active')}));
  console.log(JSON.stringify(s2));
  ok(/Session one/.test(s2.title) && !s2.edit && s2.viewed === Q('plT') && s2.active, 'a playlist of it shows on Playing, chosen in the rail, with no Edit');
  ok(s2.notHere.length === 1 && s2.notHere[0] === 'Not on this device', 'its track with no recording here is marked: ' + s2.notHere.join());
  await p.screenshot({path: 'shots/raillibs-2.png'});
  await p.evaluate(()=> document.getElementById('btnStartPlaylist').click());
  ok(await until(p, ()=> !window.__st().paused && window.__st().t > 0.15) && await p.evaluate(()=> window.__playLib.cur()) === Q('i1'), 'Play plays it, from the other library');

  // The first header again: the bars on the closed, playing one.
  await pressHead(p, 'My library'); await sleep(400);
  const r3 = await railNow(p);
  console.log(JSON.stringify(r3));
  ok(r3.heads[0].open && !r3.heads[1].open && r3.heads[1].bars && !r3.heads[0].bars, 'closed while it plays, its header shows the playing bars');
  ok((await p.evaluate(()=> window.__playLib.loaded())).join() === two, 'its copy stays while it plays');
  await p.screenshot({path: 'shots/raillibs-3.png'});
  // The active library's playlist, while the other plays: the overlay.
  await clickRail(p, 'Morning'); await sleep(700);
  const ov = await p.evaluate(()=>({overlay: !!document.getElementById('plOverlayWrap'), title: (document.getElementById('plovTitle') || {}).textContent || '', playing: !window.__st().paused, cur: window.__playLib.cur()}));
  ok(ov.overlay && ov.title === 'Morning' && ov.playing && ov.cur === Q('i1'), 'another library\'s playlist chosen while one plays opens in the overlay; what plays carries on');
  await p.evaluate(()=> document.querySelector('.plov-play').click());
  await until(p, ()=> window.__playLib.cur() === 'a1' && !window.__st().paused && window.__st().t > 0.15);
  await p.evaluate(()=>{ window.__dbg.render(); window.__dbg.render(); });
  const r4 = await railNow(p);
  ok(await p.evaluate(()=> window.__playLib.cur()) === 'a1' && !r4.heads[1].bars && !(await p.evaluate(()=> window.__playLib.loaded())).length, 'Play from here goes back to the active library; the bars go and the other\'s copy is let go');

  // A start with the other library's playlist queued: its header is the open one.
  await pressHead(p, 'Two'); await until(p, ()=> !!document.querySelector('#rail .playlist-row'));
  await clickRail(p, 'Loose', true); await sleep(900);
  await p.evaluate(()=> document.getElementById('btnPlay').click()); await sleep(1200);
  await p.evaluate(()=> document.getElementById('btnPlay').click()); await sleep(800);
  ok(await p.evaluate(()=> window.__playLib.cur()) === Q('u1'), 'a double-click on its playlist queues it (a silence), and it ran a moment');
  await p.reload({waitUntil: 'networkidle0'}); await sleep(1500); await settle(p);
  await p.evaluate(()=> window.__dbg.setMode('playing')); await sleep(500);
  const r5 = await railNow(p);
  console.log(JSON.stringify(r5));
  ok(r5.heads[1].open && !r5.heads[0].open && r5.bodyLib === two && await p.evaluate(()=> window.__playLib.cur()) === Q('u1'), 'at a start the open header is the library of what was put back');
  ok(r5.rows.includes('Loose') && await p.evaluate(()=> !!document.querySelector('#rail .playlist-row.playing-playlist')), 'and its queued playlist is marked in the list');

  // Libraries that can't be read, and many of them.
  await p.evaluate(()=>{ const reg = window.__lib.list(); for(let i = 1; i <= 3; i++) reg.list.push({id: 'ghost' + i, name: 'Ghost ' + i}); localStorage.setItem('37player.libraries', JSON.stringify(reg)); window.__dbg.setMode('playing'); });
  await sleep(400);
  await pressHead(p, 'Ghost 1'); await until(p, ()=> !!document.querySelector('#rail .rail-lib-head.unreadable'));
  const r6 = await railNow(p);
  console.log(JSON.stringify(r6));
  const g = r6.heads.find(h=> h.name === 'Ghost 1');
  ok(g && g.grey && !g.open && /try again/.test(g.why), 'a library that can\'t be read keeps its header, greyed, with a line saying why: ' + (g && g.why));
  ok(r6.heads.find(h=> h.lib === two).open && r6.heads.length === 5, 'the header that was open stays open');
  ok(!r6.flow, 'five headers in a tall rail stay put');
  ok(!g.lock && r6.heads.find(h=> h.lib === two).lock === 'shut:BUTTON', 'a header that can\'t be read has no lock');
  // The open header pressed with unreadable libraries below it: one not tried yet is tried (and greyed); the greyed are passed over.
  await pressHead(p, 'Two'); await until(p, ()=> document.querySelectorAll('#rail .rail-lib-head.unreadable').length === 2);
  await pressHead(p, 'Two'); await until(p, ()=> document.querySelectorAll('#rail .rail-lib-head.unreadable').length === 3);
  let rg = await railNow(p);
  ok(rg.heads.find(h=> h.lib === two).open && rg.heads.filter(h=> h.grey).length === 3, 'the next ones down can\'t be read: each is tried once and greyed, and the open one stays open');
  await pressHead(p, 'Two'); await sleep(400);
  rg = await railNow(p);
  ok(rg.heads[0].open && rg.heads.filter(h=> h.open).length === 1, 'pressed again, the greyed ones are passed over: round to the first');
  await pressHead(p, 'My library'); await until(p, ()=>{ const b = document.querySelector('#rail .rail-lib-body'); return !!b && b.dataset.lib !== 'main' && !!b.querySelector('.playlist-row, .folder-head'); });
  await p.evaluate(()=>{ const reg = window.__lib.list(); for(let i = 4; i <= 14; i++) reg.list.push({id: 'ghost' + i, name: 'Ghost ' + i}); localStorage.setItem('37player.libraries', JSON.stringify(reg)); window.__dbg.setMode('playing'); });
  await sleep(500);
  const r7 = await railNow(p);
  ok(r7.heads.length === 16 && r7.flow && r7.railScrolls === 'auto' && r7.bodyScrolls === 'visible', 'sixteen headers take more than half the rail: the whole rail scrolls as one list');
  await p.screenshot({path: 'shots/raillibs-4.png'});
  await p.evaluate((two)=>{ const reg = window.__lib.list(); reg.list = reg.list.filter(l=> !/^ghost/.test(l.id)); localStorage.setItem('37player.libraries', JSON.stringify(reg)); window.__dbg.setMode('playing'); }, two);
  await sleep(500);
  ok(!(await railNow(p)).flow, 'back to two libraries, the headers stay put again');

  // A phone: the headers are in the drawer.
  await p.setViewport({width: 390, height: 760, isMobile: true, hasTouch: true}); await sleep(500);
  await p.evaluate(()=> document.getElementById('railTab').click()); await sleep(700);
  const ph = await p.evaluate(()=>{ const rail = document.getElementById('rail'), r = rail.getBoundingClientRect(); const hs = [...rail.querySelectorAll('.rail-lib-head')].map(h=> h.getBoundingClientRect()); return {open: rail.classList.contains('open'), w: r.width, heads: hs.length, inside: hs.every(x=> x.left >= r.left - 1 && x.right <= r.right + 1 && x.height > 20), flow: rail.classList.contains('flow')}; });
  console.log(JSON.stringify(ph));
  ok(ph.open && ph.heads === 2 && ph.inside && !ph.flow, 'on a phone the drawer has the two headers, staying put');
  await p.screenshot({path: 'shots/raillibs-5.png'});
  await p.evaluate(()=> document.getElementById('railScrim').click()); await sleep(500);
  await p.setViewport({width: 1300, height: 900}); await sleep(500);

  // A shut lock pressed (2.12.012): that library becomes the open one, and its lock the open one, on top.
  await Promise.all([p.waitForNavigation({waitUntil: 'networkidle0'}), p.evaluate(()=>{ const h = [...document.querySelectorAll('#rail .rail-lib-head')].find(h=> h.querySelector('.rail-lib-name').textContent === 'Two'); h.querySelector('button.rail-lib-lock').click(); })]);
  await sleep(1500); await settle(p);
  await p.evaluate(()=> window.__dbg.setMode('playing')); await sleep(500);
  const rl = await railNow(p);
  console.log(JSON.stringify(rl));
  ok(await p.evaluate(()=> window.__lib.id()) === two && rl.heads[0].name === 'Two' && rl.heads[0].lock === 'open:SPAN' && rl.heads[1].name === 'My library' && rl.heads[1].lock === 'shut:BUTTON', 'a press on a shut lock opens that library instead: it is on top with the open lock, the other below, shut');
  await Promise.all([p.waitForNavigation({waitUntil: 'networkidle0'}), p.evaluate(()=>{ const h = [...document.querySelectorAll('#rail .rail-lib-head')].find(h=> h.querySelector('.rail-lib-name').textContent === 'My library'); h.querySelector('button.rail-lib-lock').click(); })]);
  await sleep(1500); await settle(p);
  await p.evaluate(()=> window.__dbg.setMode('playing')); await sleep(500);
  ok(await p.evaluate(()=> window.__lib.id()) === 'main' && (await railNow(p)).heads[0].lock === 'open:SPAN', 'and back the same way');

  // Removing the library that's playing: the question says so, and it stops.
  await p.evaluate(()=> document.getElementById('btnPlay').click());
  await until(p, ()=> window.__st().sil === true || window.__st().ms === 'playing');
  await p.evaluate(()=>{ window.__dbg.setMode('library'); window.__dbg4.settings(); window.__dbg4.section('info'); }); await sleep(700);
  await p.evaluate(()=>{ document.querySelectorAll('.settings-page details').forEach(d=>{ d.open = true; }); }); await sleep(300);
  await p.evaluate(()=>{ const row = [...document.querySelectorAll('.library-row')].find(r=> r.querySelector('.library-row-name').textContent === 'Two'); row.querySelector('[data-act="delete"]').click(); });
  await until(p, ()=> !!document.querySelector('.modal .delete-playing, .modal h3'));
  await sleep(300);
  const dq = await p.evaluate(()=>({strip: (document.querySelector('.modal .delete-playing') || {}).textContent || '', title: (document.querySelector('.modal h3') || {}).textContent || ''}));
  console.log(JSON.stringify(dq));
  ok(/playing right now/.test(dq.strip) && /Two/.test(dq.title), 'removing a library whose playlist is playing says so first: ' + dq.strip);
  await clickText(p, '.modal button', '^(Delete|Remove from the list)'); await sleep(1500); // (a library kept in a folder, the desktop app's: Remove from list)
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await p.evaluate(()=> window.__dbg.setMode('playing')); await sleep(500);
  const r8 = await railNow(p);
  const s8 = await p.evaluate(()=>({cur: window.__playLib.cur(), viewed: window.__playLib.viewed(), loaded: window.__playLib.loaded(), sil: window.__st().sil, list: window.__lib.list().list.map(l=> l.id)}));
  console.log(JSON.stringify(r8), JSON.stringify(s8));
  ok(s8.cur === null && !s8.sil && !s8.loaded.length && s8.list.join() === 'main', 'removed: what played from it stopped, nothing of it is held');
  ok(!r8.libs && !r8.heads.length && r8.rows.join() === 'Morning,Evening', 'and with one library again there are no headers');
  ok(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
