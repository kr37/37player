// The page on its way out (2.12.022). A reload or a closing cuts off the
// requests under way; their failures aren't logged as failures, and in the
// desktop app the cut-off call sent again by Tauri's other route isn't taken
// for the switch. A page that leaves in the ordinary way in the middle of a
// track's analysis isn't taken for a crash at the next start.
//  - after beforeunload, a failed round says nothing; once that has passed
//    (the leaving was refused), a failed round is logged as before;
//  - the same for "Tauri's slower route";
//  - a reload with a track noted as being analysed: the note is gone, the
//    track isn't marked as the one that crashed (crash.js has the crash).
//   node leaving.js CODE        (servers from serve.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php', APP = 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const bg = (p)=> p.evaluate(()=> window.__bglog().join('\n'));
const pl = (p)=> p.evaluate(()=> window.__log().join('\n'));
const GOING_MS = 4000;
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  try{
    const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
    p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
    p.on('dialog', d=> d.accept());
    await p.evaluateOnNewDocument((ms)=>{ window.__pageGoingMs = ms; }, GOING_MS);
    await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800);
    for(const x of ['^English$', '^No, just start$']){ await clickText(p, '.modal button', x); await sleep(300); }
    await p.evaluate((u, c)=> window.__dbg3.join(u, c, 'Leaving', {}), URL_SYNC, CODE);
    await sleep(500);
    await p.evaluate(()=> window.__dbg3.sync()); await sleep(1500);
    ok(await p.evaluate(()=> !!window.__dbg.getRoot().settings.sharedLibrary), 'joined a shared library');
    const failedBefore = ((await bg(p)).match(/(sync|check) failed/g) || []).length;

    // ---- A round cut off as the page leaves
    await p.setOfflineMode(true);
    await p.evaluate(()=>{ window.dispatchEvent(new Event('beforeunload')); });
    const t0 = Date.now();
    await p.evaluate(()=> window.__dbg3.sync().catch(()=>{}));
    let st = null;
    for(let k = 0; k < 20; k++){ st = await p.evaluate(()=> window.__dbg3.status()); if(st.state === 'error') break; await sleep(100); }
    const took = Date.now() - t0;
    let L = await bg(p);
    ok(st.state === 'error' && took < GOING_MS - 500, 'the round failed while the page was still leaving (' + took + ' ms: ' + st.state + ', ' + (st.message || '').slice(0, 60) + ')');
    ok(((L.match(/(sync|check) failed/g) || []).length) === failedBefore, 'a round that fails as the page leaves says nothing in the background log');
    // The leaving refused ("Leave site?" answered Stay): failures count again.
    await sleep(GOING_MS + 300);
    await p.evaluate(()=> window.__dbg3.sync().catch(()=>{}));
    await sleep(500);
    L = await bg(p);
    ok(/sync failed|check failed/.test(L.split('\n').slice(-6).join('\n')), 'once the page stayed after all, a failed round is logged as before: ' + L.split('\n').filter(l=> /failed/.test(l)).slice(-1)[0]);
    await p.setOfflineMode(false);

    // ---- Tauri's slower route, noticed on a call cut off by the leaving
    await p.evaluate(()=>{ window.dispatchEvent(new Event('beforeunload')); window.__ipcSwitched('fs_write'); });
    ok(!/slower route/.test(await pl(p)), 'a call sent again as the page leaves isn\'t taken for the switch to the slower route');
    await sleep(GOING_MS + 300);
    await p.evaluate(()=>{ window.__ipcSwitched('fs_write'); window.__ipcSwitched('fs_read'); });
    ok(((await pl(p)).match(/slower route/g) || []).length === 1, 'when the page is staying, the switch is noticed and logged once, as before');

    // ---- A page kept to come back to is still a page
    await p.evaluate(()=>{ localStorage.setItem('37player.analyzing', JSON.stringify({id: 'x', name: 'x'})); window.dispatchEvent(new PageTransitionEvent('pagehide', {persisted: true})); });
    ok(await p.evaluate(()=> !!localStorage.getItem('37player.analyzing')), 'a page the browser keeps to come back to keeps its note of the track being analysed');
    await p.evaluate(()=>{ localStorage.removeItem('37player.analyzing'); });

    // ---- A reload in the middle of a track's analysis is no crash
    await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.library.push({id: 'midway', name: 'Midway', duration: 600, peaks: new Array(720).fill(0.15)}); await window.__dbg.saveState(); localStorage.setItem('37player.analyzing', JSON.stringify({id: 'midway', name: 'Midway'})); });
    const saidBefore = new Set((await bg(p)).split('\n')); // (the failure made on purpose above is among them)
    await p.reload({waitUntil: 'networkidle0'}); await sleep(2500);
    const after = await p.evaluate(()=>({note: localStorage.getItem('37player.analyzing'), crashed: (window.__dbg.getRoot().library.find(t=> t.id === 'midway') || {}).analysisCrashed || null, there: !!window.__dbg.getRoot().library.find(t=> t.id === 'midway')}));
    ok(after.there && !after.crashed, 'after a reload in the middle of a track\'s analysis, the track isn\'t marked as the one that crashed (' + JSON.stringify(after) + ')');
    ok(!/was closed while analyzing/.test(await bg(p)), 'and the log doesn\'t say 37 Player was closed while analyzing it');
    // Only what the log gained over the reload: the last few lines may still hold
    // the failure made on purpose above, where an engine logs less after it
    // (WebKit and Firefox on GitHub, 24 Dec 2026).
    const gained = (await bg(p)).split('\n').filter(l=> !saidBefore.has(l));
    const bad = gained.filter(l=> /(sync|check) failed|receiving stopped|sending stopped/.test(l));
    ok(!bad.length, 'the reload itself left no failure in the log' + (bad.length ? ': ' + bad.join(' | ') : ''));
  }catch(err){ console.log('ERROR', err && err.stack || err); fails++; }
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
