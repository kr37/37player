// The brake on big removals (2.8.005; the loss of 29 Nov 2026, report
// 2026-11-29-211719-bc7517: one sync took 2,790 of the Mac's 2,794 tracks
// away, and nothing asked). Two browsers on one shared library, 30 tracks in
// three playlists; the iPad deletes 25:
// - the Mac's sync holds: nothing removed, "Not syncing" in the top bar, and
//   it asks, saying how many, which version, and that the iPad saved it;
// - "Decide later" leaves it held; a sync on its own doesn't ask again, Sync
//   now does;
// - "Keep them, and put them back": the Mac sends them back up, with their
//   places in the playlists, and the iPad has all 30 again;
// - deleted again, "Remove them here too": the Mac removes them, as an Undo
//   step from the shared library;
// - a small removal (3 of the 5 left) goes through without asking.
//   node brake.js <code>
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php', APP = process.env.APP || 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modalText = (p)=> p.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') ? (document.querySelector('.modal')?.innerText || '') : '');
const waitModal = async (p, re, ms)=>{ for(let i = 0; i < (ms || 15000) / 200; i++){ const tx = await modalText(p).catch(()=> ''); if(re.test(tx)) return tx; await sleep(200); } return ''; };
const waitFor = async(p, fn, ms)=>{ for(let t=0; t<ms; t+=250){ if(await p.evaluate(fn).catch(()=>false)) return true; await sleep(250); } return false; };
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer})); if(s.st!=='syncing' && !s.tr) return; await sleep(250); } };
const sync = async (p, o)=>{ await p.evaluate((o)=> window.__dbg3.sync(o), o || {}); await sleep(1500); await waitIdle(p); await sleep(800); await waitIdle(p); };
const lib = p=> p.evaluate(()=>{ const r = window.__dbg.getRoot(), pl = {}; (function w(ns){ ns.forEach(n=>{ if(n.kind==='playlist') pl[n.name] = n.items.length; if(n.children) w(n.children); }); })(r.tree); return {n: r.library.length, pl}; });
const settle = async p=>{ for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); } await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); };
async function device(b, name){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log(name, 'PAGE ERROR:', e.message)); p.on('dialog', d=> d.accept());
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800); await settle(p);
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.library = []; r.tree = []; delete r.settings.starterPlaylistId; r.settings.levelMode = 'off'; await window.__dbg.saveState(); });
  return p;
}
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  const A = await device(b, 'Mac');
  // 30 short tracks (each its own recording), in three playlists of 10.
  await A.evaluate(async()=>{
    const whole = await (await fetch('/ten.mp3')).arrayBuffer(), r = window.__dbg.getRoot();
    for(let i = 1; i <= 30; i++){
      const blob = new Blob([whole.slice(0, 20000 + i * 1000)], {type: 'audio/mpeg'});
      await window.__dbg3.put('audio', {id: 't' + i, blob});
      r.library.push({id: 't' + i, name: 'Track ' + i, filename: 'track' + i + '.mp3', fileType: 'mp3', duration: 1, fileSize: blob.size, peaks: new Array(720).fill(0.3), audioRev: 'r' + i});
    }
    r.tree = [0, 1, 2].map(k=> ({id: 'pl' + k, kind: 'playlist', name: ['Morning', 'Evening', 'Festival'][k], items: Array.from({length: 10}, (_, j)=> ({id: 'it' + k + '_' + j, kind: 'track', refId: 't' + (k * 10 + j + 1)}))}));
    await window.__dbg.saveState();
  });
  await A.evaluate((c,u)=> window.__dbg3.join(u,c,'MacBook'), CODE, URL_SYNC); await waitIdle(A); await sleep(2500); await waitIdle(A);
  await sync(A);
  const B = await device(b, 'iPad');
  await B.evaluate((c,u)=> window.__dbg3.join(u,c,'iPad'), CODE, URL_SYNC); await waitIdle(B); await sleep(2500); await waitIdle(B);
  await sync(B);
  ok(await waitFor(B, ()=> window.__dbg.getRoot().library.length === 30, 30000), 'both have the 30 tracks');
  await sleep(2000); await waitIdle(B);

  // The iPad deletes 25.
  const gone = Array.from({length: 25}, (_, i)=> 't' + (i + 1));
  await B.evaluate(async(gone)=>{ await window.__undo.del(gone); }, gone); await sleep(1500);
  await sync(B);
  ok((await lib(B)).n === 5, 'the iPad has 5 left, and sent that');
  await sync(A);
  let tx = await waitModal(A, /Remove 25 tracks here too\?/, 8000);
  let la = await lib(A), held = await A.evaluate(()=> window.__brake.held());
  ok(la.n === 30 && la.pl.Morning === 10, 'the Mac\'s sync held: nothing removed (' + JSON.stringify(la) + ')');
  ok(!!tx, 'it asks: ' + JSON.stringify(tx.slice(0, 400)));
  ok(/version \d+, saved by “iPad”/.test(tx) && /Among them: Track \d+/.test(tx), 'saying which version and which device, and naming some');
  ok(held && held.tracks === 25 && held.canKeep && held.by === 'iPad', 'held: ' + JSON.stringify(held));
  ok(await A.evaluate(()=> document.getElementById('btnBackup').textContent.trim() === 'Not syncing'), 'the top bar says Not syncing');
  ok(await A.evaluate(()=> /held: version \d+ would remove 25 of this device's 30 tracks/.test(window.__sharedLog().join('\n'))), 'the sync log says so');
  // Decide later.
  await clickText(A, '.modal button', '^Decide later'); await sleep(800);
  await sync(A, {force: false}); await sleep(1500);
  ok(!(await modalText(A)) && (await lib(A)).n === 30 && await A.evaluate(()=> !!window.__brake.held()), 'Decide later: still held, and a sync by itself doesn\'t ask again');
  // Sync now asks again: keep them.
  await sync(A);
  tx = await waitModal(A, /Remove 25 tracks here too\?/, 8000);
  ok(!!tx, 'Sync now asks again');
  await clickText(A, '.modal button', '^Keep them, and put them back in the shared library$'); await sleep(1500);
  await waitIdle(A); await sync(A);
  la = await lib(A);
  ok(la.n === 30 && !(await A.evaluate(()=> window.__brake.held())) && !(await A.evaluate(()=> window.__brake.keep())), 'kept: the Mac still has 30, no longer held (' + JSON.stringify(la) + ')');
  ok(await A.evaluate(()=> /put back in the shared library: 25 tracks/.test(window.__sharedLog().join('\n'))), 'and put them back in the shared library');
  await sync(B);
  ok(await waitFor(B, ()=> window.__dbg.getRoot().library.length === 30, 20000), 'the iPad has all 30 again');
  const lb = await lib(B);
  ok(lb.pl.Morning === 10 && lb.pl.Evening === 10 && lb.pl.Festival === 10 && Object.keys(lb.pl).length === 3, 'with their places in the playlists, and no copies (' + JSON.stringify(lb.pl) + ')');
  await sleep(2000); await waitIdle(B);

  // Deleted again: this time, remove them here too.
  await B.evaluate(async(gone)=>{ await window.__undo.del(gone); }, gone); await sleep(1500);
  await sync(B);
  await sync(A);
  tx = await waitModal(A, /Remove 25 tracks here too\?/, 8000);
  ok(/Undo can bring them back, whole, for 36 hours/.test(tx), 'asked again, and says Undo can bring them back');
  await clickText(A, '.modal button', '^Remove them here too$'); await sleep(1500);
  await waitIdle(A); await sync(A);
  la = await lib(A);
  const steps = await A.evaluate(()=> window.__undo.stacks());
  ok(la.n === 5 && la.pl.Morning === 0, 'removed here too (' + JSON.stringify(la) + ')');
  ok(/\(from the shared library\)/.test(steps.labels[steps.labels.length - 1] || ''), 'as an Undo step from the shared library: ' + JSON.stringify(steps.labels.slice(-1)));

  // A small removal: 3 of the 5 left, no question.
  await B.evaluate(async()=>{ await window.__undo.del(['t26', 't27', 't28']); }); await sleep(1500);
  await sync(B); await sync(A);
  ok((await lib(A)).n === 2 && !(await modalText(A)) && !(await A.evaluate(()=> window.__brake.held())), 'a small removal goes through without asking');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
