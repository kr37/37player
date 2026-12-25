// Nearby, step 3 (2.13.022; desktop/PLAN-nearby.md): Follow. An offering
// given from a device, followed on another: a library of its own that takes
// each new edition when the two devices next meet.
// The card of an offering given from a device has "Follow it", and its line
// says when its editions come and from whose device. Followed: the library
// fills from that device, its recordings byte for byte. Settings → The
// offering says how it keeps up, whose local Wi-Fi the link serves, and
// leaves out "Link with instructions". The giver away: "Look for a new
// edition now" names the device waited for instead of an error, the next
// look comes 4 minutes on and then 8, and the log says it once. Back in
// front (or back on line) with the last look having found the device away:
// it looks again by itself, at most once in five minutes. The giver back
// with edition 2: taken, with its new recording. Followed while the giver
// is away: nothing is here yet, the library says whose device it waits for,
// and housekeeping's turn fills it once the device is there. From another
// library: the peek passes it over while its device is away, is made due
// when the two may have met, and marks edition 3. Turned off: it says so.
//   node nearby3.js            (needs ./serve.sh; no library)
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const URL_SYNC = 'http://127.0.0.1:8870/sync.php';
const STARTER = fs.readFileSync(path.join(__dirname, 'fixtures', 'starter.mp3')).toString('base64');
const PIECE = 256 * 1024;
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; return c; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const until = async (fn, ms, step)=>{ const end = Date.now() + ms; for(;;){ let v = null; try{ v = await fn(); }catch(err){} if(v || Date.now() > end) return v; await sleep(step || 200); } };
const settle = async p=>{ for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); } await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(b=>b.click())); await sleep(300); };
const prep = (p)=> p.evaluateOnNewDocument((n, url)=>{ window.__pieceBytes = n; window.__netSmallMs = 8000; window.__syncUrl = url; window.__nearbyTimes = {brisk: 1500, wait: 1500, again: 2500, idle: 2000}; }, PIECE, URL_SYNC);
async function device(b, name){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width:1300,height:900});
  p.on('pageerror', e=>console.log(name,'PAGE ERROR:', e.message));
  p.on('dialog', d=> d.dismiss());
  await prep(p);
  await p.goto('http://localhost:8861/37-player.html',{waitUntil: 'domcontentloaded'}); await sleep(1500);
  await settle(p);
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; r.settings.serverUrl = window.__syncUrl; await window.__dbg.saveState(); });
  return p;
}
// Into another library (Follow pressed, a switch): the page loads again.
async function reloading(p, act){
  const nav = p.waitForNavigation({waitUntil: 'domcontentloaded', timeout: 30000});
  await act();
  await nav; await sleep(900);
  await until(()=> p.evaluate(()=> !!(window.__dbg && window.__follow && window.__nearby3 && document.getElementById('btnSettings'))), 15000, 250);
  await sleep(500);
}
const text = (p, sel)=> p.evaluate((sel)=>{ const e = document.querySelector(sel); return e && e.offsetParent !== null ? e.textContent : null; }, sel);
const log = p=> p.evaluate(()=> window.__early.log().join('\n'));
const count = (s, re)=> s.split('\n').filter(l=> re.test(l)).length;
const stored = (p, id)=> p.evaluate(id=> window.__nearby.stored(id), id);
const pendingN = p=> p.evaluate(async()=> Object.keys((await window.__nearby.pending()).audio).length);
const closeModals = p=> p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(b=> b.click()));
const info = p=> p.evaluate(()=> JSON.parse(JSON.stringify(window.__follow.info() || null)));
const settingsOffering = async p=>{ await p.evaluate(()=>{ if(!document.getElementById('settingsPage')) window.__dbg4.settings(); window.__dbg4.section('shared'); }); await sleep(500); };
const openLink = (p, token)=> p.evaluate((tk)=> window.__nearby2.open(tk), token);
const cardActs = p=> p.evaluate(()=> [...document.querySelectorAll('#offerCardBody [data-act]')].map(b=> b.dataset.act + (b.classList.contains('primary') ? '*' : '') + (b.disabled ? '(off)' : '')).join(','));
const lineOf = (p, act)=> p.evaluate((act)=>{ const b = document.querySelector('#offerCardBody [data-act="' + act + '"]'); return b ? b.nextElementSibling.textContent : ''; }, act);
const cardReady = p=> until(()=> p.evaluate(()=> !!document.querySelector('#offerCardBody [data-act="offerFollowBtn"]')), 40000, 150);
const giverBack = async G=>{ await G.evaluate(()=> window.__nearby2.start()); await until(()=> G.evaluate(()=>{ const p = window.__nearby2.place(); return p && p.in; }), 15000, 200); await G.evaluate(()=> window.__nearby3.brisk()); };
const AWAY = / ·\w{4} isn't on this local Wi-Fi with PujaPlayer open just now\. This carries on by itself once that device is on the same local Wi-Fi with PujaPlayer open\./;
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const G = await device(b, 'G'), F = await device(b, 'F');
  // The giver's two recordings; its playlist begins with the small one only.
  await G.evaluate(async (b64)=>{
    const a = new File([Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], 'starter.mp3', {type:'audio/mpeg'}); Object.defineProperty(a,'webkitRelativePath',{value: 'Set/starter.mp3'});
    const c = new File([await (await fetch('ten.mp3')).blob()], 'ten.mp3', {type:'audio/mpeg'}); Object.defineProperty(c,'webkitRelativePath',{value: 'Set/ten.mp3'});
    window.__dbg.bulkImportFolder([a, c]);
  }, STARTER);
  for(let i=0; i<60; i++){ await sleep(250); if(await G.$('#folderImportGo')) break; }
  await G.click('#folderImportGo').catch(()=>{});
  await until(()=> G.evaluate(()=> window.__dbg.getRoot().library.length === 2 && !document.getElementById('bulkImportStatus')), 60000, 250);
  await sleep(2500); await G.evaluate(()=> document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(x=>x.click())); await sleep(500);
  const tracks = await G.evaluate(()=> window.__dbg.getRoot().library.map(t=> JSON.parse(JSON.stringify(t))));
  const small = tracks.find(x=> /starter/i.test(x.name + ' ' + (x.filename || ''))) || tracks[0], big = tracks.find(x=> x !== small);
  const setList = (ids)=> G.evaluate(async(ids)=>{ const r = window.__dbg.getRoot(); r.settings.sharedLastDevice = 'Hall Mac'; r.tree = [{id: 'pEve', kind: 'playlist', name: 'Evening', order: 0, items: ids.map((id, i)=> ({id: 'ev' + i, kind: 'track', refId: id, order: i}))}]; await window.__dbg.saveState(); }, ids);
  await setList([small.id]);
  const gs = {small: await stored(G, small.id), big: await stored(G, big.id)};
  ok(gs.small && gs.big, 'the giver, a device called Hall Mac, has two recordings; its playlist "Evening" holds the first');
  await G.evaluate(()=> window.__nearby3.make({type: 'playlist', id: 'pEve'}));
  await until(()=> G.evaluate(()=> !!document.getElementById('offerLink')), 15000, 150);
  const link = await G.evaluate(()=> document.getElementById('offerLink').value), TOKEN = link.split('#')[1] || '';
  const OID = (await G.evaluate(()=> window.__nearby2.give())).list[0].id;
  ok(/^n\./.test(TOKEN) && OID, 'offered from this device, over local Wi-Fi');
  await closeModals(G); await G.evaluate(()=> window.__nearby3.brisk());

  // ---- The card: Follow it
  await openLink(F, TOKEN);
  ok(await cardReady(F), 'a follower-to-be opens the link: the card of an offering given from a device has "Follow it" now (' + await cardActs(F) + ')');
  const fl = await lineOf(F, 'offerFollowBtn');
  ok(/^It becomes a library of its own on this device, “Evening”, beside the ones here/.test(fl) && /not changed here\. Each new edition comes from Hall Mac ·\w{4} when the two devices are next on the same local Wi-Fi with PujaPlayer open\.$/.test(fl), 'its line says when each edition comes, and from whose device: ' + fl.slice(-140));
  await F.screenshot({path: 'shots/nearby3-card.png'});
  const mainF = await F.evaluate(()=> window.__lib.id());
  await reloading(F, ()=> F.evaluate(()=> document.querySelector('#offerCardBody [data-act="offerFollowBtn"]').click()));
  await until(async ()=> ((await info(F)) || {}).edition === 1, 40000, 250);
  let f = await info(F);
  ok(f && f.edition === 1 && f.token === TOKEN && /^Hall Mac ·\w{4}$/.test(f.device || '') && await F.evaluate((m)=> window.__lib.id() !== m && window.__nearby3.near(), mainF), 'Follow it: a library of its own, filled from that device with edition 1, and it remembers whose device gives it (' + (f && f.device) + ')');
  await until(async ()=> (await pendingN(F)) === 0, 60000, 250);
  let s = await stored(F, small.id);
  ok(s && s.sha === gs.small.sha && await F.evaluate(()=>{ const r = window.__dbg.getRoot(); return r.library.length === 1 && r.tree.some(n=> n.id === 'pEve' && n.name === 'Evening'); }), 'its playlist as the giver has it, and its recording byte for byte');
  ok(/“Evening” is followed here/.test(await log(F)) || /a followed offering was read: ok/.test(await log(F)), 'the log says it was read from the device');
  const DEV = f.device;

  // ---- Settings → The offering
  await settingsOffering(F);
  let looked = await text(F, '#followLooked'), share = await text(F, '#followShareLine');
  ok(looked && looked.startsWith('A new edition comes when this device and ' + DEV + ' are on the same local Wi-Fi with PujaPlayer open. It is looked for when this library is opened, when PujaPlayer comes back to the front, and now and then.') && !/every 6 hours/.test(looked), 'Settings → The offering says how one given from a device keeps up: ' + (looked || '').slice(0, 120) + '…');
  ok(share === 'This link gives the offering to anyone on the same local Wi-Fi as ' + DEV + ', while PujaPlayer is open there:' && await text(F, '#followCopy') && await text(F, '#followCopyMsg') === null && await text(F, '#followLink') === link, 'whose local Wi-Fi the link serves, with Copy link and without "Link with instructions" (the giver\'s own words)');
  await F.screenshot({path: 'shots/nearby3-settings.png'});

  // ---- The giver away: a look names the device it waits for
  await G.evaluate(()=> window.__nearby2.leave()); await sleep(400);
  await F.evaluate(()=> document.getElementById('followLookBtn').click());
  let said = await until(async ()=>{ const x = await text(F, '#followLookSaid'); return x && !/Reading/.test(x) ? x : ''; }, 20000, 150);
  ok(said && said.startsWith(DEV) && AWAY.test(said), '"Look for a new edition now" with the giver away names the device waited for, and no error: ' + said);
  f = await info(F);
  let due = await F.evaluate(()=> window.__follow.every() - (Date.now() - window.__follow.lookedAt()));
  ok(f.edition === 1 && f.lookProblem && f.lookProblem.away && f.lookProblem.away.device === DEV && f.lookProblem.tries === 1 && Math.abs(due - 240000) < 5000, 'what is here stays, and housekeeping looks again 4 minutes on (' + Math.round(due / 1000) + ' s)');
  looked = await text(F, '#followLooked');
  ok(/Last looked: /.test(looked || '') && AWAY.test(looked || '') && !/couldn't be reached|could not be reached/i.test(looked || ''), 'the line under it says the same while it lasts');
  await F.screenshot({path: 'shots/nearby3-away.png'});
  await F.evaluate(()=> window.__follow.look('asked')); await sleep(300);
  await until(()=> F.evaluate(()=> !window.__follow.looking()), 15000, 150);
  f = await info(F); due = await F.evaluate(()=> window.__follow.every() - (Date.now() - window.__follow.lookedAt()));
  ok(f.lookProblem.tries === 2 && Math.abs(due - 480000) < 5000 && count(await log(F), /the device that gives it isn't to be had just now/) === 1, 'still away at the next look: 8 minutes on then, and the log said it once');

  // ---- The two may have met again (back in front, back on line)
  await F.evaluate(()=> window.__nearby3.met('PujaPlayer is back in front'));
  await until(async ()=> ((await info(F)).lookProblem || {}).tries === 3, 15000, 200);
  f = await info(F);
  ok(f.lookProblem.tries === 3 && /PujaPlayer is back in front, so this library's is looked for again/.test(await log(F)), 'back in front with the last look having found the device away: it looks again by itself, a moment on');
  await F.evaluate(()=> window.__nearby3.met('this device is back on line')); await sleep(5000);
  f = await info(F);
  ok(f.lookProblem.tries === 3 && count(await log(F), /so this library's is looked for again/) === 1 && await F.evaluate(()=> window.__nearby3.metEvery()) === 300000, 'and not again within five minutes, however often it comes back');

  // ---- The giver back, with edition 2: taken when the two meet
  await setList([small.id, big.id]);
  await giverBack(G);
  await G.evaluate((id)=> window.__nearby3.publish(id), OID);
  await until(async ()=> ((await G.evaluate(()=> window.__nearby2.give())).list[0] || {}).edition === 2, 15000, 200);
  await closeModals(G); await G.evaluate(()=> window.__nearby3.brisk());
  ok((await G.evaluate(()=> window.__nearby2.give())).list[0].edition === 2, 'the giver, back in its room, adds the second recording and publishes edition 2');
  await F.evaluate(()=>{ window.__nearby3.metForget(); window.__nearby3.met('PujaPlayer is back in front'); });
  await until(async ()=> ((await info(F)) || {}).edition === 2, 60000, 250);
  f = await info(F);
  ok(f.edition === 2 && !f.lookProblem, 'the follower, back in front: edition 2 is taken by itself, and nothing says it waits any more');
  await until(async ()=> (await pendingN(F)) === 0 && !!(await stored(F, big.id)), 90000, 250);
  s = await stored(F, big.id);
  ok(s && s.sha === gs.big.sha && (await stored(F, small.id)).sha === gs.small.sha && await F.evaluate(()=> window.__dbg.getRoot().tree.find(n=> n.id === 'pEve').items.length === 2), 'its new recording arrives from the giver\'s device, byte for byte; the one it had stays');
  ok(/edition 2/.test(await log(F)), 'the log says edition 2 came in');
  await F.evaluate(()=> document.getElementById('settingsClose')?.click());

  // ---- Followed while the giver is away: nothing here yet, and it fills by itself
  const F2 = await device(b, 'F2');
  await openLink(F2, TOKEN);
  ok(await cardReady(F2), 'another device reads the card while the giver is there');
  const main2 = await F2.evaluate(()=> window.__lib.id());
  await G.evaluate(()=> window.__nearby2.leave()); await sleep(400);
  await reloading(F2, ()=> F2.evaluate(()=> document.querySelector('#offerCardBody [data-act="offerFollowBtn"]').click()));
  await until(async ()=> !!((await info(F2)) || {}).problem, 30000, 250);
  let f2 = await info(F2);
  const fol2 = await F2.evaluate(()=> window.__lib.id());
  ok(f2 && !f2.edition && f2.problem && f2.problem.away && f2.problem.away.device === DEV && f2.problem.tries === 1, 'Follow it pressed with the giver gone meanwhile: the library is made, nothing of it is here yet, and it knows whose device it waits for');
  await settingsOffering(F2);
  const st = await text(F2, '#followState');
  ok(st && st.startsWith(DEV) && AWAY.test(st) && await text(F2, '#followRetry'), 'Settings → The offering says whose device it waits for, with Try again: ' + st);
  const rail = await F2.evaluate(()=> document.getElementById('rail').innerText);
  ok(AWAY.test(rail.replace(/\s+/g, ' ')), 'and so does the rail, where the library\'s playlists will be');
  await F2.screenshot({path: 'shots/nearby3-first.png'});
  let line = await F2.evaluate(()=>{ const l = window.__housekeeping.table().find(l=> /followed offering/.test(l.name)); return {due: l.every - (Date.now() - l.last), at: window.__follow.info().problem.at}; });
  ok(Math.abs(line.due - 240000) < 6000, 'housekeeping\'s line for it is due 4 minutes on (' + Math.round(line.due / 1000) + ' s), as a look with no answer');
  await F2.evaluate(()=> window.__nearby3.turn()); await until(async ()=> ((await info(F2)).problem || {}).tries === 2, 15000, 200);
  f2 = await info(F2);
  line = await F2.evaluate(()=>{ const l = window.__housekeeping.table().find(l=> /followed offering/.test(l.name)); return l.every - (Date.now() - l.last); });
  ok(f2.problem.tries === 2 && Math.abs(line - 480000) < 6000 && count(await log(F2), /a followed offering was read: unreachable/) === 1, 'its turn with the device still away: 8 minutes on then, said once in the log');
  await giverBack(G);
  await F2.evaluate(()=>{ window.__nearby3.turn(); });
  await until(async ()=> ((await info(F2)) || {}).edition === 2, 60000, 250);
  await until(async ()=> (await pendingN(F2)) === 0 && !!(await stored(F2, big.id)), 90000, 250);
  f2 = await info(F2);
  ok(f2.edition === 2 && !f2.problem && ((await stored(F2, big.id)) || {}).sha === gs.big.sha && ((await stored(F2, small.id)) || {}).sha === gs.small.sha, 'the giver back: housekeeping\'s turn fills it with edition 2, both recordings byte for byte');
  await F2.evaluate(()=> document.getElementById('settingsClose')?.click());

  // ---- From another library: the peek
  await reloading(F2, async ()=>{ F2.evaluate((id)=> window.__lib.switchTo(id), main2).catch(()=>{}); await sleep(700); await clickText(F2, '.modal button', '^Switch$'); });
  ok(await F2.evaluate((m)=> window.__lib.id() === m, main2), 'the follower goes back to its own library');
  await G.evaluate(()=> window.__nearby2.leave()); await sleep(400);
  let pk = await F2.evaluate(async (id)=>{ const r = await window.__peek.one(id); const e = window.__peek.entry(id); return {r, how: e.peeked && e.peeked.how, at: e.peeked && e.peeked.at, n: window.__peek.newOf(id)}; }, fol2);
  ok(pk.r === null && pk.how === 'unreachable' && pk.at > 0 && !pk.n, 'the peek at the followed library, its device away: passed over, nothing marked');
  await F2.evaluate(()=> window.__nearby3.met('this device is back on line'));
  pk = await F2.evaluate((id)=>{ const e = window.__peek.entry(id); return {at: e.peeked.at, how: e.peeked.how}; }, fol2);
  ok(pk.at === 0 && /this device is back on line, so the other libraries' at housekeeping's next turn/.test(await log(F2)), 'back on line: that library\'s peek is made due for housekeeping\'s next turn');
  await setList([big.id]);
  await giverBack(G);
  await G.evaluate((id)=> window.__nearby3.publish(id), OID);
  await until(async ()=> ((await G.evaluate(()=> window.__nearby2.give())).list[0] || {}).edition === 3, 15000, 200);
  await closeModals(G); await G.evaluate(()=> window.__nearby3.brisk());
  pk = await F2.evaluate(async (id)=>{ const r = await window.__peek.one(id); return {r, n: window.__peek.newOf(id)}; }, fol2);
  const mark = await F2.evaluate((id)=>{ const h = document.querySelector('#rail .rail-lib-head[data-lib="' + id + '"] .rail-lib-new'); return h ? h.textContent + '|' + h.title : ''; }, fol2);
  ok(pk.r === 3 && pk.n === 3 && /Edition 3 of this offering is out/.test(mark), 'the giver back with edition 3: the peek finds it, and the library\'s header is marked (' + mark + ')');
  await F2.screenshot({path: 'shots/nearby3-peek.png'});

  // ---- Turned off: the follower says so
  await G.evaluate((id)=> window.__nearby3.end(id), OID); await sleep(500);
  await F.evaluate(()=> window.__follow.look('asked')); await sleep(300);
  await until(()=> F.evaluate(()=> !window.__follow.looking()), 30000, 150);
  const ended = await F.evaluate(()=> window.__follow.endedLine());
  ok(/Access to this library has been terminated by the offerer\. No more updates will arrive\./.test(ended || '') && (await info(F)).edition === 2 && !!(await stored(F, big.id)), 'the offering turned off: the follower\'s next look says so, and what it has stays (' + ended + ')');

  await G.evaluate(()=> window.__nearby2.leave()); // (so no room is left on the test server)
  await b.close();
  console.log(fails ? '\n' + fails + ' FAILED' : '\nALL OK');
  process.exit(fails ? 1 : 0);
})().catch(err=>{ console.error(err); process.exit(1); });
