// Library cleanup's Tracks with missing audio: removing one takes only its
// row away (2.9.073; kr37, TODO Next #3b: "I'd like to look at each one and
// probably delete several in a row"). The other rows stay where they were,
// the very same rows (nothing checked again or drawn again), the group's
// count and its Remove all go down by one, a row's "Used in" follows a
// playlist removed with it, and Remove all takes the group away, leaving
// the section's "None" line.
//   node cleanrow.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const APP = 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 700});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; });
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  // Twelve tracks with no audio: m1 and m2 in "Both", m3 alone in "Only three", the rest in no playlist.
  await p.evaluate(async()=>{
    const r = window.__dbg.getRoot();
    for(let i = 1; i <= 12; i++) r.library.push({id: 'm' + i, name: 'Missing ' + i, artist: 'A', album: 'B', duration: 600, peaks: [], fileSize: 1000, filename: 'm' + i + '.mp3', addedAt: Date.now()});
    r.tree.push({id: 'plBoth', kind: 'playlist', name: 'Both', order: 50, items: [{id: 'b1', kind: 'track', refId: 'm1'}, {id: 'b2', kind: 'track', refId: 'm2'}]});
    r.tree.push({id: 'plThree', kind: 'playlist', name: 'Only three', order: 51, items: [{id: 'c1', kind: 'track', refId: 'm3'}]});
    await window.__dbg.saveState();
  });
  await p.evaluate(()=>{ window.__dbg.setMode('editing'); window.__dbg4.settings(); window.__dbg4.section('cleanup'); });
  for(let i = 0; i < 40; i++){ if(await p.$('.missing-group .zero-row')) break; await sleep(200); }
  const state = ()=> p.evaluate(()=>{
    const g = document.querySelector('.missing-group');
    return {groups: document.querySelectorAll('.missing-group').length, title: g ? g.querySelector('.sh-more-title').textContent : '', all: g ? g.querySelector(':scope > div > .btn.danger').textContent : '',
      rows: [...document.querySelectorAll('.missing-group .zero-row')].map(r=> r.querySelector('.zero-name').textContent),
      same: [...document.querySelectorAll('.missing-group .zero-row')].every(r=> r.__mark === 1),
      note: (document.getElementById('missingAudioNote') || {}).textContent || ''};
  });
  let s = await state();
  console.log('at first:', JSON.stringify(s));
  ok(s.groups === 1 && s.rows.length === 12 && /\(12\)$/.test(s.title), 'twelve tracks with missing audio, in one group');
  // Mark every row, and scroll down to the eighth
  await p.evaluate(()=>{ document.querySelectorAll('.missing-group .zero-row').forEach(r=> r.__mark = 1); document.querySelectorAll('.missing-group .zero-row')[7].scrollIntoView({block: 'center'}); });
  await sleep(300);
  const where = ()=> p.evaluate(()=>{ const r = [...document.querySelectorAll('.missing-group .zero-row')].find(x=> x.querySelector('.zero-name').textContent === 'Missing 9'); return r ? Math.round(r.getBoundingClientRect().top) : null; });
  const y0 = await where();
  // Remove the eighth, in no playlist
  const removeRow = (name)=> p.evaluate((name)=>{ const r = [...document.querySelectorAll('.missing-group .zero-row')].find(x=> x.querySelector('.zero-name').textContent === name); r.querySelector('[data-act="remove"]').click(); }, name);
  await removeRow('Missing 8'); await sleep(300);
  await p.evaluate(()=> document.getElementById('delGo').click()); await sleep(600);
  s = await state();
  ok(!s.rows.includes('Missing 8') && s.rows.length === 11 && /\(11\)$/.test(s.title) && /11/.test(s.all), 'its row is gone, and the count and Remove all say 11: ' + s.title + ' / ' + s.all);
  ok(s.same, 'the other rows are the very same rows: nothing checked or drawn again');
  ok(!/Checking/.test(s.note), 'the section never went back to "Checking…"');
  const y1 = await where();
  console.log('Missing 9 at', y0, 'then', y1);
  ok(y0 !== null && y1 !== null && y1 < y0 && y0 - y1 < 120, 'the next row moved up into its place; the page didn\'t jump');
  ok(await p.evaluate(()=> !window.__dbg.getRoot().library.some(t=> t.id === 'm8')), 'Missing 8 is gone from the library');
  // Remove Missing 3: "Only three" is left empty and goes with it
  await removeRow('Missing 3'); await sleep(300);
  await p.evaluate(()=> document.getElementById('delGo').click()); await sleep(500);
  ok(await p.evaluate(()=> !!document.getElementById('tidyGo')), 'the playlist it empties is offered for removal too');
  await p.evaluate(()=> document.getElementById('tidyGo').click()); await sleep(600);
  s = await state();
  ok(s.rows.length === 10 && !s.rows.includes('Missing 3') && s.same, 'Missing 3 gone, the rest as they were');
  ok(await p.evaluate(()=> !window.__dbg.getRoot().tree.some(n=> n.id === 'plThree')), '"Only three" went with it');
  const used = await p.evaluate(()=> [...document.querySelectorAll('.missing-group .zero-row')].find(x=> x.querySelector('.zero-name').textContent === 'Missing 1').querySelector('.zero-used').textContent);
  ok(/Used in:? ?Both/.test(used), 'Missing 1 still says where it\'s used: ' + used);
  await p.screenshot({path: 'shots/cleanrow.png'});
  // Remove all: the group goes, the section says None
  await p.evaluate(()=> document.querySelector('.missing-group > div > .btn.danger').click()); await sleep(300);
  await p.evaluate(()=> document.getElementById('delGo').click()); await sleep(400);
  if(await p.$('#tidyGo')){ await p.evaluate(()=> document.getElementById('tidyGo').click()); await sleep(400); }
  s = await state();
  ok(s.groups === 0 && /^None/.test(s.note), 'Remove all: the group is gone and the section says None: ' + s.note);
  ok(await p.evaluate(()=> !window.__dbg.getRoot().library.some(t=> /^m\d+$/.test(t.id))), 'all twelve are gone from the library');
  // ---- Tracks that can't be played: the same, one row at a time (2.12.028)
  await p.evaluate(async()=>{
    const r = window.__dbg.getRoot();
    for(let i = 1; i <= 8; i++) r.library.push({id: 'z' + i, name: 'Silent ' + i, artist: 'A', album: 'B', duration: 0, peaks: [], fileSize: 1000, filename: 'z' + i + '.mp3', addedAt: Date.now()});
    r.tree.push({id: 'plZ', kind: 'playlist', name: 'Only z2', order: 52, items: [{id: 'd1', kind: 'track', refId: 'z2'}]});
    r.tree.push({id: 'plZZ', kind: 'playlist', name: 'Two of them', order: 53, items: [{id: 'd2', kind: 'track', refId: 'z1'}, {id: 'd3', kind: 'track', refId: 'z5'}]});
    await window.__dbg.saveState();
    window.__dbg4.section('cleanup');
  });
  for(let i = 0; i < 40; i++){ if(await p.$('#zeroList .zero-row')) break; await sleep(200); }
  await sleep(600);
  const z = ()=> p.evaluate(()=>{
    const list = document.getElementById('zeroList');
    return {rows: [...list.querySelectorAll('.zero-row')].map(r=> r.querySelector('.zero-name').textContent), same: [...list.querySelectorAll('.zero-row')].every(r=> r.__mark === 1),
      all: (list.querySelector(':scope > .btn.danger') || {}).textContent || '', note: document.getElementById('zeroNote').textContent, missNote: document.getElementById('missingAudioNote').textContent};
  });
  let zs = await z();
  ok(zs.rows.length === 8 && /8/.test(zs.all), 'eight tracks that can\'t be played, Remove all saying 8: ' + zs.all);
  await p.evaluate(()=>{ document.querySelectorAll('#zeroList .zero-row').forEach(r=> r.__mark = 1); document.querySelectorAll('#zeroList .zero-row')[5].scrollIntoView({block: 'center'}); document.getElementById('missingAudioNote').__mark = 1; });
  await sleep(300);
  const zWhere = ()=> p.evaluate(()=>{ const r = [...document.querySelectorAll('#zeroList .zero-row')].find(x=> x.querySelector('.zero-name').textContent === 'Silent 7'); return r ? Math.round(r.getBoundingClientRect().top) : null; });
  const zy0 = await zWhere();
  const zRemove = (name)=> p.evaluate((name)=>{ const r = [...document.querySelectorAll('#zeroList .zero-row')].find(x=> x.querySelector('.zero-name').textContent === name); r.querySelector('[data-act="remove"]').click(); }, name);
  await zRemove('Silent 6'); await sleep(300);
  await p.evaluate(()=> document.getElementById('delGo').click()); await sleep(600);
  zs = await z();
  ok(!zs.rows.includes('Silent 6') && zs.rows.length === 7 && /7/.test(zs.all), 'one removed: its row is gone and Remove all says 7: ' + zs.all);
  ok(zs.same && await p.evaluate(()=> document.getElementById('missingAudioNote').__mark === 1), 'the other rows are the very same rows, and the page above wasn\'t drawn again');
  ok(!/Checking/.test(zs.missNote), 'Tracks with missing audio never went back to "Checking…"');
  const zy1 = await zWhere();
  ok(zy0 !== null && zy1 !== null && zy1 < zy0 && zy0 - zy1 < 120, 'the next row moved up into its place; the page didn\'t jump (' + zy0 + ' then ' + zy1 + ')');
  await zRemove('Silent 2'); await sleep(300);
  await p.evaluate(()=> document.getElementById('delGo').click()); await sleep(500);
  if(await p.$('#tidyGo')){ await p.evaluate(()=> document.getElementById('tidyGo').click()); await sleep(600); }
  zs = await z();
  const zUsed = await p.evaluate(()=> [...document.querySelectorAll('#zeroList .zero-row')].find(x=> x.querySelector('.zero-name').textContent === 'Silent 1').querySelector('.zero-used').textContent);
  ok(zs.rows.length === 6 && zs.same && /Two of them/.test(zUsed), 'another, with the playlist it emptied: six left as they were, Silent 1 still saying where it\'s used: ' + zUsed);
  await p.screenshot({path: 'shots/cleanrow-zero.png'});
  await p.evaluate(()=> document.querySelector('#zeroList > .btn.danger').click()); await sleep(300);
  ok(/6/.test(await p.evaluate(()=> document.querySelector('.modal').textContent)), 'Remove all asks about the six still listed');
  await p.evaluate(()=> document.getElementById('delGo').click()); await sleep(500);
  if(await p.$('#tidyGo')){ await p.evaluate(()=> document.getElementById('tidyGo').click()); await sleep(500); }
  await sleep(500);
  zs = await z();
  ok(zs.rows.length === 0 && /^None/.test(zs.note), 'Remove all: none left, and the section says None: ' + zs.note);
  ok(await p.evaluate(()=> !window.__dbg.getRoot().library.some(t=> /^z\d+$/.test(t.id))), 'all eight are gone from the library');
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
})();
