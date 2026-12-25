// One background log per device (2.9.052; kr37, 11 Dec 2026): the sync log
// became the background log, kept on every device whether or not a library
// is joined, shown in Settings → About; the playback log went back to
// playing. Lines that concern a library are tagged with it, and a shared
// library is sent only its own lines and the untagged ones; Copy all and
// Send feedback carry everything, another library's lines named in
// brackets. A library's old sync log is removed when it opens; a playback
// log kept as plain text (before 2.9.052) is still read. About 1,000 lines.
// No shared library here (sharedlogs.js has the sending; twolog.js two windows).
//   node bglog.js        (servers from serve.sh)
const puppeteer = require('puppeteer-core');
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const APP = 'http://localhost:8861/37-player.html';
async function settle(p){
  for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$','^OK$','^Close$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(500);
}
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  try{
  const p = await b.newPage(); await p.setViewport({width:1300,height:900});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
  p.on('dialog', d=> d.dismiss());
  await p.goto(APP,{waitUntil:'networkidle0'}); await sleep(800); await settle(p);
  const lib = await p.evaluate(()=> window.__dlogs.libId());

  // 1. A device with no shared library has a background log.
  ok(await p.evaluate(()=> !window.__dbg.getRoot().settings.sharedLibrary), 'no shared library here');
  let bg = await p.evaluate(()=> window.__dlogs.bg());
  const opened = bg.filter(e=> /— PujaPlayer opened \(/.test(e.l));
  ok(opened.length >= 1 && opened.every(e=> !e.b), 'the background log has the opening divider, untagged (' + opened.length + ')');
  ok((await p.evaluate(()=> window.__dlogs.play())).some(e=> /— PujaPlayer opened \(/.test(e.l)), 'and so does the playback log');
  const n0 = bg.filter(e=> /still running/.test(e.l)).length;
  await p.evaluate(()=> window.__dlogs.still());
  bg = await p.evaluate(()=> window.__dlogs.bg());
  const still = bg.filter(e=> /still running/.test(e.l));
  ok(still.length === n0 + 1 && !still[still.length - 1].b, '"still running" with no shared library, untagged');
  ok((await p.evaluate(()=> window.__housekeeping.table())).some(l=> l.name === '"still running" in the background log' && l.every === 600000), 'a line of housekeeping every 10 minutes');
  ok(!(await p.evaluate(()=> window.__dlogs.play())).some(e=> /after the start:|housekeeping:|started: the page ran/.test(e.l)), 'the start\'s and housekeeping\'s lines aren\'t in the playback log');

  // 2. Shown in Settings → About; Send feedback offers both logs.
  await p.evaluate(()=>{ window.__dbg4.settings(); window.__dbg4.section('about'); }); await sleep(600);
  ok(await p.evaluate(()=> !!document.getElementById('bgLog') && /PujaPlayer opened/.test(document.getElementById('bgLog').textContent)), 'Settings → About shows the background log');
  await p.evaluate(()=>{ window.__dbg4.settings(); window.__dbg4.section('shared'); }); await sleep(400);
  ok(await p.evaluate(()=> !document.getElementById('bgLog') && !document.getElementById('shLog')), 'and nowhere else');
  await p.evaluate(()=> window.__logs.feedback()); await sleep(600);
  const boxes = await p.evaluate(()=> [...document.querySelectorAll('[data-fb-log]')].map(c=> ({kind: c.dataset.fbLog, on: c.checked, text: c.parentNode.textContent.trim()})));
  ok(boxes.length === 2 && boxes[1].kind === 'background' && boxes[1].on && /background log \(\d+ lines\)/.test(boxes[1].text), 'Send feedback offers the playback and background logs, chosen (' + JSON.stringify(boxes) + ')');
  await p.evaluate(()=> document.querySelector('.modal [data-close]').click()); await sleep(300);

  // 3. Tags: a library's lines carry it; a device's lines don't.
  const tags = await p.evaluate(()=>{
    const L = window.__dlogs;
    L.bgLog('converting “Mandala offering”'); L.bgDevice('checked for a newer page: 200'); L.playLog('start “Mandala offering”', L.libId()); L.playLog('app left the screen');
    const tail = (a, n)=> a.slice(-n).map(e=> e.b || null);
    return {bg: tail(L.bg(), 2), play: tail(L.play(), 2)};
  });
  ok(JSON.stringify(tags.bg) === JSON.stringify([lib, null]) && JSON.stringify(tags.play) === JSON.stringify([lib, null]), 'a line about the library is tagged with it, a device\'s isn\'t, in both logs (' + JSON.stringify(tags) + ')');

  // 4. Another library's lines: named in what's copied, left out of what a shared library is sent.
  const ex = await p.evaluate(()=>{
    const L = window.__dlogs;
    L.add('background', 'received “A personal teaching” (#ab12, 3.0 MB)', 'otherlib'); L.add('play', 'start “A personal teaching”', 'otherlib');
    return {all: L.exportLines('background', false).join('\n'), here: L.exportLines('background', true).join('\n'), playHere: L.exportLines('play', true).join('\n'), playAll: L.exportLines('play', false).join('\n')};
  });
  ok(/\[a library no longer here \(otherlib\)\] received “A personal teaching”/.test(ex.all), 'Copy all and Send feedback carry another library\'s line, naming it');
  ok(!/A personal teaching/.test(ex.here) && /converting “Mandala offering”/.test(ex.here) && /checked for a newer page/.test(ex.here), 'what a shared library is sent: this library\'s lines and the untagged ones, not another library\'s');
  ok(!/A personal teaching/.test(ex.playHere) && /A personal teaching/.test(ex.playAll) && /app left the screen/.test(ex.playHere), 'the playback log the same');
  const txt = await p.evaluate(()=> window.__dlogs.exportText('background', true));
  ok(/^PujaPlayer background log\n/.test(txt) && /only this library's lines/.test(txt), 'the text sent says it holds only this library\'s lines');

  // 5. Old logs: a library's sync log is removed when it opens; a plain-text playback log is still read.
  await p.evaluate(()=>{ localStorage.setItem('37player.sharedLog', JSON.stringify(['Dec 1 9:00:00 AM  an old sync line'])); localStorage.setItem('37player.playLog', JSON.stringify(['Dec 1 9:00:00 AM  an old plain line'])); });
  await p.reload({waitUntil:'networkidle0'}); await sleep(1500); await settle(p);
  ok(await p.evaluate(()=> localStorage.getItem('37player.sharedLog') === null), 'the library\'s old sync log is gone once it opened');
  const pl = await p.evaluate(()=> window.__log());
  ok(/an old plain line/.test(pl[0]) && pl.some(l=> /PujaPlayer opened/.test(l)), 'a playback log kept as plain text is read, its lines first');
  ok(!(await p.evaluate(()=> window.__bglog())).some(l=> /an old sync line/.test(l)), 'the background log started fresh, without the old sync log');

  // 6. About 1,000 lines, kept.
  await p.evaluate(()=>{ for(let i = 0; i < 1100; i++) window.__dlogs.bgDevice('line ' + i); window.__dlogs.flush(); });
  const kept = await p.evaluate(()=> JSON.parse(localStorage.getItem('37player.backgroundLog') || '[]'));
  ok(kept.length === 1000 && /line 1099/.test(kept[kept.length - 1].l) && /line 100\b/.test(kept[0].l), '1,000 lines kept, the newest (' + kept.length + ')');
  } finally { await b.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
