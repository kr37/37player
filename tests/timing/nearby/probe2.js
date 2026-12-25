// Nearby, step 2, tried across real devices (desktop/PLAN-nearby.md), added
// to a copy of the page by trial2.js. Runs only with #nearby2=<a name for
// this device>&sync=<the trial's sync.php> in the address. The page then
// takes its orders from the server it came from (/order-<name>.json, which
// trial2.js writes: {n, do, …}, done once each, in turn) and tells it what
// happened (POST /report), so one address, typed or opened once, is enough
// for a whole trial:
//   stock  {files}   this device's library is emptied, the files (served
//                    beside the page) imported as recordings, in a playlist
//   make   {name}    the playlist or folder of that name offered from this
//                    device (what Export → "A link (an offering)" → This
//                    device, over local Wi-Fi does; the dialog itself is
//                    tests/nearby2.js's); says the link and its dialog's note
//   take   {token}   the link opened as the app's start opens one, Import
//                    pressed when the card offers it; says how the card went,
//                    each change of the progress and the wait, and at the
//                    end each recording's size and a sum of its bytes
//   cut              every connection to a giving or taking device closed
//                    here, as a network that dropped would
//   clear            the offerings given here turned off, the room left, the
//                    library and its recordings removed
//   done             clear, and a line saying the tab can be closed
// Between orders it says, whenever it changes, what the status bar's Nearby
// lines say and who is taking (the giver's side).
if(/[#&]nearby2=/.test(location.hash)) (function(){
  const arg = (k)=> decodeURIComponent((new RegExp('[#&]' + k + '=([^&]*)').exec(location.hash) || [])[1] || '');
  const MB = 1048576, sleep = ms=> new Promise(r=> setTimeout(r, ms)), dev = arg('nearby2');
  NEARBY_SERVER = arg('sync');
  const say = (o)=> fetch('/report', {method: 'POST', body: JSON.stringify(Object.assign({dev, at: Date.now()}, o))}).catch(()=>{});
  const until = async (fn, ms, step)=>{ const end = Date.now() + ms; for(;;){ const v = await fn(); if(v || Date.now() > end) return v; await sleep(step || 250); } };
  const clickText = (sel, src)=>{ const re = new RegExp(src); const el = [...document.querySelectorAll(sel)].find(e=> e.offsetParent !== null && re.test(e.textContent.trim())); if(el) el.click(); return !!el; };
  const modalText = ()=>{ const m = [...document.querySelectorAll('.modal')].filter(x=> x.offsetParent !== null).pop(); return m ? m.innerText.replace(/\s+/g, ' ').trim() : ''; };
  const closeModals = ()=> document.querySelectorAll('.modal [data-close]').forEach(b=> b.click());
  // A stored recording's size and a sum of its bytes (FNV-1a), read as the page reads one on this engine.
  const sum = async (id)=>{
    const rec = await idbGet('audio', id).catch(()=> null); if(!rec || !rec.blob) return null;
    let h = 0x811c9dc5, n = 0; const eat = (u)=>{ for(let i = 0; i < u.length; i++){ h ^= u[i]; h = Math.imul(h, 0x01000193); } n += u.length; };
    if(storedSlicesEndPage()){ const r = rec.blob.stream().getReader(); for(;;){ const {done, value} = await r.read(); if(done) break; eat(value); } }
    else for(let a = 0; a < rec.blob.size; a += 4 * MB) eat(new Uint8Array(await rec.blob.slice(a, a + 4 * MB).arrayBuffer()));
    return {size: n, sum: (h >>> 0).toString(16)};
  };
  const have = async ()=>{ const out = []; for(const tr of root.library){ const s = await sum(tr.id); out.push(Object.assign({name: tr.name, id: tr.id}, s || {size: 0, sum: null})); } return out; };
  const barLines = ()=> [...activeOps.entries()].filter(([k])=> /nearby|offering/i.test(k)).map(([k, o])=> o.text);
  const nodeNamed = (name)=>{ let hit = null; (function w(a){ (a || []).forEach(n=>{ if(n.name === name && !hit) hit = n; w(n.children); }); })(root.tree); return hit; };
  const clear = async ()=>{
    closeModals();
    const g = await nearbyGiveLoad().catch(()=> null);
    if(g) for(const d of g.list.slice()) if(!d.ended) await nearbyEnd(d.id).catch(()=>{});
    [...peerRooms.values()].forEach(p=> peerRoomLeave(p, 'the trial is over'));
    const p = await offeringLoadPending().catch(()=> null);
    if(p){ for(const k of ['audio', 'art', 'from', 'ended']) if(p[k]) Object.keys(p[k]).forEach(id=> delete p[k][id]); if(p.files) Object.keys(p.files).forEach(k=>{ p.files[k] = {}; }); await offeringSavePending().catch(()=>{}); }
    for(const tr of root.library.slice()) await idbDelete('audio', tr.id).catch(()=>{});
    root.library = []; root.tree = []; await saveState();
  };
  const orders = {
    stock: async (o)=>{
      await clear();
      const files = [];
      for(const name of o.files){ const f = new File([await (await fetch('/' + name)).blob()], name, {type: 'audio/mpeg'}); Object.defineProperty(f, 'webkitRelativePath', {value: 'Trial/' + name}); files.push(f); }
      bulkImportFolder(files);
      await until(()=> document.getElementById('folderImportGo'), 30000); const go = document.getElementById('folderImportGo'); if(go) go.click();
      const all = await until(()=> root.library.length === files.length && !document.getElementById('bulkImportStatus'), 300000, 500);
      await sleep(2500); document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(x=> x.click()); await sleep(500);
      root.tree = [{id: 'pTrial', kind: 'playlist', name: o.name, order: 0, items: root.library.map((t, i)=> ({id: 'tr' + i, kind: 'track', refId: t.id, order: i}))}]; await saveState();
      return {stocked: await have(), all: !!all};
    },
    make: async (o)=>{
      const node = nodeNamed(o.name); if(!node) return {threw: 'nothing named ' + o.name + ' here'};
      closeModals(); await sleep(300);
      try{ localStorage.setItem(OFFERING_SAID_KEY, '1'); }catch(err){} // (the sentence before a person's first offering: tests/nearby2.js reads it)
      const why = nearbyCantWhy(); if(why) return {threw: 'can\'t give from this device: ' + why};
      nearbyMake({type: node.kind === 'playlist' ? 'playlist' : 'folder', id: node.id}, 'none');
      const made = await until(()=> document.getElementById('offerLink'), 30000);
      if(!made) return {threw: 'no link after 30 s: ' + modalText().slice(0, 200)};
      const link = made.value, note = (document.getElementById('offerNearNote') || {}).innerText || '';
      await sleep(1000); closeModals();
      return {made: link.split('#')[1] || '', link, note: note.replace(/\s+/g, ' ').trim()};
    },
    take: async (o)=>{
      closeModals(); await sleep(300);
      const t0 = Date.now(), card = []; let last = '';
      offeringOpen(o.token);
      const ready = await until(()=>{ const x = modalText(); if(x && x !== last){ last = x; card.push([((Date.now() - t0) / 1000).toFixed(1), x.slice(0, 260)]); } return document.querySelector('.modal [data-act="offerUseHere"]'); }, (o.wait || 420) * 1000, 300);
      if(!ready) return {threw: 'the card never offered Import', card};
      const offered = (Date.now() - t0) / 1000;
      ready.click();
      const t1 = Date.now(), seen = []; let was = '', n = -1, got = 0;
      const end = Date.now() + (o.secs || 900) * 1000;
      for(;;){
        await sleep(1000);
        const p = await offeringLoadPending(), left = Object.keys(p.audio).length, line = barLines().join(' | ') + (nearbyAway.size ? ' [its giving device can\'t be had just now]' : '');
        if(line !== was || left !== n){ was = line; n = left; seen.push([((Date.now() - t1) / 1000).toFixed(0), left, line.slice(0, 160)]); if(seen.length % 4 === 1) say({taking: left, line: line.slice(0, 160), hidden: document.hidden}); }
        if(root.library.length && !left && !offeringDownloading){ got = 1; break; }
        if(Date.now() > end) break;
      }
      const secs = (Date.now() - t1) / 1000, has = await have(), bytes = has.reduce((a, x)=> a + x.size, 0);
      return {took: has, whole: !!got, offered, secs, rate: (bytes / MB / secs).toFixed(1) + ' MB/s with the waits', card, seen: seen.slice(0, 60), toast: (document.getElementById('toast') || {}).textContent || '', log: (window.__early && window.__early.log ? window.__early.log() : []).filter(l=> /offering|nearby|didn't come|cut|waiting|isn't on/i.test(l)).slice(-14)};
    },
    cut: async ()=>{ let n = 0; peerLinks.forEach(l=>{ if(l.cfg.kind === 'room' && l.state === 'open'){ peerClose(l, 'closed by the trial', {bye: 'the trial'}); n++; } }); return {cut: n}; },
    clear: async ()=>{ await clear(); return {cleared: true}; },
    done: async ()=>{ await clear(); document.title = 'Nearby trial: done, close this tab'; document.body.insertAdjacentHTML('afterbegin', '<p style="font:20px sans-serif;padding:1em;background:#fff;color:#000;position:relative;z-index:99999">The Nearby trial is done. This tab can be closed.</p>'); return {over: true}; },
  };
  window.addEventListener('load', async ()=>{
    await sleep(2500);
    for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ clickText('.modal button', x); await sleep(400); }
    closeModals(); await sleep(400);
    await say({engine: navigator.userAgent, page: document.querySelector('meta[name="app-version"]').content, webkit: WEBKIT_ENGINE, store: STORAGE_KIND, secure: window.isSecureContext, hidden: document.hidden, coarse: COARSE_POINTER});
    // The giver's side, whenever it changes: the status bar's lines and who is taking.
    let told = '';
    setInterval(()=>{
      const takers = [...nearbyTakers.values()].map(t=> t.name + (t.done ? ' has it all' : t.open ? ' taking, ' + t.left + ' to come' : ' stopped, ' + t.left + ' to come'));
      if(!takers.length) return;
      const s = JSON.stringify([barLines(), takers]);
      if(s !== told){ told = s; say({giving: takers, bar: barLines(), brisk: nearbyBrisk(), hidden: document.hidden}); }
    }, 2000);
    let done = 0;
    for(;;){
      const o = await fetch('/order-' + dev + '.json', {cache: 'no-store'}).then(r=> r.ok ? r.json() : null).catch(()=> null);
      if(o && o.n > done){
        done = o.n;
        let res; try{ res = await orders[o.do](o); }catch(err){ res = {threw: errText(err)}; }
        await say(Object.assign({n: o.n, did: o.do}, res));
        if(o.do === 'done') break;
      }
      await sleep(1500);
    }
  });
})();
