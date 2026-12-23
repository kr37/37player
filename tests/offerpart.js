// An offering's row in Settings → Shared library → Offerings (2.12.034),
// against the real sync.php.
// On a phone: the buttons under the words, which have the row's width (side
// by side the table gave the words a third of it, a word or two a line:
// kr37's Pixel, 23 Dec 2026).
// On a device with Only what I choose: a folder offered from a device that
// has all of it. With one of its two playlists here the row said "Changed
// since edition 1." and offered Publish, which would have published an
// edition without the other; with none of it here, "Not in this library any
// more", which it couldn't know. Now it says not all of it is on this
// device, Publish isn't offered, and the door from Export says the same
// and publishes nothing. A device with everything is as before.
//   node offerpart.js <join code>   (needs serve.sh: the app on 8861, sync.php on 8870)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), os = require('os'), {execFileSync} = require('child_process');
const APP = 'http://localhost:8861/37-player.html', CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modal = p=> p.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') ? (document.querySelector('.modal')?.innerText || '') : '').catch(()=> '');
const waitFor = async (p, fn, ms, arg)=>{ for(let k=0; k<ms/200; k++){ try{ if(await p.evaluate(fn, arg)) return true; }catch(err){} await sleep(200); } return false; };
const waitModal = async (p, re, ms)=>{ for(let k=0; k<(ms||8000)/200; k++){ const m = await modal(p); if(re.test(m)) return m; await sleep(200); } return await modal(p); };
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer, pend: Object.keys((window.__dbg3.pending()||{audio:{}}).audio).length})); if((s.st==='idle'||s.st==='error') && !s.tr && !s.pend) return; await sleep(250); } };
const settle = async p=>{ for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p37-offerpart-'));
const tone = (f, d)=>{ const out = path.join(tmp, f + '-' + d + '.mp3'); execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=' + f + ':d=' + d, '-c:a', 'libmp3lame', '-b:a', '64k', out]); return fs.readFileSync(out).toString('base64'); };
const TONE = tone(300, 8), OTHER = tone(500, 6), THIRD = tone(700, 4);
async function device(b, name){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  await p.evaluateOnNewDocument(()=>{ window.__nextReadyMs = 300; window.__playableCheckMs = 600000; window.__noAutoConverter = true; window.__noHeadsUp = true; window.__p37OfferingBase = 'http://localhost:8861/offering'; });
  p.on('pageerror', e=>{ console.log(name, 'PAGE ERROR:', e.message); fails++; });
  p.on('dialog', d=>{ console.log(name, 'ALERT:', d.message()); d.dismiss(); });
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800); await settle(p);
  return p;
}
const put = (p, id, b64)=> p.evaluate(async(id, b64)=> window.__dbg3.put('audio', {id, blob: new File([Uint8Array.from(atob(b64), c=> c.charCodeAt(0))], id + '.mp3', {type: 'audio/mpeg'})}), id, b64);
const lib = name=> name.split(' ')[0].toLowerCase();
// Settings → Shared library → Offerings, read again from the server.
const offerings = async p=>{
  await p.evaluate(()=>{ window.__dbg.setMode('editing'); if(!document.getElementById('settingsPage')) document.getElementById('btnSettings').click(); }); await sleep(400);
  await p.evaluate(()=> [...document.querySelectorAll('#settingsNav .settings-nav-item')].find(e=> e.textContent.trim() === 'Shared library').click()); await sleep(400);
  await p.evaluate(()=> window.__offer.readAgain()); await sleep(600);
  await waitFor(p, ()=> !!document.querySelector('#shOfferings [data-offering]'), 10000); await sleep(300);
};
const row = p=> p.evaluate(()=>{ const tr = document.querySelector('#shOfferings tr[data-offering]'); return tr ? {id: tr.dataset.offering, text: tr.innerText.replace(/\s+/g, ' '), acts: [...tr.querySelectorAll('button[data-act]')].map(b=> b.dataset.act).join(','), lines: [...tr.querySelectorAll('div[data-act]')].map(d=> d.dataset.act).join(',')} : null; });
// Where the row's two cells are: the words' and the buttons'.
const boxes = p=> p.evaluate(()=>{ const tr = document.querySelector('#shOfferings tr[data-offering]'), el = document.getElementById('shOfferings'); if(!tr) return null; const a = tr.cells[0].getBoundingClientRect(), b = tr.cells[1].getBoundingClientRect(), all = el.getBoundingClientRect();
  const words = tr.cells[0].querySelector('.settings-note'), lh = parseFloat(getComputedStyle(words).lineHeight) || 20;
  return {a: [Math.round(a.left), Math.round(a.top), Math.round(a.width), Math.round(a.height)], b: [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)], all: Math.round(all.width), lines: Math.round(words.getBoundingClientRect().height / lh), under: b.top >= a.bottom - 1, beside: b.left >= a.right - 1, over: document.documentElement.scrollWidth > innerWidth + 1}; });
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', ...(process.env.CHROME_ARGS || '').split(' ').filter(Boolean)], protocolTimeout: 120000});
  const LIB = lib(CODE), DATA = path.join(__dirname, 'syncdata', LIB);
  try{
    // ================= The giver: everything, on the droplet =================
    const S = await device(b, 'S');
    await S.evaluate(async()=>{
      const R = window.__dbg.getRoot(), now = Date.now();
      R.library = [{id: 'm0', name: 'Main tone', album: 'Alb', artist: 'Art', filename: 'm0.mp3', duration: 8, peaks: new Array(100).fill(0.4), addedAt: now},
                   {id: 'm1', name: 'Other tone', album: 'Alb', artist: 'Art', filename: 'm1.mp3', duration: 6, peaks: new Array(100).fill(0.5), addedAt: now},
                   {id: 'm2', name: 'Kept apart', album: 'Alb', artist: 'Art', filename: 'm2.mp3', duration: 4, peaks: new Array(100).fill(0.3), addedAt: now}];
      R.tree = [{id: 'fR', kind: 'folder', name: 'Retreats', order: 0, children: [
                  {id: 'plA', kind: 'playlist', name: 'Morning', order: 0, items: [{id: 'a1', kind: 'track', refId: 'm0', order: 1}]},
                  {id: 'plB', kind: 'playlist', name: 'Evening', order: 1, items: [{id: 'b1', kind: 'track', refId: 'm1', order: 1}]}]},
                {id: 'plC', kind: 'playlist', name: 'Home', order: 1, items: [{id: 'c1', kind: 'track', refId: 'm2', order: 1}]}];
      delete R.settings.starterPlaylistId;
      await window.__dbg.saveState();
    });
    await put(S, 'm0', TONE); await put(S, 'm1', OTHER); await put(S, 'm2', THIRD);
    await S.evaluate((c,u)=> window.__dbg3.join(u, c, 'Office Mac'), CODE, URL_SYNC); await waitIdle(S);
    ok(await waitFor(S, ()=> window.__dbg3.status().version >= 1 && window.__dbg3.status().state === 'idle', 30000), 'the giver shares its library on the droplet');
    await waitIdle(S); await sleep(1500); await waitIdle(S);
    await S.evaluate(()=> localStorage.setItem(window.__offer.saidKey, '1'));
    S.evaluate(()=> window.__offer.make({type: 'folder', id: 'fR'})).catch(()=>{});
    let m = await waitModal(S, /The offering is ready/, 30000);
    ok(/The offering is ready/.test(m), 'the folder "Retreats", two playlists, is offered');
    await clickText(S, '.modal button', '^Close$'); await sleep(400);
    await offerings(S);
    let r = await row(S);
    const OID = r ? r.id : '', file = path.join(DATA, 'offerings', OID + '.json');
    const kept = ()=> fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : null;
    ok(r && /Retreats/.test(r.text) && /Playlists: 2/.test(r.text) && r.acts === 'offeringPublish,offeringWhatBtn,offeringCopyLink,offeringCopyMessage,offeringTurnOff' && !r.lines, 'on the device with everything its row is as before, with Publish and no line under it: ' + JSON.stringify(r));

    // ================= The row on a phone =================
    let x = await boxes(S);
    ok(x && x.beside && !x.under, 'on a computer the buttons are beside the words: ' + JSON.stringify(x));
    await S.setViewport({width: 411, height: 820}); await sleep(500);
    x = await boxes(S);
    await S.evaluate(()=> document.querySelector('#shOfferings tr[data-offering]').scrollIntoView({block: 'center'})); await sleep(200);
    await S.screenshot({path: 'shots/offerpart-phone.png'});
    ok(x && x.under && !x.beside, 'on a phone the buttons are under the words: ' + JSON.stringify(x));
    ok(x && x.a[2] >= x.all - 2 && x.b[0] <= x.a[0] + 2, 'the words have the row\'s whole width (' + (x && x.a[2]) + ' of ' + (x && x.all) + ' px), and the buttons start where they do');
    ok(x && x.lines <= 3, 'so its line of facts takes ' + (x && x.lines) + ' lines, not one for every word or two');
    ok(x && !x.over, 'and nothing makes the page wider than the phone');
    await S.setViewport({width: 1300, height: 900}); await sleep(400);
    x = await boxes(S);
    ok(x && x.beside, 'back at a computer\'s width, beside them again');

    // ================= A device with Only what I choose =================
    const B = await device(b, 'B');
    await B.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
    B.evaluate((c,u)=> window.__dbg3.join(u, c, 'Phone', {partial: true}), CODE, URL_SYNC).catch(()=>{});
    ok(await waitFor(B, ()=> !!document.querySelector('#reviewPage.choose-page .ch-row[data-node]'), 20000), 'a second device joins with Only what I choose: What\'s on this device opens');
    await B.evaluate(()=>{ const t = document.querySelector('.ch-twist[data-twist="fR"]'); if(t && t.getAttribute('aria-expanded') !== 'true') t.click(); }); await sleep(300);
    await B.evaluate(()=> document.querySelector('.ch-row[data-node="plA"] .ch-box').click()); await sleep(200);
    await B.evaluate(()=> document.getElementById('chGo').click()); await sleep(2500); await waitIdle(B);
    const has = p=> p.evaluate(()=>{ const out = []; (function w(a){ (a || []).forEach(n=>{ out.push(n.id); w(n.children); }); })(window.__dbg.getRoot().tree); return out.sort().join(','); });
    ok(await has(B) === 'fR,plA', 'it takes one of the folder\'s two playlists: ' + await has(B));
    await offerings(B);
    r = await row(B);
    await B.screenshot({path: 'shots/offerpart-part.png'});
    ok(r && /Not all of it is on this device: an edition published from here would leave the rest out\./.test(r.text) && r.lines === 'offeringPartLine', 'its row says not all of it is on this device: ' + JSON.stringify(r && r.text));
    ok(r && !/Changed since edition/.test(r.text) && !/Not in this library any more/.test(r.text), 'not that it changed, nor that it left the library');
    ok(r && r.acts === 'offeringWhatBtn,offeringCopyLink,offeringCopyMessage,offeringTurnOff', 'Publish isn\'t offered; the rest is: ' + (r && r.acts));
    // The door from Export (a folder that has an open offering: "publish its next edition")
    B.evaluate((id)=> window.__offer.publish(id), OID).catch(()=>{});
    m = await waitModal(B, /Not all of/, 15000);
    ok(/Not all of “Retreats” is on this device, and an edition published from here would leave the rest out\. The offering stays at edition 1\./.test(m), 'asked to publish its next edition all the same, it says why not: ' + m.replace(/\n+/g, ' | ').slice(0, 200));
    await clickText(B, '.modal button', '^(OK|Close)$'); await sleep(500);
    let k = kept();
    ok(k && k.edition === 1 && k.covers.playlists === 2 && k.tracks.length === 2, 'and nothing was published: sync.php still has edition 1 with both playlists');
    // None of it here
    await B.evaluate(()=> window.__choose.open()); // (it closes Settings)
    await waitFor(B, ()=> !!document.querySelector('#reviewPage.choose-page .ch-row[data-node]'), 20000);
    await B.evaluate(()=>{ const t = document.querySelector('.ch-twist[data-twist="fR"]'); if(t && t.getAttribute('aria-expanded') !== 'true') t.click(); }); await sleep(300);
    await B.evaluate(()=> document.querySelector('.ch-row[data-node="plA"] .ch-box').click()); await sleep(200);
    await B.evaluate(()=> document.querySelector('.ch-row[data-node="plC"] .ch-box').click()); await sleep(200);
    await B.evaluate(()=> document.getElementById('chGo').click()); await sleep(2500); await waitIdle(B);
    ok(!/fR|plA/.test(await has(B)) && /plC/.test(await has(B)), 'the device then holds none of the folder, and another playlist: ' + await has(B));
    await offerings(B);
    r = await row(B);
    ok(r && /Not all of it is on this device/.test(r.text) && !/Not in this library any more/.test(r.text) && !/offeringPublish/.test(r.acts), 'with none of it here the row says the same, not "Not in this library any more": ' + JSON.stringify(r && r.text));
    ok(await S.evaluate(()=>{ const out = []; (function w(a){ (a || []).forEach(n=>{ out.push(n.id); w(n.children); }); })(window.__dbg.getRoot().tree); return out.sort().join(','); }) === 'fR,plA,plB,plC', 'the shared library keeps all of it');

    // ================= The device with everything, as before =================
    await S.evaluate(async()=>{ const R = window.__dbg.getRoot(); const f = R.tree.find(n=> n.id === 'fR'); f.children = f.children.filter(n=> n.id !== 'plB'); await window.__dbg.saveState(); });
    await sleep(600);
    await offerings(S);
    r = await row(S);
    ok(r && /Changed since edition 1\./.test(r.text) && /offeringPublish/.test(r.acts) && r.lines === 'offeringChangedLine', 'a playlist taken out of the folder there: "Changed since edition 1." with Publish, as before: ' + JSON.stringify(r && [r.lines, r.acts]));
    await S.evaluate(async()=>{ const R = window.__dbg.getRoot(); R.tree = R.tree.filter(n=> n.id !== 'fR'); await window.__dbg.saveState(); });
    await sleep(600);
    await offerings(S);
    r = await row(S);
    ok(r && /Not in this library any more, so no new edition can be published\./.test(r.text) && !/offeringPublish/.test(r.acts) && r.lines === 'offeringGoneLine', 'and the folder deleted there: "Not in this library any more", as before: ' + JSON.stringify(r && [r.lines, r.acts]));
  }catch(err){ console.log('ERROR', err && err.stack || err); fails++; }
  await b.close();
  try{ fs.rmSync(tmp, {recursive: true, force: true}); }catch(err){}
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
