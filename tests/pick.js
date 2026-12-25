// The picker (2.12.017; TODO.md #15, step 5; desktop/PLAN-sharing.md):
// an offering of playlists from different folders, chosen on a tree with
// tick boxes in What's on this device's look, against the real sync.php
// (a droplet library: the offering code is the same for Drive's).
// Export → A link → "Playlists from different folders…": the tree, opened
// at what was chosen; a folder ticks all inside it, a playlist alone ticks
// its folder partly; the name suggested (the folder it's all in) and kept
// once typed; one thing picked goes by its own name and is an ordinary
// offering of it. Made: one folder by the offering's name holding what was
// picked, in the library's order; covers.picked; a taker imports it as a
// folder into Received. Settings → Offerings → "What it holds…": the same
// tree with its picks ticked, the button waiting for a change; changed, it
// publishes the next edition of the new picks under the same link, the
// picks' folder keeping its ID, and a follower gets it. A picked playlist
// changed in the library marks the offering changed.
//   node pick.js <join code> <join code>   (needs serve.sh: the app on 8861, sync.php on 8870)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), os = require('os'), {execFileSync} = require('child_process');
const APP = 'http://localhost:8861/37-player.html', CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modal = p=> p.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') ? (document.querySelector('.modal')?.innerText || '') : '').catch(()=> '');
const waitFor = async (p, fn, ms, arg)=>{ for(let k=0; k<ms/200; k++){ try{ if(await p.evaluate(fn, arg)) return true; }catch(err){} await sleep(200); } return false; };
const waitModal = async (p, re, ms)=>{ for(let k=0; k<(ms||8000)/200; k++){ const m = await modal(p); if(re.test(m)) return m; await sleep(200); } return await modal(p); };
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer, pend: Object.keys((window.__dbg3.pending()||{audio:{}}).audio).length})); if((s.st==='idle'||s.st==='error') && !s.tr && !s.pend) return s; await sleep(250); } return 'timeout'; };
const settle = async p=>{ for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); } await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p37-pick-'));
const tone = (f, d)=>{ const out = path.join(tmp, f + '-' + d + '.mp3'); execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=' + f + ':d=' + d, '-c:a', 'libmp3lame', '-b:a', '64k', out]); return fs.readFileSync(out).toString('base64'); };
async function device(b, name){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  await p.evaluateOnNewDocument(()=>{ window.__nextReadyMs = 300; window.__playableCheckMs = 600000; window.__noAutoConverter = true; window.__noHeadsUp = true; window.__followLookStartMs = 700; window.__p37OfferingBase = 'http://localhost:8861/offering'; try{ localStorage.setItem('37player.playingAutoHide', '0'); }catch(e){} });
  p.on('pageerror', e=>{ console.log(name, 'PAGE ERROR:', e.message); fails++; });
  p.on('dialog', d=>{ console.log(name, 'ALERT:', d.message()); d.dismiss(); });
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800); await settle(p);
  return p;
}
async function reloading(p, act){
  const nav = p.waitForNavigation({waitUntil: 'networkidle0', timeout: 30000});
  await act();
  await nav; await sleep(900);
  for(let i = 0; i < 60; i++){ if(await p.evaluate(()=> !!(window.__dbg && window.__follow && document.getElementById('btnSettings'))).catch(()=> false)) break; await sleep(250); }
  await sleep(500);
}
const put = (p, id, b64)=> p.evaluate(async(id, b64)=> window.__dbg3.put('audio', {id, blob: new File([Uint8Array.from(atob(b64), c=> c.charCodeAt(0))], id + '.mp3', {type: 'audio/mpeg'})}), id, b64);
const lib = name=> name.split(' ')[0].toLowerCase();
const treeOf = p=> p.evaluate(()=>{ const out = []; (function w(a, d){ (a||[]).slice().sort((x, y)=> x.order - y.order).forEach(n=>{ out.push('  '.repeat(d) + n.kind[0] + ':' + n.name + (n.items ? '[' + n.items.length + ']' : '')); if(n.children) w(n.children, d + 1); }); })(window.__dbg.getRoot().tree, 0); return out.join('\n'); });
const noPending = (p, ms)=> waitFor(p, ()=>{ const x = window.__offerTake.pending(); return x && !Object.keys(x.audio).length && !Object.keys(x.art).length && !window.__offerTake.downloading(); }, ms || 40000);
// The picker's rows: name, its box's state, and whether its folder is open.
const rows = p=> p.evaluate(()=> [...document.querySelectorAll('#offerPickList .ch-row')].map(r=>{ const b = r.querySelector('.ch-box'); const tw = r.querySelector('.ch-twist'); return (tw ? (tw.getAttribute('aria-expanded') === 'true' ? 'v ' : '> ') : '  ') + r.querySelector('.ch-name').textContent.trim() + ':' + (b.classList.contains('all') ? 'all' : b.classList.contains('some') ? 'some' : 'none'); }).join(' | '));
const pickState = p=> p.evaluate(()=> ({name: document.getElementById('offerPickName').value, nameOff: document.getElementById('offerPickName').disabled, total: document.getElementById('offerPickTotal').textContent, go: document.getElementById('offerPickGo').textContent, goOff: document.getElementById('offerPickGo').disabled}));
const tickRow = (p, name)=> p.evaluate((name)=>{ const r = [...document.querySelectorAll('#offerPickList .ch-row')].find(r=> r.querySelector('.ch-name').textContent.trim() === name); r.querySelector('.ch-box').click(); }, name);
const openRow = (p, name)=> p.evaluate((name)=>{ const r = [...document.querySelectorAll('#offerPickList .ch-row')].find(r=> r.querySelector('.ch-name').textContent.trim() === name); r.querySelector('.ch-twist').click(); }, name);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', ...(process.env.CHROME_ARGS || '').split(' ').filter(Boolean)], protocolTimeout: 120000});
  const LIB = lib(CODE), DATA = path.join(__dirname, 'syncdata', LIB);
  try{
    const S = await device(b, 'S');
    const T = [tone(300, 6), tone(400, 5), tone(500, 4), tone(600, 3)];
    // Morning/ (Chant, Breath), Evening/ (Vespers, Late/ (Night), Compline), Loose
    await S.evaluate(async()=>{
      const R = window.__dbg.getRoot(), now = Date.now(), tr = (id, name)=> ({id, name, album: 'Alb', artist: 'Art', filename: id + '.mp3', duration: 5, fileSize: 25000, peaks: new Array(100).fill(0.4), addedAt: now});
      R.library = [tr('k0', 'Zero'), tr('k1', 'One'), tr('k2', 'Two'), tr('k3', 'Three')];
      const pl = (id, name, refs, order)=> ({id, kind: 'playlist', name, order, items: refs.map((r, i)=> ({id: id + i, kind: 'track', refId: r, order: i + 1}))});
      R.tree = [{id: 'fM', kind: 'folder', name: 'Morning', order: 0, children: [pl('pChant', 'Chant', ['k0'], 0), pl('pBreath', 'Breath', ['k1'], 1)]},
                {id: 'fE', kind: 'folder', name: 'Evening', order: 1, children: [pl('pVesp', 'Vespers', ['k2'], 0), {id: 'fL', kind: 'folder', name: 'Late', order: 1, children: [pl('pNight', 'Night', ['k3'], 0)]}, pl('pComp', 'Compline', ['k2'], 2)]},
                pl('pLoose', 'Loose', ['k0', 'k3'], 2)];
      delete R.settings.starterPlaylistId;
      await window.__dbg.saveState();
    });
    for(let i = 0; i < 4; i++) await put(S, 'k' + i, T[i]);
    await S.evaluate((c,u)=> window.__dbg3.join(u, c, 'Office Mac'), CODE, URL_SYNC); await waitIdle(S);
    ok(await waitFor(S, ()=> window.__dbg3.status().version >= 1 && window.__dbg3.status().state === 'idle', 30000), 'the giver shares its library on the droplet');
    await S.evaluate(()=> window.__dbg3.sync()); await waitIdle(S);
    await S.evaluate(()=> localStorage.setItem(window.__offer.saidKey, '1'));

    // ---- Export's way in
    await S.evaluate(()=>{ window.__dbg.setMode('editing'); window.__dbg.editPl('pChant'); }); await sleep(400);
    await S.evaluate(()=> window.__exp.dialog()); await sleep(400);
    await S.evaluate(()=>{ const sel = document.getElementById('exportWhat'); const i = [...sel.options].findIndex(o=> /Chant/.test(o.textContent)); sel.selectedIndex = i; sel.dispatchEvent(new Event('change')); });
    await S.evaluate(()=> document.querySelector('input[name="exportFmt"][value="offering"]').click()); await sleep(200);
    await S.evaluate(()=> document.querySelector('input[name="offerLasts"][value="month"]').click());
    const pickBtn = await S.evaluate(()=>{ const b = document.getElementById('exportPick'); return b && b.offsetParent ? b.textContent : ''; });
    ok(pickBtn === 'Playlists from different folders…', 'Export has "Playlists from different folders…" beside What to export');
    await S.evaluate(()=> document.getElementById('exportPick').click());
    let m = await waitModal(S, /^Playlists from different folders/, 5000);
    ok(/Choose playlists and folders from anywhere in this library\. The name is the file's; a link puts them together in one folder of that name\./.test(m), 'the picker opens, saying what it does');
    let r = await rows(S);
    ok(r === 'v Morning:some |   Chant:all |   Breath:none | > Evening:none |   Loose:none', 'opened at what was chosen in Export (Chant), its folder open and partly ticked: ' + r);
    let ps = await pickState(S);
    ok(ps.name === 'Chant' && ps.nameOff && /^Playlists: 1\. Tracks: 1\./.test(ps.total) && ps.go === 'Next' && !ps.goOff, 'one thing picked: its own name, not to be changed; the totals; Next: ' + JSON.stringify(ps));
    await S.screenshot({path: 'shots/pick-one.png'});
    // a whole folder, opened, with a folder inside it
    await openRow(S, 'Evening'); await sleep(100);
    await tickRow(S, 'Vespers'); await sleep(100);
    ps = await pickState(S);
    ok(ps.name === '' && !ps.nameOff && ps.goOff, 'two things from different folders: no name suggested, and Next waits for one: ' + JSON.stringify(ps));
    await openRow(S, 'Late'); await sleep(100);
    await tickRow(S, 'Night'); await sleep(100);
    r = await rows(S);
    ok(r === 'v Morning:some |   Chant:all |   Breath:none | v Evening:some |   Vespers:all | v Late:all |   Night:all |   Compline:none |   Loose:none', 'all inside a folder ticked: it is ticked whole; the folder around it partly: ' + r);
    await tickRow(S, 'Chant'); await sleep(100);
    ps = await pickState(S);
    ok(ps.name === 'Evening' && !ps.nameOff && !ps.goOff, 'what\'s ticked all in one folder (Vespers and Late in Evening): that folder\'s name suggested: ' + JSON.stringify(ps));
    await tickRow(S, 'Compline'); await sleep(100);
    ps = await pickState(S);
    ok(ps.name === 'Evening' && ps.nameOff && /^Playlists: 3\. Tracks: 2\. 49 KB\.$/.test(ps.total), 'the whole of Evening: one thing, by its own name, not to be changed; a track two playlists use counted once: ' + JSON.stringify(ps));
    await tickRow(S, 'Chant'); await tickRow(S, 'Loose'); await sleep(100);
    await S.evaluate(()=>{ const n = document.getElementById('offerPickName'); n.value = 'Retreat'; n.dispatchEvent(new Event('input')); });
    await tickRow(S, 'Breath'); await sleep(100); await tickRow(S, 'Breath'); await sleep(100);
    ps = await pickState(S);
    ok(ps.name === 'Retreat' && /^Playlists: 5\. Tracks: 3\./.test(ps.total) && !ps.goOff, 'a name typed stays as ticks change; the totals count each track once: ' + JSON.stringify(ps));
    await S.screenshot({path: 'shots/pick-tree.png'});
    await S.evaluate(()=> document.getElementById('offerPickGo').click());
    await waitModal(S, /^Export/, 5000);
    const back = await S.evaluate(()=>{ const v = n=> document.querySelector('input[name="' + n + '"]:checked').value, sel = document.getElementById('exportWhat'); return [sel.options[sel.selectedIndex].textContent.trim(), v('exportFmt'), v('offerLasts'), document.getElementById('exportGo').textContent].join(' / '); });
    ok(back === 'Chosen playlists: Retreat · 3 tracks / offering / month / Make the link', 'back in Export with them chosen, the link and its month as they were: ' + back);
    await S.evaluate(()=> document.getElementById('exportGo').click());
    m = await waitModal(S, /The offering is ready/, 30000);
    ok(/Retreat/.test(m) && /Playlists: 4|A folder/.test(m), 'made: ' + m.replace(/\n+/g, ' | ').slice(0, 140));
    const link = await S.evaluate(()=> document.getElementById('offerLink')?.value || '');
    await clickText(S, '.modal button', '^Close$'); await sleep(400);
    const OID = (/#d\.([0-9a-f-]{36})_/.exec(link) || [])[1] || '';
    const file = path.join(DATA, 'offerings', OID + '.json');
    const d1 = JSON.parse(fs.readFileSync(file));
    const top = d1.tree[0];
    ok(d1.tree.length === 1 && top.kind === 'folder' && top.name === 'Retreat' && top.children.map(n=> n.name).join(',') === 'Chant,Evening,Loose' && top.children[1].children.length === 3, 'its tree: one folder by its name, holding what was picked in the library\'s order (a whole folder as itself): ' + JSON.stringify(top.children.map(n=> n.name)));
    ok(d1.covers.kind === 'folder' && d1.covers.id === top.id && JSON.stringify(d1.covers.picked) === JSON.stringify(['pChant', 'fE', 'pLoose']) && d1.covers.playlists === 5 && d1.tracks.length === 3 && d1.name === 'Retreat', 'its covers: a folder, the picks listed: ' + JSON.stringify(d1.covers));
    ok(d1.expires > Date.now() + 27 * 86400000, 'with the expiry chosen in Export (a month)');

    // ---- a taker imports it as a folder
    const C = await device(b, 'C');
    await C.evaluate((tk)=> window.__offerTake.open(tk), link.split('#')[1]);
    await waitModal(C, /Import now/, 15000);
    await C.evaluate(()=> document.querySelector('.modal [data-act="offerUseHere"]').click());
    await waitFor(C, ()=> window.__dbg.getRoot().tree.some(n=> n.name === 'Received'), 15000);
    await noPending(C);
    let tr = await treeOf(C);
    ok(/f:Received\n  f:Retreat\n    p:Chant\[1\]\n    f:Evening\n      p:Vespers\[1\]\n      f:Late\n        p:Night\[1\]\n      p:Compline\[1\]\n    p:Loose\[2\]/.test(tr), 'Import now: a folder "Retreat" in Received with the picks inside:\n' + tr);

    // ---- a follower
    const F = await device(b, 'F');
    await F.evaluate((tk)=> window.__offerTake.open(tk), link.split('#')[1]);
    await waitModal(F, /Follow it/, 15000);
    await reloading(F, ()=> F.evaluate(()=> document.querySelector('#offerCardBody [data-act="offerFollowBtn"]').click()));
    await waitFor(F, ()=> window.__follow.info() && window.__follow.info().edition === 1, 20000);
    await noPending(F);
    const fTop1 = await F.evaluate(()=> window.__dbg.getRoot().tree.map(n=> n.id + ':' + n.name).join(','));
    ok(fTop1 === top.id + ':Retreat', 'followed: its library holds the folder, by its ID: ' + fTop1);

    // ---- Settings → Offerings → What it holds…
    await S.evaluate(()=>{ window.__dbg.setMode('editing'); if(!document.getElementById('settingsPage')) document.getElementById('btnSettings').click(); }); await sleep(400);
    await S.evaluate(()=> [...document.querySelectorAll('#settingsNav .settings-nav-item')].find(e=> e.textContent.trim() === 'Shared library').click()); await sleep(500);
    await waitFor(S, ()=> !!document.querySelector('#shOfferings [data-offering]'), 10000);
    const acts = await S.evaluate(()=> [...document.querySelectorAll('#shOfferings [data-offering] button[data-act]')].map(b=> b.textContent).join('|'));
    ok(acts === 'Publish edition 2|What it holds…|Copy link|Link with instructions|Turn off', 'its row: Publish edition 2, What it holds…, Copy link, Link with instructions, Turn off: ' + acts);
    await S.evaluate(()=> document.querySelector('#shOfferings [data-offering] button[data-act="offeringWhatBtn"]').click());
    m = await waitModal(S, /^Retreat/, 5000);
    r = await rows(S); ps = await pickState(S);
    ok(r === 'v Morning:some |   Chant:all |   Breath:none | > Evening:all |   Loose:all' && ps.name === 'Retreat' && ps.go === 'Publish edition 2' && ps.goOff, 'What it holds…: the same tree, titled by its name, its picks ticked and their folders open, and Publish edition 2 waiting for a change: ' + r + ' ' + JSON.stringify(ps));
    await tickRow(S, 'Loose'); await sleep(100); await tickRow(S, 'Breath'); await sleep(100);
    ps = await pickState(S);
    ok(!ps.goOff, 'changed: Publish edition 2 can be pressed');
    await S.evaluate(()=> document.getElementById('offerPickGo').click());
    m = await waitModal(S, /Publish edition 2 of/, 10000);
    ok(/Publish edition 2 of/.test(m), 'it leads to the edition\'s question (its expiry)');
    await S.evaluate(()=> document.getElementById('askGo').click());
    m = await waitModal(S, /Edition 2 is published/, 30000);
    await clickText(S, '.modal button', '^Close$'); await sleep(400);
    const d2 = JSON.parse(fs.readFileSync(file));
    ok(d2.edition === 2 && d2.tree[0].id === top.id && JSON.stringify(d2.covers.picked) === JSON.stringify(['fM', 'fE']) && d2.tree[0].children.map(n=> n.name).join(',') === 'Morning,Evening', 'edition 2 holds the new picks (Morning whole now, Loose gone), its folder keeping its ID: ' + JSON.stringify(d2.covers.picked));
    let how = await F.evaluate(()=> window.__follow.look('asked'));
    await waitFor(F, ()=> window.__follow.info().edition === 2, 15000);
    tr = await treeOf(F);
    ok(how === 'new' && tr === 'f:Retreat\n  f:Morning\n    p:Chant[1]\n    p:Breath[1]\n  f:Evening\n    p:Vespers[1]\n    f:Late\n      p:Night[1]\n    p:Compline[1]', 'the follower gets edition 2:\n' + tr);

    // ---- changed since: a picked playlist changed in the library
    const ofNow = await S.evaluate(async()=> (await window.__offer.list())[0]);
    ok(await S.evaluate((of)=> window.__offer.changed(of), ofNow) === false, 'nothing changed since edition 2: not marked');
    await S.evaluate(async()=>{ const pl = window.__dbg.getRoot().tree.find(n=> n.id === 'fE').children.find(n=> n.id === 'pVesp'); pl.items.push({id: 'pVespX', kind: 'track', refId: 'k0', order: 9}); await window.__dbg.saveState(); });
    ok(await S.evaluate((of)=> window.__offer.changed(of), ofNow) === true, 'a playlist inside a picked folder changed: marked changed');
    await S.evaluate(async()=>{ const R = window.__dbg.getRoot(); R.tree = R.tree.filter(n=> n.id !== 'fM' && n.id !== 'fE'); await window.__dbg.saveState(); });
    ok(await S.evaluate((of)=> window.__offer.changed(of), ofNow) === null, 'all it picked gone from the library: "no longer in this library" (null)');
  }catch(err){ console.log('FAIL the test stopped: ' + (err && err.stack || err)); fails++; }
  await b.close();
  console.log(fails ? 'FAILURES: ' + fails : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
