// Artwork kept small (2.9.057; reports 2026-12-12-174340-07dcb1 and
// 2026-12-13-004012-dd206d: a whole album's tracks carried a 15.6 MB
// picture, inside every recording too, and each start of them on a Center's
// iPad took 2–4 s). kr37, 12 Dec 2026: shrink at import, about 1000 px, a
// JPEG with decent compression.
// - An MP3 with a big picture in its tags (2000 × 2000 noise, several MB):
//   the stored artwork is a JPEG at most 1000 px (noise: about 500 KB; real
//   cover art 100–250 KB), and a
//   moment later the recording's own tags hold that smaller picture (the
//   stored recording shrinks by megabytes, the sound untouched);
// - an MP3 with a small picture keeps it byte for byte;
// - the rows' pictures are drawn small (a 160 px picture, not the stored one);
// - Check library makes a big stored picture smaller, as a new revision, puts
//   it into the recording, and its summary says so;
// - Library → Table: artwork removed in Edit, the row's Bit rate follows
//   once the recording is rewritten (kr37, 12 Dec 2026: it stayed as it was).
//   node artshrink.js     (needs only the page server and ffmpeg)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), {execFileSync} = require('child_process');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const run = (args)=> execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], {stdio: ['ignore', 'pipe', 'pipe']});
const dir = path.join(__dirname, 'www', 'artshrink'); fs.mkdirSync(dir, {recursive: true});
const f = n=> path.join(dir, n);
run(['-f', 'lavfi', '-i', 'nullsrc=s=2000x2000,geq=random(1)*255:128:128', '-frames:v', '1', f('big.png')]);
run(['-f', 'lavfi', '-i', 'testsrc=s=300x300', '-frames:v', '1', '-q:v', '4', f('small.jpg')]);
run(['-f', 'lavfi', '-i', 'sine=f=330:d=10', '-ac', '2', '-b:a', '128k', f('plain.mp3')]);
for(const [pic, out] of [['big.png', 'bigart.mp3'], ['small.jpg', 'smallart.mp3']])
  run(['-i', f('plain.mp3'), '-i', f(pic), '-map', '0', '-map', '1', '-c', 'copy', '-id3v2_version', '3', '-metadata', 'title=' + out, '-disposition:v', 'attached_pic', f(out)]);
const bigPng = fs.statSync(f('big.png')).size, smallJpg = fs.statSync(f('small.jpg')).size;
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'], protocolTimeout: 120000});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); window.__dbg.setMode('library'); });
  const sizeBig = fs.statSync(f('bigart.mp3')).size;
  await p.evaluate(async()=>{
    const files = await Promise.all(['bigart.mp3', 'smallart.mp3'].map(async n=> new File([await (await fetch('artshrink/' + n)).blob()], n, {type: 'audio/mpeg'})));
    window.__conv.importFiles(files);
  });
  for(let k = 0; k < 60 && (await p.evaluate(()=> window.__dbg.getRoot().library.length)) < 2; k++) await sleep(500);
  await sleep(1500);
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(x=> x.click()));
  const art = (name)=> p.evaluate(async(name)=>{
    const tr = window.__dbg.getRoot().library.find(t=> t.name === name); if(!tr) return null;
    const rec = await window.__idbGet('artwork', tr.id); if(!rec) return {id: tr.id};
    const bmp = await createImageBitmap(rec.blob);
    return {id: tr.id, size: rec.blob.size, type: rec.blob.type, w: bmp.width, h: bmp.height, artRev: tr.artRev};
  }, name);
  const big = await art('bigart.mp3'), small = await art('smallart.mp3');
  ok(big && big.size < bigPng / 4 && big.type === 'image/jpeg' && Math.max(big.w, big.h) === 1000, 'the big picture is stored as a ' + (big && big.w) + '×' + (big && big.h) + ' JPEG of ' + Math.round((big && big.size) / 1024) + ' KB (it came in at ' + Math.round(bigPng / 1048576 * 10) / 10 + ' MB)');
  ok(small && small.size === smallJpg && small.w === 300, 'a small picture is kept as it is (' + (small && small.size) + ' bytes)');
  // The recording's own tags get the smaller picture, a moment later.
  let rec = null;
  for(let k = 0; k < 40; k++){ rec = await p.evaluate(async(id)=>{ const r = await window.__idbGet('audio', id); const tags = await window.__sil.tags(r.blob); return {size: r.blob.size, pic: tags && tags.artwork ? tags.artwork.bytes.length : 0}; }, big.id); if(rec.size < sizeBig / 2) break; await sleep(500); }
  ok(rec && rec.pic === big.size && rec.size < sizeBig - bigPng / 2, 'its recording now holds that picture: ' + Math.round(sizeBig / 1024) + ' KB → ' + Math.round(rec.size / 1024) + ' KB');
  // The rows' pictures: drawn small.
  await clickText(p, 'button', '^Browse$'); await sleep(800);
  const thumb = await p.evaluate(async(id)=>{
    for(let k = 0; k < 20; k++){ const img = [...document.querySelectorAll('img.thumb')].find(i=> i.closest('[data-id="' + id + '"]')); if(img && img.complete && img.naturalWidth) return {w: img.naturalWidth, h: img.naturalHeight}; await new Promise(r=> setTimeout(r, 250)); }
    return null;
  }, big.id);
  ok(thumb && Math.max(thumb.w, thumb.h) <= 160, 'its row shows a small picture (' + (thumb ? thumb.w + '×' + thumb.h : 'none found') + ')');
  // Check library: a big stored picture (as kept before 2.9.057) made smaller.
  await p.evaluate(async(id)=>{
    const blob = await (await fetch('artshrink/big.png')).blob();
    await window.__idbPut('artwork', {id, blob});
    await window.__dbg.saveState();
  }, small.id);
  const revBefore = await p.evaluate((id)=> window.__dbg.getRoot().library.find(t=> t.id === id).artRev, small.id);
  await p.evaluate(()=> window.__check.run()); await sleep(1500);
  const summary = await p.evaluate(()=> document.querySelector('.modal') ? document.querySelector('.modal').innerText : '');
  const after = await art('smallart.mp3');
  ok(after.size < bigPng / 4 && Math.max(after.w, after.h) === 1000 && after.artRev && after.artRev !== revBefore, 'Check library made it smaller (' + Math.round(after.size / 1024) + ' KB), as a new revision');
  ok(/Artwork made smaller: 1 \(/.test(summary), 'and says so: ' + (summary.match(/Artwork made smaller[^\n]*/) || [''])[0].slice(0, 90));
  let rec2 = null;
  for(let k = 0; k < 40; k++){ rec2 = await p.evaluate(async(id)=>{ const r = await window.__idbGet('audio', id); const tags = await window.__sil.tags(r.blob); return {pic: tags && tags.artwork ? tags.artwork.bytes.length : 0}; }, small.id); if(rec2.pic === after.size) break; await sleep(500); }
  ok(rec2 && rec2.pic === after.size, 'its recording gets the smaller picture too');
  // The Table follows a rewrite made after the dialog closed.
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(x=> x.click())); await sleep(300);
  await clickText(p, 'button', '^Table$'); await sleep(800);
  await p.click('#libColumnsBtn'); await sleep(300); // Bit rate starts hidden
  await p.evaluate(()=> document.querySelector('#libColsList input[data-key="kbps"]').click());
  await p.evaluate(()=> document.querySelector('.modal [data-close]').click()); await sleep(400);
  const kbps = ()=> p.evaluate((id)=>{ const c = document.querySelector('tr.lt-row[data-id="' + id + '"] td.c-kbps'); const m = c && c.textContent.match(/(\d+) kbps/); return m ? +m[1] : null; }, big.id);
  const k0 = await kbps();
  await p.evaluate((id)=> window.__editTrack(id), big.id); await sleep(800);
  await p.evaluate(()=>{ document.getElementById('editArtworkRemove').click(); document.getElementById('editSaveGo').click(); });
  let k1 = k0; for(let k = 0; k < 30 && k1 === k0; k++){ await sleep(300); k1 = await kbps(); }
  ok(k0 && k1 && k1 < k0 * 0.5, 'Table: artwork removed, the row\'s bit rate follows the rewritten file (' + k0 + ' → ' + k1 + ' kbps)');
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
