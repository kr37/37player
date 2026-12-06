// Check library reads artwork the library says is there from the recording
// (2.8.027; kr37's test library: 188 tracks marked with artwork that never
// reached the shared library, imported by a device that most likely closed
// before sending it): a track marked with artwork never changed since its
// import, with no picture here or in the shared library, gets the one in its
// recording's tags, and a device that was waiting for it receives it; a track
// whose artwork was changed is counted and left; a recording with no
// picture is counted.
//   node chkart.js CODE
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php', APP = 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modal = p=> p.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') ? (document.querySelector('.modal')?.innerText || '') : '');
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer, pend: Object.keys((window.__dbg3.pending()||{audio:{}}).audio).length})); if(s.st!=='syncing' && !s.tr && s.pend===0) return; await sleep(200); } };
const names = p=> p.evaluate(()=>{ const out=[]; (function w(a){ (a||[]).forEach(n=>{ if(n.kind==='playlist') out.push(n.name); if(n.children) w(n.children); }); })(window.__dbg.getRoot().tree); return out.sort().join('|'); });
const base = 'www/ovt'; const files = [];
(function walk(d){ for(const n of fs.readdirSync(d)){ const f = path.join(d,n); if(fs.statSync(f).isDirectory()) walk(f); else files.push([path.relative(base,f), fs.readFileSync(f).toString('base64')]); } })(base);
async function device(b, name){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; });
  p.on('pageerror', e=> console.log(name, 'PAGE ERROR:', e.message));
  p.on('dialog', d=>{ console.log(name, 'ALERT:', d.message()); d.dismiss(); });
  await p.setRequestInterception(true); p.on('request', r=> r.url().startsWith('http://localhost') || r.url().startsWith('http://127.0.0.1') ? r.continue() : r.abort());
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700);
  for(const x of ['^English$', '^Start a library on this device$','^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  return p;
}
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'], protocolTimeout: 120000});
  const A = await device(b, 'A');
  await A.evaluate((files)=>{ const list = files.map(([rel,b64])=>{ const f = new File([Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], rel.split('/').pop()); Object.defineProperty(f,'webkitRelativePath',{value: rel}); return f; }); window.__dbg.bulkImportFolder(list); }, files);
  await sleep(2500); await A.evaluate(()=>{ const b=[...document.querySelectorAll('.modal .btn.primary')].pop(); b && b.click(); }); await sleep(4000);
  await A.evaluate(()=> document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(b=>b.click())); await sleep(500);
  // t0: a picture in its recording, marked with artwork (version 0) that isn't stored;
  // t1: marked with changed artwork (version x1), not stored; t2: marked (version 0), no picture in its recording.
  const ids = await A.evaluate(async()=>{
    const r = window.__dbg.getRoot(); const [t0, t2] = r.library; const t1 = Object.assign({}, t2, {id: 'tchanged', name: 'Changed'}); r.library.push(t1); await window.__idbPut('audio', {id: 'tchanged', blob: (await window.__idbGet('audio', t2.id)).blob});
    const latin = s=> Uint8Array.from([...s].map(c=> c.charCodeAt(0)));
    const cat = (...a)=>{ const n = a.reduce((x, y)=> x + y.length, 0), o = new Uint8Array(n); let k = 0; a.forEach(x=>{ o.set(x, k); k += x.length; }); return o; };
    const be = (n, w)=>{ const o = new Uint8Array(w); for(let i = w - 1; i >= 0; i--){ o[i] = n & 255; n >>>= 8; } return o; };
    const ss = n=> Uint8Array.from([(n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127]);
    const JPEG = Uint8Array.from([0xFF, 0xD8, 0xFF, 0xE0, ...new Array(60).fill(7), 0xFF, 0xD9]);
    const apic = cat(latin('APIC'), be(JPEG.length + 14, 4), new Uint8Array(2), Uint8Array.of(0), latin('image/jpeg'), Uint8Array.of(0, 3, 0), JPEG);
    const body = cat(apic, new Uint8Array(32)); const tag = cat(latin('ID3'), Uint8Array.of(3, 0, 0), ss(body.length), body);
    let old = new Uint8Array(await (await window.__idbGet('audio', t0.id)).blob.arrayBuffer());
    if(old[0] === 73 && old[1] === 68 && old[2] === 51) old = old.slice(10 + ((old[6] << 21) | (old[7] << 14) | (old[8] << 7) | old[9])); // its own tag off
    const blob = new Blob([tag, old], {type: 'audio/mpeg'});
    await window.__idbPut('audio', {id: t0.id, blob}); t0.fileSize = blob.size;
    t0.hasArtwork = true; delete t0.artRev;
    t1.hasArtwork = true; t1.artRev = 'x1';
    t2.hasArtwork = true; delete t2.artRev;
    r.tree = [{id:'plP', kind:'playlist', name:'P', order:0, items:[t0, t1, t2].map((t, k)=> ({id:'i' + k, kind:'track', refId:t.id, order:k}))}];
    await window.__dbg.saveState(); return [t0.id, t1.id, t2.id]; });
  await A.evaluate((c,u)=> window.__dbg3.join(u, c, 'Laptop'), CODE, URL_SYNC); await waitIdle(A); await sleep(2000);
  const B = await device(b, 'B');
  await B.evaluate((c,u)=> window.__dbg3.join(u, c, 'Phone'), CODE, URL_SYNC); await sleep(6000);
  const art = (p, id)=> p.evaluate(async id=>{ const t = window.__dbg.getRoot().library.find(x=> x.id === id); const pend = window.__dbg3.pending(); const rec = await window.__idbGet('artwork', id); return {rev: t && t.artRev || '0', has: !!(t && t.hasArtwork), stored: !!(rec && rec.blob), pending: pend.art ? pend.art[id] : undefined}; }, id);
  ok((await art(B, ids[0])).pending === '0' && !(await art(B, ids[0])).stored, 'B waits for the picture no one sent');
  await A.evaluate(()=>{ window.__chkDone = window.__check.run(); });
  let txt = ''; for(let k = 0; k < 60 && !/Artwork read again/.test(txt); k++){ await sleep(500); txt = await modal(A); }
  ok(/Artwork read again from the recordings: 1\./.test(txt), 'Check library says it read one picture from its recording');
  ok(/Tracks whose artwork was changed, and isn't on this device or in the shared library: 1\./.test(txt), 'a changed picture is counted, not taken');
  ok(/Tracks marked as having artwork that isn't on this device, in the shared library or in their recordings: 1\./.test(txt), 'a recording with no picture is counted');
  const a0 = await art(A, ids[0]), a1 = await art(A, ids[1]), a2 = await art(A, ids[2]);
  ok(a0.stored && a0.rev !== '0', 'the picture is stored, under a new version: ' + a0.rev);
  ok(!a1.stored && a1.rev === 'x1' && a1.has && !a2.stored && a2.has, 'the other two are left as they were');
  await A.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await A.evaluate(()=> window.__dbg3.sync()); await sleep(3000); await waitIdle(A);
  await B.evaluate(()=> window.__dbg3.sync()); await sleep(5000);
  const b0 = await art(B, ids[0]);
  ok(b0.stored && b0.rev === a0.rev && b0.pending === undefined, 'B receives it: ' + JSON.stringify(b0));
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close();
})().catch(e=>{ console.log('ERR', e); process.exit(1); });
