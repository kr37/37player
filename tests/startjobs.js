// The start's jobs in one list, and its questions in the dialog queue
// (2.9.046; the timing audit's fix 13, home 1: desktop/AUDIT-timing.md,
// "Fix 13: what moves into each home").
// - left alone, only the first job (the folders used in place) runs at
//   once; the rest begin 20 s after the draw, all twelve in the agreed
//   order (2.9.047), conversions left unfinished right after the converter,
//   and the newer-app check not before its own time;
// - a press (a real mouse click) begins them at once, and the log says so;
// - a press held down holds them until it's let go;
// - a job that fails is logged with its name, and the rest go on; one that
//   runs past its wait (made 2 s here; each job's own in the page) is
//   logged as still going, the next starts meanwhile, and its end is logged;
// - the start's questions take turns: a restore that didn't finish and the
//   Install guide (#setup) both come, one after the other, never one over
//   the other;
// - a first job that takes a while doesn't hold the count back: the 20 s
//   and a press count from the draw (2.9.048).
//   node startjobs.js     (needs only the page server; about 1.5 minutes)
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const URL = 'http://localhost:8861/37-player.html';
const STARTER = fs.readFileSync(path.join(__dirname, 'fixtures', 'starter.mp3')).toString('base64');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const dialog = p=> p.evaluate(()=> document.querySelector('.modal-backdrop.show .modal')?.innerText || '');
const settle = async p=>{ for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); } await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(200); };
const ran = p=> p.evaluate(()=> window.__startJobs.ran());
const logLines = (p, re)=> p.evaluate((src)=> window.__bglog().map(l=> l.replace(/^.*?(AM|PM)  /, '').replace(/  \[\d+ MB\]$/, '')).filter(l=> new RegExp(src).test(l)), re.source);
const ORDER = ["the folders used in place read ahead", "what this device can play", "the converter fetched", "conversions left unfinished", "the spare copy of the library", "the background scans", "the device's settings mirrored to the app", "Drive's account note", "an offering's recordings still to come", "the folders used in place tidied", "the library's files tidied", "the check for a newer app"];
// Each start's settings, from sessionStorage, so one page can be reloaded with others.
const withSettings = async (p, o)=>{ await p.evaluate((o)=> sessionStorage.setItem('sj', JSON.stringify(o)), o); await p.reload({waitUntil: 'networkidle0'}); };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{
    window.__noAutoConverter = true;
    let o = {}; try{ o = JSON.parse(sessionStorage.getItem('sj') || '{}'); }catch(err){} // (about:blank has none)
    for(const [k, v] of Object.entries(o)) if(k !== 'hook') window[k] = v;
    if(o.slowFirst) window.__startJobsTest = (name)=>{ if(name === "the folders used in place read ahead") return new Promise(r=> setTimeout(r, o.slowFirst)); };
    if(o.hook) window.__startJobsTest = (name)=>{
      if(name === "the spare copy of the library") throw new Error("a test failure");
      if(name === "Drive's account note") return new Promise(r=> setTimeout(r, 4000));
    };
  });
  await p.goto(URL, {waitUntil: 'networkidle0'}); await sleep(800); await settle(p);

  // 1. Left alone: the first job at once, the rest at 20 s, in order.
  await withSettings(p, {__shellUpdateDelay: 26000});
  await sleep(14000);
  let r = await ran(p);
  ok(r.length === 1 && r[0][0] === ORDER[0] && r[0][1] < 1000, 'left alone, after 14 s: only the first job ran, at once (' + JSON.stringify(r) + ')');
  await sleep(15000);
  r = await ran(p);
  ok(JSON.stringify(r.map(x=> x[0])) === JSON.stringify(ORDER), 'all twelve ran, in the agreed order (' + r.map(x=> x[0]).join(' / ') + ')');
  ok(r.length > 1 && r[1][1] >= 20000 && r[1][1] < 22000, 'the second began 20 s after the draw (' + (r[1] && r[1][1]) + ' ms)');
  ok(r.length === 12 && r[3][1] < 23000, 'conversions left unfinished come right after the converter, with no minute\'s wait (' + (r[3] && r[3][1]) + ' ms)');
  ok(r.length === 12 && r[11][1] >= 25990, 'the newer-app check not before its own time (' + (r[10] && r[10][1]) + ' ms)');
  ok(r.every(x=> x[2] === 'done'), 'each ended (' + r.map(x=> x[2]).join(',') + ')');
  ok((await logLines(p, /^after the start: its jobs began 2\d\.\d s after the screen was drawn \(20 s with no press\)$/)).length === 1, 'the log says when they began, and why');

  // 2. A press begins them at once.
  await withSettings(p, {__startJobsMs: 600000});
  await sleep(2500);
  ok((await ran(p)).length === 1, 'a long wait set: only the first job before a press');
  const clickedAt = await p.evaluate(()=> performance.now() - window.__startJobs.drawnAt());
  await p.mouse.click(700, 600); await sleep(1500);
  r = await ran(p);
  ok(r.length > 2 && r[1][1] >= clickedAt && r[1][1] < clickedAt + 1200, 'a click: the jobs begin once it\'s answered (clicked at ' + Math.round(clickedAt) + ' ms, the second at ' + (r[1] && r[1][1]) + ' ms)');
  ok((await logLines(p, /^after the start: its jobs began .* \(a press\)$/)).length === 1, 'the log says a press began them');

  // 3. A press held down holds them.
  await withSettings(p, {__startJobsMs: 2000});
  await sleep(300);
  await p.mouse.move(700, 600); await p.mouse.down();
  await sleep(5000);
  const before = (await ran(p)).length;
  const upAt = await p.evaluate(()=> performance.now() - window.__startJobs.drawnAt());
  await p.mouse.up(); await sleep(1500);
  r = await ran(p);
  ok(before === 1, 'held down past the 2 s: only the first job ran (' + before + ')');
  ok(r.length > 2 && r[1][1] >= upAt + 300, 'let go: the rest begin once the press is over (let go at ' + Math.round(upAt) + ' ms, the second at ' + (r[1] && r[1][1]) + ' ms)');

  // 4. A job that fails, and one that runs long.
  await withSettings(p, {__startJobsMs: 1000, __startJobWaitMs: 2000, hook: true});
  await sleep(14000);
  r = await ran(p);
  const of = (name)=> r.find(x=> x[0] === name) || [];
  ok(of("the spare copy of the library")[2] === 'failed' && of("the background scans")[0], 'a job that fails: marked so, and the next ran (' + JSON.stringify(of("the spare copy of the library")) + ')');
  ok((await logLines(p, /^after the start: the spare copy of the library failed: a test failure$/)).length === 1, 'its error is in the playback log with its name');
  const drive = of("Drive's account note"), next = of("the folders used in place tidied");
  ok(drive[2] === 'long' && next[1] >= drive[1] + 1900 && next[1] < drive[1] + 3000, 'a job past the wait: the next begins after 2 s, not after its 4 s (' + drive[1] + ' and ' + next[1] + ' ms)');
  ok((await logLines(p, /^after the start: Drive's account note still going after 2 s; the rest go on$/)).length === 1 && (await logLines(p, /^after the start: Drive's account note done, after 4 s$/)).length === 1, 'logged as still going, and its end too');

  // 5. A slow first job (the folders used in place took 5.8 s on kr37's
  // MacBook): the 20 s and a press still count from the draw (2.9.048).
  await withSettings(p, {__startJobsMs: 2000, slowFirst: 4000});
  await sleep(6000);
  r = await ran(p);
  ok(r.length > 2 && r[1][1] >= 3900 && r[1][1] < 4800, 'the first job taking 4 s: the rest begin as it ends, not 2 s after it (the second at ' + (r[1] && r[1][1]) + ' ms)');
  ok((await logLines(p, /^after the start: its jobs began 4\.\d s after the screen was drawn \(2 s with no press\)$/)).length === 1, 'and the log says the 2 s with no press were up');
  await withSettings(p, {__startJobsMs: 600000, slowFirst: 4000});
  await sleep(1000);
  await p.mouse.click(700, 600); await sleep(4500);
  r = await ran(p);
  ok(r.length > 2 && r[1][1] < 5000, 'a press during the first job counts: the rest begin as it ends (the second at ' + (r[1] && r[1][1]) + ' ms)');

  // 6. The start's questions take turns: a restore that didn't finish, and
  // the Install guide asked for by #setup.
  await withSettings(p, {});
  await p.evaluate((b64)=>{ const f = new File([Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], 'starter.mp3', {type:'audio/mpeg'}); Object.defineProperty(f,'webkitRelativePath',{value: 'Set/starter.mp3'}); window.__dbg.bulkImportFolder([f]); }, STARTER);
  for(let i=0; i<60; i++){ await sleep(250); if(await p.$('#folderImportGo')) break; }
  await p.click('#folderImportGo').catch(()=>{});
  for(let i=0; i<80; i++){ await sleep(250); if(await p.evaluate(()=> window.__dbg.getRoot().library.length >= 1 && !document.getElementById('bulkImportStatus'))) break; }
  await sleep(1500); await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(b=>b.click())); await sleep(300);
  await p.evaluate(()=> window.__int.clear('restore'));
  await p.evaluate(()=> sessionStorage.setItem('sj', JSON.stringify({__welcomeOn: true})));
  await p.goto('about:blank'); await p.goto(URL + '#setup', {waitUntil: 'networkidle0'});
  let first = '', both = false;
  for(let i=0; i<40; i++){ await sleep(150); const d = await dialog(p); if(!first && d) first = d; if(/A restore didn't finish/.test(d) && await p.evaluate(()=> window.__startJobs.waiting()) >= 1) both = true; if(first && i > 25) break; }
  ok(/A restore didn't finish/.test(first), 'the restore that didn\'t finish is asked first (' + first.replace(/\n+/g, ' | ').slice(0, 80) + ')');
  ok(both && /A restore didn't finish/.test(await dialog(p)), 'the guide waits its turn behind it, not over it (' + (await dialog(p)).replace(/\n+/g, ' | ').slice(0, 60) + ')');
  await clickText(p, '.modal button', '^OK$');
  let guide = '';
  for(let i=0; i<20; i++){ await sleep(200); guide = await dialog(p); if(guide && !/A restore didn't finish/.test(guide)) break; }
  ok(/Install|desktop app|Add to Home Screen/i.test(guide), 'then the guide comes (' + guide.replace(/\n+/g, ' | ').slice(0, 80) + ')');

  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
