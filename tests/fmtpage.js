// Settings → File conversion and Playback, laid out (2.9.077; kr37, TODO
// Next #4a and #4c, 16 Dec 2026). File conversion: the explanation in a box
// with an info icon; Preferred format and Which files to convert each in a
// box of its own under a bigger heading; the preferred format's drop-down
// as big as the page's text, not the browser's small default; in a shared
// library, one note above both saying both belong to it. Playback: Allow
// background processes first; the playback log always shown, no
// disclosure; File conversion's "Change in Playback" still lands on it.
//   node fmtpage.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await b.newPage(); await p.setViewport({width: 1440, height: 900});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(900);
  for(let i=0;i<5;i++){ await p.evaluate(()=>{ const m=document.querySelector('.modal'); if(!m) return; const b=[...m.querySelectorAll('button')].find(b=>/English|No, just start|Start a library|Skip|Finish|Close|OK|Not now/.test(b.textContent)) || m.querySelector('[data-close]'); b && b.click(); }); await sleep(300); }
  const conv = ()=> p.evaluate(()=>{
    const info = document.getElementById('fmtInfo'), boxes = [...document.querySelectorAll('#settingsContent .settings-box')];
    const sel = document.getElementById('fmtPreset'), body = parseFloat(getComputedStyle(document.querySelector('#fmtPreferredBox .settings-note')).fontSize);
    const note = document.getElementById('fmtSharedNote');
    return {info: !!info && !!info.querySelector('svg') && /preferred format/.test(info.textContent) && /When importing/.test(info.textContent),
      boxes: boxes.map(x=> x.querySelector('.settings-box-h').textContent.trim()),
      hSize: boxes.length ? parseFloat(getComputedStyle(boxes[0].querySelector('.settings-box-h')).fontSize) : 0,
      selSize: parseFloat(getComputedStyle(sel).fontSize), body, selInBox: !!sel.closest('#fmtPreferredBox'),
      radiosInBox: !!document.querySelector('#fmtWhenBox input[name=fmtWhen]'),
      note: note ? note.textContent : null, notes: [...document.querySelectorAll('#settingsContent .settings-note')].filter(n=> /shared library “/.test(n.textContent)).length,
      noteAbove: note && boxes[0] ? !!(note.compareDocumentPosition(boxes[0]) & Node.DOCUMENT_POSITION_FOLLOWING) : null};
  });
  await p.evaluate(()=>{ window.__dbg4.settings(); window.__dbg4.section('standardization'); }); await sleep(700);
  let c = await conv();
  console.log(JSON.stringify(c));
  ok(c.info, 'the explanation is in a box with an info icon, "When" with it');
  ok(JSON.stringify(c.boxes) === JSON.stringify(['Preferred format', 'Which files to convert']), 'Preferred format and Which files to convert each in a box of their own');
  ok(c.hSize >= 17, 'under a bigger heading (' + c.hSize + 'px)');
  ok(c.selInBox && c.radiosInBox, 'each setting\'s controls in its own box');
  ok(c.selSize >= c.body && c.selSize >= 15, 'the preferred format\'s drop-down as big as the page\'s text (' + c.selSize + 'px, text ' + c.body + 'px)');
  ok(c.note === null && c.notes === 0, 'not shared: no shared library note');
  await p.evaluate(()=>{ window.__moved.setShared({code: 'x', url: 'https://example.invalid/sync.php', libraryName: 'Test library', deviceName: 'Mac'}); window.__dbg4.section('playback'); window.__dbg4.section('standardization'); }); await sleep(700);
  c = await conv();
  ok(c.notes === 1 && /Preferred format and Which files to convert belong to the shared library “Test library”/.test(c.note || '') && c.noteAbove, 'shared: one note, above both boxes, naming both: ' + c.note);
  await p.screenshot({path: 'shots/fmtpage-conv.png'});
  // Playback
  await p.evaluate(()=>{ window.__moved.setShared(null); window.__dbg4.section('playback'); document.querySelector('.settings-content').scrollTop = 0; }); await sleep(700);
  const play = await p.evaluate(()=>{
    const hs = [...document.querySelectorAll('#settingsContent .settings-h3, #settingsContent strong')].map(h=> h.textContent.trim()).filter(Boolean);
    const log = document.getElementById('playLog');
    return {first: hs[0], idleTop: document.getElementById('idleSetting').getBoundingClientRect().top < document.getElementById('levelModeSlot').getBoundingClientRect().top,
      logShown: !!log.offsetParent && !log.closest('details'), logHead: /Playback log/.test(log.closest('.settings-log-shown').textContent), logText: log.textContent.length > 0};
  });
  console.log(JSON.stringify(play));
  ok(play.first === 'Allow background processes during playing' && play.idleTop, 'Playback begins with Allow background processes during playing');
  ok(play.logShown && play.logHead && play.logText, 'the playback log is always shown, under its heading, with its lines');
  await p.screenshot({path: 'shots/fmtpage-play.png'});
  // File conversion's "Change in Playback" lands on the switch
  await p.evaluate(()=> window.__dbg4.section('standardization')); await sleep(500);
  await p.evaluate(()=> document.querySelector('#fmtInfo [data-go-idle]').click()); await sleep(1500);
  ok(await p.evaluate(()=>{ const h = document.getElementById('idleSetting'), c = document.querySelector('.settings-content').getBoundingClientRect(), r = h && h.getBoundingClientRect(); return !!r && r.top >= c.top - 2 && r.bottom <= c.bottom; }), 'File conversion\'s "Change in Playback" lands on the switch');
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
})();
