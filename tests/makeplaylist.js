// Library → Browse's Make playlist (2.13.027): grey with nothing selected;
// of an album, of an artist, of a few tracks (in the column's order, however
// they were clicked), with the name it suggests; Cancel makes none; the
// playlist is last in the tree and open in Edit Playlists; Undo takes it back.
// A made-up library, no audio.
//   node makeplaylist.js     (needs only the page server, ./serve.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await b.newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; }); p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; window.__playableCheckMs = 600000; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  // Two artists; Ann has albums Dawn (tracks 1–3, stored last first) and Dusk (1–2), Bob has Hall (1–2).
  await p.evaluate(async()=>{
    const r = window.__dbg.getRoot(), lib = [];
    const add = (id, artist, album, trackNo)=> lib.push({id, name: album + ' ' + trackNo, artist, album, trackNo, duration: 60, peaks: [0.2, 0.2], hasArtwork: false, filename: id + '.mp3', fileSize: 1e6, sampleRate: 44100, channels: 2});
    add('d3', 'Ann', 'Dawn', 3); add('d2', 'Ann', 'Dawn', 2); add('d1', 'Ann', 'Dawn', 1); add('k2', 'Ann', 'Dusk', 2); add('k1', 'Ann', 'Dusk', 1); add('h1', 'Bob', 'Hall', 1); add('h2', 'Bob', 'Hall', 2);
    r.library = lib; r.tree = [{id: 'pl1', kind: 'playlist', name: 'P', order: 0, items: []}]; delete r.settings.starterPlaylistId;
    await window.__dbg.saveState(); window.__dbg.setMode('library');
  }); await sleep(600);
  const btn = ()=> p.evaluate(()=>{ const x = document.getElementById('libMakePlaylist'); return x ? {off: x.disabled, words: x.textContent, shown: !!x.offsetParent} : null; });
  const click = async(sel, id, key)=>{ if(key) await p.keyboard.down(key); await p.click(`${sel}[data-id="${id}"]`); if(key) await p.keyboard.up(key); await sleep(400); };
  const tree = ()=> p.evaluate(()=> window.__dbg.getRoot().tree.map(n=> n.name + ':' + (n.items || []).map(i=> i.refId).join(',')));
  const ask = async()=>{ await p.click('#libMakePlaylist'); await sleep(300); return p.evaluate(()=> ({title: document.querySelector('.modal h3')?.textContent, name: document.getElementById('renameInput')?.value})); };
  const save = async(name)=>{ if(name) await p.keyboard.type(name); /* (the name offered is selected: typing replaces it) */ await p.click('#renameGo'); await sleep(500); };
  let x = await btn();
  ok(x && x.off && x.shown && x.words === 'Make playlist', 'nothing selected: the button is there, grey: ' + JSON.stringify(x));
  // An album, no track selected
  await click('.lib-row-album', 'Dawn');
  ok(!(await btn()).off, 'an album selected: available');
  let a = await ask();
  ok(a.title === 'Name the new playlist' && a.name === 'Dawn', 'it asks the name, the album\'s to begin with: ' + JSON.stringify(a));
  await clickText(p, '.modal button', '^Cancel$'); await sleep(300);
  ok((await tree()).length === 1, 'Cancel makes none');
  await ask(); await save();
  let tr = await tree();
  ok(tr.length === 2 && tr[1] === 'Dawn:d1,d2,d3', 'the whole album, in track order, last in the tree: ' + tr.join(' | '));
  const toast = await p.evaluate(()=> document.getElementById('toast')?.textContent || '');
  ok(toast === "The playlist “Dawn” is made (tracks: 3). It's at the end of the list in Edit Playlists.", 'it says so: ' + toast);
  ok(await p.evaluate(()=> document.getElementById('libraryScreen').offsetParent !== null && !!document.querySelector('.lib-row-album.selected[data-id="Dawn"]')), 'Library stays, the album still selected');
  await p.screenshot({path: 'shots/makeplaylist.png'});
  // Undo, then Redo
  await p.click('#btnUndo'); await sleep(700);
  ok((await tree()).length === 1, 'Undo takes it back');
  await p.click('#btnRedo'); await sleep(700);
  ok((await tree())[1] === 'Dawn:d1,d2,d3', 'Redo puts it back');
  // An artist with two albums
  await click('.lib-row-artist', 'Ann');
  a = await ask(); ok(a.name === 'Ann', 'an artist of two albums: the artist\'s name'); await save();
  tr = await tree(); ok(tr[2] === 'Ann:d1,d2,d3,k1,k2', 'every track of the artist, album by album: ' + tr[2]);
  // Two tracks, the later one clicked first; the artist is still selected
  await click('.lib-row', 'k1'); await click('.lib-row', 'd2', process.platform === 'darwin' ? 'Meta' : 'Control'); // (a Mac's Ctrl+click is a right-click)
  a = await ask(); await save('Two of them');
  tr = await tree(); ok(tr[3] === 'Two of them:d2,k1', 'selected tracks only, in the column\'s order: ' + tr[3]);
  // Open in Edit Playlists
  await p.evaluate(()=> window.__dbg.setMode('editing')); await sleep(500);
  ok(await p.evaluate(()=> [...document.querySelectorAll('#editorColB .item-row')].length === 2), 'Edit Playlists opens on it');
  // An iPad's width: the button still in view
  await p.setViewport({width: 820, height: 1180}); await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(700);
  ok(await p.evaluate(()=>{ const r = document.getElementById('libMakePlaylist'), q = document.getElementById('libTracksBar').getBoundingClientRect(), z = r.getBoundingClientRect(); return z.width > 20 && z.right <= q.right + 1; }), 'at an iPad\'s width it fits in its bar');
  await p.screenshot({path: 'shots/makeplaylist-820.png'});
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
