// A shared library that really went back, and a device putting its library
// up (2.8.008; kr37, 30 Nov 2026: "Sounds good, with some explanation in the
// dialog"). Two browsers on one sync.php library, 6 tracks in 2 playlists;
// the Mac makes two changes (two versions) and both devices sync them; then
// those two versions are gone from the server, as files deleted for good:
// - the Mac's sync stops (2.8.002) and asks, explaining: which version the
//   shared library has, which this device had, that nothing is lost while
//   stopped, and what putting its library up does; "Not now" leaves it;
// - Sync now asks again; "Put this device's library up as the newest": it
//   goes up numbered after the version the Mac had, and the Mac syncs again;
// - the iPad, stopped too, carries on by itself: both changes there, at the
//   new version, with no question;
// - the version the shared library had gone back to stays in History.
//   node wentback.js <code>
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php', APP = process.env.APP || 'http://localhost:8861/37-player.html';
const DIR = path.join(__dirname, 'syncdata', String(CODE || '').split(' ')[0]);
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modalText = (p)=> p.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') ? (document.querySelector('.modal')?.innerText || '') : '');
const waitModal = async (p, re, ms)=>{ for(let i = 0; i < (ms || 15000) / 200; i++){ const tx = await modalText(p).catch(()=> ''); if(re.test(tx)) return tx; await sleep(200); } return ''; };
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer})); if(s.st!=='syncing' && !s.tr) return; await sleep(250); } };
const sync = async (p, o)=>{ await p.evaluate((o)=> window.__dbg3.sync(o), o || {}); await sleep(1500); await waitIdle(p); await sleep(800); await waitIdle(p); };
const view = p=> p.evaluate(()=>{ const r = window.__dbg.getRoot(); return {n: r.library.length, pl: r.tree.map(n=> n.name + ':' + (n.items || []).length).join(',')}; });
// The newest version kept (as sync.php answers, its "latest" file aside).
const latest = ()=> Math.max(0, ...fs.readdirSync(path.join(DIR, 'state')).filter(n=> /^\d{6}\.json\.gz$/.test(n)).map(n=> parseInt(n, 10)));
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
  await A.evaluate(async()=>{
    const whole = await (await fetch('/ten.mp3')).arrayBuffer(), r = window.__dbg.getRoot();
    for(let i = 1; i <= 6; i++){
      const blob = new Blob([whole.slice(0, 20000 + i * 1000)], {type: 'audio/mpeg'});
      await window.__dbg3.put('audio', {id: 't' + i, blob});
      r.library.push({id: 't' + i, name: 'Track ' + i, filename: 'track' + i + '.mp3', fileType: 'mp3', duration: 1, fileSize: blob.size, peaks: new Array(720).fill(0.3), audioRev: 'r' + i});
    }
    r.tree = [0, 1].map(k=> ({id: 'pl' + k, kind: 'playlist', name: ['Morning', 'Evening'][k], items: Array.from({length: 3}, (_, j)=> ({id: 'it' + k + '_' + j, kind: 'track', refId: 't' + (k * 3 + j + 1)}))}));
    await window.__dbg.saveState();
  });
  await A.evaluate((c,u)=> window.__dbg3.join(u,c,'MacBook'), CODE, URL_SYNC); await waitIdle(A); await sleep(2500); await waitIdle(A);
  await sync(A);
  const B = await device(b, 'iPad');
  await B.evaluate((c,u)=> window.__dbg3.join(u,c,'iPad'), CODE, URL_SYNC); await waitIdle(B); await sleep(2500); await waitIdle(B);
  await sync(B); await sleep(1500); await waitIdle(B);
  const K = latest();
  // Two changes on the Mac, two versions; both devices have them.
  await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree[0].name = 'Morning (new)'; await window.__dbg.saveState(); }); await sync(A);
  await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree.push({id: 'pl9', kind: 'playlist', name: 'Festival', items: [{id: 'it9', kind: 'track', refId: 't1'}]}); await window.__dbg.saveState(); }); await sync(A);
  await sync(B); await sync(A);
  const F = latest(), vb = await view(B);
  ok(F >= K + 2 && /Morning \(new\)/.test(vb.pl) && /Festival/.test(vb.pl), 'both devices at version ' + F + ' with both changes (' + vb.pl + ')');

  // The versions after K deleted for good on the server.
  for(let v = K + 1; v <= F; v++) for(const ext of ['.json.gz', '.json']){ const f = path.join(DIR, 'state', String(v).padStart(6, '0') + ext); if(fs.existsSync(f)) fs.unlinkSync(f); }
  await sync(A);
  let tx = await waitModal(A, /The shared library has gone back/, 8000);
  const va = await view(A);
  ok(va.n === 6 && /Festival/.test(va.pl) && await A.evaluate(()=> window.__dbg3.status().state) === 'error', 'the Mac stops: nothing changed here (' + va.pl + ')');
  ok(new RegExp('now has version ' + K + ' as its newest, but this device had already synced version ' + F).test(tx), 'it asks, saying which version the shared library has and which this device had');
  ok(/nothing on it is lost or written over/.test(tx) && /everything it has now \(version \d+, and any changes made here since\) goes up/.test(tx) && /stays in History/.test(tx) && /Do this on the device that synced last/.test(tx), 'and explains what putting its library up does: ' + JSON.stringify(tx.slice(0, 900)));
  ok(!/Google Drive/.test(tx), 'nothing about Google Drive for a sync.php library');
  await clickText(A, '.modal button', '^Not now$'); await sleep(800);
  await sync(A, {force: false}); await sleep(1200);
  const mt = await modalText(A);
  ok(!mt && latest() === K, 'Not now: still stopped, and a sync by itself doesn\'t ask again (' + JSON.stringify({modal: mt.slice(0, 80), latest: latest(), K}) + ')');
  await sync(A);
  tx = await waitModal(A, /The shared library has gone back/, 8000);
  ok(!!tx, 'Sync now asks again');
  await clickText(A, '.modal button', '^Put this device’s library up as the newest$'); await sleep(2000);
  await waitIdle(A); await sync(A);
  const L = latest(), sa = await A.evaluate(()=> ({state: window.__dbg3.status().state, log: window.__sharedLog().filter(l=> /put this device's library up as version/.test(l)).join(' | ')}));
  ok(L === F + 1 && sa.state !== 'error', 'put up as version ' + L + ', after the ' + F + ' the Mac had, and the Mac syncs again (' + sa.log + ')');
  // The iPad, stopped too, carries on by itself.
  await sync(B);
  const vb2 = await view(B), sb = await B.evaluate(()=> ({state: window.__dbg3.status().state, version: window.__dbg3.status().version}));
  ok(sb.state !== 'error' && sb.version >= L && !(await modalText(B)), 'the iPad carries on by itself, at version ' + sb.version + ', with no question');
  ok(vb2.n === 6 && /Morning \(new\)/.test(vb2.pl) && /Festival/.test(vb2.pl), 'with both changes (' + vb2.pl + ')');
  const kept = fs.readdirSync(path.join(DIR, 'state')).filter(n=> /^\d{6}\.json\.gz$/.test(n)).map(n=> parseInt(n, 10)).sort((x, y)=> y - x);
  ok(kept.includes(K) && kept[0] === L, 'the version it had gone back to is still kept, for History (' + kept.slice(0, 5).join(', ') + ')');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
