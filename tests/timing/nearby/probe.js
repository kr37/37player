// Nearby, step 1, tried across real devices (desktop/PLAN-nearby.md), added
// to a copy of the page by trial.js. Runs only with #nearby=give or
// #nearby=take in the address; everything else it needs is in the address
// too, so the page can be opened by hand, by adb or by devicectl.
//   give: sync, own (the giver's key), files (name:size, …, fetched from
//         this server and stored as recordings), for (seconds it gives)
//   take: sync, room, files (the same)
//   both: takes (room, run), then gives (own, run2, for): one address for
//         a device whose browser has to be opened by hand
// Each tells the server what it did (POST /report), and at the end removes
// what it stored.
if(/[#&]nearby=/.test(location.hash)) (function(){
  const arg = (k)=> decodeURIComponent((new RegExp('[#&]' + k + '=([^&]*)').exec(location.hash) || [])[1] || '');
  const MB = 1048576, sleep = ms=> new Promise(r=> setTimeout(r, ms)), role = arg('nearby');
  let who = role === 'both' ? 'take' : role, run = arg('run'); // ("both": takes as `run` from `room`, then gives as `run2` with `own`)
  const say = (o)=> fetch('/report', {method: 'POST', body: JSON.stringify(Object.assign({who, run}, o))}).catch(()=>{});
  const clickText = (sel, src)=>{ const re = new RegExp(src); const el = [...document.querySelectorAll(sel)].find(e=> e.offsetParent !== null && re.test(e.textContent.trim())); if(el) el.click(); };
  const filesOf = ()=> arg('files').split(',').filter(Boolean).map((f, i)=> ({name: f.split(':')[0], size: +f.split(':')[1], id: 'nearby-trial-' + run + '-' + i}));
  // A stored recording's size and a sum of its bytes (FNV-1a), read as the page reads one on this engine.
  const sum = async (id)=>{
    const rec = await idbGet('audio', id).catch(()=> null); if(!rec || !rec.blob) return null;
    let h = 0x811c9dc5, n = 0; const eat = (u)=>{ for(let i = 0; i < u.length; i++){ h ^= u[i]; h = Math.imul(h, 0x01000193); } n += u.length; };
    if(storedSlicesEndPage()){ const r = rec.blob.stream().getReader(); for(;;){ const {done, value} = await r.read(); if(done) break; eat(value); } }
    else for(let a = 0; a < rec.blob.size; a += 4 * MB) eat(new Uint8Array(await rec.blob.slice(a, a + 4 * MB).arrayBuffer()));
    return {size: n, sum: (h >>> 0).toString(16)};
  };
  const give = async ()=>{
    const map = {}, files = filesOf();
    for(const f of files){
      const blob = await (await fetch('/' + f.name)).blob();
      await idbPut('audio', {id: f.id, blob: new Blob([blob], {type: 'audio/mpeg'})});
      map[f.id + '.0'] = f.id;
      await say(Object.assign({has: f.name}, await sum(f.id)));
    }
    const p = peerRoom({url: arg('sync'), own: arg('own')}); p.files = {audio: map}; p.every = 2000;
    await peerRoomLook(p).catch(err=> say({threw: errText(err)}));
    await say({giving: !!p.in, room: p.room, as: p.deviceName, said: peerSaid.slice(-2)});
    // Each request for a file's bytes, timed; and every 4 s while one is being answered, how far it is.
    const reqs = [], real = peerServeFile;
    peerServeFile = async function(link, m){ const r = {from: +m.from, to: +m.to, t0: Date.now()}; reqs.push(r); window.__serving = {r, link}; try{ return await real.apply(this, arguments); } finally { r.ms = Date.now() - r.t0; window.__serving = null; } };
    const until = Date.now() + (+arg('for') || 120) * 1000; let told = 0, n = 0;
    while(Date.now() < until && !window.__nearbyStop){
      await sleep(2000); n++;
      const stop = await fetch('/stop-' + run, {cache: 'no-store'}).catch(()=> null); if(stop && stop.status === 200) break; // (trial.js puts the file there when the taker has finished)
      const g = window.__serving;
      if(g && n % 2 === 0) await say({serving: [g.r.from, g.r.to], forMs: Date.now() - g.r.t0, readTo: g.link.cursor ? g.link.cursor.at : null, buffered: g.link.dc ? g.link.dc.bufferedAmount : null, channel: g.link.dc && g.link.dc.readyState, hidden: document.hidden});
      if(reqs.filter(r=> r.ms != null).length !== told){ told = reqs.filter(r=> r.ms != null).length; await say({served: told, last: reqs.slice(-3).map(r=> [r.from, r.to, r.ms]), hidden: document.hidden}); }
    }
    await say({requests: reqs.map(r=> [r.from, r.to, r.ms == null ? 'unanswered' : r.ms])});
    await peerRoomLeave(p, 'the trial is over');
    for(const f of files) await idbDelete('audio', f.id).catch(()=>{});
    await say({said: peerSaid.slice(), done: true});
  };
  const take = async ()=>{
    const token = nearbyToken(arg('sync'), arg('room')), files = filesOf();
    // Connecting first, by itself, so each recording's time is its own.
    const c0 = Date.now(), link = await peerRoomGiverLink(peerRoom({url: arg('sync'), room: arg('room')})).catch(err=> ({threw: errText(err)}));
    await say({connected: !link.threw, secs: (Date.now() - c0) / 1000, threw: link.threw, said: peerSaid.slice(-1)});
    for(const f of files){
      const tr = {id: f.id, name: 'Nearby trial: ' + f.name, fileName: f.name, duration: 0, addedAt: Date.now()};
      await window.__nearby.want(tr, token, f.size);
      const t0 = Date.now(), r = await window.__nearby.fetch(), secs = (Date.now() - t0) / 1000;
      const got = await sum(f.id), left = Object.keys((await offeringLoadPending()).audio).length;
      await say(Object.assign({took: f.name, secs, rate: got ? (got.size / MB / secs).toFixed(1) + ' MB/s' : null, left, threw: r === true ? undefined : r.error, hidden: document.hidden}, got || {size: 0}));
    }
    await say({said: peerSaid.slice(), log: (window.__early && window.__early.log ? window.__early.log() : []).filter(l=> /nearby-trial|Nearby trial|didn't come|received/.test(l)).slice(-8)});
    for(const f of files){ await window.__nearby.forget(f.id); const p = await offeringLoadPending(); delete p.audio[f.id]; delete p.files.audio[f.id + '.0']; delete p.from[f.id]; delete p.ended[f.id]; await offeringSavePending(); }
    [...peerRooms.values()].forEach(p=> peerRoomLeave(p, 'the trial is over'));
    await say({done: true});
  };
  window.addEventListener('load', async ()=>{
    await sleep(2500);
    for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ clickText('.modal button', x); await sleep(400); }
    document.querySelectorAll('.modal [data-close]').forEach(b=> b.click()); await sleep(400);
    await say({engine: navigator.userAgent, page: document.querySelector('meta[name="app-version"]').content, webkit: WEBKIT_ENGINE, store: STORAGE_KIND, secure: window.isSecureContext, hidden: document.hidden});
    try{
      if(role === 'give') await give(); else await take();
      if(role === 'both'){ who = 'give'; run = arg('run2'); await give(); }
    }catch(err){ await say({threw: errText(err), done: true}); }
    document.title = 'Nearby trial: done, close this tab';
    document.body.insertAdjacentHTML('afterbegin', '<p style="font:20px sans-serif;padding:1em;background:#fff;color:#000;position:relative;z-index:99999">The Nearby trial is done. This tab can be closed.</p>');
  });
})();
