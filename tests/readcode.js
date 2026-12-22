// A whole library read-only on the droplet (2.12.018; TODO.md #15, step 6;
// desktop/PLAN-sharing.md), with 31 Oct's joining fixes, against the real
// sync.php.
// sync.php: a join code that only reads (op=readcode, or `readcode` on the
// command line): every read but the logs, no write (403), X-Read-Only on
// its answers; a new one stops the last; off removes it.
// The page: Settings → Shared library → More makes one, shows it once with
// Copy, makes a new one or turns it off, asking first. A device joining
// with it: Everything (no "Only what I choose"), Receive updates only on
// and held, the whole library received, nothing sent (no state, no logs,
// no waveform); from a library with tracks of its own it says to make a
// new library first. The joining fixes: a library that's only the starter
// joins without sending the starter; Receive updates only can be chosen in
// the join's own question, on the choices that take the shared library as
// it is, and is on before the first sync.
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
    ok(/^A join code that only reads \| For someone who should have the whole library without changing it/.test(title) && /There isn't one\./.test(row.text) && row.acts === 'readCodeMake', 'Settings → Shared library → More: "A join code that only reads", none yet, Make one: ' + JSON.stringify(row));
    await S.evaluate(()=> document.querySelector('#shReadCode [data-act="readCodeMake"]').click());
    let m = await waitModal(S, /A join code that only reads/, 8000);
    const RCODE = await S.evaluate(()=> document.getElementById('readCodeText')?.value || '');
    ok(/Copy it now: it can't be shown again/.test(m) && new RegExp('^' + LIB + ' [A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$').test(RCODE), 'made: shown once, with Copy: ' + RCODE.replace(/ .*/, ' …'));
    await S.screenshot({path: 'shots/readcode-shown.png'});
    await clickText(S, '.modal button', '^Close$'); await sleep(600);
    row = await S.evaluate(()=>{ const el = document.getElementById('shReadCode'); return {text: el.innerText, acts: [...el.querySelectorAll('[data-act]')].map(b=> b.dataset.act).join(',')}; });
    ok(/There is one, made /.test(row.text) && row.acts === 'readCodeMakeNew,readCodeOff', 'then: there is one, with Make a new one and Turn it off: ' + JSON.stringify(row));
    const meta = JSON.parse(fs.readFileSync(path.join(DATA, 'meta.json')));
    ok(meta.readHash && meta.readHash !== meta.hash && !JSON.stringify(meta).includes(RCODE.split(' ')[1]), 'sync.php keeps only its hash, beside the full code\'s');

    // ---- sync.php with it
    let r = await get(URL_SYNC + '?op=state', RCODE);
    ok(r.status === 200 && r.ro === '1', 'it reads the library, and the answer says it only reads');
    const tries = [['PUT file', URL_SYNC + '?op=file&kind=audio&name=x.y', {method: 'PUT', body: 'x'}], ['POST state', URL_SYNC + '?op=state&base=1', {method: 'POST', body: '{}'}], ['PUT log', URL_SYNC + '?op=log&name=a-b.txt', {method: 'PUT', body: 'x'}], ['GET logs', URL_SYNC + '?op=logs', {}], ['PUT offering', URL_SYNC + '?op=offering&id=0123456789abcdef0123', {method: 'PUT', body: '{}'}], ['POST readcode', URL_SYNC + '?op=readcode', {method: 'POST'}]];
    const got = [];
    for(const [n, u, i] of tries){ const x = await get(u, RCODE, i); got.push(n + ' ' + x.status + (/only reads/.test(x.text) ? '' : ' ' + x.text)); }
    ok(got.every(x=> / 403$/.test(x)), 'nothing that writes, and not the logs: ' + got.join(', '));
    r = await get(URL_SYNC + '?op=peaks', RCODE, {method: 'POST', body: JSON.stringify({names: ['x.y']})});
    const r2 = await get(URL_SYNC + '?op=list', RCODE);
    ok(r.status === 200 && r2.status === 200, 'the reads sent as POST (waveforms) and the list are answered');

    // ================= A device joining with it =================
    const R = await device(b, 'R');
    const isStarter = p=> p.evaluate(()=> window.__dbg3.justStarter() && !!window.__dbg.getRoot().settings.starterPlaylistId);
    ok(await isStarter(R), 'the reader starts with only the starter (Archive → Acoustic; its recording isn\'t served to tests)');
    await R.evaluate((c,u)=> window.__dbg3.joinAsk(u, c, 'Friend'), RCODE, URL_SYNC);
    m = await waitModal(R, /Join|Do it now/, 10000);
    const dlg = await R.evaluate(()=>{ const box = document.getElementById('joinReceiveOnly'); return {radios: document.querySelectorAll('#askRadios input').length, box: box ? {checked: box.checked, disabled: box.disabled, text: document.getElementById('joinReceiveOnlyRow').innerText} : null}; });
    ok(dlg.radios === 0 && dlg.box && dlg.box.checked && dlg.box.disabled && /^Receive updates only\nThis join code only reads: this device will receive the whole library and send nothing\.$/.test(dlg.box.text), 'its join asks no "Only what I choose", and says Receive updates only is on, not to be changed: ' + JSON.stringify(dlg));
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
    ok(latest(DATA) === before && !friendLogs.length, 'it sent nothing: no new version, no logs (' + latest(DATA) + ', ' + friendLogs.join(',') + ')');
    const thrown = await R.evaluate(async()=>{ try{ await window.__dbg3.fetchShared({op: 'file', kind: 'peaks', name: 'x.y', replace: '1'}, {method: 'PUT', body: '[]'}); return 'sent'; }catch(err){ return err.message; } });
    ok(/only reads/.test(thrown), 'a write isn\'t even sent: ' + thrown);
    await openMore(R);
    const rs = await R.evaluate(()=> ({off: document.getElementById('shReceiveOnly').disabled, on: document.getElementById('shReceiveOnly').checked, note: document.getElementById('shReceiveOnly').closest('.settings-row').nextElementSibling.textContent, row: !!document.getElementById('shReadCode')}));
    ok(rs.off && rs.on && /joined with a join code that only reads/.test(rs.note) && !rs.row, 'its Settings: the switch on and held, saying why; no join code to make: ' + JSON.stringify(rs));
    await R.evaluate(()=> document.getElementById('settingsClose')?.click()); await sleep(300);
    // ---- a library with tracks of its own
    const L = await device(b, 'L');
    await L.evaluate(async()=>{ const R = window.__dbg.getRoot(); R.library = [{id: 'own1', name: 'Mine', filename: 'own1.mp3', duration: 3, addedAt: Date.now()}]; R.tree = [{id: 'pO', kind: 'playlist', name: 'Own', order: 0, items: [{id: 'o1', kind: 'track', refId: 'own1', order: 1}]}]; delete R.settings.starterPlaylistId; await window.__dbg.saveState(); });
    const lr = await L.evaluate((c,u)=> window.__dbg3.join(u, c, 'Other'), RCODE, URL_SYNC);
    ok(lr && /This join code only reads, so it brings the whole library into a library of its own\. Make a new library first/.test(lr.error || '') && !(await L.evaluate(()=> window.__dbg.getRoot().settings.sharedLibrary)), 'from a library with tracks of its own: it says to make a new library first, and joins nothing: ' + JSON.stringify(lr));

    // ---- a new one, and off
    await openMore(S);
    await waitFor(S, ()=> !!document.querySelector('#shReadCode [data-act="readCodeMakeNew"]'), 8000);
    await S.evaluate(()=> document.querySelector('#shReadCode [data-act="readCodeMakeNew"]').click());
    m = await waitModal(S, /stops working/, 5000);
    ok(/The join code that only reads now stops working\. Devices that joined with it keep what they have, and receive nothing more\./.test(m), 'Make a new one asks first: ' + m.replace(/\n+/g, ' | ').slice(0, 160));
    await clickText(S, '.modal button', '^Make a new one$');
    await waitModal(S, /Copy it now/, 8000);
    const RCODE2 = await S.evaluate(()=> document.getElementById('readCodeText')?.value || '');
    await clickText(S, '.modal button', '^Close$'); await sleep(500);
    ok(RCODE2 && RCODE2 !== RCODE && (await get(URL_SYNC + '?op=state', RCODE)).status === 403 && (await get(URL_SYNC + '?op=state', RCODE2)).status === 200, 'a new one works and the last one no longer does');
    await S.evaluate(()=> document.querySelector('#shReadCode [data-act="readCodeOff"]').click());
    await waitModal(S, /stops working/, 5000);
    await clickText(S, '.modal button', '^Turn it off$'); await sleep(800);
    row = await S.evaluate(()=> document.getElementById('shReadCode').innerText);
    ok(/There isn't one\./.test(row) && (await get(URL_SYNC + '?op=state', RCODE2)).status === 403 && !JSON.parse(fs.readFileSync(path.join(DATA, 'meta.json'))).readHash, 'turned off: none, and it no longer works');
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
    ok(kb === true, 'with "Only what I choose" it can\'t be chosen');
    await K.evaluate(()=>{ const r = [...document.querySelectorAll('#askRadios input')]; r[0].click(); r[0].dispatchEvent(new Event('change')); const box = document.getElementById('joinReceiveOnly'); box.click(); });
    await clickText(K, '.modal button', '^Do it now$');
    await waitFor(K, ()=> window.__joinResult && window.__joinResult.ok, 20000);
    await waitIdle(K);
    const kc = await K.evaluate(()=> ({ro: window.__dbg.getRoot().settings.sharedLibrary.receiveOnly, line: window.__bglog().some(l=> /set to receive updates only, before its first sync/.test(l))}));
    ok(kc.ro && kc.line && await treeOf(K) === 'f:Daily\n  p:Morning[2]', 'ticked with Everything: on before the first sync, and the library came');
  }catch(err){ console.log('FAIL the test stopped: ' + (err && err.stack || err)); fails++; }
  await b.close();
  console.log(fails ? 'FAILURES: ' + fails : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
