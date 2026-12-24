// The Wi-Fi share's audit (desktop/AUDIT-wifi-share.md, F1), added to a copy
// of the page by run.sh: the steps of receiving a big recording in pieces
// (sharedReceive, sharedFetchFileOnce), each read tried several ways, and
// what was refused told to the local server. Runs only with #sizes=… in the
// address.
if(/[#&]sizes=/.test(location.hash)) (function(){
  const arg = (k)=> decodeURIComponent((new RegExp('[#&]' + k + '=([^&]*)').exec(location.hash) || [])[1] || '');
  const MB = 1048576, sleep = ms=> new Promise(r=> setTimeout(r, ms));
  const say = (o)=> fetch('/report', {method: 'POST', body: JSON.stringify(o)}).catch(()=>{});
  const clickText = (sel, src)=>{ const re = new RegExp(src); const el = [...document.querySelectorAll(sel)].find(e=> e.offsetParent !== null && re.test(e.textContent.trim())); if(el) el.click(); };
  // One read of a blob as a stream: how far it got, in how many reads, and what stopped it.
  const read = async (blob)=>{ let n = 0, reads = 0; try{ const r = blob.stream().getReader(); for(;;){ const {done, value} = await r.read(); if(done) break; n += value.byteLength; reads++; } return 'read (' + reads + ' reads)'; }catch(err){ return 'REFUSED at ' + n + ' (' + (err && err.name) + ')'; } };
  const readSet = async (blob)=>{
    const o = {whole: await read(blob)};
    for(const L of [64, 100, 120, 128]) if(L * MB < blob.size) o['first ' + L + ' MB'] = await read(blob.slice(0, L * MB));
    let n = 0, ok = true;
    for(let a = 0; a < blob.size && ok; a += 32 * MB){ const part = blob.slice(a, a + 32 * MB); if(/REFUSED/.test(await read(part))) ok = false; else n += part.size; }
    o['32 MB at a time'] = ok && n === blob.size ? 'complete' : 'REFUSED at ' + n;
    return o;
  };
  const one = async (bytes, rep)=>{
    const out = {mb: (bytes / MB).toFixed(1), rep}, id = 'wkbig-' + bytes + '-' + rep, keys = [];
    try{
      await say({step: 'fetching', mb: out.mb});
      // As received: 16 MB pieces, each stored as a state record.
      for(let o = 0, i = 0; o < bytes; o += 16 * MB, i++){
        const res = await fetch('/big.bin', {headers: {Range: 'bytes=' + o + '-' + (Math.min(bytes, o + 16 * MB) - 1)}});
        const key = 'dlpart:' + id + ':' + i; await idbPut('state', {key, blob: await res.blob(), total: bytes, type: 'audio/mpeg'}); keys.push(key);
      }
      // Put together from the stored pieces, stored as a recording (in WebKit idbPut copies it first: webkitOwnBytes), and read back.
      const whole = new Blob(await sharedReadPieces(keys), {type: 'audio/mpeg'});
      await say({step: 'pieces stored'});
      out.pieces = await readSet(whole);
      await say({step: 'pieces read', pieces: out.pieces});
      try{ await idbPut('audio', {id, blob: whole}); out.stored = 'stored'; }catch(err){ out.stored = 'NOT STORED (' + (err && err.name) + ')'; }
      await say({step: out.stored});
      const back = out.stored === 'stored' ? await idbGet('audio', id).catch(()=> null) : null;
      if(back && back.blob) out.back = await readSet(back.blob);
      // The page's own check of a received file, as sharedFetchFileOnce makes it (2.13.005: it reads on in slices).
      if(back && back.blob){ const n = await blobReadableBytes(back.blob).catch(err=> 'threw ' + (err && err.name)); out.check = n === bytes ? 'all ' + bytes + ' bytes' : 'WRONG: ' + n + ' of ' + bytes; }
    }catch(err){ out.threw = (err && err.name) + ': ' + (err && err.message); }
    // And that what was stored is what was sent, 16 MB at a time.
    try{
      const back = out.stored === 'stored' ? await idbGet('audio', id) : null; let wrong = -1;
      for(let o = 0; back && o < bytes && wrong < 0; o += 16 * MB){
        const end = Math.min(bytes, o + 16 * MB), sent = new Uint8Array(await (await fetch('/big.bin', {headers: {Range: 'bytes=' + o + '-' + (end - 1)}})).arrayBuffer()), kept = new Uint8Array(await back.blob.slice(o, end).arrayBuffer());
        if(sent.length !== kept.length) wrong = o; else for(let i = 0; i < sent.length; i++) if(sent[i] !== kept[i]){ wrong = o + i; break; }
      }
      if(back) out.same = wrong < 0 ? 'the bytes that were sent' : 'DIFFERENT from byte ' + wrong;
    }catch(err){ out.same = 'not compared (' + (err && err.name) + ')'; }
    try{ await idbDelete('audio', id); }catch(err){}
    try{ await idbDeleteMany('state', keys); }catch(err){}
    await say(out);
  };
  window.addEventListener('load', async ()=>{
    await sleep(2500);
    for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ clickText('.modal button', x); await sleep(400); }
    document.querySelectorAll('.modal [data-close]').forEach(b=> b.click()); await sleep(400);
    await say({engine: navigator.userAgent, page: document.querySelector('meta[name="app-version"]').content, webkit: WEBKIT_ENGINE});
    const total = +arg('total');
    for(const mb of arg('sizes').split(',')) for(let rep = 0; rep < 3; rep++) await one(Math.min(total, Math.round(+mb * MB)), rep);
    await say({done: true});
  });
})();
