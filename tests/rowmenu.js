// A row's ⋯ menu (kr37, 13 Dec 2026, 2.9.064; TODO.md Next 3): one ⋯ at
// the right end of a row on Edit Playlists (columns A, B and C) and Library
// (artists, albums, tracks, Table), in place of Print, ⧉, ✎ and ✕, opening a
// menu of what the row can do, the deleting item last, under a line.
// Checks: a row keeps its height as the pointer passes (column A used to
// wrap a folder's name when its icons appeared); each menu's items and
// order; Escape, a press elsewhere, ⋯ again, a scroll and a redraw close it;
// arrows move through it and other keys don't reach the screen behind it
// (Delete didn't remove the selected item); an item finds its playlist by ID
// when the tree was replaced meanwhile; Library's and Table's menus.
//   node rowmenu.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox',
    // Headless Chrome reports no hover and no pointer: a computer with a mouse here.
    '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4']});
  const p = await b.newPage(); await p.setViewport({width:1200, height:800});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
  p.on('dialog', d=>{ console.log('ALERT:', d.message()); d.dismiss(); });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  // Three tracks (details only: nothing here plays them), a folder with a
  // long name holding Morning (a track, a silence, a stop), and Evening.
  await p.evaluate(async()=>{
    const r = window.__dbg.getRoot();
    const tr = (id, name, artist, album, n)=> ({id, name, artist, album, trackNo: n, duration: 60, peaks: [], hasArtwork: false, filename: id + '.mp3', fileSize: 1000});
    r.library.push(tr('ta', 'Alpha', 'Singer', 'First album', 1), tr('tb', 'Bravo', 'Singer', 'First album', 2), tr('tc', 'Charlie', 'Other', 'Second album', 1));
    r.tree.push({id: 'fo', kind: 'folder', name: 'Classes and retreats of the autumn', order: 0, children: [
      {id: 'pm', kind: 'playlist', name: 'Morning', order: 0, items: [
        {id: 'i1', kind: 'track', refId: 'ta', order: 0}, {id: 'i2', kind: 'track', refId: 'tb', order: 1},
        {id: 'i3', kind: 'silence', seconds: 30, name: 'Pause', order: 2}, {id: 'i4', kind: 'stop', name: 'Wait', order: 3}]}]});
    r.tree.push({id: 'pe', kind: 'playlist', name: 'Evening', order: 1, items: [{id: 'j1', kind: 'track', refId: 'tc', order: 0}]});
    await window.__dbg.saveState();
    window.__dbg.setMode('editing');
  });
  await sleep(600);
  await p.evaluate(()=> [...document.querySelectorAll('#editorColA .folder-head')].find(h=> /Classes/.test(h.textContent)).click()); await sleep(300);
  const items = ()=> p.evaluate(()=> [...document.querySelectorAll('#rowMenu > *')].map(e=> e.classList.contains('library-pop-sep') ? '-' : e.dataset.act + (e.classList.contains('danger') ? '!' : '')).join(','));
  const open = ()=> p.evaluate(()=> !!document.getElementById('rowMenu'));
  const rowSel = (col, cls, txt)=> p.evaluateHandle((col, cls, txt)=> [...document.querySelectorAll('#' + col + ' ' + cls)].find(e=> e.textContent.includes(txt)), col, cls, txt);

  // Column A: a row keeps its height as the pointer passes over it.
  const folder = await rowSel('editorColA', '.folder-head', 'Classes');
  const h0 = await folder.evaluate(e=> e.getBoundingClientRect().height);
  const dots = await folder.evaluate(e=> ({n: e.querySelectorAll('[data-act]').length, vis: getComputedStyle(e.querySelector('.row-menu-btn')).visibility}));
  ok(dots.n === 1 && dots.vis === 'hidden', 'a folder row has one ⋯, hidden until the pointer comes: ' + JSON.stringify(dots));
  await folder.hover(); await sleep(150);
  const h1 = await folder.evaluate(e=> ({h: e.getBoundingClientRect().height, vis: getComputedStyle(e.querySelector('.row-menu-btn')).visibility}));
  ok(h1.vis === 'visible' && Math.abs(h1.h - h0) < 0.5, 'on hover it shows and the row keeps its height (' + h0 + ' → ' + h1.h + ' px)');
  const colA = await p.evaluate(()=> [...document.querySelectorAll('#editorColA .folder-head, #editorColA .playlist-row')].map(e=> Math.round(e.getBoundingClientRect().top)).join(','));
  await (await rowSel('editorColA', '.playlist-row', 'Evening')).hover(); await sleep(150);
  ok(colA === await p.evaluate(()=> [...document.querySelectorAll('#editorColA .folder-head, #editorColA .playlist-row')].map(e=> Math.round(e.getBoundingClientRect().top)).join(',')), 'column A doesn\'t move as the pointer passes down it');

  // A folder's menu.
  await folder.hover(); await (await folder.$('[data-act="menu"]')).click(); await sleep(200);
  ok(await items() === 'print,rename,-,delete!', 'a folder: Print…, Rename…, then Delete… under a line: ' + await items());
  const pos = await p.evaluate(()=>{ const m = document.getElementById('rowMenu').getBoundingClientRect(), a = document.querySelector('.row-menu-btn.open').getBoundingClientRect(); return {right: Math.round(m.right - a.right), left: Math.round(m.left), top: Math.round(m.top - a.bottom), inside: m.left >= 0 && m.bottom <= innerHeight}; });
  ok(pos.inside && (Math.abs(pos.right) <= 1 || pos.left <= 5) && pos.top >= 0 && pos.top < 10, 'it opens under the ⋯, at its right edge (or the window\'s left edge, where there\'s no room), on screen: ' + JSON.stringify(pos));
  ok(await p.evaluate(()=> document.activeElement && document.activeElement.dataset.act === 'print'), 'its first item has the keyboard');
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown');
  ok(await p.evaluate(()=> document.activeElement.dataset.act) === 'delete', 'arrows go through it (past the line)');
  await p.keyboard.press('ArrowDown');
  ok(await p.evaluate(()=> document.activeElement.dataset.act) === 'print', 'and round');
  await p.keyboard.press('Escape'); await sleep(150);
  ok(!await open() && await p.evaluate(()=> document.activeElement.classList.contains('row-menu-btn')), 'Escape closes it, back to its ⋯');
  await (await folder.$('[data-act="menu"]')).click(); await sleep(150);
  await (await folder.$('[data-act="menu"]')).click(); await sleep(150);
  ok(!await open(), 'the ⋯ again closes it');
  await (await folder.$('[data-act="menu"]')).click(); await sleep(150);
  await p.mouse.click(900, 700); await sleep(150);
  ok(!await open(), 'a press elsewhere closes it');
  await (await folder.$('[data-act="menu"]')).click(); await sleep(150);
  await p.click('#rowMenu [data-act="rename"]'); await sleep(300);
  ok(await p.evaluate(()=> document.getElementById('renameInput')?.value) === 'Classes and retreats of the autumn', 'Rename… asks for the name');
  await p.evaluate(()=>{ document.getElementById('renameInput').value = 'Classes'; document.getElementById('renameGo').click(); }); await sleep(400);
  ok(await p.evaluate(()=> window.__dbg.getRoot().tree.find(n=> n.id === 'fo').name) === 'Classes', 'and renames it');

  // A playlist's menu; Duplicate.
  let ev = await rowSel('editorColA', '.playlist-row', 'Evening');
  await ev.hover(); await (await ev.$('[data-act="menu"]')).click(); await sleep(150);
  ok(await items() === 'rename,dup,print,-,delete!', 'a playlist: Name and notes…, Duplicate, Print…, then Delete…: ' + await items());
  await p.click('#rowMenu [data-act="dup"]'); await sleep(400);
  ok(await p.evaluate(()=> window.__dbg.getRoot().tree.some(n=> n.name === 'Evening copy')), 'Duplicate makes "Evening copy"');

  // Chosen after the tree was replaced (a sync, another window): it acts on
  // the playlist as it is now, found by its ID.
  ev = await rowSel('editorColA', '.playlist-row', 'Evening copy');
  await ev.hover(); await (await ev.$('[data-act="menu"]')).click(); await sleep(150);
  await p.evaluate(()=>{ const r = window.__dbg.getRoot(); r.tree = JSON.parse(JSON.stringify(r.tree)); });
  await p.click('#rowMenu [data-act="delete"]'); await sleep(300);
  await p.evaluate(()=> document.querySelector('.modal .btn.danger').click()); await sleep(400);
  ok(await p.evaluate(()=> !window.__dbg.getRoot().tree.some(n=> n.name === 'Evening copy') && window.__dbg.getRoot().tree.some(n=> n.name === 'Evening')), 'Delete… after the tree was replaced deletes it from the tree as it is now');

  // Column B: an item's menu; keys don't reach the screen behind it.
  await p.evaluate(()=> window.__dbg.editPl('pm')); await sleep(400);
  await (await rowSel('editorColB', '.item-row', 'Bravo')).click(); await sleep(300);
  let br = await rowSel('editorColB', '.item-row', 'Bravo');
  ok(await br.evaluate(e=> getComputedStyle(e.querySelector('.row-menu-btn')).visibility) === 'visible', 'the selected item shows its ⋯');
  await (await br.$('[data-act="menu"]')).click(); await sleep(150);
  ok(await items() === 'edit,library,-,remove!', 'a track: Edit…, Show in Library, then Remove from this playlist: ' + await items());
  await p.screenshot({path: 'shots/rowmenu-menu.png'});
  await p.keyboard.press('Delete'); await sleep(300);
  ok(await open() && await p.evaluate(()=> window.__dbg.getRoot().tree.find(n=> n.id === 'fo').children[0].items.length) === 4, 'Delete with the menu open doesn\'t remove the selected item');
  await p.keyboard.press('Escape'); await sleep(150);
  const si = await rowSel('editorColB', '.item-row', 'Pause');
  await si.hover(); await (await si.$('[data-act="menu"]')).click(); await sleep(150);
  ok(await items() === 'edit,-,remove!', 'a silence: no Show in Library');
  await p.evaluate(()=> window.__dbg.editPl('pm')); await sleep(200);
  ok(!await open(), 'a redraw that takes its ⋯ away closes it');
  br = await rowSel('editorColB', '.item-row', 'Bravo');
  await br.hover(); await (await br.$('[data-act="menu"]')).click(); await sleep(150);
  await p.click('#rowMenu [data-act="edit"]'); await sleep(400);
  ok(await p.evaluate(()=> !!document.querySelector('.modal-backdrop.show .modal')), 'Edit… opens the track\'s details');
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await p.keyboard.press('Escape'); await sleep(300);
  br = await rowSel('editorColB', '.item-row', 'Bravo');
  await br.hover(); await (await br.$('[data-act="menu"]')).click(); await sleep(150);
  await p.click('#rowMenu [data-act="remove"]'); await sleep(400);
  ok(await p.evaluate(()=> window.__dbg.getRoot().tree.find(n=> n.id === 'fo').children[0].items.map(x=> x.id).join(',')) === 'i1,i3,i4', 'Remove from this playlist removes it');
  await p.screenshot({path: 'shots/rowmenu-1.png'});
  br = await rowSel('editorColB', '.item-row', 'Alpha');
  await br.hover(); await (await br.$('[data-act="menu"]')).click(); await sleep(150);
  await p.click('#rowMenu [data-act="library"]'); await sleep(600);
  ok(await p.evaluate(()=> document.body.classList.contains('edit-mode') && !!document.querySelector('#libColTracks .lib-row.selected[data-id="ta"], #libTableWrap tr.lt-row.selected[data-id="ta"]')), 'Show in Library opens the Library with it chosen');

  // Library: artists, albums, tracks.
  await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(500);
  const art = await rowSel('libColArtists', '.lib-row-artist', 'Other');
  await art.hover(); await (await art.$('[data-act="menu"]')).click(); await sleep(150);
  ok(await items() === 'rename,-,delete!', 'an artist: Rename this artist everywhere…, then Delete…: ' + await items());
  await p.keyboard.press('Escape'); await sleep(150);
  const alb = await rowSel('libColAlbums', '.lib-row-album', 'First album');
  await alb.hover(); await (await alb.$('[data-act="menu"]')).click(); await sleep(150);
  ok(await items() === 'rename,-,delete!', 'an album: the same');
  await p.keyboard.press('Escape'); await sleep(150);
  const trk = await p.evaluateHandle(()=> document.querySelector('#libColTracks .lib-row[data-id]'));
  await trk.hover(); await (await trk.$('[data-act="menu"]')).click(); await sleep(150);
  ok(await items() === 'edit,dup,split,-,delete!', 'a track: Edit details…, Duplicate, Split track…, then Delete…: ' + await items());
  await p.evaluate(()=>{ const c = document.getElementById('libColTracks'); c.dispatchEvent(new Event('scroll')); }); await sleep(150);
  ok(!await open(), 'a scroll closes it');
  await trk.hover(); await (await trk.$('[data-act="menu"]')).click(); await sleep(150);
  await p.click('#rowMenu [data-act="delete"]'); await sleep(400);
  ok(await p.evaluate(()=> !!document.querySelector('.modal-backdrop.show .modal')), 'Delete… asks first');
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await sleep(300);
  ok(await p.evaluate(()=> window.__dbg.getRoot().library.length) === 3, 'Cancel keeps it');

  // Table.
  await p.evaluate(()=> document.querySelector('.lib-view-toggle button[data-view="table"]').click()); await sleep(500);
  let trow = await p.evaluateHandle(()=> document.querySelector('#libTableWrap tr.lt-row'));
  ok(await trow.evaluate(r=> r.querySelectorAll('td.c-acts [data-act]').length) === 1, 'a Table row has one ⋯');
  await trow.hover(); await (await trow.$('[data-act="menu"]')).click(); await sleep(150);
  ok(await items() === 'edit,dup,split,-,delete!', 'with the same menu as Browse');
  await p.click('#rowMenu [data-act="edit"]'); await sleep(400);
  ok(await p.evaluate(()=> !!document.querySelector('.modal-backdrop.show .modal')), 'Edit details… opens the details');
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await sleep(300);
  await p.screenshot({path: 'shots/rowmenu-2.png'});
  // Split (2.13.029): the Splitter opens on that track; a track too short to split has no such item.
  const splitName = await trow.evaluate(r=> r.dataset.id);
  await p.evaluate(async(id)=>{ await window.__dbg3.put('audio', {id, blob: new File([new Uint8Array(4000)], 'x.mp3', {type: 'audio/mpeg'})}); }, splitName);
  await trow.hover(); await (await trow.$('[data-act="menu"]')).click(); await sleep(150);
  await p.click('#rowMenu [data-act="split"]'); await sleep(1200);
  ok(await p.evaluate(id=> !!document.getElementById('splitPage') && document.getElementById('spTitle').textContent.includes(window.__dbg.getRoot().library.find(x=> x.id === id).name), splitName), 'Split track… opens the Splitter on that track');
  await p.evaluate(()=>{ const c = document.getElementById('spClose'); if(c) c.click(); }); await sleep(600);
  trow = await p.evaluateHandle(()=> document.querySelector('#libTableWrap tr.lt-row')); // (drawn again meanwhile)
  await p.evaluate(id=>{ window.__dbg.getRoot().library.find(x=> x.id === id).duration = 0.3; }, await trow.evaluate(r=> r.dataset.id));
  await trow.hover(); await (await trow.$('[data-act="menu"]')).click(); await sleep(150);
  ok(await items() === 'edit,dup,-,delete!', 'a track too short to split has no Split');
  await p.keyboard.press('Escape'); await sleep(150);
  // A tab change closes it.
  await trow.hover(); await (await trow.$('[data-act="menu"]')).click(); await sleep(150);
  await p.evaluate(()=> window.__dbg.setMode('editing')); await sleep(300);
  ok(!await open(), 'changing tabs closes it');

  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})();
