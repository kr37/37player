// Loudness on Playing (1.4.128): the By album / Off / By track choice on the
// bar, the Loudness switch showing each track's adjustment in whole dB, a
// track's own volume always shown in bold, and Library's albums with what
// By album does to them.
//   node playloud.js        (needs only the http server of serve.sh)
// The starter track is what these tests play with: put in place for this
// test only (other tests, share.js for one, expect a library without it).
const fs = require('fs'), path = require('path');
const STARTER = path.join(__dirname, 'www', 'libraries', 'starter.mp3');
fs.mkdirSync(path.dirname(STARTER), {recursive: true});
const hadStarter = fs.existsSync(STARTER);
if(!hadStarter) fs.copyFileSync(path.join(__dirname, 'fixtures', 'starter.mp3'), STARTER);
process.on('exit', ()=>{ if(!hadStarter) try{ fs.unlinkSync(STARTER); }catch(e){} });
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const APP = 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox', ...(process.env.CHROME_ARGS||'').split(' ').filter(Boolean)]});
  const p = await b.newPage(); await p.setViewport({width:1300,height:900});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
  p.on('dialog', d=> d.dismiss());
  await p.goto(APP, {waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^No, just start$']){ await clickText(p,'.modal button',x); await sleep(300); }
  // the starter track, measured
  let L = null;
  for(let i = 0; i < 80 && L == null; i++){ await sleep(250); L = await p.evaluate(()=>{ const t = window.__dbg.getRoot().library[0]; return t && t.loudness && t.loudness.i != null ? t.loudness.i : null; }); }
  ok(L != null, 'the starter track has its loudness measured: ' + L);
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.settings.levelMode = 'off'; r.settings.levelKind = 'album'; await window.__dbg.saveState(); window.__dbg.renderPlayer ? window.__dbg.renderPlayer() : null; });
  const bar = ()=> p.evaluate(()=> [...document.querySelectorAll('.ctx-bar .tb-btn, .ctx-bar .tb-sep')].filter(e=> e.offsetParent !== null).map(e=> e.classList.contains('tb-sep') ? '|' : e.textContent.trim() + (e.classList.contains('on') ? '*' : '')).join(' '));
  await clickText(p, '.tab, button', '^Playing$'); await sleep(300);
  let txt = await bar();
  ok(/Wrap.*Album.*Loudness.*\|.*Playback/.test(txt), 'the bar: display switches, a line, Playback: ' + txt);
  const pick = v=> p.evaluate(v=>{ const s = document.getElementById('playingLevelMode'); s.value = v; s.dispatchEvent(new Event('change')); }, v);
  ok(await p.evaluate(()=>{ const s = document.getElementById('playingLevelMode'); return s && s.value === 'off' && [...s.options].map(o=> o.value).join() === 'album,off,track'; }), 'Loudness is a dropdown: By album / Off / By track, Off chosen (2.2.005)');
  ok(!(await p.evaluate(()=> document.querySelector('#playingTrackList .tloud'))), 'nothing in the rows while Loudness is off and no track has its own volume');

  await pick('track'); await sleep(300);
  ok(await p.evaluate(()=> window.__dbg.getRoot().settings.levelMode) === 'track', 'By track turns evening out on, track by track');
  await clickText(p, '.ctx-bar .tb-btn', '^Loudness$'); await sleep(300);
  let cell = await p.evaluate(()=>{ const c = document.querySelector('#playingTrackList .tloud'); return c ? {text: c.textContent, title: c.title} : null; });
  const want = Math.round(-18 - L), wantTxt = want > 0 ? '+' + want : want < 0 ? '−' + (-want) : '0';
  ok(cell && cell.text === wantTxt, 'Loudness shows the track\'s adjustment in whole dB: ' + JSON.stringify(cell) + ' (want ' + wantTxt + ')');
  await pick('off'); await sleep(300);
  cell = await p.evaluate(()=> document.querySelector('#playingTrackList .tloud')?.textContent);
  ok(cell === '0', 'Off: 0 (' + cell + ')');
  ok(await p.evaluate(()=> window.__dbg.getRoot().settings.levelKind) === 'track', 'Off remembers the kind for Settings');

  // the track's own volume: bold, shown with Loudness off too
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.library[0].volumeDb = -2.4; await window.__dbg.saveState(); });
  await pick('album'); await sleep(300);
  cell = await p.evaluate(()=>{ const c = document.querySelector('#playingTrackList .tloud'); return c ? {even: c.querySelector('.tl-even')?.textContent, own: c.querySelector('b.tl-own')?.textContent} : null; });
  ok(cell && cell.even === wantTxt && cell.own === '−2', 'By album with a track\'s own volume: the evening-out part and the own part in bold: ' + JSON.stringify(cell));
  await p.screenshot({path: 'shots/playloud.png'});
  await clickText(p, '.ctx-bar .tb-btn', '^Loudness$'); await sleep(300);
  cell = await p.evaluate(()=>{ const c = document.querySelector('#playingTrackList .tloud'); return c ? {even: !!c.querySelector('.tl-even'), own: c.querySelector('b.tl-own')?.textContent} : null; });
  ok(cell && !cell.even && cell.own === '−2', 'Loudness off: the own volume still shows, alone: ' + JSON.stringify(cell));

  // Library: albums with what By album does
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.settings.showLoudness = true; await window.__dbg.saveState(); });
  await clickText(p, '.tab, button', '^Library$'); await sleep(600);
  const alb = await p.evaluate(()=> document.querySelector('#libColAlbums .lib-row-album .lloud')?.textContent);
  ok(alb === wantTxt + ' dB', 'Library\'s albums show the By album change with Loudness on: ' + alb);
  await p.screenshot({path: 'shots/playloud-lib.png'});

  // By album leaves out tracks more than 10 LU below the album (2.9.011): the
  // Vajrasattva retreat's tracks (7 Dec 2026), chanting and long silence
  // tracks whose soft bell measures -48 LUFS. Without the gate the album
  // read -17.0 (turned down 1 dB); gated, -14.4 (down 3.6 dB).
  const g = await p.evaluate(()=>{
    const r = window.__dbg.getRoot(), add = [];
    const rows = [[126,-15.9],[226,-14.7],[120,-48],[36,-13.2],[74,-13.2],[37,-13.2],[20,-14.8],[120,-48],[20,-13.1],[20,-13.1],[7,-48],[240,-48],[27,-14.9]];
    rows.forEach(([d, i], n)=> add.push({id: 'vj' + n, name: 'Vajrasattva ' + n, album: 'Solitary Vajrasattva', artist: 'NKT', duration: d, loudness: {i, peak: 0.5}}));
    r.library.push(...add);
    const key = window.__albumLvl.key(add[0]);
    const out = {album: window.__albumLvl.album(key), chant: window.__albumLvl.track(add[1], 'album').db, bell: window.__albumLvl.track(add[2], 'album').db};
    // an album of one silence track: nothing to leave out, measured as it is
    const lone = {id: 'vjs', name: 'Bell', album: 'Only a bell', artist: 'NKT', duration: 120, loudness: {i: -48, peak: 0.1}};
    r.library.push(lone); out.lone = window.__albumLvl.album(window.__albumLvl.key(lone));
    // a quieter track within 10 LU of the album still counts
    const q = [{id: 'q1', album: 'Mixed', artist: 'A', duration: 100, loudness: {i: -14}}, {id: 'q2', album: 'Mixed', artist: 'A', duration: 100, loudness: {i: -20}}];
    r.library.push(...q); out.mixed = window.__albumLvl.album(window.__albumLvl.key(q[0]));
    r.library = r.library.filter(t=> !/^(vj|q\d)/.test(t.id));
    return out;
  });
  ok(Math.abs(g.album - -14.37) < 0.05, 'the silence tracks leave the album\'s loudness alone: ' + g.album.toFixed(2) + ' (ungated it was -16.99)');
  ok(Math.abs(g.chant - -3.63) < 0.05 && Math.abs(g.bell - -3.63) < 0.05, 'chanting and bells alike take the album\'s gain, so the bells stay soft: ' + g.chant.toFixed(2) + ', ' + g.bell.toFixed(2));
  ok(g.lone === -48, 'an album of only a silence track: its own loudness, ' + g.lone);
  ok(Math.abs(g.mixed - 10 * Math.log10((Math.pow(10, -1.4) + Math.pow(10, -2)) / 2)) < 0.01, 'a track within 10 LU still counts: ' + g.mixed.toFixed(2));

  // Albums gathered once per task (2.9.012): the same figures as going
  // through the library for each album, an edit seen in the next task, and a
  // track added in the same task seen at once.
  const c = await p.evaluate(()=>{
    const r = window.__dbg.getRoot(), L = window.__albumLvl, keep = r.library, lib = [];
    for(let i = 0; i < 2800; i++) lib.push({id: 'b' + i, name: 'b' + i, album: 'Album ' + (i % 300), artist: 'A', duration: 60 + (i % 13) * 20, loudness: {i: -12 - (i % 7) * 2 - (i % 50 === 0 ? 30 : 0)}});
    lib.push({id: 'nl', album: 'Album 1', artist: 'A', duration: 100}, {id: 'na', album: '', artist: 'A', duration: 100, loudness: {i: -10}});
    r.library = lib;
    const keys = [...new Set(lib.map(L.key).filter(Boolean))];
    const avg = list=>{ let e = 0, d = 0; for(const tr of list){ e += tr.duration * Math.pow(10, tr.loudness.i / 10); d += tr.duration; } return d ? 10 * Math.log10(e / d) : null; };
    const plain = key=>{ const ts = r.library.filter(tr=> L.key(tr) === key && tr.loudness && tr.loudness.i != null && tr.duration > 0); const all = avg(ts); if(all == null) return null; const g = ts.filter(tr=> tr.loudness.i >= all - 10); return g.length ? avg(g) : all; };
    let t = performance.now(); const want = keys.map(plain); const tPlain = performance.now() - t;
    t = performance.now(); const got = keys.map(L.album); const tGathered = performance.now() - t;
    const same = want.every((v, k)=> Math.abs(v - got[k]) < 1e-9);
    lib.push({id: 'add', album: 'Album 0', artist: 'A', duration: 10000, loudness: {i: -5}});
    const added = L.album(L.key(lib[0])), addedWant = plain(L.key(lib[0]));
    window.__keepLib = keep; window.__plainAlbum = plain;
    return {albums: keys.length, same, tPlain, tGathered, added, addedWant, before: got[0]};
  });
  ok(c.same, 'gathered once: the same figures for all ' + c.albums + ' albums (' + c.tPlain.toFixed(1) + ' ms the old way, ' + c.tGathered.toFixed(1) + ' ms gathered)');
  ok(Math.abs(c.added - c.addedWant) < 1e-9 && c.added > c.before + 1, 'a track added in the same task counts at once: ' + c.before.toFixed(2) + ' → ' + c.added.toFixed(2));
  await sleep(20);
  const ed = await p.evaluate(()=>{
    const r = window.__dbg.getRoot(), L = window.__albumLvl, tr = r.library.find(t=> t.id === 'add');
    tr.loudness.i = -40; // an edit to a track already there: same length, same library
    const v = {got: L.album(L.key(tr)), want: window.__plainAlbum(L.key(tr))};
    r.library = window.__keepLib; delete window.__keepLib; delete window.__plainAlbum;
    return v;
  });
  ok(Math.abs(ed.got - ed.want) < 1e-9 && Math.abs(ed.got - c.added) > 1, 'a change to a track in a later task is seen: ' + c.added.toFixed(2) + ' → ' + ed.got.toFixed(2));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
