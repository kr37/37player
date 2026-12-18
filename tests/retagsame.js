// A tag rewrite that would change nothing isn't made (2.9.019; reports
// 2026-12-09-162534-b63fc3, -162551-f09a6e: the same title chosen on two
// devices at once, and the one whose rewrite waited for its player would
// have rewritten, as a new 129 MB revision to send, the other's recording
// that already had that title). Every rewrite is a new revision of the
// recording, sent whole to a shared library. Here: a new title is written
// (a new revision); asked again with nothing new, the file is left as it
// is, its revision too, and the log says so; a new picture is written; the
// same picture again isn't.
//   node retagsame.js
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const b64 = f=> fs.readFileSync(path.join(__dirname, 'fixtures', f)).toString('base64');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const settle = async p=>{ for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); } await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const p = await b.newPage(); await p.setViewport({width:1300,height:900});
  p.on('pageerror', e=>console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.dismiss());
  await p.goto('http://localhost:8861/37-player.html', {waitUntil:'networkidle0'}); await sleep(800); await settle(p);
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  await p.evaluate((a)=>{
    const f = new File([Uint8Array.from(atob(a), x=>x.charCodeAt(0))], 'tone.mp3', {type:'audio/mpeg'}); Object.defineProperty(f, 'webkitRelativePath', {value: 'Set/tone.mp3'});
    window.__dbg.bulkImportFolder([f]);
  }, b64('tone.mp3'));
  for(let i=0; i<60; i++){ await sleep(250); if(await p.$('#folderImportGo')) break; }
  await p.click('#folderImportGo').catch(()=>{});
  for(let i=0; i<120; i++){ await sleep(250); if(await p.evaluate(()=> window.__dbg.getRoot().library.length === 1 && !document.getElementById('bulkImportStatus'))) break; }
  await sleep(1200); await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await sleep(300);
  const id = await p.evaluate(()=> window.__dbg.getRoot().library[0].id);
  const state = ()=> p.evaluate(async id=>{ const t = window.__dbg.getRoot().library.find(x=> x.id === id); const r = await window.__disk.idbGet('audio', id); return {rev: t.audioRev, size: r.blob.size, recRev: r.rev || null}; }, id);
  const retag = ()=> p.evaluate(id=> window.__retag(id), id);
  const saidSame = ()=> p.evaluate(()=> window.__bglog().filter(l=> /its file already has these details; not written again/.test(l)).length);

  // A new title: written.
  await p.evaluate(async id=>{ window.__dbg.getRoot().library.find(x=> x.id === id).name = 'Offering'; await window.__dbg.saveState(); }, id);
  const s0 = await state();
  ok(await retag() === true, 'a new title is written into the file');
  const s1 = await state();
  ok(s1.rev !== s0.rev && s1.recRev !== s0.recRev, '   as a new revision of the recording');
  // Nothing new: not written.
  ok(await retag() === false, 'asked again with nothing new, the file is left as it is');
  const s2 = await state();
  ok(s2.rev === s1.rev && s2.recRev === s1.recRev && s2.size === s1.size, '   its revision unchanged (nothing to send)');
  ok(await saidSame() === 1, '   and the log says so');
  // A picture: written; the same one again: not.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64').toString('base64');
  await p.evaluate(async(id, png)=>{ const blob = new Blob([Uint8Array.from(atob(png), c=> c.charCodeAt(0))], {type: 'image/png'}); await window.__disk.idbPut('artwork', {id, blob}); const t = window.__dbg.getRoot().library.find(x=> x.id === id); t.hasArtwork = true; await window.__dbg.saveState(); }, id, png);
  ok(await retag() === true, 'a new picture is written');
  const s3 = await state();
  ok(await retag() === false && (await state()).rev === s3.rev, '   and the same picture again isn\'t');
  // A new title once more: written again.
  await p.evaluate(async id=>{ window.__dbg.getRoot().library.find(x=> x.id === id).name = 'Offering to the Spiritual Guide'; await window.__dbg.saveState(); }, id);
  ok(await retag() === true && (await state()).rev !== s3.rev, 'another new title is written');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
