// Chrome ending a page that slices blobs read from IndexedDB, with no 37
// Player code ("Cleanup 9o", 10 Dec 2026; docs/history/2.9.md, "Chrome ends
// the page after a join"). The page writes N small blobs to IndexedDB, one
// record each, then reads each back, slices its first 4 and 24 bytes (as
// sending's looksLikeZipStart and audioLooksWrong do) and PUTs it, AT_ONCE
// at a time. SCAN=1 also reads each record as soon as it's written and
// slices its first 40 bytes (as the start's repairDamagedMp4Library did, until 2.9.047).
// On Chrome for Testing 158 (Linux) it ended about 1 try in 15 with SCAN=1:
// "Bad blob references in BlobRegistry::Register" in Chrome's own log.
//   node idbslice.js [tries]    env: N, SCAN, SLICE=0, MODE=read|none, PORT
const http = require('http');
const puppeteer = require('puppeteer-core');
const N = +(process.env.N || 2400), AT_ONCE = +(process.env.AT_ONCE || 3), SLICE = process.env.SLICE !== '0';
const MODE = process.env.MODE || 'send', PORT = +(process.env.PORT || 8890);
const page = `<!doctype html><title>idbslice</title><script>
const open = ()=> new Promise((ok, no)=>{ const r = indexedDB.open('r', 1); r.onupgradeneeded = ()=> r.result.createObjectStore('audio', {keyPath: 'id'}); r.onsuccess = ()=> ok(r.result); r.onerror = ()=> no(r.error); });
const tx = (db, mode, fn)=> new Promise((ok, no)=>{ const t = db.transaction('audio', mode); const v = fn(t.objectStore('audio')); t.oncomplete = ()=> ok(v && v.result); t.onerror = ()=> no(t.error); });
window.written = 0;
window.scan = async (n)=>{ const db = await open(); for(let i = 0; i < n; i++){ while(window.written <= i) await new Promise(r=> setTimeout(r, 5)); const rec = await tx(db, 'readonly', s=> s.get('k' + i)); await rec.blob.slice(0, 40).arrayBuffer(); } };
window.seed = async (n)=>{ const db = await open();
  for(let i = 0; i < n; i++){ const b = new Uint8Array(2000 + i); b[0] = 0xff; b[1] = 0xfb; await tx(db, 'readwrite', s=> s.put({id: 'k' + i, blob: new Blob([b], {type: 'audio/mpeg'})})); window.written = i + 1; }
  db.close(); };
window.send = async (n, atOnce, slice, mode)=>{ const db = await open(); let next = 0, sent = 0;
  const one = async (i)=>{ const rec = await tx(db, 'readonly', s=> s.get('k' + i)); const body = rec.blob;
    if(slice){ await body.slice(0, 4).arrayBuffer(); await body.slice(0, 24).arrayBuffer(); }
    if(mode === 'send') await fetch('/put?' + i, {method: 'PUT', body});
    else if(mode === 'read') await body.arrayBuffer();
    sent++; };
  await Promise.all(Array.from({length: atOnce}, async ()=>{ while(next < n) await one(next++); }));
  return sent; };
</script>`;
const server = http.createServer((req, res)=>{ if(req.method === 'PUT'){ req.on('data', ()=>{}); req.on('end', ()=> res.end('ok')); return; } res.setHeader('content-type', 'text/html'); res.end(page); }).listen(PORT);
const sleep = ms=> new Promise(r=> setTimeout(r, ms));
(async()=>{
  let ended = 0; const tries = +(process.argv[2] || 1);
  for(let k = 0; k < tries; k++){
    const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', dumpio: true, args: ['--no-sandbox', '--enable-logging=stderr', '--v=0']});
    const p = await b.newPage(); let gone = false; p.on('error', ()=>{ gone = true; });
    await p.goto('http://127.0.0.1:' + PORT + '/');
    if(process.env.SCAN) await p.evaluate((n)=>{ window.scanning = window.scan(n); }, N);
    await p.evaluate((n)=> window.seed(n), N);
    const r = await Promise.race([p.evaluate((n, a, s, m)=> window.send(n, a, s, m), N, AT_ONCE, SLICE, MODE).catch(e=> 'error: ' + String(e).slice(0, 80)), sleep(60000).then(()=> 'no answer in 60 s')]);
    await sleep(3000);
    const alive = !gone && await Promise.race([p.evaluate(()=> 1).catch(()=> 0), sleep(5000).then(()=> 0)]);
    if(!alive) ended++;
    console.log(`try ${k + 1}: ${alive ? 'the page still answers' : 'CHROME ENDED THE PAGE'} (${r})`);
    await b.close().catch(()=>{});
  }
  console.log(`N=${N} AT_ONCE=${AT_ONCE} SLICE=${SLICE} MODE=${MODE} SCAN=${process.env.SCAN ? 1 : 0}: ended ${ended} of ${tries}`);
  server.close(); process.exit(0);
})();
