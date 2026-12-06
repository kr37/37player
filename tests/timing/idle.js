// The timing audit, measurement 1 (desktop/AUDIT-timing.md): a library of N
// tracks in the browser's own storage, not in a shared library. The page left
// alone on each screen, with the first-run glow on and off; then single calls
// of the page's own code. Each at the computer's speed and slowed fourfold.
//   node idle.js        (N=2800 IDLE=60 by default; run.sh starts the server)
const {sleep, open, seed, idle, call} = require('./common.js');
const N = +(process.env.N || 2800), IDLE = +(process.env.IDLE || 60) * 1000;
(async()=>{
  const s = await open(), p = s.p;
  await s.start();
  await seed(p, N);
  await sleep(3000);
  await s.start();
  console.log('started: ' + (await p.evaluate(()=> window.__log().filter(l=> /started:/.test(l)).pop() || '')).replace(/^.*started: /, ''));
  await sleep(30000); // the start's own jobs
  console.log('glowing: ' + await p.evaluate(()=> document.body.dataset.glow || '(nothing)'));
  await idle(s, 'Playing, nothing playing, the first-run glow on', IDLE, 1);
  await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(3000);
  await idle(s, 'Library, the first-run glow on', IDLE, 1);
  await p.evaluate(()=>{ window.__ev('backupInfo.glow = []; applyFirstGlow()'); window.__dbg.setMode('playing'); }); await sleep(3000);
  await idle(s, 'Playing, nothing playing', IDLE, 1);
  await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(3000);
  await idle(s, 'Library', IDLE, 1);
  await p.evaluate(()=> window.__dbg.setMode('editing')); await sleep(3000);
  await idle(s, 'Edit Playlists', IDLE, 1);
  await p.evaluate(()=> window.__dbg.setMode('playing')); await sleep(1500);
  console.log(`\n== single calls, ${N} tracks (the middle of five)`);
  for(const rate of [1, 4]){
    await s.cdp.send('Emulation.setCPUThrottlingRate', {rate});
    await call(s, 'the library record read again (idbGet("state", "root"))', 'idbGet("state", "root")', rate);
    await call(s, 'libraryHashOf(root)', 'libraryHashOf(root)', rate);
    await call(s, 'libraryFingerprint()', 'libraryFingerprint()', rate);
    await call(s, 'updateBackupIndicator()', 'updateBackupIndicator()', rate);
    await call(s, 'Undo\'s copy: JSON.stringify(undoDoc())', 'JSON.stringify(undoDoc())', rate);
    await call(s, 'the sync document as now: sharedDocFromLibrary()', 'sharedDocFromLibrary()', rate);
    await call(s, 'the sync document without copying waveforms', '({tracks: root.library.map(t=>{ const c = {}; for(const k in t) if(!SYNC_LOCAL_TRACK_FIELDS.includes(k)) c[k] = t[k]; return syncClone(c); }), tree: syncClone(root.tree)})', rate);
    await call(s, 'a merge of three equal documents (syncMerge)', '(()=>{ const d = sharedDocFromLibrary(); return syncMerge(d, d, syncClone(d), {deviceName: "x", newId: uid}); })()', rate);
    await call(s, 'saveState(), nothing changed', 'saveState()', rate);
    await call(s, 'saveState(), one playlist renamed', '(()=>{ root.tree[0].children[0].name = "Renamed " + Math.random(); return saveState(); })()', rate);
    await call(s, 'refreshCurrentView() on Playing', 'refreshCurrentView()', rate);
  }
  await s.b.close();
})().catch(e=>{ console.error(e); process.exit(1); });
