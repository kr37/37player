// A whole library read-only on the droplet (2.12.018; TODO.md #15, step 6;
// desktop/PLAN-sharing.md), with 31 Oct's joining fixes, against the real
// sync.php.
// sync.php: a join code that only reads (op=readcode, or `readcode` on the
// command line): every read but the logs, no write (403) but its device's
// own log (2.12.021), X-Read-Only on its answers; a new one stops the
// last; off removes it; kept beside its hash, for the devices with the
// full code to show again (2.12.021).
// The page: Settings → Shared library → More makes one, shows it with
// Copy there and afterwards in Settings, makes a new one or turns it off,
// asking first. A device joining with it: Everything or Only what I choose
// (2.12.021), Receive updates only on and held, no change sent (no state,
// no waveform), its logs sent; from a library with tracks of its own it
// says to make a new library first. With Only what I choose nothing comes
// until it's chosen, what's chosen follows the shared library, and nothing
// it does changes the shared library. The joining fixes: a library that's
// only the starter joins without sending the starter; Receive updates only
// can be chosen in the join's own question, on the choices that take the
// shared library as it is (with Only what I choose too, 2.12.021), and is
// on before the first sync.
//   node readcode.js <join code> <join code>   (needs serve.sh: the app on 8861, sync.php on 8870)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), os = require('os'), {execFileSync} = require('child_process');
const APP = 'http://localhost:8861/37-player.html', CODE = process.argv[2], CODE2 = process.argv[3], URL_SYNC = 'http://127.0.0.1:8870/sync.php';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modal = p=> p.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') ? (document.querySelector('.modal')?.innerText || '') : '').catch(()=> '');
const waitFor = async (p, fn, ms, arg)=>{ for(let k=0; k<ms/200; k++){ try{ if(await p.evaluate(fn, arg)) return true; }catch(err){} await sleep(200); } return false; };
const waitModal = async (p, re, ms)=>{ for(let k=0; k<(ms||8000)/200; k++){ const m = await modal(p); if(re.test(m)) return m; await sleep(200); } return await modal(p); };
const waitIdle = async (p)=>{ for(let k=0;k<400;k++){ const s = await p.evaluate(()=>({st: window.__dbg3.status().state, tr: window.__dbg3.status().transfer, pend: Object.keys((window.__dbg3.pending()||{audio:{}}).audio).length})); if((s.st==='idle'||s.st==='error') && !s.tr && !s.pend) return s; await sleep(250); } return 'timeout'; };
const settle = async p=>{ for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); } await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p37-readcode-'));
const tone = (f, d)=>{ const out = path.join(tmp, f + '-' + d + '.mp3'); execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=' + f + ':d=' + d, '-c:a', 'libmp3lame', '-b:a', '64k', out]); return fs.readFileSync(out).toString('base64'); };
async function device(b, name, opts){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  await p.evaluateOnNewDocument(()=>{ window.__nextReadyMs = 300; window.__playableCheckMs = 600000; window.__noAutoConverter = true; window.__noHeadsUp = true; try{ localStorage.setItem('37player.playingAutoHide', '0'); }catch(e){} });
  p.on('pageerror', e=>{ console.log(name, 'PAGE ERROR:', e.message); fails++; });
  p.on('dialog', d=>{ console.log(name, 'ALERT:', d.message()); d.dismiss(); });
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800); await settle(p);
  return p;
}
const put = (p, id, b64)=> p.evaluate(async(id, b64)=> window.__dbg3.put('audio', {id, blob: new File([Uint8Array.from(atob(b64), c=> c.charCodeAt(0))], id + '.mp3', {type: 'audio/mpeg'})}), id, b64);
const lib = name=> name.split(' ')[0].toLowerCase();
const get = async (url, code, init)=>{ const r = await fetch(url, Object.assign({}, init || {}, {headers: Object.assign({'X-Library': encodeURIComponent(code)}, (init || {}).headers || {})})); return {status: r.status, text: await r.text(), ro: r.headers.get('x-read-only')}; };
const treeOf = p=> p.evaluate(()=>{ const out = []; (function w(a, d){ (a||[]).slice().sort((x, y)=> x.order - y.order).forEach(n=>{ out.push('  '.repeat(d) + n.kind[0] + ':' + n.name + (n.items ? '[' + n.items.length + ']' : '')); if(n.children) w(n.children, d + 1); }); })(window.__dbg.getRoot().tree, 0); return out.join('\n'); });
const openMore = async p=>{ await p.evaluate(()=>{ window.__dbg.setMode('editing'); if(!document.getElementById('settingsPage')) document.getElementById('btnSettings').click(); }); await sleep(400); await p.evaluate(()=> [...document.querySelectorAll('#settingsNav .settings-nav-item')].find(e=> e.textContent.trim() === 'Shared library').click()); await sleep(500); await p.evaluate(()=>{ const d = document.getElementById('shMore'); if(d) d.open = true; }); };
const latest = dir=> +fs.readFileSync(path.join(dir, 'latest'), 'utf8');
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', ...(process.env.CHROME_ARGS || '').split(' ').filter(Boolean)], protocolTimeout: 120000});
  const LIB = lib(CODE), DATA = path.join(__dirname, 'syncdata', LIB), LIB2 = lib(CODE2), DATA2 = path.join(__dirname, 'syncdata', LIB2);
  try{
    // ================= The giver =================
    const S = await device(b, 'S');
    await S.evaluate(async()=>{
      const R = window.__dbg.getRoot(), now = Date.now(), tr = (id, name)=> ({id, name, album: 'Alb', artist: 'Art', filename: id + '.mp3', duration: 5, peaks: new Array(100).fill(0.4), addedAt: now});
      R.library = [tr('r0', 'Zero'), tr('r1', 'One')];
      R.tree = [{id: 'fA', kind: 'folder', name: 'Daily', order: 0, children: [{id: 'pA', kind: 'playlist', name: 'Morning', order: 0, items: [{id: 'i1', kind: 'track', refId: 'r0', order: 1}, {id: 'i2', kind: 'track', refId: 'r1', order: 2}]}]}];
      delete R.settings.starterPlaylistId;
      await window.__dbg.saveState();
    });
    await put(S, 'r0', tone(300, 5)); await put(S, 'r1', tone(500, 4));
    await S.evaluate((c,u)=> window.__dbg3.join(u, c, 'Office Mac'), CODE, URL_SYNC); await waitIdle(S);
    await S.evaluate(()=> window.__dbg3.sync()); await waitIdle(S);
    ok(latest(DATA) >= 1 && fs.readdirSync(path.join(DATA, 'audio')).length === 2, 'the giver shares its library on the droplet');
    await openMore(S);
    await waitFor(S, ()=> !!document.querySelector('#shReadCode [data-act]'), 8000);
    let row = await S.evaluate(()=>{ const el = document.getElementById('shReadCode'); return {text: el.innerText, acts: [...el.querySelectorAll('[data-act]')].map(b=> b.dataset.act).join(',')}; });
    const title = await S.evaluate(()=> { const h = [...document.querySelectorAll('#shMore h3')].find(h=> /only reads/.test(h.textContent)); return h ? h.textContent + ' | ' + h.nextElementSibling.textContent : ''; });
    ok(/^A join code that only reads \| For a device or a person that should have this library without changing it: .* all of it or what is chosen there, and sends no changes\. One code serves any number of devices\./.test(title) && /There isn't one\./.test(row.text) && row.acts === 'readCodeMake', 'Settings → Shared library → More: "A join code that only reads", none yet, Make one: ' + JSON.stringify(row));
    await S.evaluate(()=> document.querySelector('#shReadCode [data-act="readCodeMake"]').click());
    let m = await waitModal(S, /A join code that only reads/, 8000);
    const RCODE = await S.evaluate(()=> document.getElementById('readCodeText')?.value || '');
    ok(/It stays here in Settings, to copy again/.test(m) && new RegExp('^' + LIB + ' [A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$').test(RCODE), 'made: shown with Copy, and said to stay in Settings: ' + RCODE.replace(/ .*/, ' …'));
    await S.screenshot({path: 'shots/readcode-shown.png'});
    await clickText(S, '.modal button', '^Close$'); await sleep(600);
    row = await S.evaluate(()=>{ const el = document.getElementById('shReadCode'); return {text: el.innerText, acts: [...el.querySelectorAll('[data-act]')].map(b=> b.dataset.act).join(',')}; });
    ok(/There is one, made /.test(row.text) && row.acts === 'readCodeMakeNew,readCodeOff', 'then: there is one, with Make a new one and Turn it off: ' + JSON.stringify(row));
    const shown = await S.evaluate(()=> ({code: document.getElementById('shReadCodeText')?.value || '', copy: document.getElementById('shReadCodeCopy')?.textContent || ''}));
    ok(shown.code === RCODE && shown.copy === 'Copy', 'and the code itself stays in Settings, with Copy (2.12.021)');
    await S.evaluate(()=> document.getElementById('shReadCode').scrollIntoView({block: 'center'})); await sleep(200);
    await S.screenshot({path: 'shots/readcode-settings.png'});
    const meta = JSON.parse(fs.readFileSync(path.join(DATA, 'meta.json')));
    ok(meta.readHash && meta.readHash !== meta.hash && meta.readCode === RCODE.split(' ')[1], 'sync.php keeps it beside its hash, for the devices with the full code');

    // ---- sync.php with it
    let r = await get(URL_SYNC + '?op=state', RCODE);
    ok(r.status === 200 && r.ro === '1', 'it reads the library, and the answer says it only reads');
    const tries = [['PUT file', URL_SYNC + '?op=file&kind=audio&name=x.y', {method: 'PUT', body: 'x'}], ['POST state', URL_SYNC + '?op=state&base=1', {method: 'POST', body: '{}'}], ['GET logs', URL_SYNC + '?op=logs', {}], ['GET log', URL_SYNC + '?op=log&name=Office-Mac-000000-background.txt', {}], ['GET readcode', URL_SYNC + '?op=readcode', {}], ['PUT offering', URL_SYNC + '?op=offering&id=0123456789abcdef0123', {method: 'PUT', body: '{}'}], ['POST readcode', URL_SYNC + '?op=readcode', {method: 'POST'}]];
    const got = [];
    for(const [n, u, i] of tries){ const x = await get(u, RCODE, i); got.push(n + ' ' + x.status + (/only reads/.test(x.text) ? '' : ' ' + x.text)); }
    ok(got.every(x=> / 403$/.test(x)), 'nothing that writes, not the other devices\' logs, not the code itself: ' + got.join(', '));
    r = await get(URL_SYNC + '?op=log&name=a-b.txt', RCODE, {method: 'PUT', body: 'a line'});
    ok(r.status === 200 && fs.readFileSync(path.join(DATA, 'logs', 'a-b.txt'), 'utf8') === 'a line', 'its own log it may send (2.12.021): ' + r.status);
    fs.unlinkSync(path.join(DATA, 'logs', 'a-b.txt'));
    r = await get(URL_SYNC + '?op=peaks', RCODE, {method: 'POST', body: JSON.stringify({names: ['x.y']})});
    const r2 = await get(URL_SYNC + '?op=list', RCODE);
    ok(r.status === 200 && r2.status === 200, 'the reads sent as POST (waveforms) and the list are answered');

    // ================= A device joining with it =================
    const R = await device(b, 'R');
    const isStarter = p=> p.evaluate(()=> window.__dbg3.justStarter() && !!window.__dbg.getRoot().settings.starterPlaylistId);
    ok(await isStarter(R), 'the reader starts with only the starter (Archive → Acoustic; its recording isn\'t served to tests)');
    await R.evaluate((c,u)=> window.__dbg3.joinAsk(u, c, 'Friend'), RCODE, URL_SYNC);
    m = await waitModal(R, /Join|Do it now/, 10000);
    const dlg = await R.evaluate(()=>{ const box = document.getElementById('joinReceiveOnly'); return {radios: [...document.querySelectorAll('#askRadios label')].map(l=> l.innerText.replace(/\n+/g, ' | ')), first: document.querySelector('#askRadios input').checked, box: box ? {checked: box.checked, disabled: box.disabled, text: document.getElementById('joinReceiveOnlyRow').innerText} : null}; });
    ok(dlg.radios.length === 2 && /^Everything \|/.test(dlg.radios[0]) && /^Only what I choose \| Downloads only what you choose$/.test(dlg.radios[1]) && dlg.first && dlg.box && dlg.box.checked && dlg.box.disabled && /^Receive updates only\nThis join code only reads: this device will receive the library and send no changes\.$/.test(dlg.box.text), 'its join asks Everything or Only what I choose before anything downloads, and says Receive updates only is on, not to be changed: ' + JSON.stringify(dlg));
    await R.screenshot({path: 'shots/readcode-join.png'});
    const before = latest(DATA);
    await clickText(R, '.modal button', '^Do it now$');
    await waitFor(R, ()=> window.__joinResult && window.__joinResult.ok, 20000);
    await waitIdle(R);
    const cfgR = await R.evaluate(()=> { const c = window.__dbg.getRoot().settings.sharedLibrary; return {readCode: c.readCode, receiveOnly: c.receiveOnly, partial: !!c.partial}; });
    ok(cfgR.readCode && cfgR.receiveOnly && !cfgR.partial, 'joined: Receive updates only, held by the join code, Everything: ' + JSON.stringify(cfgR));
    let tr = await treeOf(R);
    ok(tr === 'f:Daily\n  p:Morning[2]' && await R.evaluate(()=> window.__dbg.getRoot().library.length) === 2, 'the whole library came, and the starter isn\'t there:\n' + tr);
    ok(await waitFor(R, ()=> window.__dbg3.pending && !Object.keys(window.__dbg3.pending().audio).length, 20000), 'its recordings came');
    await R.evaluate(()=> window.__dbg3.sync()); await waitIdle(R);
    await R.evaluate(async()=>{ await window.__logsSend(); });
    const logsDir = path.join(DATA, 'logs'), friendLogs = fs.existsSync(logsDir) ? fs.readdirSync(logsDir).filter(n=> /^Friend-/.test(n)) : [];
    ok(latest(DATA) === before && friendLogs.some(n=> /^Friend-[0-9a-f]{6}-background\.txt$/.test(n)), 'it sent no change (no new version), and its log did go (' + latest(DATA) + ', ' + friendLogs.join(',') + ')');
    const thrown = await R.evaluate(async()=>{ try{ await window.__dbg3.fetchShared({op: 'file', kind: 'peaks', name: 'x.y', replace: '1'}, {method: 'PUT', body: '[]'}); return 'sent'; }catch(err){ return err.message; } });
    ok(/only reads/.test(thrown), 'a write of anything else isn\'t even sent: ' + thrown);
    await openMore(R);
    const rs = await R.evaluate(()=> ({off: document.getElementById('shReceiveOnly').disabled, on: document.getElementById('shReceiveOnly').checked, note: document.getElementById('shReceiveOnly').closest('.settings-row').nextElementSibling.textContent, row: !!document.getElementById('shReadCode')}));
    ok(rs.off && rs.on && /joined with a join code that only reads/.test(rs.note) && !rs.row, 'its Settings: the switch on and held, saying why; no join code to make: ' + JSON.stringify(rs));
    await R.evaluate(()=> document.getElementById('settingsClose')?.click()); await sleep(300);
    // ---- a library with tracks of its own
    const L = await device(b, 'L');
    await L.evaluate(async()=>{ const R = window.__dbg.getRoot(); R.library = [{id: 'own1', name: 'Mine', filename: 'own1.mp3', duration: 3, addedAt: Date.now()}]; R.tree = [{id: 'pO', kind: 'playlist', name: 'Own', order: 0, items: [{id: 'o1', kind: 'track', refId: 'own1', order: 1}]}]; delete R.settings.starterPlaylistId; await window.__dbg.saveState(); });
    const lr = await L.evaluate((c,u)=> window.__dbg3.join(u, c, 'Other'), RCODE, URL_SYNC);
    ok(lr && /This join code only reads, so the shared library comes into a library of its own\. Make a new library first/.test(lr.error || '') && !(await L.evaluate(()=> window.__dbg.getRoot().settings.sharedLibrary)), 'from a library with tracks of its own: it says to make a new library first, and joins nothing: ' + JSON.stringify(lr));

    // ================= Only what I choose, with the same code (2.12.021) =================
    // (kr37, 23 Dec 2026: "I think we ought to offer the choice of partial before it starts downloading.")
    await S.evaluate(async()=>{ const R = window.__dbg.getRoot(); R.library.push({id: 'r2', name: 'Two', album: 'Alb', artist: 'Art', filename: 'r2.mp3', duration: 3, peaks: new Array(100).fill(0.4), addedAt: Date.now()}); R.tree[0].children.push({id: 'pB', kind: 'playlist', name: 'Evening', order: 1, items: [{id: 'i3', kind: 'track', refId: 'r2', order: 1}]}); await window.__dbg.saveState(); });
    await put(S, 'r2', tone(700, 3));
    await S.evaluate(()=> window.__dbg3.sync()); await waitIdle(S);
    const P = await device(b, 'P');
    await P.evaluate((c,u)=> window.__dbg3.joinAsk(u, c, 'Room 2'), RCODE, URL_SYNC);
    await waitModal(P, /Do it now/, 10000);
    await P.evaluate(()=>{ const r = [...document.querySelectorAll('#askRadios input')]; r[1].click(); r[1].dispatchEvent(new Event('change')); });
    const pb = await P.evaluate(()=>{ const box = document.getElementById('joinReceiveOnly'); return box.checked && box.disabled; });
    const beforeP = latest(DATA);
    await clickText(P, '.modal button', '^Do it now$');
    await waitFor(P, ()=> window.__joinResult && window.__joinResult.ok, 20000);
    ok(await waitFor(P, ()=> !!document.querySelector('#reviewPage .ch-row'), 15000), 'joined with Only what I choose: What\'s on this device opens');
    let ps = await P.evaluate(async()=>{ const c = window.__dbg.getRoot().settings.sharedLibrary; return {readCode: !!c.readCode, receiveOnly: !!c.receiveOnly, partial: !!c.partial, lib: window.__dbg.getRoot().library.length, tree: window.__dbg.getRoot().tree.length, stored: (await window.__rejoin.storedAudioIds()).length, pend: Object.keys(window.__dbg3.pending().audio).length}; });
    ok(pb && ps.readCode && ps.receiveOnly && ps.partial && !ps.lib && !ps.tree && !ps.stored && !ps.pend, 'Receive updates only held on with it, and nothing has come or is on its way yet: ' + JSON.stringify(ps));
    await P.screenshot({path: 'shots/readcode-choose.png'});
    const chooseApply = async (p, ids)=>{
      for(const id of ids){ await p.evaluate(id=> document.querySelector('#reviewPage .ch-row[data-node="' + id + '"]').click(), id); await sleep(200); }
      await p.evaluate(()=> document.getElementById('chGo').click());
      await waitFor(p, ()=> !document.getElementById('reviewPage'), 20000); await waitIdle(p);
    };
    await P.evaluate(()=>{ const tw = document.querySelector('#reviewPage .ch-folder [data-twist]'); if(tw && tw.getAttribute('aria-expanded') !== 'true') tw.click(); }); await sleep(300);
    await chooseApply(P, ['pA']);
    tr = await treeOf(P);
    let stored = await P.evaluate(async()=> (await window.__rejoin.storedAudioIds()).sort().join(','));
    ok(tr === 'f:Daily\n  p:Morning[2]' && stored === 'r0,r1' && latest(DATA) === beforeP, 'Morning chosen: it and its two recordings come, Evening doesn\'t, and the shared library has no new version:\n' + tr + ' | ' + stored);
    // the shared library changes: inside what this device holds, and outside it
    await S.evaluate(async()=>{ const R = window.__dbg.getRoot(); R.library.push({id: 'r3', name: 'Three', album: 'Alb', artist: 'Art', filename: 'r3.mp3', duration: 3, peaks: new Array(100).fill(0.4), addedAt: Date.now()}); const d = R.tree[0].children; d[0].name = 'Morning prayers'; d[0].items.push({id: 'i4', kind: 'track', refId: 'r3', order: 3}); d.push({id: 'pC', kind: 'playlist', name: 'Night', order: 2, items: [{id: 'i5', kind: 'track', refId: 'r0', order: 1}]}); await window.__dbg.saveState(); });
    await put(S, 'r3', tone(900, 3));
    await S.evaluate(()=> window.__dbg3.sync()); await waitIdle(S);
    const afterS = latest(DATA);
    await P.evaluate(()=> window.__dbg3.sync()); await waitIdle(P);
    await waitFor(P, async()=> (await window.__rejoin.storedAudioIds()).length === 3, 20000);
    tr = await treeOf(P); stored = await P.evaluate(async()=> (await window.__rejoin.storedAudioIds()).sort().join(','));
    ok(tr === 'f:Daily\n  p:Morning prayers[3]' && stored === 'r0,r1,r3', 'a change inside what it holds comes (the new name, the new track and its recording); a new playlist elsewhere doesn\'t:\n' + tr + ' | ' + stored);
    // a change that got in here all the same (nothing in the page makes one) is put back, not sent
    await P.evaluate(async()=>{ window.__dbg.getRoot().library.find(t=> t.id === 'r0').name = 'Changed here'; await window.__dbg.saveState(); });
    await P.evaluate(()=> window.__dbg3.sync()); await waitIdle(P);
    const back = await P.evaluate(()=> window.__dbg.getRoot().library.find(t=> t.id === 'r0').name);
    ok(back === 'Zero' && latest(DATA) === afterS, 'a change made here all the same is put back by the next round, and not sent: ' + back);
    await P.evaluate(()=> window.__dbg3.sync()); await waitIdle(P);
    ok(latest(DATA) === afterS && !(await P.evaluate(()=> window.__bglog().some(l=> /^.*saved version/.test(l)))), 'and this device saved nothing to the shared library (version ' + latest(DATA) + ')');
    // What's on this device, later: more brought, something taken off
    await P.evaluate(()=> window.__choose.open()); await waitFor(P, ()=> !!document.querySelector('#reviewPage .ch-row'), 15000);
    await P.evaluate(()=>{ const tw = document.querySelector('#reviewPage .ch-folder [data-twist]'); if(tw && tw.getAttribute('aria-expanded') !== 'true') tw.click(); }); await sleep(300);
    await chooseApply(P, ['pB', 'pA']);
    await waitFor(P, async()=> (await window.__rejoin.storedAudioIds()).includes('r2'), 20000);
    tr = await treeOf(P);
    const sharedNow = JSON.parse((await get(URL_SYNC + '?op=state', CODE)).text);
    ok(tr === 'f:Daily\n  p:Evening[1]' && latest(DATA) === afterS && JSON.stringify(sharedNow).includes('Morning prayers'), 'Evening brought and Morning taken off this device: the shared library keeps Morning and has no new version:\n' + tr);
    await openMore(P);
    const pm = await P.evaluate(()=> ({note: document.getElementById('shModeNote').textContent, partial: document.querySelector('input[name="shMode"][value="partial"]').checked, ro: document.getElementById('shReceiveOnly').checked}));
    ok(pm.partial && pm.ro && /kept as the shared library has it, including new tracks in its playlists\. It sends no changes\./.test(pm.note), 'its Settings say so: ' + JSON.stringify(pm));
    await P.evaluate(()=> document.getElementById('settingsClose')?.click()); await sleep(300);

    // ---- a code made before sync.php kept it
    const metaOld = JSON.parse(fs.readFileSync(path.join(DATA, 'meta.json'))); delete metaOld.readCode;
    fs.writeFileSync(path.join(DATA, 'meta.json'), JSON.stringify(metaOld));
    await openMore(S);
    await waitFor(S, ()=> !!document.querySelector('#shReadCode [data-act="readCodeMakeNew"]'), 8000);
    const old = await S.evaluate(()=> ({note: document.getElementById('shReadCodeNotKept')?.textContent || '', code: !!document.getElementById('shReadCodeText')}));
    ok(/made before PujaPlayer kept the code to show again\. Make a new one to see it here\./.test(old.note) && !old.code && (await get(URL_SYNC + '?op=state', RCODE)).status === 200, 'one made before sync.php kept it still works, and Settings says why it can\'t be shown: ' + JSON.stringify(old));
    // ---- a new one, and off
    await openMore(S);
    await waitFor(S, ()=> !!document.querySelector('#shReadCode [data-act="readCodeMakeNew"]'), 8000);
    await S.evaluate(()=> document.querySelector('#shReadCode [data-act="readCodeMakeNew"]').click());
    m = await waitModal(S, /stops working/, 5000);
    ok(/The join code that only reads now stops working\. Devices that joined with it keep what they have, and receive nothing more\./.test(m), 'Make a new one asks first: ' + m.replace(/\n+/g, ' | ').slice(0, 160));
    await clickText(S, '.modal button', '^Make a new one$');
    await waitModal(S, /to copy again/, 8000);
    const RCODE2 = await S.evaluate(()=> document.getElementById('readCodeText')?.value || '');
    await clickText(S, '.modal button', '^Close$'); await sleep(500);
    await waitFor(S, ()=> !!document.getElementById('shReadCodeText'), 8000);
    ok(RCODE2 && RCODE2 !== RCODE && (await get(URL_SYNC + '?op=state', RCODE)).status === 403 && (await get(URL_SYNC + '?op=state', RCODE2)).status === 200 && await S.evaluate(()=> document.getElementById('shReadCodeText').value) === RCODE2, 'a new one works, the last one no longer does, and Settings shows the new one');
    await S.evaluate(()=> document.querySelector('#shReadCode [data-act="readCodeOff"]').click());
    await waitModal(S, /stops working/, 5000);
    await clickText(S, '.modal button', '^Turn it off$'); await sleep(800);
    row = await S.evaluate(()=> document.getElementById('shReadCode').innerText);
    const metaOff = JSON.parse(fs.readFileSync(path.join(DATA, 'meta.json')));
    ok(/There isn't one\./.test(row) && (await get(URL_SYNC + '?op=state', RCODE2)).status === 403 && !metaOff.readHash && !metaOff.readCode, 'turned off: none, it no longer works, and nothing of it is kept');
    await S.evaluate(()=> document.getElementById('settingsClose')?.click()); await sleep(300);
    // ---- the command line
    const env = Object.assign({}, process.env, {SYNC37_DATA_DIR: path.join(__dirname, 'syncdata')});
    const out = execFileSync('php', ['../sync.php', 'readcode', LIB], {cwd: __dirname, env}).toString().trim();
    const cli = (/: (\S+ \S+)$/.exec(out) || [])[1] || '';
    ok(cli.startsWith(LIB + ' ') && (await get(URL_SYNC + '?op=state', cli)).ro === '1', 'php sync.php readcode makes one: ' + out.replace(/ [A-Z2-9-]{19}$/, ' …'));
    execFileSync('php', ['../sync.php', 'readcode', LIB, 'off'], {cwd: __dirname, env});
    ok((await get(URL_SYNC + '?op=state', cli)).status === 403, 'and "off" removes it');

    // ================= The joining fixes =================
    // a library that's only the starter, joining an empty shared library: the starter doesn't go up
    const J = await device(b, 'J');
    ok(await isStarter(J), 'another device with only the starter');
    await J.evaluate((c,u)=> window.__dbg3.join(u, c, 'Starter'), CODE2, URL_SYNC); await waitIdle(J);
    await J.evaluate(()=> window.__dbg3.sync()); await waitIdle(J);
    const doc2 = (await get(URL_SYNC + '?op=state', CODE2)).text;
    const j = await J.evaluate(()=> ({lib: window.__dbg.getRoot().library.length, tree: window.__dbg.getRoot().tree.length, joined: !!window.__dbg.getRoot().settings.sharedLibrary, line: window.__bglog().some(l=> /the starter prayer was removed first/.test(l))}));
    ok(j.joined && !j.lib && !j.tree && j.line && !/Archive|Acoustic/.test(doc2), 'joining a new shared library, the starter is removed first and doesn\'t go up: ' + JSON.stringify(j) + ' ' + doc2.slice(0, 160));
    // Receive updates only, chosen in the join's own question
    const K = await device(b, 'K');
    await K.evaluate((c,u)=> window.__dbg3.joinAsk(u, c, 'Room'), CODE, URL_SYNC);
    await waitModal(K, /Do it now/, 10000);
    let kb = await K.evaluate(()=>{ const box = document.getElementById('joinReceiveOnly'); return {box: !!box, disabled: box && box.disabled, checked: box && box.checked, text: box && document.getElementById('joinReceiveOnlyRow').innerText}; });
    ok(kb.box && !kb.disabled && !kb.checked && /^Receive updates only\nThis device only receives this shared library: it sends no changes\./.test(kb.text), 'joining: Receive updates only is asked in the join\'s question, off to begin with: ' + JSON.stringify(kb));
    await K.evaluate(()=>{ const r = [...document.querySelectorAll('#askRadios input')]; r[1].click(); r[1].dispatchEvent(new Event('change')); });
    kb = await K.evaluate(()=> document.getElementById('joinReceiveOnly').disabled);
    ok(kb === false, 'with "Only what I choose" it can be chosen too (2.12.021)');
    await K.evaluate(()=>{ const r = [...document.querySelectorAll('#askRadios input')]; r[0].click(); r[0].dispatchEvent(new Event('change')); const box = document.getElementById('joinReceiveOnly'); box.click(); });
    await clickText(K, '.modal button', '^Do it now$');
    await waitFor(K, ()=> window.__joinResult && window.__joinResult.ok, 20000);
    await waitIdle(K);
    const kc = await K.evaluate(()=> ({ro: window.__dbg.getRoot().settings.sharedLibrary.receiveOnly, line: window.__bglog().some(l=> /set to receive updates only, before its first sync/.test(l))}));
    const kt = await treeOf(K);
    ok(kc.ro && kc.line && kt === 'f:Daily\n  p:Morning prayers[3]\n  p:Evening[1]\n  p:Night[1]', 'ticked with Everything: on before the first sync, and the library came:\n' + kt);
    // Receive updates only with Only what I choose, by the library's own join code (2.12.021)
    const M = await device(b, 'M');
    await M.evaluate((c,u)=> window.__dbg3.joinAsk(u, c, 'Room 3'), CODE, URL_SYNC);
    await waitModal(M, /Do it now/, 10000);
    await M.evaluate(()=>{ const r = [...document.querySelectorAll('#askRadios input')]; r[1].click(); r[1].dispatchEvent(new Event('change')); document.getElementById('joinReceiveOnly').click(); });
    const beforeM = latest(DATA);
    await clickText(M, '.modal button', '^Do it now$');
    await waitFor(M, ()=> window.__joinResult && window.__joinResult.ok, 20000);
    await waitFor(M, ()=> !!document.querySelector('#reviewPage .ch-row'), 15000);
    const mc = await M.evaluate(()=> { const c = window.__dbg.getRoot().settings.sharedLibrary; return {ro: !!c.receiveOnly, partial: !!c.partial, readCode: !!c.readCode, line: window.__bglog().some(l=> /set to receive updates only, before its first sync \(only what I choose\)/.test(l)), lib: window.__dbg.getRoot().library.length}; });
    ok(mc.ro && mc.partial && !mc.readCode && mc.line && !mc.lib, 'the library\'s own join code, Only what I choose with Receive updates only ticked: both on before the first sync, nothing here yet: ' + JSON.stringify(mc));
    await M.evaluate(()=>{ const tw = document.querySelector('#reviewPage .ch-folder [data-twist]'); if(tw && tw.getAttribute('aria-expanded') !== 'true') tw.click(); }); await sleep(300);
    for(const id of ['pC']){ await M.evaluate(id=> document.querySelector('#reviewPage .ch-row[data-node="' + id + '"]').click(), id); await sleep(200); }
    await M.evaluate(()=> document.getElementById('chGo').click());
    await waitFor(M, ()=> !document.getElementById('reviewPage'), 20000); await waitIdle(M);
    await M.evaluate(()=> window.__dbg3.sync()); await waitIdle(M);
    const mt = await treeOf(M);
    ok(mt === 'f:Daily\n  p:Night[1]' && latest(DATA) === beforeM, 'Night chosen: it comes, and nothing is saved to the shared library:\n' + mt);
    // In Settings the two go together now: off and on again, no refusal
    let alerts = 0; M.on('dialog', ()=> alerts++);
    await openMore(M);
    await M.evaluate(()=> document.getElementById('shReceiveOnly').click()); await sleep(300);
    await M.evaluate(()=> document.getElementById('shReceiveOnly').click()); await sleep(300);
    const ms = await M.evaluate(()=> { const c = window.__dbg.getRoot().settings.sharedLibrary; return {ro: !!c.receiveOnly, partial: !!c.partial, box: document.getElementById('shReceiveOnly').checked}; });
    ok(ms.ro && ms.partial && ms.box && !alerts, 'Settings lets Receive updates only go on with Only what I choose: ' + JSON.stringify(ms));
  }catch(err){ console.log('FAIL the test stopped: ' + (err && err.stack || err)); fails++; }
  await b.close();
  console.log(fails ? 'FAILURES: ' + fails : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
