// The Wi-Fi share's audit, the idle measurement (desktop/AUDIT-wifi-share.md,
// Part 2): what "Let this library's other devices find this one" adds to a
// page left alone in a shared library. The same library and page four ways:
// the switch off; on with nobody else in; on with another device in (a
// stand-in that checks in at the noticeboard each minute, as a device's
// rounds would); and, with CONNECT=1 and a small library, a second page
// connected and idle. Each: the main thread's work, the timers that fired
// from the peer… block, and the requests a minute with what each carried.
//   node meet.js "<join code>"      (meet.sh makes the library and the code)
const {sleep, open, seed, idle} = require('./common.js');
const fs = require('fs'), path = require('path');
const N = +(process.env.N || 2800), IDLE = +(process.env.IDLE || 400) * 1000, CONNECT = !!process.env.CONNECT;
const CODE = process.argv[2], URL_SYNC = process.env.SYNC_URL || 'http://127.0.0.1:8871/sync.php';
// The peer… block's lines in the real file, for telling its timers from the rest.
const SRC = fs.readFileSync(path.join(__dirname, '..', '..', '37-player.html'), 'utf8').split('\n');
const FROM = SRC.findIndex(l=> /Meeting another device \(2\.13\.000\)/.test(l)) + 1, TO = SRC.findIndex(l=> /Shared library on Google Drive =====/.test(l)) + 1;
const board = async (body)=>{ const r = await fetch(URL_SYNC + '?op=board', {method: 'POST', headers: {'X-Library': encodeURIComponent(CODE), 'Content-Type': 'application/json'}, body: JSON.stringify(body)}); return r.json().catch(()=> null); };
(async()=>{
  const s = await open(), p = s.p;
  let reqs = [];
  p.on('request', r=>{ if(/sync\.php/.test(r.url())) reqs.push({m: r.method(), u: r.url().replace(/^.*\?/, ''), up: (r.postData() || '').length}); });
  p.on('response', async r=>{ if(!/sync\.php/.test(r.url())) return; const h = r.headers(); const x = reqs.find(q=> !q.done && q.u === r.url().replace(/^.*\?/, '')); if(x){ x.done = true; x.status = r.status(); x.inHdr = (h['x-devices-in'] || '').length; x.notes = h['x-notes']; } });
  await s.start();
  await seed(p, N, true, 0);
  await p.evaluate(()=> window.__ev('backupInfo.glow = []; applyFirstGlow()'));
  await p.evaluate((c, u)=> window.__dbg3.join(u, c, 'Laptop'), CODE, URL_SYNC);
  const quiet = async ()=>{ for(let k = 0; k < 6000; k++){ if(!(await p.evaluate(()=> window.__ev('sharedDownloading || sharedSyncRunning || sharedUploading || !!sharedStatus.transfer')))) return; await sleep(100); } };
  await sleep(8000); await quiet(); await sleep(3000); await quiet();
  console.log(`${N} tracks, joined and settled; the peer block is lines ${FROM} to ${TO}`);
  const run = async (label)=>{
    await quiet(); reqs = [];
    await idle(s, label, IDLE, 1);
    const mins = IDLE / 60000, by = {};
    for(const q of reqs){ const k = q.m + ' op=' + ((/(?:^|&)op=([a-z]+)/.exec(q.u) || [])[1] || '?') + (/(?:^|&)dev=/.test(q.u) ? ' (with dev and due)' : ''); (by[k] = by[k] || []).push(q); }
    console.log(`   requests to the server: ${(reqs.length / mins).toFixed(2)} a minute` + Object.entries(by).map(([k, v])=> `\n     ${v.length} × ${k}; sent ${Math.max(...v.map(q=> q.u.length + q.up))} bytes of address and body at most; X-Devices-In ${Math.max(...v.map(q=> q.inHdr || 0))} bytes at most`).join(''));
    const t = await p.evaluate(()=> window.__timers.byKey);
    const mine = Object.entries(t).filter(([k, v])=> v.fired && (k.match(/\d+(?=<|,)/g) || []).some(n=> +n >= FROM && +n <= TO));
    console.log('   timers set in the peer block that fired: ' + (mine.length ? mine.map(([k, v])=> `${v.fired} × ${k} (${v.ms.toFixed(1)} ms)`).join('; ') : 'none'));
    console.log('   connections: ' + JSON.stringify(await p.evaluate(()=> window.__peer.links())) + '; who is in: ' + JSON.stringify(await p.evaluate(()=> (window.__peer.in() || {}).list || null)));
  };
  await run('1. In a shared library, the switch off');
  await p.evaluate(()=> window.__peer.meet(true));
  await p.evaluate(()=> window.__ev('runSharedSync()')); await sleep(1500); await quiet();
  await run('2. The switch on, nobody else in');
  // Another device in: a stand-in checking in each minute (a device's own rounds are every 3).
  await board({dev: 'iPad', due: 180});
  const other = setInterval(()=> board({dev: 'iPad', due: 180}).catch(()=>{}), 60000);
  await p.evaluate(()=> window.__ev('runSharedSync()')); await sleep(1500); await quiet();
  await run('3. The switch on, another device in (nothing wanted of it)');
  clearInterval(other); await board({dev: 'iPad', leave: true});
  if(CONNECT){
    // A second page, joined and switched on, connected to the first and left idle (the 3 minutes before it closes by itself).
    const s2 = await open(), q = s2.p;
    await s2.start();
    await q.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
    await q.evaluate((c, u)=> window.__dbg3.join(u, c, 'iPad'), CODE, URL_SYNC);
    for(let k = 0; k < 3000; k++){ if(!(await q.evaluate(()=> window.__ev('sharedDownloading || sharedSyncRunning || sharedUploading || !!sharedStatus.transfer')))) break; await sleep(200); }
    await q.evaluate(()=> window.__peer.meet(true)); await q.evaluate(()=> window.__ev('runSharedSync()')); await sleep(2000);
    await p.evaluate(()=> window.__ev('runSharedSync()')); await sleep(2000); await quiet();
    const conn = p.evaluate(()=> window.__peer.connect('iPad', {byHand: true}));
    await sleep(1500); await q.evaluate(()=> window.__peer.look());
    console.log('\nconnected: ' + JSON.stringify(await conn));
    const keep = IDLE; // (kept from closing by itself for the measurement: a small request each 150 s)
    const poke = setInterval(()=> p.evaluate(()=> window.__peer.pull('iPad', 1000)).catch(()=>{}), 150000);
    await run('4. The switch on, connected to another device and idle');
    clearInterval(poke);
    await s2.b.close();
  }
  await s.b.close();
})().catch(e=>{ console.error(e); process.exit(1); });
