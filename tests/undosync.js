// What a sync removes can be undone, whole (2.8.004; the loss of 29 Nov,
// report 2026-11-29-211719-bc7517: a merge removed 2,790 tracks from
// kr37's Mac, their records with them, and Undo had nothing to undo).
// A desktop library (the tests' stand-in shell, a folder) with 4 tracks,
// one with artwork; a browser on the same shared library deletes 3 of them:
// - the desktop's sync removes them, as a step of its own, from the shared
//   library; their recordings, artwork and waveforms are kept where they
//   are (not listed as audio with no track);
// - one Undo brings all of each back: details, recording, artwork,
//   waveform, with nothing downloaded; the sync sends it on, and the
//   browser has them back without downloading either (its own kept copies);
// - Undo keeps steps for 36 hours, however many: older ones go; and kept
//   files go once their 36 hours are over.
//   node undosync.js <code>
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php', APP = process.env.APP || 'http://localhost:8861/37-player.html';
const SHELL = fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modalText = (p)=> p.evaluate(()=> [...document.querySelectorAll('.modal')].filter(m=> m.offsetParent !== null).map(m=> m.innerText).join(' | '));
const waitModal = async (p, re, ms)=>{ for(let i = 0; i < (ms || 15000) / 200; i++){ const tx = await modalText(p).catch(()=> ''); if(re.test(tx)) return tx; await sleep(200); } return ''; };
const waitFor = async(p, fn, ms)=>{ for(let t=0; t<ms; t+=250){ if(await p.evaluate(fn).catch(()=>false)) return true; await sleep(250); } return false; };
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer})); if(s.st!=='syncing' && !s.tr) return; await sleep(250); } };
const sync = async (p)=>{ await p.evaluate(()=> window.__dbg3.sync()); await sleep(1500); await waitIdle(p); await sleep(800); await waitIdle(p); };
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const watch = (p)=>{ const got = []; p.on('request', r=>{ const u = r.url(); if(r.method() === 'GET' && /op=file/.test(u)) got.push(decodeURIComponent((/kind=([^&]+)/.exec(u) || [])[1] + ' ' + ((/name=([^&]+)/.exec(u) || [])[1] || ''))); }); return got; };
const state = (p, ids)=> p.evaluate(async(ids)=>{
  const r = window.__dbg.getRoot(), out = {};
  for(const id of ids){
    const t = r.library.find(x=> x.id === id), a = await window.__shr.audio(id).catch(()=> null);
    const artRec = await window.__shr.art(id).catch(()=> null);
    out[id] = {here: !!t, name: t && t.name, audio: !!(a && a.blob && t && a.blob.size === t.fileSize), peaks: !!(t && t.peaks && t.peaks.length > 10), art: !!(artRec && artRec.blob && artRec.blob.size)};
  }
  return out;
}, ids);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  // The desktop: a folder library.
  const A = await (await b.createBrowserContext()).newPage(); await A.setViewport({width: 1300, height: 900});
  A.on('pageerror', e=> console.log('PAGE ERROR (desktop):', e.message)); A.on('dialog', d=> d.accept());
  const gotA = watch(A);
  await A.evaluateOnNewDocument((shell)=>{ window.__noAutoConverter = true; window.__fakeShellNoPlace = true; window.__diskBlobMin = 32 * 1048576; (0, eval)(shell); }, SHELL);
  await A.goto(APP, {waitUntil: 'domcontentloaded'});
  await waitModal(A, /Where should your libraries live/);
  await clickText(A, '.modal button', '^Use this place$'); await sleep(1500);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(A, '.modal button', x); await sleep(300); }
  await A.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await sleep(1000);
  await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.library = []; r.tree = [{id:'pl1', kind:'playlist', name:'P', items:[]}]; delete r.settings.starterPlaylistId; r.settings.levelMode = 'off'; await window.__dbg.saveState(); });
  await A.evaluate(async()=>{
    const whole = await (await fetch('/ten.mp3')).arrayBuffer();
    const files = [['Gyalwa.mp3', 900000], ['Migtsema.mp3', 1100000], ['Dedication.mp3', 1300000], ['Prayer.mp3', 1500000]].map(([n, len])=> new File([whole.slice(0, len)], n));
    window.__impDone = false; window.__conv.importFiles(files, window.__dbg.getRoot().tree[0], null, true).then(()=> window.__impDone = true);
  });
  await waitFor(A, ()=> window.__impDone === true, 90000);
  await A.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await sleep(4000);
  // Artwork for "Dedication".
  await A.evaluate(async(png)=>{
    const r = window.__dbg.getRoot(), t = r.library.find(x=> x.name === 'Dedication');
    const bytes = Uint8Array.from(atob(png), c=> c.charCodeAt(0));
    await window.__dbg3.put('artwork', {id: t.id, blob: new Blob([bytes], {type: 'image/png'})});
    t.hasArtwork = true; t.artRev = 'r' + Date.now().toString(36);
    await window.__dbg.saveState();
  }, PNG);
  await A.evaluate((c,u)=> window.__dbg3.join(u,c,'MacBook'), CODE, URL_SYNC); await waitIdle(A); await sleep(2500); await waitIdle(A);
  await sync(A);
  const all = await A.evaluate(()=> window.__dbg.getRoot().library.map(t=> ({id: t.id, name: t.name})));
  const keep = all.find(t=> t.name === 'Gyalwa').id, ids = all.map(t=> t.id), gone = ids.filter(id=> id !== keep);
  let sa = await state(A, ids);
  ok(all.length === 4 && Object.values(sa).every(x=> x.audio && x.peaks) && Object.values(sa).filter(x=> x.art).length === 1, 'the desktop: 4 tracks, each with its recording and waveform, one with artwork, joined: ' + JSON.stringify(sa));
  // The browser joins, then deletes 3 of them.
  const B = await (await b.createBrowserContext()).newPage(); await B.setViewport({width: 1300, height: 900});
  B.on('pageerror', e=> console.log('PAGE ERROR (browser):', e.message)); B.on('dialog', d=> d.accept());
  const gotB = watch(B);
  await B.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(B,'.modal button',x); await sleep(300); }
  await B.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await B.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.library = []; r.tree = []; delete r.settings.starterPlaylistId; r.settings.levelMode = 'off'; await window.__dbg.saveState(); });
  await B.evaluate((c,u)=> window.__dbg3.join(u,c,'iPad'), CODE, URL_SYNC); await waitIdle(B); await sleep(2500); await waitIdle(B);
  await sync(B);
  ok(await waitFor(B, ()=> window.__dbg.getRoot().library.length === 4, 20000), 'the browser joined and has the 4 tracks');
  await sleep(3000); await waitIdle(B);
  await B.evaluate(async(gone)=>{ await window.__undo.del(gone); }, gone); await sleep(1500);
  await sync(B);
  // The desktop syncs: the removal arrives.
  await sync(A);
  const stepA = await A.evaluate(()=> window.__undo.stacks());
  sa = await state(A, ids);
  ok(gone.every(id=> !sa[id].here) && sa[keep].here, 'the desktop\'s sync removes the 3 (' + JSON.stringify(gone.map(id=> sa[id].here)) + ')');
  ok(/3 tracks removed.*\(from the shared library\)|\(from the shared library\)/.test(stepA.labels[stepA.labels.length - 1] || ''), 'as an Undo step of its own, from the shared library: ' + JSON.stringify(stepA.labels.slice(-1)));
  const kept = await A.evaluate(async(gone)=> ({kept: await window.__shr.kept(), orphans: await window.__shr.orphans(), audio: await Promise.all(gone.map(id=> window.__shr.audio(id).then(a=> !!a).catch(()=> false)))}), gone);
  ok(gone.every(id=> kept.kept.includes(id)) && kept.audio.every(Boolean) && !kept.orphans.some(id=> gone.includes(id)), 'their recordings and artwork are kept where they are, and not listed as audio with no track (' + JSON.stringify(kept) + ')');
  // One Undo.
  gotA.length = 0;
  await A.evaluate(()=> window.__undo.undo()); await sleep(1500);
  sa = await state(A, ids);
  ok(ids.every(id=> sa[id].here && sa[id].audio && sa[id].peaks), 'one Undo brings each back whole: details, recording, waveform (' + JSON.stringify(sa) + ')');
  const ded = all.find(t=> t.name === 'Dedication').id;
  ok(sa[ded].art, 'and its artwork');
  ok(gotA.length === 0, 'nothing downloaded on the desktop (' + JSON.stringify(gotA) + ')');
  await sync(A);
  gotB.length = 0;
  await sync(B);
  const nb = await B.evaluate(()=> window.__dbg.getRoot().library.length), sb = await state(B, ids);
  ok(nb === 4 && ids.every(id=> sb[id].audio), 'the sync sends it on: the browser has all 4 back (' + JSON.stringify(sb) + ')');
  ok(gotB.filter(x=> /^audio /.test(x)).length === 0, 'with its own kept recordings, nothing downloaded (' + JSON.stringify(gotB) + ')');
  ok(await B.evaluate(()=> /already on this device: used again, not downloaded/.test(window.__sharedLog().join('\n'))), 'and its sync log says so');
  // 36 hours.
  const pr = await A.evaluate(async(gone)=>{
    const real = Date.now;
    await window.__undo.del([gone[0]]); await new Promise(r=> setTimeout(r, 1500));
    const before = window.__undo.stacks().undo;
    Date.now = ()=> real() + 37 * 3600 * 1000;
    let after;
    try{ window.__shr.prune(); after = window.__undo.stacks().undo; await window.__shr.purge(); }
    finally{ Date.now = real; }
    return {before, after, mark: !!(await window.__shr.mark(gone[0])), audio: !!(await window.__shr.audio(gone[0]).catch(()=> null))};
  }, gone);
  ok(pr.before > 0 && pr.after === 0, 'steps older than 36 hours go (' + pr.before + ' → ' + pr.after + ')');
  ok(!pr.mark && !pr.audio, 'and a deleted track\'s kept files go once its 36 hours are over (' + JSON.stringify(pr) + ')');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
