// The receiving pass's pace (2.8.028; the timing audit's fix 2 b, finding
// 2.2: a device with tracks waiting for a sender that's away asked the
// shared library every 30 s for ever, playing or not). Two devices in one
// shared library; the iPad has a track whose recording nobody has sent.
// - just after the start, passes come every 30 s, and one is set up;
// - ten quiet minutes later, every 3 minutes, and the sync log says so once;
// - each lively thing makes them 30 s again: Sync now, Get them now (a
//   press), a new version from the other device, a file arriving;
// - Get them now still fetches at once, whatever the pace (2.8.019).
//   node receivepace.js <code>
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php', APP = process.env.APP || 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer})); if(s.st!=='syncing' && !s.tr) return; await sleep(250); } };
const settle = async p=>{ for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); } await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); };
async function device(b, name){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log(name, 'PAGE ERROR:', e.message)); p.on('dialog', d=> d.accept());
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800); await settle(p);
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.library = []; r.tree = []; delete r.settings.starterPlaylistId; r.settings.levelMode = 'off'; await window.__dbg.saveState(); });
  return p;
}
const MIN = 60000;
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  const A = await device(b, 'Mac');
  await A.evaluate(async()=>{
    const whole = await (await fetch('/ten.mp3')).arrayBuffer(), r = window.__dbg.getRoot();
    for(const id of ['m1', 'm2']){
      const blob = new Blob([whole.slice(0, 120000 + (id === 'm2' ? 1000 : 0))], {type: 'audio/mpeg'});
      await window.__dbg3.put('audio', {id, blob});
      r.library.push({id, name: 'Track ' + id, filename: id + '.mp3', fileType: 'mp3', duration: 1, fileSize: blob.size, peaks: new Array(720).fill(0.3), audioRev: 'r' + id});
    }
    r.tree = [{id: 'pl-1', kind: 'playlist', name: 'P one', items: [{id: 'it-1', kind: 'track', refId: 'm1'}, {id: 'it-2', kind: 'track', refId: 'm2'}]}];
    await window.__dbg.saveState();
  });
  await A.evaluate((c,u)=> window.__dbg3.join(u,c,'MacBook'), CODE, URL_SYNC); await waitIdle(A); await sleep(2500); await waitIdle(A);
  await A.evaluate(()=> window.__dbg3.sync()); await sleep(2000); await waitIdle(A);

  const B = await device(b, 'iPad');
  let lists = 0;
  B.on('request', r=>{ if(/sync\.php/.test(r.url()) && /op=list/.test(r.url())) lists++; });
  await B.evaluate((c,u)=> window.__dbg3.join(u,c,'iPad'), CODE, URL_SYNC); await waitIdle(B); await sleep(2500); await waitIdle(B);
  ok(await B.evaluate(()=> window.__dbg.getRoot().library.length) === 2, 'the iPad has both tracks');
  // A track whose recording nobody sent: its details here, its recording waited for.
  await B.evaluate(async()=>{
    const r = window.__dbg.getRoot();
    r.library.push({id: 'w1', name: 'Waited for', filename: 'w1.mp3', fileType: 'mp3', duration: 1, fileSize: 5000, audioRev: 'rw1', audioFrom: 'Office laptop'});
    const pend = await window.__rcv.loadPending(); pend.audio.w1 = 'rw1'; await window.__rcv.savePending();
  });
  await B.evaluate(()=> window.__rcv.pass());
  const st0 = await B.evaluate(()=> ({delay: window.__rcv.delay(), timer: window.__rcv.timer(), arriving: window.__dbg3.status().arriving}));
  ok(st0.arriving === 1 && st0.timer && st0.delay === 30000, 'just after the start: one still on its way, the next pass in 30 s (' + JSON.stringify(st0) + ')');

  const slowLine = /what's still on its way is asked for every 3 minutes now/;
  const st1 = await B.evaluate(async()=>{
    window.__rcv.quietSince(11 * 60000);
    await window.__rcv.pass(); const d1 = window.__rcv.delay();
    await window.__rcv.pass(); const d2 = window.__rcv.delay();
    return {d1, d2, timer: window.__rcv.timer(), said: window.__sharedLog().filter(l=> /what's still on its way is asked for every 3 minutes now/.test(l)).length};
  });
  ok(st1.d1 === 3 * MIN && st1.d2 === 3 * MIN && st1.timer, 'ten quiet minutes on: every 3 minutes (' + JSON.stringify(st1) + ')');
  ok(st1.said === 1, 'the sync log says so once (' + st1.said + ')');

  // Sync now
  await B.evaluate(()=> window.__rcv.quietSince(11 * 60000));
  await B.evaluate(()=> window.__dbg3.sync()); await sleep(1500); await waitIdle(B);
  ok(await B.evaluate(()=> window.__rcv.delay()) === 30000, 'Sync now: every 30 s again');

  // Get them now (a press): fetches at once, and the pace is brisk again.
  await B.evaluate(()=> window.__rcv.quietSince(11 * 60000));
  // Take m2's recording off the iPad and put it on the list, so a press has something to fetch.
  await B.evaluate(async()=>{
    await window.__rcv.del('audio', 'm2');
    const pend = await window.__rcv.loadPending(); pend.audio.m2 = 'rm2'; await window.__rcv.savePending();
  });
  const t0 = Date.now();
  await B.evaluate(()=> window.__dbg3.fetchNow(['m2']));
  const got = await B.evaluate(async()=>{ const rec = await window.__shr.audio('m2'); return !!(rec && rec.blob && rec.blob.size); });
  ok(got && Date.now() - t0 < 10000, 'Get them now fetches at once, whatever the pace (' + (Date.now() - t0) + ' ms)');
  ok(await B.evaluate(()=> window.__rcv.delay()) === 30000, 'and the passes are every 30 s again');

  // A new version from the Mac.
  await B.evaluate(()=> window.__rcv.quietSince(11 * 60000));
  await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree[0].name = 'P one, renamed'; await window.__dbg.saveState(); await window.__dbg3.sync(); }); await sleep(1500); await waitIdle(A);
  await B.evaluate(()=> window.__rcv.round()); await sleep(1500); await waitIdle(B);
  const named = await B.evaluate(()=> window.__dbg.getRoot().tree[0].name);
  ok(named === 'P one, renamed' && await B.evaluate(()=> window.__rcv.delay()) === 30000, 'a new version (' + named + '): every 30 s again');

  // A round with nothing new leaves the pace as it was.
  await B.evaluate(()=> window.__rcv.quietSince(11 * 60000));
  await B.evaluate(()=> window.__rcv.round()); await sleep(1500); await waitIdle(B);
  ok(await B.evaluate(()=> window.__rcv.delay()) === 3 * MIN, 'a round with nothing new: still every 3 minutes');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
