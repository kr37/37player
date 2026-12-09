// Play's read has a limit (2.9.023; the timing audit's fix 11, finding
// 2.10). With the recording's read held (it never answers), a row pressed
// while another plays: after the limit (1.5 s here) the track playing
// carries on, unchanged; a dialog says the storage didn't answer; the
// playback log says so. When the held read answers later, nothing starts.
// A track's end with the read held: the dialog, and nothing starts by
// itself later. With the read answering, the same press plays at once.
//   node playread.js
const puppeteer = require('puppeteer-core'); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
  const p = await b.newPage(); p.on('pageerror', e=>console.log('PAGE ERROR:', e.message));
  await p.evaluateOnNewDocument(()=>{ window.__playReadMs = 1500; });
  await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await p.evaluate(async()=>{ const r=window.__dbg.getRoot(); const blob = await (await fetch('ten.mp3')).blob();
    for(const id of ['t1', 't2', 't3']){ r.library.push({id, name: 'Track ' + id, duration:10, peaks:new Array(720).fill(0.5)}); await window.__dbg3.put('audio',{id, blob}); }
    r.tree.push({id:'pl', kind:'playlist', name:'Morning', items:[{id:'a',kind:'track',refId:'t1',order:0},{id:'b',kind:'track',refId:'t2',order:1},{id:'c',kind:'track',refId:'t3',order:2}]}); await window.__dbg.saveState(); });
  const st = ()=> p.evaluate(()=>{ const a = document.getElementById('audioEl'); return {cur: window.__st().cur, paused: a.paused, t: a.currentTime}; });
  const modal = ()=> p.evaluate(()=> [...document.querySelectorAll('.modal')].filter(m=> m.offsetParent !== null).map(m=> m.innerText).join(' | '));
  const log = ()=> p.evaluate(()=> window.__log().join('\n'));
  await p.evaluate(()=> window.__play('a'));
  for(let i = 0; i < 50 && (await st()).paused; i++) await sleep(100);
  let s = await st();
  ok(s.cur === 'a' && !s.paused, 'the first track plays');

  // The read held: a press of the second row.
  await p.evaluate(()=> window.__pread.hold());
  const t0 = Date.now();
  await p.evaluate(()=>{ window.__play('b'); });
  let tx = '';
  for(let i = 0; i < 40 && !/storage isn.t responding/.test(tx); i++){ await sleep(100); tx = await modal(); }
  const ms = Date.now() - t0;
  ok(/storage isn.t responding/.test(tx) && /“Track t2” couldn.t be read/.test(tx) && ms >= 1300 && ms < 3500, 'its read held: the dialog after the limit (' + ms + ' ms): ' + tx.slice(0, 120).replace(/\n/g, ' '));
  s = await st();
  ok(s.cur === 'a' && !s.paused, 'the first track plays on, unchanged (' + JSON.stringify(s) + ')');
  ok(/“Track t2”: the library's storage didn't answer within 2 s; not started \(what plays carries on\)/.test(await log()), 'the playback log says so');
  // The held read answers now: nothing starts.
  await p.evaluate(()=> window.__pread.go());
  await sleep(1500);
  s = await st();
  ok(s.cur === 'a' && !s.paused, 'the read answering later starts nothing (' + JSON.stringify(s) + ')');
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));

  // A track's end with the read held: the dialog; nothing starts later.
  await p.evaluate(()=> window.__pread.hold());
  await p.evaluate(()=>{ const a=document.getElementById('audioEl'); a.currentTime = a.duration - 0.3; });
  tx = '';
  for(let i = 0; i < 50 && !/storage isn.t responding/.test(tx); i++){ await sleep(100); tx = await modal(); }
  ok(/“Track t2” couldn.t be read/.test(tx), 'a track\'s end, the next read held: the dialog');
  await p.evaluate(()=> window.__pread.go());
  await sleep(1500);
  s = await st();
  ok(s.cur === 'a' && s.paused, 'and nothing starts by itself later (' + JSON.stringify(s) + ')');
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));

  // The read answering: a press plays at once.
  await p.evaluate(()=> window.__play('c'));
  for(let i = 0; i < 30 && (await st()).paused; i++) await sleep(100);
  s = await st();
  ok(s.cur === 'c' && !s.paused && !(await modal()), 'with the read answering, a press plays at once, with no dialog (' + JSON.stringify(s) + ')');
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
