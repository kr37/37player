// The timing audit, measurement 2 (desktop/AUDIT-timing.md): the same library
// in a shared library on a local sync.php, with WAITING tracks whose
// recordings are neither here nor on the server (as when the device that has
// them is away). A sync round that finds nothing new; a receiving pass with
// nothing it can fetch; the backup indicator; then the page left alone.
//   node joined.js "<join code>"     (run.sh makes the library and the code)
const {sleep, open, seed, idle} = require('./common.js');
const N = +(process.env.N || 2800), WAITING = +(process.env.WAITING || 400), IDLE = +(process.env.IDLE || 200) * 1000;
const CODE = process.argv[2], URL_SYNC = process.env.SYNC_URL || 'http://127.0.0.1:8871/sync.php';
(async()=>{
  const s = await open(), p = s.p;
  let requests = 0; p.on('request', r=>{ if(/sync\.php/.test(r.url())) requests++; });
  await s.start();
  await seed(p, N, true, WAITING);
  await p.evaluate(()=> window.__ev('backupInfo.glow = []; applyFirstGlow()'));
  const t0 = Date.now();
  await p.evaluate((c, u)=> window.__dbg3.join(u, c, 'Laptop'), CODE, URL_SYNC);
  const quiet = async ()=>{ for(let k = 0; k < 3000; k++){ if(!(await p.evaluate(()=> window.__ev('sharedDownloading || sharedSyncRunning || sharedUploading || !!sharedStatus.transfer')))) return; await sleep(100); } };
  await sleep(8000); await quiet();
  console.log(`joined, sent and settled in ${Math.round((Date.now() - t0) / 1000)} s; still on their way: ${await p.evaluate(()=> Object.keys(window.__dbg3.pending().audio).length)}; the library is kept ${await p.evaluate(()=> window.__ev('libStore instanceof FolderLibraryStore')) ? 'as files' : 'in IndexedDB'}`);
  const work = async (label, code, rate)=>{
    const out = [];
    for(let i = 0; i < 3; i++){
      await quiet(); await sleep(400);
      await p.evaluate(()=>{ window.__long = []; }); requests = 0;
      const b0 = await s.busy(), w0 = Date.now();
      await p.evaluate((code)=> window.__ev(code), code);
      const wall = Date.now() - w0; await sleep(200);
      const b1 = await s.busy(), long = await p.evaluate(()=> window.__long);
      out.push({wall, busy: (b1 - b0) * 1000, requests, longest: long.length ? Math.max(...long) : 0});
    }
    out.sort((a, b)=> a.busy - b.busy); const m = out[1];
    console.log(`   x${rate}  ${label.padEnd(44)} took ${String(m.wall).padStart(5)} ms; the main thread busy ${m.busy.toFixed(0).padStart(5)} ms, its longest task ${String(m.longest).padStart(5)} ms; ${m.requests} requests`);
  };
  console.log(`\n== ${N} tracks, ${WAITING} still on their way (the middle of three)`);
  for(const rate of [1, 4]){
    await s.cdp.send('Emulation.setCPUThrottlingRate', {rate});
    await work('a sync round that finds nothing new', 'sharedSyncOnce({})', rate);
    await work('a receiving pass with nothing it can fetch', 'sharedDownloadPendingHere(sharedConfig())', rate);
    await work('updateBackupIndicator()', 'updateBackupIndicator()', rate);
  }
  await s.cdp.send('Emulation.setCPUThrottlingRate', {rate: 1});
  await quiet(); requests = 0;
  // (The background log keeps 1,000 lines, so its length says nothing: its lines are counted as they're written.
  // Until 2.9.052 this was the sync log, written by sharedLog.)
  await p.evaluate(()=> window.__ev('(()=>{ const was = deviceLogAdd; window.__logLines = 0; deviceLogAdd = function(log){ if(log === BG_LOG) window.__logLines++; return was.apply(this, arguments); }; })()'));
  await idle(s, 'Playing, nothing playing, in a shared library', IDLE, 1);
  console.log(`   requests to the server: ${(requests / (IDLE / 60000)).toFixed(1)} a minute; lines added to the background log: ${await p.evaluate(()=> window.__logLines)}`);
  console.log('   the background log\'s last line: ' + String(await p.evaluate(()=> window.__ev('logLines(BG_LOG).slice(-1)[0]'))).slice(0, 160));
  await s.b.close();
})().catch(e=>{ console.error(e); process.exit(1); });
