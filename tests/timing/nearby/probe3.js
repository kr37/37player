// Nearby, step 3, tried across real devices (desktop/PLAN-nearby.md), added
// to a copy of the page by trial3.js. Runs only with #nearby3=<a name for
// this device>&sync=<the trial's sync.php>&trial=<its ID> in the address.
// As probe2.js, the page takes its orders from the server it came from and
// says what happened; following puts the page into another library, which
// loads it again, so how far it is with its orders is kept (localStorage,
// by the trial's ID) and an order that loads the page is finished after.
//   stock   {files, name, first}  this device's own library emptied, the
//                    files imported, the first `first` of them in a playlist
//   make    {name}   the playlist offered from this device (Nearby)
//   grow    {name}   the playlist gets every recording here
//   publish          the offering's next edition published
//   leave / back     the giver out of its room (as 37 Player closed), and in
//                    again as at a start of its library
//   follow  {token}  the link opened, "Follow it" pressed when the card
//                    offers it; after the page has loaded in the new library:
//                    the edition, each recording's size and a sum of its bytes
//   look             "Look for a new edition now": what it found and says
//   met              as the page coming back in front: followMetAgain
//   watch   {edition} waits for that edition and its recordings; the same sums
//   end              the offering turned off, the giver staying in its room
//   clear / done     a followed library left and removed, the offerings given
//                    here turned off, the room left, the library emptied
if(/[#&]nearby3=/.test(location.hash)) (function(){
  const arg = (k)=> decodeURIComponent((new RegExp('[#&]' + k + '=([^&]*)').exec(location.hash) || [])[1] || '');
  const MB = 1048576, sleep = ms=> new Promise(r=> setTimeout(r, ms)), dev = arg('nearby3'), TRIAL = arg('trial'), KEY = 'p37trial3.' + dev;
  NEARBY_SERVER = arg('sync');
  let state = {trial: TRIAL, done: 0, resume: null};
  try{ const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if(s && s.trial === TRIAL) state = s; }catch(err){}
  const keep = ()=>{ try{ localStorage.setItem(KEY, JSON.stringify(state)); }catch(err){} };
  const say = (o)=> fetch('/report', {method: 'POST', body: JSON.stringify(Object.assign({dev, at: Date.now()}, o))}).catch(()=>{});
  const until = async (fn, ms, step)=>{ const end = Date.now() + ms; for(;;){ const v = await fn(); if(v || Date.now() > end) return v; await sleep(step || 250); } };
  const clickText = (sel, src)=>{ const re = new RegExp(src); const el = [...document.querySelectorAll(sel)].find(e=> e.offsetParent !== null && re.test(e.textContent.trim())); if(el) el.click(); return !!el; };
  const modalText = ()=>{ const m = [...document.querySelectorAll('.modal')].filter(x=> x.offsetParent !== null).pop(); return m ? m.innerText.replace(/\s+/g, ' ').trim() : ''; };
  const closeModals = ()=> document.querySelectorAll('.modal [data-close]').forEach(b=> b.click());
  const sum = async (id)=>{
    const rec = await idbGet('audio', id).catch(()=> null); if(!rec || !rec.blob) return null;
    let h = 0x811c9dc5, n = 0; const eat = (u)=>{ for(let i = 0; i < u.length; i++){ h ^= u[i]; h = Math.imul(h, 0x01000193); } n += u.length; };
    if(storedSlicesEndPage()){ const r = rec.blob.stream().getReader(); for(;;){ const {done, value} = await r.read(); if(done) break; eat(value); } }
    else for(let a = 0; a < rec.blob.size; a += 4 * MB) eat(new Uint8Array(await rec.blob.slice(a, a + 4 * MB).arrayBuffer()));
    return {size: n, sum: (h >>> 0).toString(16)};
  };
  const have = async ()=>{ const out = []; for(const tr of root.library){ const s = await sum(tr.id); out.push(Object.assign({name: tr.name, id: tr.id}, s || {size: 0, sum: null})); } return out; };
  const logged = ()=> (window.__early && window.__early.log ? window.__early.log() : []).filter(l=> /followed offering|edition|isn't to be had|gives \d/.test(l)).slice(-14);
  const fol = ()=>{ const f = followInfo || {}, pr = f.edition ? f.lookProblem : f.problem; return {edition: f.edition || 0, device: f.device || '', away: pr && pr.away ? followAwayLine(pr) : '', tries: (pr && pr.tries) || 0, how: (pr && pr.how) || '', ended: f.edition ? followEndedLine() : ''}; };
  // Out of a followed library and rid of it: the page loads again in this device's own library, and the order goes on from `then`.
  const leaveFollowed = (o)=>{
    const own = readLibraryList().list.find(l=> !l.follows);
    state.resume = {n: o.n, do: o.do, o, was: LIBRARY_ID}; keep();
    switchLibrary(own.id);
    return new Promise(()=>{}); // (the page loads again)
  };
  const empty = async ()=>{
    closeModals();
    const g = await nearbyGiveLoad().catch(()=> null);
    if(g) for(const d of g.list.slice()) if(!d.ended) await nearbyEnd(d.id).catch(()=>{});
    [...peerRooms.values()].forEach(p=> peerRoomLeave(p, 'the trial is over'));
    const p = await offeringLoadPending().catch(()=> null);
    if(p){ for(const k of ['audio', 'art', 'from', 'ended']) if(p[k]) Object.keys(p[k]).forEach(id=> delete p[k][id]); if(p.files) Object.keys(p.files).forEach(k=>{ p.files[k] = {}; }); await offeringSavePending().catch(()=>{}); }
    for(const tr of root.library.slice()) await idbDelete('audio', tr.id).catch(()=>{});
    root.library = []; root.tree = []; await saveState();
    for(const l of readLibraryList().list) if(l.follows && l.id !== LIBRARY_ID) await deleteLibrary(l.id).catch(()=>{});
  };
  const listOf = (name, n)=>{ const ts = root.library.slice(); return [{id: 'pTrial', kind: 'playlist', name, order: 0, items: ts.slice(0, n || ts.length).map((t, i)=> ({id: 'tr' + i, kind: 'track', refId: t.id, order: i}))}]; };
  const watch = async (o, t0)=>{
    const seen = []; let was = '', tEd = 0;
    const end = Date.now() + (o.secs || 900) * 1000;
    for(;;){
      await sleep(1000);
      const p = await offeringLoadPending(), left = Object.keys(p.audio).filter(id=> !(p.ended || {})[id]).length, f = fol();
      const line = 'edition ' + f.edition + ', ' + left + ' to come' + (followFilling || followLooking ? ', reading' : '') + (f.away ? ', ' + f.away.slice(0, 80) : '') + (nearbyAway.size ? ' [its device can\'t be had just now]' : '');
      if(line !== was){ was = line; seen.push([((Date.now() - t0) / 1000).toFixed(0), line]); if(seen.length % 3 === 1) say({following: line, hidden: document.hidden}); }
      if(f.edition >= (o.edition || 1) && !tEd) tEd = Date.now();
      if(tEd && !left && !offeringDownloading && !followFilling) break;
      if(Date.now() > end) break;
    }
    const has = await have(), f = fol();
    return {took: has, edition: f.edition, device: f.device, whole: !!tEd && has.every(x=> x.size > 0), toEdition: tEd ? (tEd - t0) / 1000 : null, secs: (Date.now() - t0) / 1000, seen: seen.slice(0, 40), away: f.away, log: logged()};
  };
  const orders = {
    stock: async (o)=>{
      if(followInfo) return leaveFollowed(o);
      await empty();
      const files = [];
      for(const name of o.files){ const f = new File([await (await fetch('/' + name)).blob()], name, {type: 'audio/mpeg'}); Object.defineProperty(f, 'webkitRelativePath', {value: 'Trial/' + name}); files.push(f); }
      for(const f of files){ // (one at a time, so the order they came in is theirs)
        bulkImportFolder([f]);
        await until(()=> document.getElementById('folderImportGo'), 30000); const go = document.getElementById('folderImportGo'); if(go) go.click();
        const n = files.indexOf(f) + 1;
        await until(()=> root.library.length === n && !document.getElementById('bulkImportStatus'), 300000, 500);
        await sleep(2500); document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(x=> x.click()); await sleep(500);
      }
      root.settings.sharedLastDevice = root.settings.sharedLastDevice || ('Trial ' + dev);
      root.tree = listOf(o.name, o.first || 1); await saveState();
      return {stocked: await have(), all: root.library.length === files.length, listed: root.tree[0].items.length};
    },
    grow: async (o)=>{ root.tree = listOf(o.name, 0); await saveState(); return {grown: root.tree[0].items.length}; },
    make: async (o)=>{
      const node = root.tree.find(n=> n.name === o.name); if(!node) return {threw: 'nothing named ' + o.name + ' here'};
      closeModals(); await sleep(300);
      try{ localStorage.setItem(OFFERING_SAID_KEY, '1'); }catch(err){}
      const why = nearbyCantWhy(); if(why) return {threw: 'can\'t give from this device: ' + why};
      nearbyMake({type: 'playlist', id: node.id}, 'none');
      const made = await until(()=> document.getElementById('offerLink'), 30000);
      if(!made) return {threw: 'no link after 30 s: ' + modalText().slice(0, 200)};
      const link = made.value;
      await sleep(1000); closeModals();
      return {made: link.split('#')[1] || '', link, name: logDeviceName()};
    },
    publish: async ()=>{
      const g = await nearbyGiveLoad(), d = g.list.find(nearbyLive); if(!d) return {threw: 'no offering is given here'};
      const was = d.edition || 1;
      closeModals(); nearbyPublish(d.id, true);
      const ok = await until(async ()=> (((await nearbyGiveLoad()).list.find(x=> x.id === d.id) || {}).edition || 1) > was, 30000, 300);
      await sleep(800); closeModals();
      return {published: ok ? was + 1 : 0, said: ok ? '' : modalText().slice(0, 200)};
    },
    end: async ()=>{ const g = await nearbyGiveLoad(), d = g.list.find(nearbyLive); if(d) await nearbyEnd(d.id); return {ended: !!d}; },
    leave: async ()=>{ if(nearbyPlace) await peerRoomLeave(nearbyPlace, 'left by the trial, as 37 Player closed'); return {left: true}; },
    back: async ()=>{ await nearbyGiveStart(); const inn = await until(()=> nearbyPlace && nearbyPlace.in, 20000, 300); return {back: !!inn, brisk: nearbyBrisk()}; },
    follow: async (o)=>{
      if(followInfo) return leaveFollowed(o);
      closeModals(); await sleep(300);
      const t0 = Date.now(), card = []; let last = '';
      offeringOpen(o.token);
      const btn = await until(()=>{ const x = modalText(); if(x && x !== last){ last = x; card.push([((Date.now() - t0) / 1000).toFixed(1), x.slice(0, 200)]); } return document.querySelector('.modal [data-act="offerFollowBtn"]:not([disabled])'); }, (o.wait || 420) * 1000, 300);
      if(!btn) return {threw: 'the card never offered Follow it', card};
      state.resume = {n: o.n, do: 'followed', o, t0, offered: (Date.now() - t0) / 1000, line: btn.nextElementSibling ? btn.nextElementSibling.textContent : ''}; keep();
      btn.click();
      await sleep(20000); // (the page loads again in the new library)
      state.resume = null; keep();
      return {threw: 'Follow it was pressed and the page did not load again: ' + modalText().slice(0, 200)};
    },
    look: async ()=>{
      if(!followInfo) return {threw: 'not in a followed library'};
      const how = await followLook('asked');
      return Object.assign({looked: how, dueIn: Math.round((FOLLOW_LOOK_EVERY_MS - (Date.now() - followLookedAt())) / 1000)}, fol(), {log: logged().slice(-4)});
    },
    met: async (o)=>{
      if(!followInfo) return {threw: 'not in a followed library'};
      const t0 = Date.now(); followMetAt = 0; followMetAgain('the trial says the two may have met');
      return watch(o, t0);
    },
    watch: async (o)=> followInfo ? watch(o, Date.now()) : {threw: 'not in a followed library'},
    clear: async (o)=>{ if(followInfo) return leaveFollowed(o); await empty(); return {cleared: true}; },
    done: async (o)=>{ if(followInfo) return leaveFollowed(o); await empty(); try{ localStorage.removeItem(KEY); }catch(err){} document.title = 'Nearby trial: done, close this tab'; document.body.insertAdjacentHTML('afterbegin', '<p style="font:20px sans-serif;padding:1em;background:#fff;color:#000;position:relative;z-index:99999">The Nearby trial is done. This tab can be closed.</p>'); return {over: true}; },
  };
  // An order the page was loaded again in the middle of.
  const resumed = async (r)=>{
    if(r.do === 'followed'){
      if(!followInfo) return {threw: 'the page loaded again, but not in a followed library'};
      const w = await watch({edition: 1, secs: r.o.secs}, r.t0);
      return Object.assign(w, {followed: true, offered: r.offered, line: r.line});
    }
    if(r.was && r.was !== LIBRARY_ID) await deleteLibrary(r.was).catch(()=>{});
    return orders[r.do](r.o); // (now in this device's own library)
  };
  window.addEventListener('load', async ()=>{
    await sleep(2500);
    for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ clickText('.modal button', x); await sleep(400); }
    closeModals(); await sleep(400);
    await say({engine: navigator.userAgent, page: document.querySelector('meta[name="app-version"]').content, webkit: WEBKIT_ENGINE, store: STORAGE_KIND, secure: window.isSecureContext, hidden: document.hidden, coarse: COARSE_POINTER, following: !!followInfo});
    document.addEventListener('visibilitychange', ()=> say({hidden: document.hidden, seen: true}));
    if(state.resume){
      const r = state.resume; state.resume = null; keep();
      let res; try{ res = await resumed(r); }catch(err){ res = {threw: errText(err)}; }
      await say(Object.assign({n: r.n, did: r.do}, res));
    }
    for(;;){
      const o = await fetch('/order-' + dev + '.json', {cache: 'no-store'}).then(r=> r.ok ? r.json() : null).catch(()=> null);
      if(o && o.trial === TRIAL && o.n > state.done){
        state.done = o.n; keep();
        let res; try{ res = await orders[o.do](o); }catch(err){ res = {threw: errText(err)}; }
        await say(Object.assign({n: o.n, did: o.do}, res));
        if(o.do === 'done') break;
      }
      await sleep(1500);
    }
  });
})();
