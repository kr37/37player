// Listening in the import's review (2.13.036; kr37, 25 Dec 2026): beside a
// file named like a track already here, the new file and the library's
// recording can each be played before choosing. One player for the review;
// it stops when the review closes, and pauses when it is put aside.
// Uses tests/www/samename and conv (make-fixtures.sh).
const puppeteer = require('puppeteer-core'); const path = require('path'), fs = require('fs'); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
let fails=0; const said=[]; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); said.push((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const DIR = n=> path.join(__dirname, 'www', 'samename', n);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  const p = await b.newPage(); p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
  await p.setViewport({width: 1100, height: 900});
  // The review's player is the one that is on no page.
  await p.evaluateOnNewDocument(()=>{ const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function(){ if(!this.isConnected && this._side !== undefined) window.__rev = this; return play.apply(this, arguments); }; });
  await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(300);
  const pick = async (dir)=>{
    const cdp = await p.target().createCDPSession();
    const {root} = await cdp.send('DOM.getDocument');
    const {nodeId} = await cdp.send('DOM.querySelector', {nodeId: root.nodeId, selector: '#bulkFolderInput'});
    await cdp.send('DOM.setFileInputFiles', {nodeId, files: [dir]});
    for(let i=0; i<120; i++){ await sleep(250); if(await p.$('#folderImportGo')) return true; }
    return false;
  };
  const press = side=> p.evaluate(side=>{ const x = document.querySelector('#folderImportCollisionsList .cmp-play-' + side + ' button'); if(!x) return false; x.click(); return true; }, side);
  const drag = (side, v)=> p.evaluate((side, v)=>{ const x = document.querySelector('#folderImportCollisionsList .cmp-play-' + side + ' input'); x.value = v; x.dispatchEvent(new Event('input', {bubbles: true})); }, side, v);
  const st = ()=> p.evaluate(()=>{
    const s = n=>{ const e = document.querySelector('#folderImportCollisionsList .cmp-play-' + n); return e && {pause: e.querySelector('button').classList.contains('is-pause'), bar: +e.querySelector('input').value, time: e.querySelector('.time').textContent, problem: e.querySelector('.problem').textContent}; };
    const a = window.__rev; return {old: s('old'), nu: s('new'), a: a && {paused: a.paused, at: a.currentTime, d: Math.round(a.duration)}};
  });
  const until = async (f, ms = 10000)=>{ let s; for(const end = Date.now() + ms; Date.now() < end; await sleep(100)){ s = await st(); if(f(s)) break; } return s; };

  ok(await pick(DIR('First')), 'two files to have here first');
  await p.click('#folderImportGo');
  for(let i=0; i<240; i++){ await sleep(250); if(await p.evaluate(()=> window.__dbg.getRoot().library.length === 2 && !document.getElementById('bulkImportStatus') && !!document.querySelector('.modal [data-close]'))) break; }
  await sleep(800); await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(400);

  ok(await pick(DIR('Second')), 'a Session.mp3 again: the review appears');
  let s = await st();
  ok(s.old && s.nu && !s.a, 'a player for each side, and nothing playing: ' + JSON.stringify(s));
  ok(s.old.time === '0:00 / 5:00' && s.nu.time === '0:00 / 6:00', 'with their lengths');
  await press('new'); s = await until(s=> s.a && !s.a.paused && s.a.at > 0.5);
  ok(s.a && s.a.at > 0.3 && s.a.d === 360 && s.nu.pause && !s.old.pause, 'the new file plays: ' + JSON.stringify(s));
  await (await p.$('#folderImportCollisionsList')).screenshot({path: 'shots/reviewlisten.png'});
  await drag('new', 500); s = await until(s=> s.a.at > 180.3);
  ok(s.a.at >= 179 && s.a.at < 190 && /^3:0/.test(s.nu.time), 'pressed half way along: it goes there: ' + JSON.stringify(s));
  const left = s.a.at;
  await drag('old', 200); await press('old'); s = await until(s=> s.a.d === 300 && s.a.at > 60.3);
  ok(s.a.d === 300 && s.a.at >= 59 && s.a.at < 70 && !s.a.paused && s.old.pause && !s.nu.pause, 'the library\'s, from where it was set, and the new one stopped: ' + JSON.stringify(s));
  ok(/^3:0/.test(s.nu.time) && s.nu.bar >= 495, 'the new file keeps its place');
  await press('old'); s = await until(s=> s.a.paused); ok(s.a.paused && !s.old.pause, 'pressed again: paused');
  await press('new'); s = await until(s=> s.a.d === 360 && !s.a.paused && s.a.at > left);
  ok(s.a.d === 360 && s.a.at >= left - 1 && s.a.at < left + 8, 'back to the new one, from its place: ' + JSON.stringify(s));
  ok(!(await p.evaluate(()=> document.querySelector('#folderImportCollisionsList .replace-choice-btn[data-choice="overwrite"]').classList.contains('active'))), 'listening chooses nothing');
  // Pressed twice before it has started, then the other: only the last plays.
  await p.evaluate(()=>{ const q = n=> document.querySelector('#folderImportCollisionsList .cmp-play-' + n + ' button'); q('old').click(); q('old').click(); q('new').click(); q('old').click(); });
  s = await until(s=> s.a.d === 300 && !s.a.paused); await sleep(500); s = await st();
  ok(s.a.d === 300 && !s.a.paused && s.old.pause && !s.nu.pause, 'pressed in haste: the last one pressed plays, alone: ' + JSON.stringify(s));

  // On a phone's width the two sides fit.
  await p.setViewport({width: 375, height: 800}); await sleep(300);
  const fit = await p.evaluate(()=> [...document.querySelectorAll('#folderImportCollisionsList .review-listen')].map(e=>({over: e.scrollWidth - e.clientWidth, bar: Math.round(e.querySelector('input').getBoundingClientRect().width)})).concat({over: document.querySelector('.modal').scrollWidth - document.querySelector('.modal').clientWidth}));
  ok(fit.every(f=> f.over <= 1 && !(f.bar < 50)), 'nothing sticks out on a phone: ' + JSON.stringify(fit));
  await (await p.$('#folderImportCollisionsList')).screenshot({path: 'shots/reviewlisten-phone.png'});
  await p.setViewport({width: 1100, height: 900}); await sleep(300);

  // Put aside by the 10-minute return to Playing: it pauses, and plays again after.
  await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(200);
  await p.evaluate(()=>{ window.__p37IdleMs = 1500; document.dispatchEvent(new MouseEvent('mousedown', {bubbles: true})); });
  for(let i=0; i<40; i++){ await sleep(200); if(!(await p.$('#folderImportGo'))) break; }
  ok(!(await p.$('#folderImportGo')) && await p.evaluate(()=> window.__rev.paused), 'the review put aside: it pauses');
  await p.evaluate(()=>{ window.__p37IdleMs = 0; }); await clickText(p, 'button, a', '^Open$');
  for(let i=0; i<40; i++){ await sleep(200); if(await p.$('#folderImportGo')) break; }
  await press('old'); s = await until(s=> s.a && !s.a.paused);
  ok(s.old && s.old.pause && !s.a.paused, 'brought back: it plays on: ' + JSON.stringify(s));
  await p.evaluate(()=> document.querySelector('.modal [data-close]').click()); await sleep(500);
  ok(await p.evaluate(()=> window.__rev.paused), 'the review closed: it stops');

  // A file this browser can't play says so, and the library's still plays.
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'p37-reviewlisten-'));
  fs.copyFileSync(path.join(__dirname, 'www', 'conv', 'talk.wma'), path.join(tmp, 'Session.mp3'));
  if(await pick(tmp) && await p.$('#folderImportCollisionsList .cmp-play-new')){
    await press('new'); s = await until(s=> s.nu.problem);
    ok(/can't play this file/.test(s.nu.problem) && !s.nu.pause, 'a file that can\'t be played here says so: ' + s.nu.problem);
    await press('old'); s = await until(s=> s.a && !s.a.paused);
    ok(!s.a.paused && s.old.pause && !s.old.problem, 'the library\'s plays');
    // A first read that is refused, though the recording is good (WebKit
    // does that at times): read again once, from a fresh address.
    await p.evaluate(()=>{ const f = URL.createObjectURL; window.__bad = 1; URL.createObjectURL = function(){ const u = f.apply(this, arguments); if(window.__bad-- > 0){ URL.revokeObjectURL(u); } return u; }; });
    await press('new'); await until(s=> s.nu.problem); await p.evaluate(()=>{ window.__bad = 1; });
    await press('old'); s = await until(s=> s.a && s.old.pause && s.a.at > 0.3 && s.a.d === 300);
    ok(s.old.pause && !s.a.paused && s.a.d === 300 && !s.old.problem, 'a first read refused: read again, and it plays: ' + JSON.stringify(s));
    await p.click('#folderImportGo'); await sleep(300);
    ok(await p.evaluate(()=> window.__rev.paused), 'Import pressed: it stops');
  } else ok(false, 'a WMA named Session.mp3 is asked about');
  const log = await p.evaluate(()=> window.__bglog().filter(l=> /import review:/.test(l)).slice(-12));
  console.log('      the log: ' + JSON.stringify(log));
  // Kept apart: run several times in a row, a pass would write over it.
  if(fails) fs.writeFileSync('shots/reviewlisten-failed-' + Date.now() + '.txt', said.join('\n') + '\n' + JSON.stringify(log, null, 1) + '\n');
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.log('FAIL the test itself: ' + e.stack); process.exit(1); });
