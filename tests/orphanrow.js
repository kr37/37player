// Library cleanup's Audio not in the library: deleting one takes only its
// row away (2.14.008, as Tracks with missing audio since 2.9.073; TODO,
// "Library cleanup redraws itself whole after each delete"). The other rows
// stay the very same rows where they were, the next file not yet shown takes
// the list's last place, the sentence, its Add button and "…and n more" go
// down by one, and the last one gone leaves the section's "None" line.
//   node orphanrow.js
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
  // Forty-three stored recordings that no track uses, each of its own size.
  const N = 43;
  await p.evaluate(async(N)=>{ for(let i = 1; i <= N; i++) await window.__dmg.put('orph' + String(i).padStart(2, '0'), new Blob([new Uint8Array(10240 * i)], {type: 'audio/mpeg'})); }, N);
  // (the fourth is a real recording, to add as a track further on)
  await p.evaluate(async()=>{ await window.__dmg.put('orph04', await (await fetch('ten.mp3')).blob()); });
  await p.evaluate(()=>{ window.__dbg.setMode('editing'); window.__dbg4.settings(); window.__dbg4.section('cleanup'); });
  for(let i = 0; i < 100; i++){ if(await p.evaluate(()=> document.querySelectorAll('#orphanList .orphan-row').length) >= 40) break; await sleep(200); }
  await sleep(500);
  const state = ()=> p.evaluate(()=>({
    rows: [...document.querySelectorAll('#orphanList .orphan-row')].map(r=> r.querySelector('.orphan-text .settings-note').textContent),
    marked: [...document.querySelectorAll('#orphanList .orphan-row')].filter(r=> r.__mark === 1).length,
    note: (document.getElementById('orphanNote') || {}).textContent || '',
    more: [...document.querySelectorAll('#orphanList > p')].filter(x=> x.offsetParent !== null).map(x=> x.textContent).join('|')}));
  let s = await state();
  console.log('at first:', s.rows.length, 'rows |', s.note.slice(0, 40), '|', s.more);
  ok(s.rows.length === 40 && /^43 audio files/.test(s.note) && /Add 43 as tracks$/.test(s.note) && /and 3 more/.test(s.more), 'forty-three files: forty shown, "and 3 more"');
  await p.evaluate(()=>{ const rows = document.querySelectorAll('#orphanList .orphan-row'); rows.forEach(r=> r.__mark = 1); rows[20].scrollIntoView({block: 'center'}); });
  await sleep(300);
  const where = ()=> p.evaluate(()=> Math.round(document.querySelectorAll('#orphanList .orphan-row')[19].getBoundingClientRect().top));
  const y0 = await where(), was = s.rows.slice();
  const del = async (i)=>{ await p.evaluate((i)=>{ const d = document.querySelectorAll('#orphanList .orphan-row')[i].querySelector('[data-act="del"]'); d.click(); }, i); await sleep(150); const sure = await p.evaluate((i)=> document.querySelectorAll('#orphanList .orphan-row')[i].querySelector('[data-act="del"]').textContent, i); await p.evaluate((i)=>{ document.querySelectorAll('#orphanList .orphan-row')[i].querySelector('[data-act="del"]').click(); }, i); await sleep(500); return sure; };
  const sure = await del(20);
  s = await state();
  ok(/Delete for good\?/.test(sure), 'a first press asks ("' + sure + '"), the second deletes');
  ok(s.rows.length === 40 && s.marked === 39 && s.rows.slice(0, 20).join() === was.slice(0, 20).join() && s.rows[20] === was[21] && !s.rows.includes(was[20]), 'its row is gone, the others are the very same rows, and the next file takes the last place (' + s.rows.length + ' rows, ' + s.marked + ' of them from before)');
  ok(/^42 audio files/.test(s.note) && /Add 42 as tracks$/.test(s.note) && /and 2 more/.test(s.more), 'the sentence, its button and "and 2 more" go down by one (' + s.more + ')');
  ok(Math.abs(await where() - y0) <= 2, 'the page hasn\'t moved');
  ok(!(await p.evaluate(()=> window.__dmg.get('orph21').then(()=> true, ()=> false))), 'and the file is deleted');
  await del(0); await del(0);
  s = await state();
  ok(s.rows.length === 40 && /^40 audio files/.test(s.note) && s.more === '', 'forty left, all shown: no "more" line');
  await del(0);
  s = await state();
  ok(s.rows.length === 39 && /^39 audio files/.test(s.note), 'then the list shortens (' + s.rows.length + ')');
  // Add one as a track: the library changed, the section is drawn again.
  const lib0 = await p.evaluate(()=> window.__dbg.getRoot().library.length);
  await p.evaluate(()=>{ document.querySelectorAll('#orphanList .orphan-row')[0].querySelector('[data-act="add"]').click(); });
  for(let i = 0; i < 100; i++){ if(await clickText(p, '.modal button', '^(OK|Close)$')) break; await sleep(200); } // "Library rebuilt"
  for(let i = 0; i < 100; i++){ if(/^38 audio files/.test((await state()).note) && (await state()).rows.length === 38) break; await sleep(200); }
  s = await state();
  ok(s.rows.length === 38 && s.marked === 0 && /^38 audio files/.test(s.note) && await p.evaluate(()=> window.__dbg.getRoot().library.length) === lib0 + 1, 'Add it as a track: a track more, a file fewer, the section drawn again');
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  // Down to the last one
  for(let i = 0; i < 37; i++) await del(0);
  s = await state();
  ok(s.rows.length === 1 && /^1 audio file is stored/.test(s.note) && /Add it as a track$/.test(s.note), 'one left: "1 audio file", "Add it as a track"');
  await del(0);
  for(let i = 0; i < 50; i++){ if(/^None/.test((await state()).note)) break; await sleep(200); }
  s = await state();
  ok(s.rows.length === 0 && /^None/.test(s.note), 'the last one gone: "' + s.note + '"');
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
