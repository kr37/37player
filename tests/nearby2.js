// Nearby, step 2 (2.13.017; desktop/PLAN-nearby.md): Give. An offering whose
// recordings come from the giver's device over the connection, made and
// taken through the screens.
// The giver (a library that isn't shared): Export's "A link (an offering)"
// says where its recordings come from, with the shared library's choice
// closed and why; made, its dialog gives a link that names the room and the
// offering, and says what a giving device has to do; the room is held and
// looked at briskly while the link is shown; its row in Settings → Shared
// library → Offerings. A taker: the card says whose device they come from;
// Import; its progress in the status bar; both recordings byte for byte, and
// the giver told. Who is taking: the giver's row and status bar, and that a
// device has all of it. Two takers at once. Cut off part-way: the taker's
// rows say whose device it waits for, the giver's row says it stopped, and
// it carries on by itself. A page reloaded part-way carries on. A giver that
// isn't there: the card says so, waits, and goes on by itself when it is; one
// that is playing; a device refused the local network by its system; a device
// with no WebRTC; the giver's own link. The giver's page loaded again still
// gives. A recording deleted on the giver's device: said before it is
// deleted, the taker gets the rest and is told, the row says it has changed,
// and the next edition is published. Turn off: its link says it has ended.
//   node nearby2.js            (needs ./serve.sh; no library)
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const URL_SYNC = 'http://127.0.0.1:8870/sync.php';
const STARTER = fs.readFileSync(path.join(__dirname, 'fixtures', 'starter.mp3')).toString('base64');
const PIECE = 256 * 1024;
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; return c; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const until = async (fn, ms, step)=>{ const end = Date.now() + ms; for(;;){ const v = await fn(); if(v || Date.now() > end) return v; await sleep(step || 200); } };
const settle = async p=>{ for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); } await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(b=>b.click())); await sleep(300); };
const prep = (p)=> p.evaluateOnNewDocument((n, url)=>{ window.__pieceBytes = n; window.__netSmallMs = 8000; window.__syncUrl = url; window.__nearbyTimes = {brisk: 1500, wait: 1500, again: 2500, idle: 2000}; }, PIECE, URL_SYNC);
async function device(b, name){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width:1300,height:900});
  p.on('pageerror', e=>console.log(name,'PAGE ERROR:', e.message));
  p.on('dialog', d=> d.dismiss());
  await prep(p);
  await p.goto('http://localhost:8861/37-player.html',{waitUntil: 'domcontentloaded'}); await sleep(1500);
  await settle(p);
  // (The test's sync.php is All settings' server address here, 2.13.019: the rooms are made there, and each link says so.)
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; r.settings.serverUrl = window.__syncUrl; await window.__dbg.saveState(); });
  return p;
}
const text = (p, sel)=> p.evaluate((sel)=>{ const e = document.querySelector(sel); return e ? e.textContent : null; }, sel);
const modal = p=> p.evaluate(()=>{ const m = document.querySelector('.modal'); return m && m.offsetParent !== null ? m.innerText : ''; });
const toast = p=> p.evaluate(()=> document.getElementById('toast')?.textContent || '');
const bar = p=> p.evaluate(()=> window.__nearby2.bar().join(' | '));
const log = p=> p.evaluate(()=> window.__early.log().join('\n'));
const stored = (p, id)=> p.evaluate(id=> window.__nearby.stored(id), id);
const pendingN = p=> p.evaluate(async()=> Object.keys((await window.__nearby.pending()).audio).length);
const closeModals = p=> p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(b=> b.click()));
const rowsOf = p=> p.evaluate(()=> [...document.querySelectorAll('#shNearby tr[data-offering]')].map(tr=> ({id: tr.dataset.offering, state: tr.dataset.state, text: tr.cells[0].innerText, acts: [...tr.querySelectorAll('[data-act]')].map(b=> b.dataset.act + (b.classList && b.classList.contains('primary') ? '*' : ''))})));
const settingsShared = async p=>{ await p.evaluate(()=>{ if(!document.getElementById('settingsPage')) window.__dbg4.settings(); window.__dbg4.section('shared'); }); await sleep(500); };
const closeSettings = p=> p.evaluate(()=> document.getElementById('settingsClose')?.click());
// The link opened on a taker as the app's start opens one; Import pressed once the card offers it.
const openLink = (p, token)=> p.evaluate((tk)=> window.__nearby2.open(tk), token);
const pressImport = async p=>{ const had = await until(()=> p.evaluate(()=> !!document.querySelector('.modal [data-act="offerUseHere"]')), 40000, 150); if(had) await p.evaluate(()=> document.querySelector('.modal [data-act="offerUseHere"]').click()); return had; };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const G = await device(b, 'G'), T1 = await device(b, 'T1');
  // The giver's two recordings (1.3 MB and 7.2 MB), in one playlist.
  await G.evaluate(async (b64)=>{
    const a = new File([Uint8Array.from(atob(b64), c=>c.charCodeAt(0))], 'starter.mp3', {type:'audio/mpeg'}); Object.defineProperty(a,'webkitRelativePath',{value: 'Set/starter.mp3'});
    const c = new File([await (await fetch('ten.mp3')).blob()], 'ten.mp3', {type:'audio/mpeg'}); Object.defineProperty(c,'webkitRelativePath',{value: 'Set/ten.mp3'});
    window.__dbg.bulkImportFolder([a, c]);
  }, STARTER);
  for(let i=0; i<60; i++){ await sleep(250); if(await G.$('#folderImportGo')) break; }
  await G.click('#folderImportGo').catch(()=>{});
  await until(()=> G.evaluate(()=> window.__dbg.getRoot().library.length === 2 && !document.getElementById('bulkImportStatus')), 60000, 250);
  await sleep(2500); await G.evaluate(()=> document.querySelectorAll('.modal [data-close], .modal .btn.primary').forEach(x=>x.click())); await sleep(500);
  const tracks = await G.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = [{id: 'pEve', kind: 'playlist', name: 'Evening', order: 0, items: r.library.map((t, i)=> ({id: 'ev' + i, kind: 'track', refId: t.id, order: i}))}]; await window.__dbg.saveState(); return r.library.map(t=> JSON.parse(JSON.stringify(t))); });
  const small = tracks.find(x=> /starter/i.test(x.name + ' ' + (x.filename || ''))) || tracks[0], big = tracks.find(x=> x !== small);
  const gs = {small: await stored(G, small.id), big: await stored(G, big.id)};
  ok(gs.small && gs.big && gs.big.size > 20 * PIECE, 'the giver, a library that isn\'t shared, has two recordings in a playlist (' + gs.small.size + ' and ' + gs.big.size + ' bytes)');

  // ---- Export → "A link (an offering)"
  await G.evaluate(()=>{ window.__dbg.setMode('editing'); window.__edLib.setEditing('pEve'); }); await sleep(300);
  await G.evaluate(()=> window.__exp.dialog()); await sleep(300);
  await G.evaluate(()=>{ const sel = document.getElementById('exportWhat'); sel.selectedIndex = [...sel.options].findIndex(o=> /^Playlist: Evening · /.test(o.textContent.trim())); sel.dispatchEvent(new Event('change')); }); await sleep(100);
  let ex = await G.evaluate(()=>{ const r = document.querySelector('input[name="exportFmt"][value="offering"]'); return {disabled: r.disabled, why: document.getElementById('exportOfferWhy').textContent, from: document.getElementById('exportOfferFrom').offsetParent !== null}; });
  ok(!ex.disabled && !ex.why && !ex.from, 'in a library that isn\'t shared a playlist can be offered now; where its recordings come from isn\'t asked until it is chosen');
  await G.evaluate(()=>{ const r = document.querySelector('input[name="exportFmt"][value="offering"]'); r.checked = true; r.dispatchEvent(new Event('change')); }); await sleep(150);
  ex = await G.evaluate(()=>{ const q = v=> document.querySelector('input[name="offerFrom"][value="' + v + '"]'); return {shown: document.getElementById('exportOfferFrom').offsetParent !== null, cloud: q('cloud').disabled, cloudWhy: document.getElementById('offerFromCloudWhy').textContent, near: q('near').checked && !q('near').disabled, words: document.getElementById('exportOfferFrom').innerText, btn: document.getElementById('exportGo').textContent, desc: document.querySelector('#exportOfferRow .export-format-desc').textContent}; });
  ok(ex.shown && ex.cloud && /For a library that is shared/.test(ex.cloudWhy) && ex.near && /This device, over local Wi-Fi \(Nearby\)\. Nothing is uploaded/.test(ex.words) && ex.btn === 'Make the link', 'chosen: "Its recordings come from" shows, the shared library\'s choice closed with why, "This device, over local Wi-Fi (Nearby)" chosen');
  ok(!/Google Drive/.test(ex.desc), 'the choice\'s own description no longer says its recordings are in Google Drive: ' + ex.desc);
  await G.screenshot({path: 'shots/nearby2-export.png'});
  await G.evaluate(()=> document.getElementById('exportGo').click()); await sleep(500);
  ok(/Offer only what is yours to offer/.test(await modal(G)), 'the sentence before a first offering is put, as for any offering');
  await clickText(G, '.modal button', '^Offer it$');
  // A device nobody has named is asked what it is called, once (2.13.019).
  await until(()=> G.evaluate(()=> !!document.getElementById('nearName')), 5000, 100);
  let nm = await modal(G);
  ok(/A name for this device/.test(nm) && /Whoever takes the offering is told which device it comes from/.test(nm) && /This device’s name/.test(nm), 'a device with no name is asked for one before its first offering from here: ' + nm.replace(/\s+/g, ' ').slice(0, 150));
  await clickText(G, '.modal button', '^OK$'); await sleep(400);
  nm = await modal(G);
  ok(/Type a name for this device\./.test(nm) && !(await G.evaluate(()=> !!document.getElementById('offerLink'))), 'no name typed: it says one is needed, and nothing is made');
  await G.evaluate(()=>{ const i = document.getElementById('nearName'); i.value = '  Hall Mac '; i.dispatchEvent(new Event('input')); });
  await clickText(G, '.modal button', '^OK$');
  await until(()=> G.evaluate(()=> !!document.getElementById('offerLink')), 15000, 150);
  ok(await G.evaluate(()=> window.__dbg.getRoot().settings.sharedLastDevice) === 'Hall Mac', 'named: it is the device\'s name of Settings');
  const link = await G.evaluate(()=> document.getElementById('offerLink').value), TOKEN = link.split('#')[1] || '';
  const give = await G.evaluate(()=> window.__nearby2.give());
  const doc = give.list[0] || {};
  ok(/^n\.[0-9a-f]{32}-[0-9a-f-]{36}_[\w-]+$/.test(TOKEN) && TOKEN.startsWith('n.' + give.room + '-' + doc.id), 'made: its link names the room and the offering (' + link.slice(0, 70) + '…)');
  const m = await modal(G);
  ok(/Its recordings come from this device\. While people take it, keep PujaPlayer open here with this library, on the same local Wi-Fi as theirs/.test(m) && !/On a phone or tablet/.test(m), 'the dialog says what a giving device has to do (and nothing of phones on a computer)');
  const an = x=> x.id + '.' + (x.audioRev ? String(x.audioRev) : '0');
  ok(doc.tracks.length === 2 && doc.files.audio[an(big)][1] === gs.big.size && doc.files.audio[an(small)][1] === gs.small.size && doc.covers.bytes === gs.big.size + gs.small.size && !JSON.stringify(doc).includes('127.0.0.1'), 'its own file, kept on this device, lists both recordings with their sizes, and no address');
  let place = await G.evaluate(()=> window.__nearby2.place());
  ok(place && place.held && place.room === give.room && place.every === 1500 && place.in, 'this device is in its room, looking briskly while the link is shown (every ' + (place && place.every) + ' ms here)');
  await G.evaluate(()=>{ window.__copied = null; navigator.clipboard.writeText = async (x)=>{ window.__copied = x; }; document.getElementById('offerCopyMsg').click(); }); await sleep(300);
  ok(/straight from my device: open the link while we are on the same local Wi-Fi/.test(await G.evaluate(()=> window.__copied || '')), 'the link with instructions says to open it on the same local Wi-Fi');
  await G.screenshot({path: 'shots/nearby2-ready.png'});

  // ---- A taker: the card, Import, its progress, both recordings
  await G.evaluate(()=>{ window.__nearby.slowAll(25); });
  await openLink(T1, TOKEN);
  const looking = await modal(T1);
  ok(await pressImport(T1), 'a taker opens the link: the card comes (first it said: ' + looking.replace(/\s+/g, ' ').slice(0, 80) + ')');
  // (the card's words were read just before Import was pressed)
  await until(()=> T1.evaluate(()=> window.__dbg.getRoot().tree.some(n=> n.name === 'Received')), 15000, 150);
  ok(/“Evening” is in “Received”\. Recordings still to arrive: 2\./.test(await toast(T1)), 'Import now: it lands in Received, two recordings still to arrive (' + await toast(T1) + ')');
  const seenBar = await until(async ()=>{ const x = await bar(T1); return /Receiving an offering's recordings: \d of 2/.test(x) ? x : ''; }, 15000, 100);
  ok(seenBar, 'the taker\'s status bar says how far it is: ' + seenBar);
  const gBar = await until(async ()=>{ const x = await bar(G); return /Giving “Evening” to .* ·\w{4}\. Recordings still to go: [12]/.test(x) ? x : ''; }, 15000, 100);
  ok(gBar, 'and the giver\'s says who is taking and how many are still to go: ' + gBar);
  await closeModals(G); await settingsShared(G);
  let rows = await until(async ()=>{ const r = await rowsOf(G); return r.length && /is taking it/.test(r[0].text) ? r : null; }, 15000, 150) || await rowsOf(G);
  ok(rows.length === 1 && /Evening/.test(rows[0].text) && /Given from this device, over local Wi-Fi\./.test(rows[0].text) && /·\w{4} is taking it\. Recordings still to go: [12]\./.test(rows[0].text), 'the offering\'s row in Settings → Shared library → Offerings says it is given from this device, who is taking it and how far: ' + rows[0].text.replace(/\n/g, ' / '));
  ok(rows[0].acts.join(',') === 'nearbyTakingLine,offeringPublish,offeringCopyLink,offeringCopyMessage,offeringTurnOff', 'with Publish edition 2, Copy link, Link with instructions and Turn off beside it (' + rows[0].acts.join(',') + ')');
  ok(await G.evaluate(()=> !document.getElementById('shOfferings') && /Offerings/.test(document.getElementById('shNearby').innerText)), 'under a heading of its own, the library not being shared');
  await G.screenshot({path: 'shots/nearby2-row.png'});
  await until(async ()=> (await pendingN(T1)) === 0, 60000, 250);
  let s1 = {small: await stored(T1, small.id), big: await stored(T1, big.id)};
  ok(s1.small && s1.big && s1.small.sha === gs.small.sha && s1.big.sha === gs.big.sha, 'both recordings arrive from the giver\'s device, byte for byte');
  ok(await T1.evaluate((id)=>{ const t = window.__dbg.getRoot().library.find(x=> x.id === id); return Array.isArray(t.peaks) && t.peaks.length > 10; }, big.id), 'and the waveform came with the import, from the giver\'s device too');
  rows = await until(async ()=>{ const r = await rowsOf(G); return r.length && /has all of it/.test(r[0].text) ? r : null; }, 10000, 150) || await rowsOf(G);
  ok(/·\w{4} has all of it \(/.test(rows[0].text) && /has all of “Evening”\./.test(await toast(G)) && /has all of an offering given from this device/.test(await log(G)), 'the giver is told when that device has all of it: its row, a toast and the log (' + rows[0].text.replace(/\n/g, ' / ') + ')');
  ok(await until(async ()=> !/Giving/.test(await bar(G)), 8000, 200), 'and the status bar\'s line goes');
  ok(!/\d+\.\d+\.\d+\.\d+/.test((await log(G)).split('\n').filter(l=> /offering/.test(l)).join('\n')), 'no address in what the giver\'s log says of it');

  // ---- Two takers at once
  const T2 = await device(b, 'T2'), T3 = await device(b, 'T3');
  await G.evaluate(()=>{ window.__nearby.slowAll(60); });
  await openLink(T2, TOKEN); await openLink(T3, TOKEN);
  const both = await Promise.all([pressImport(T2), pressImport(T3)]);
  const received = p=> until(()=> p.evaluate(()=> window.__dbg.getRoot().tree.some(n=> n.name === 'Received')), 15000, 100);
  await Promise.all([received(T2), received(T3)]);
  ok(both[0] && both[1], 'two more devices open the link and press Import');
  const many = await until(async ()=>{ const x = await bar(G); return /Devices taking: 2/.test(x) ? x : ''; }, 30000, 100);
  ok(many, 'with two taking at once the giver\'s status bar says so: ' + many);
  rows = await until(async ()=>{ const r = await rowsOf(G); return (r[0].text.match(/is taking it/g) || []).length === 2 ? r : null; }, 8000, 100) || await rowsOf(G);
  ok((rows[0].text.match(/is taking it/g) || []).length === 2 && /has all of it/.test(rows[0].text), 'and its row has a line for each: two taking, one that has it all: ' + rows[0].text.split('\n').slice(2).join(' / '));
  await until(async ()=> (await pendingN(T2)) === 0 && (await pendingN(T3)) === 0, 90000, 250);
  const s2 = await stored(T2, big.id), s3 = await stored(T3, big.id), s2s = await stored(T2, small.id), s3s = await stored(T3, small.id);
  if(!(s2 && s3 && s2s && s3s)) console.log('     T2: ' + (await log(T2)).split('\n').slice(-12).join('\n     ') + '\n     T3: ' + (await log(T3)).split('\n').slice(-12).join('\n     ') + '\n     G: ' + (await log(G)).split('\n').slice(-12).join('\n     '));
  ok(s2 && s3 && s2s && s3s && s2.sha === gs.big.sha && s3.sha === gs.big.sha && s2s.sha === gs.small.sha && s3s.sha === gs.small.sha, 'both get both recordings whole, byte for byte, from the one giver');

  // ---- Cut off part-way, and carried on
  const forget = async p=>{ await p.evaluate(async (ids)=>{ for(const id of ids) await window.__nearby.forget(id); const r = window.__dbg.getRoot(); r.tree = []; await window.__dbg.saveState(); }, [small.id, big.id]); };
  await forget(T2);
  await G.evaluate(()=>{ window.__nearby.slowAll(40); });
  await openLink(T2, TOKEN); await pressImport(T2); await received(T2);
  const had = await until(()=> T2.evaluate(()=> window.__nearby.pieces().then(n=> n >= 8 ? n : 0)), 40000, 100); // (more pieces than the small one has: part-way through the big one)
  await G.evaluate(()=> window.__nearby.closeAll());
  const awayNote = await until(()=> T2.evaluate((id)=>{ const m = window.__nearby2.missing(id); return m && m.m.away != null ? m.note : ''; }, big.id), 10000, 100);
  ok(had >= 8 && /Not on this device yet: it comes from Hall Mac ·\w{4}, when that is on the same local Wi-Fi with PujaPlayer open/.test(awayNote || ''), 'cut off after ' + had + ' pieces: the taker\'s track says whose device it comes from, and when: ' + awayNote);
  ok(/^The connection to .* ·\w{4} stopped part-way\. This carries on by itself once that device is on the same local Wi-Fi with PujaPlayer open/.test(await toast(T2)), 'and a toast says the connection to that device stopped part-way (not that the device isn\'t there: 2.13.018), and that it carries on by itself: ' + await toast(T2));
  rows = await until(async ()=>{ const r = await rowsOf(G); return /stopped part-way/.test(r[0].text) ? r : null; }, 5000, 150) || await rowsOf(G);
  ok(/stopped part-way\. Recordings still to go: [12]\. It carries on when both are on the same local Wi-Fi/.test(rows[0].text), 'the giver\'s row says that device stopped part-way, and how many are still to go: ' + rows[0].text.split('\n').slice(2).join(' / ') + ' ' + JSON.stringify(await G.evaluate(()=> window.__nearby2.takers())));
  const keptPieces = await T2.evaluate(()=> window.__nearby.pieces());
  await G.evaluate(()=>{ window.__nearby.slowAll(0); window.__nearbyServed = []; });
  await until(async ()=> (await pendingN(T2)) === 0, 60000, 250);
  const again = await stored(T2, big.id), servedAgain = await G.evaluate((name)=> window.__nearbyServed.filter(s=> s[0] === name && s[1] === 0 && s[2] === 262144).length, an(big));
  ok(again && again.sha === gs.big.sha && keptPieces >= 3 && servedAgain === 0, 'it carries on by itself a few seconds later, from the piece it had (' + keptPieces + ' kept; the big one\'s first piece wasn\'t asked for again: ' + servedAgain + '), and the recording is whole (' + !!again + ')');
  ok(await T2.evaluate((id)=> window.__nearby2.missing(id) === null && window.__nearby2.away().length === 0, big.id), 'and nothing says it is waiting any more');

  // A taker's page loaded again part-way: it carries on at its start.
  await forget(T3);
  await G.evaluate(()=>{ window.__nearby.slowAll(40); });
  await openLink(T3, TOKEN); await pressImport(T3); await received(T3);
  await until(()=> T3.evaluate(()=> window.__nearby.pieces().then(n=> n >= 3 ? n : 0)), 30000, 100);
  await T3.reload({waitUntil: 'domcontentloaded'}); await sleep(1500); await settle(T3);
  await G.evaluate(()=>{ window.__nearby.slowAll(0); });
  await until(async ()=> (await pendingN(T3)) === 0, 90000, 250);
  const after = await stored(T3, big.id);
  if(!after) console.log('     T3: ' + (await log(T3)).split('\n').slice(-14).join('\n     '));
  ok(after && after.sha === gs.big.sha && (await stored(T3, small.id)).sha === gs.small.sha, 'a taker\'s page loaded again part-way carries on by itself, and both recordings are whole');

  // ---- A giver that isn't there: the card says so and waits
  await G.evaluate(()=> window.__nearby2.leave()); await sleep(400);
  const T4 = await device(b, 'T4');
  await T4.evaluate(()=>{ window.__peerNet = 'denied'; }); // (as the iPad's, iPhone's or Android app says when the person refused it the local network)
  await openLink(T4, TOKEN);
  const awayCard = await until(()=> text(T4, '#offerCardAway'), 15000, 150);
  ok(/^The device that gives it isn't on this local Wi-Fi with PujaPlayer open just now\.$/.test(awayCard || '') && /This carries on by itself once that device is on the same local Wi-Fi with PujaPlayer open/.test(await modal(T4)), 'with the giver away the card says so, and that it carries on by itself: ' + awayCard);
  ok(/its device isn't there just now/.test(await log(T4)), 'said once in the log');
  // The system has refused 37 Player the local network: the card says where to allow it (2.13.034; the iPad app could reach no Mac without it, shell 2.13.2).
  const denied = await text(T4, '#offerCardDenied');
  ok(/^This iPhone or iPad isn't letting PujaPlayer use the local network\. Turn it on in the Settings app: Privacy & Security → Local Network → 37 Player\.$/.test(denied || ''), 'where the system has refused the local network, the card says where to allow it: ' + denied);
  ok(!(await text(T3, '#offerCardDenied')) && !(await T3.evaluate(()=> document.body.innerText.includes('Local Network'))), 'and nothing of it elsewhere');
  await T4.screenshot({path: 'shots/nearby2-away.png'});
  await sleep(3500);
  ok((await log(T4)).split('\n').filter(l=> /its device isn't there just now/.test(l)).length === 1 && await text(T4, '#offerCardAway'), 'it asks again by itself and says nothing more while nothing changes');
  // The giver playing, with During playback at "Only when not playing": said by name.
  await G.evaluate(()=>{ window.__peerPlaying = true; return window.__nearby2.start(); });
  const playing = await until(async ()=>{ const x = await text(T4, '#offerCardAway'); return /is playing/.test(x || '') ? x : ''; }, 20000, 150);
  ok(/ ·\w{4} is playing, and gives nothing while it plays\.$/.test(playing || ''), 'the giver back but playing: the card says that device is playing, by its name: ' + playing);
  await G.evaluate(()=>{ window.__peerPlaying = false; });
  const cameBy = await until(()=> text(T4, '#offerCardNear'), 20000, 150);
  ok(/^Its recordings come from Hall Mac ·\w{4}, over local Wi-Fi\. Keep both devices on the same Wi-Fi with PujaPlayer open until they have all arrived/.test(cameBy || '') && await T4.evaluate(()=> !!document.querySelector('.modal [data-act="offerUseHere"]') && !!document.querySelector('.modal [data-act="offerFollowBtn"]')), 'once it stops, the card goes on by itself: whose device the recordings come from, Import now, and Follow it (step 3, 2.13.022: nearby3.js): ' + cameBy);
  await T4.screenshot({path: 'shots/nearby2-card.png'});
  await closeModals(T4);
  // A device with no WebRTC (the Linux app's web view; kr37's report 2026-12-25-045242-9bd172): the card says so and what does work, with no Try again (2.13.025).
  await T4.evaluate(()=>{ window.__rtcWas = window.RTCPeerConnection; window.RTCPeerConnection = undefined; });
  await openLink(T4, TOKEN);
  const cant = await until(async ()=>{ const x = await modal(T4); return /WebRTC/.test(x) ? x : ''; }, 10000, 150);
  ok(/This offering comes straight from another device over local Wi-Fi, and PujaPlayer can't make that kind of connection here \(no WebRTC on this device\)\. Its link works in a browser such as Firefox or Chrome, on this device or another\./.test(cant || '') && !/Try again|couldn't be read/.test(cant || ''), 'a device with no WebRTC is told so plainly, and where the link does work, with no Try again: ' + (cant || '').replace(/\n/g, ' / ').slice(0, 260));
  await T4.screenshot({path: 'shots/nearby2-cant.png'});
  await T4.evaluate(()=>{ window.RTCPeerConnection = window.__rtcWas; }); await closeModals(T4);
  // The giver's own link.
  await closeSettings(G); await openLink(G, TOKEN);
  const mine = await until(async ()=>{ const x = await modal(G); return /very device/.test(x) ? x : ''; }, 10000, 150);
  ok(/This offering is given from this very device\. Open its link on another device on the same local Wi-Fi\./.test(mine || ''), 'its own link, opened on the giving device, says so');
  await closeModals(G);

  // ---- The giver's page loaded again: it still gives
  await G.reload({waitUntil: 'domcontentloaded'}); await sleep(1500); await settle(G);
  place = await until(()=> G.evaluate(()=>{ const p = window.__nearby2.place(); return p && p.in ? p : null; }), 15000, 200);
  ok(place && place.room === give.room && /gives 1 offering from this device/.test(await log(G)), 'loaded again, the giver is back in the same room by itself');

  // ---- A recording deleted on the giver's device
  await G.evaluate((id)=> window.__delAsk([id]), small.id); await sleep(400);
  const delNote = await text(G, '#deleteNearNote');
  ok(/^Given from this device over local Wi-Fi: “Evening”\. Whoever takes it is told these recordings are no longer there\. Publish its next edition afterwards/.test(delNote || ''), 'deleting a track the offering lists says so first: ' + delNote);
  await G.screenshot({path: 'shots/nearby2-delete.png'});
  await closeModals(G);
  await G.evaluate((id)=> window.__undo.del([id]), small.id); await sleep(600);
  await settingsShared(G);
  rows = await rowsOf(G);
  ok(/Changed since edition 1\./.test(rows[0].text) && rows[0].acts.includes('offeringPublish*'), 'deleted: the row says it has changed since edition 1, and Publish edition 2 is the main button');
  await openLink(T4, TOKEN); await pressImport(T4); await received(T4);
  await until(async ()=> /no longer has/.test(await toast(T4)), 40000, 150);
  const goneToast = await toast(T4);
  await until(async ()=> !!(await stored(T4, big.id)), 60000, 250);
  const t4 = {big: await stored(T4, big.id), small: await stored(T4, small.id), miss: await T4.evaluate((id)=> window.__nearby2.missing(id), small.id)};
  ok(/^“Evening”: recordings the device that gives it no longer has, so they won't come: 1\.$/.test(goneToast) && t4.big && t4.big.sha === gs.big.sha && !t4.small && t4.miss && t4.miss.m.ended, 'a taker gets the rest and is told which won\'t come: ' + goneToast);
  // Publish edition 2: the document built again from the library as it is.
  await G.evaluate(()=> document.querySelector('#shNearby button[data-act="offeringPublish"]').click()); await sleep(600);
  ok(await until(async ()=> /It has changed since edition 1/.test(await modal(G)), 8000, 150), 'Publish edition 2 asks first, saying it has changed' + ' (' + (await modal(G)).replace(/\s+/g, ' ').slice(0, 120) + ')');
  await clickText(G, '.modal button', '^Publish edition 2$');
  await until(()=> G.evaluate(()=> !!document.getElementById('offerLink')), 15000, 150);
  const give2 = await G.evaluate(()=> window.__nearby2.give()), link2 = await G.evaluate(()=> document.getElementById('offerLink').value);
  ok(give2.list.length === 1 && give2.list[0].edition === 2 && give2.list[0].tracks.length === 1 && give2.list[0].id === doc.id && link2 === link, 'edition 2 is published under the same link, with the one track that is left');
  await closeModals(G);
  const T5 = await device(b, 'T5');
  await openLink(T5, TOKEN);
  await until(()=> text(T5, '#offerCardNear'), 30000, 150);
  ok(/Tracks: 1\./.test(await modal(T5)) && /Edition 2/i.test(await modal(T5)), 'and whoever opens it from now on gets edition 2: ' + (await modal(T5)).replace(/\s+/g, ' ').slice(0, 140));
  await closeModals(T5);

  // ---- All settings' server address changed while something is given: the links already given stay on the server they were made on
  const svWas = await G.evaluate(()=> window.__nearby2.server());
  await G.evaluate(async()=>{ window.__dbg.getRoot().settings.serverUrl = 'http://127.0.0.1:8870/elsewhere.php'; await window.__dbg.saveState(); });
  const svNow = await G.evaluate(()=> window.__nearby2.server());
  ok(svWas.def === URL_SYNC && svWas.nearby === URL_SYNC && svWas.kept === URL_SYNC && svNow.def === 'http://127.0.0.1:8870/elsewhere.php' && svNow.nearby === URL_SYNC && svNow.link === svWas.link && svWas.link.split('#')[1] === TOKEN, 'the rooms are on the server All settings names; another address set there while an offering is given leaves it, and its link, where they were (' + JSON.stringify({was: svWas.nearby, set: svNow.def, still: svNow.nearby}) + ')');
  await G.evaluate(async()=>{ window.__dbg.getRoot().settings.serverUrl = window.__syncUrl; await window.__dbg.saveState(); });

  // ---- Turn off
  await settingsShared(G);
  await G.evaluate(()=> document.querySelector('#shNearby button[data-act="offeringTurnOff"]').click()); await sleep(400);
  await clickText(G, '.modal button', '^Turn off$'); await sleep(800);
  rows = await rowsOf(G);
  const give3 = await G.evaluate(()=> window.__nearby2.give());
  ok(rows[0].state === 'ended' && /Turned off/.test(rows[0].text) && !rows[0].acts.length && give3.list[0].ended && !give3.list[0].tracks && !give3.list[0].files, 'Turn off: the row says turned off, with no buttons, and only that it ended is kept');
  await openLink(T5, TOKEN);
  const ended = await until(async ()=>{ const x = await modal(T5); return /turned off|has ended|was turned off/i.test(x) ? x : ''; }, 30000, 150);
  ok(ended, 'its link now says the offering has ended: ' + (ended || await modal(T5)).replace(/\s+/g, ' ').slice(0, 120));
  const refused = await T5.evaluate((tk, name)=> window.__nearby.ask('n|' + tk + '|audio|' + name), TOKEN, an(big));
  ok(refused && refused.status === 404, 'and its recordings are no longer given (' + JSON.stringify(refused) + ')');
  await G.screenshot({path: 'shots/nearby2-ended.png'});

  // ---- Playlists from different folders (the picker), given from this device
  await closeSettings(G);
  await G.evaluate(async()=>{ const r = window.__dbg.getRoot(); const ev = r.tree.find(n=> n.id === 'pEve'); r.tree.push({id: 'pMor', kind: 'playlist', name: 'Morning', order: 1, items: ev.items.map((it, i)=> ({id: 'mo' + i, kind: 'track', refId: it.refId, order: i}))}); await window.__dbg.saveState(); });
  await G.evaluate(()=>{ window.__dbg.setMode('editing'); window.__edLib.setEditing('pEve'); }); await sleep(300);
  await G.evaluate(()=> window.__exp.dialog()); await sleep(300);
  await G.evaluate(()=>{ const sel = document.getElementById('exportWhat'); sel.selectedIndex = [...sel.options].findIndex(o=> /^Playlist: Evening · /.test(o.textContent.trim())); sel.dispatchEvent(new Event('change')); const r = document.querySelector('input[name="exportFmt"][value="offering"]'); r.checked = true; r.dispatchEvent(new Event('change')); }); await sleep(150);
  await G.evaluate(()=> document.getElementById('exportPick').click());
  await until(()=> G.evaluate(()=> !!document.getElementById('offerPickGo')), 5000, 100);
  await G.evaluate(()=>{ const r = [...document.querySelectorAll('#offerPickList .ch-row')].find(r=> r.querySelector('.ch-name').textContent.trim() === 'Morning'); r.querySelector('.ch-box').click(); }); await sleep(100);
  await G.evaluate(()=>{ const n = document.getElementById('offerPickName'); n.value = 'Both'; n.dispatchEvent(new Event('input')); }); await sleep(100);
  await G.evaluate(()=> document.getElementById('offerPickGo').click());
  await until(()=> G.evaluate(()=> !!document.getElementById('exportGo')), 5000, 100);
  await G.evaluate(()=> document.getElementById('exportGo').click());
  await until(()=> G.evaluate(()=> !!document.getElementById('offerLink')), 15000, 150);
  const linkP = await G.evaluate(()=> document.getElementById('offerLink').value), TOKENP = linkP.split('#')[1] || '';
  const give4 = await G.evaluate(()=> window.__nearby2.give()), picked = give4.list.find(o=> !o.ended) || {};
  ok(/^n\./.test(TOKENP) && TOKENP !== TOKEN && TOKENP.startsWith('n.' + give4.room + '-' + picked.id) && picked.name === 'Both' && picked.covers && picked.covers.playlists === 2, 'playlists picked from different folders, with "This device" chosen in Export: made here too, under the same room (' + JSON.stringify({name: picked.name, covers: picked.covers}) + ')');
  await closeModals(G); await closeModals(T5); await sleep(300);
  await openLink(T5, TOKENP);
  ok(await until(async ()=> /Both/.test(await modal(T5)) && /Playlists: 2\./.test(await modal(T5)), 30000, 150), 'and a taker\'s card reads it: ' + (await modal(T5)).replace(/\s+/g, ' ').slice(0, 120));
  await closeModals(T5);
  await G.evaluate(()=> window.__nearby2.leave()); // (so no room is left on the test server)

  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})().catch(e=>{ console.log('FAIL the test stopped: ' + (e && e.stack || e)); process.exit(1); });
