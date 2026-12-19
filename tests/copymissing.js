// Copy to another library with tracks that have no audio here (2.9.081,
// TODO Next #7; kr37's MacBook, 11 Dec 2026: a copy's tracks no device could
// fill, "sending 45 files" for ever): they aren't copied; asked first, and
// the copied playlists get a Stop named for each (the suggestion), or the
// entries taken out, or those playlists left out; Cancel copies nothing. A
// track copied without the artwork it's marked with isn't marked there.
//   node copymissing.js        (needs only the http server of serve.sh)
const fs = require('fs'), path = require('path');
const STARTER = path.join(__dirname, 'www', 'libraries', 'starter.mp3');
fs.mkdirSync(path.dirname(STARTER), {recursive: true});
const hadStarter = fs.existsSync(STARTER);
if(!hadStarter) fs.copyFileSync(path.join(__dirname, 'fixtures', 'starter.mp3'), STARTER);
process.on('exit', ()=>{ if(!hadStarter) try{ fs.unlinkSync(STARTER); }catch(e){} });
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const APP = 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const alerts = [];
async function page(ctx, name, lib){
  const p = await ctx.newPage(); await p.setViewport({width:1300,height:900});
  p.on('pageerror', e=>{ console.log(name,'PAGE ERROR:', e.message); fails++; });
  p.on('dialog', d=>{ alerts.push(name+': '+d.message()); d.dismiss(); });
  // Two pages at once in one browser: one keeps the first library open while
  // another looks into the library copied into, so the test copy's warn mode
  // lets the second open its library too (one window at a time, 2.11.015;
  // onewindow.js tests the guard itself).
  await p.evaluateOnNewDocument(()=>{ window.__p37WindowGuard = 'warn'; });
  // Opens `lib`: the library last used on the device (the list's "last"; each
  // window kept its own in sessionStorage until 2.11.018). Once per page, so
  // a switch in it and its reload aren't undone.
  if(lib) await p.evaluateOnNewDocument(id=>{ if(sessionStorage.getItem('__testLib')) return; sessionStorage.setItem('__testLib', '1'); try{ const reg = JSON.parse(localStorage.getItem('37player.libraries') || 'null'); if(reg && Array.isArray(reg.list) && reg.list.some(l=> l.id === id)){ reg.last = id; localStorage.setItem('37player.libraries', JSON.stringify(reg)); } }catch(e){} }, lib);
  return p;
}
const settle = async p=>{ for(const x of ['^English$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(250); } await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); };
async function reloading(p, fn, arg){
  const nav = p.waitForNavigation({waitUntil:'networkidle0', timeout: 20000});
  p.evaluate(fn, arg).catch(()=>{});
  await nav; await sleep(900);
}
const R = p=> p.evaluate(()=>{ const r = window.__dbg.getRoot(); return {tree: r.tree, lib: r.library.map(t=> ({id: t.id, name: t.name, addedAt: t.addedAt}))}; });
const names = (nodes, pre='')=> nodes.flatMap(n=> [pre + n.name].concat(n.children ? names(n.children, pre + n.name + '/') : []));
async function copyAsk(p, whatRe, toName, choice){
  await p.evaluate(()=> window.__copyLib.ie()); await sleep(200);
  await p.evaluate(()=> document.getElementById('ieCopyLib').click()); await sleep(200);
  await p.evaluate((whatRe, toName)=>{
    const w = document.getElementById('copyWhat'), to = document.getElementById('copyTo');
    const wi = [...w.options].findIndex(o=> new RegExp(whatRe).test(o.textContent)); if(wi >= 0) w.selectedIndex = wi;
    const ti = [...to.options].findIndex(o=> o.textContent === toName); to.selectedIndex = ti; to.dispatchEvent(new Event('change'));
  }, whatRe, toName);
  await p.evaluate(()=> document.getElementById('copyGo').click());
  let q = '';
  for(let i = 0; i < 50 && !/haven't reached/.test(q); i++){ await sleep(200); q = await p.evaluate(()=> document.querySelector('.modal')?.innerText || ''); }
  const checked = await p.evaluate(()=> (document.querySelector('#askRadios input:checked')?.closest('label')?.innerText || '').split('\n')[0]);
  if(choice === null){ await clickText(p, '.modal button', '^Cancel$'); await sleep(800); return {q, checked, body: await p.evaluate(()=> document.querySelector('.modal')?.innerText || '')}; }
  await p.evaluate((choice)=>{ const l = [...document.querySelectorAll('#askRadios label')].find(x=> x.innerText.startsWith(choice)); l.querySelector('input').click(); document.getElementById('askGo').click(); }, choice);
  let body = '';
  for(let i = 0; i < 50 && !/Copied to/.test(body); i++){ await sleep(200); body = await p.evaluate(()=> document.querySelector('.modal')?.innerText || ''); }
  await clickText(p, '.modal button', '^OK$'); await sleep(300);
  return {q, checked, body};
}
async function libContent(ctx, id){
  const p = await page(ctx, 'L-' + id, id);
  await p.goto(APP, {waitUntil:'networkidle0'}); await sleep(1500); await settle(p);
  const r = await p.evaluate(()=>{ const r = window.__dbg.getRoot(); const pls = {}; (function w(a){ (a||[]).forEach(n=>{ if(n.kind === 'playlist') pls[n.name] = (n.items||[]).map(it=> it.kind === 'stop' ? 'stop:' + it.name : it.kind === 'track' ? 'track:' + (r.library.find(t=> t.id === it.refId)||{}).name : it.kind); if(n.children) w(n.children); }); })(r.tree); return {tracks: r.library.map(t=> ({name: t.name, art: !!t.hasArtwork})), pls}; });
  await p.close();
  return r;
}
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const ctx = await b.createBrowserContext();
  const A = await page(ctx, 'A');
  await A.goto(APP, {waitUntil:'networkidle0'}); await sleep(800); await settle(A);
  let starter = null;
  for(let i = 0; i < 40 && !starter; i++){ await sleep(250); starter = await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); const t = r.library[0]; return t && await window.__copyLib.audioIn('main', t.id) ? t.id : null; }); }
  ok(!!starter, 'the first library has the starter track and its audio');
  const ids = {};
  for(const n of ['Two', 'Three', 'Four']){ await reloading(A, (n)=> window.__lib.create(n), n); await settle(A); ids[n] = await A.evaluate(()=> window.__lib.id()); }
  await A.close();
  const B = await page(ctx, 'B', 'main');
  await B.goto(APP, {waitUntil:'networkidle0'}); await sleep(900); await settle(B);
  // Ghost: no recording here (a shared library hasn't sent it). Artless: its
  // recording here, marked with artwork that isn't. P uses Ghost; Q doesn't.
  await B.evaluate(async(starter)=>{
    const r = window.__dbg.getRoot(), st = r.library.find(t=> t.id === starter);
    r.library.push(Object.assign({}, st, {id: 'ghost', name: 'Ghost', hasArtwork: true}));
    r.library.push(Object.assign({}, st, {id: 'artless', name: 'Artless', hasArtwork: true}));
    await window.__idbPut('audio', {id: 'artless', blob: (await window.__idbGet('audio', starter)).blob});
    r.tree = [{id: 'plP', kind: 'playlist', name: 'P', order: 0, items: [{id: 'p1', kind: 'track', refId: starter, order: 0}, {id: 'p2', kind: 'track', refId: 'ghost', order: 1}]},
              {id: 'plQ', kind: 'playlist', name: 'Q', order: 1, items: [{id: 'q1', kind: 'track', refId: 'artless', order: 0}]}];
    await window.__dbg.saveState();
  }, starter);
  const stName = await B.evaluate((id)=> window.__dbg.getRoot().library.find(t=> t.id === id).name, starter);

  // Cancel: nothing copied.
  const c0 = await copyAsk(B, 'Entire library', 'Two', null);
  ok(/One of the tracks you're copying has no audio on this device yet \(“Ghost”\)/.test(c0.q) && /A playlist being copied uses them \(“P”\)/.test(c0.q), 'asked first, naming the track and the playlist: ' + c0.q.replace(/\s+/g, ' ').slice(0, 260));
  ok(c0.checked === 'A Stop for each', 'A Stop for each is the suggestion: ' + c0.checked);
  ok(!/Copied to/.test(c0.body), 'Cancel: nothing copied');
  let two = await libContent(ctx, ids.Two);
  ok(two.tracks.length === 0, 'Two is still empty: ' + two.tracks.length);

  // A Stop for each.
  const c1 = await copyAsk(B, 'Entire library', 'Two', 'A Stop for each');
  ok(/Tracks: 2\. Playlists: 2\./.test(c1.body) && /Tracks left out, with no audio on this device: 1\. A Stop is in each one's place\./.test(c1.body), 'done: says what was left out: ' + c1.body.replace(/\s+/g, ' '));
  two = await libContent(ctx, ids.Two);
  ok(!two.tracks.some(t=> t.name === 'Ghost') && two.tracks.length === 2, 'Ghost isn\'t copied: ' + two.tracks.map(t=> t.name).join(', '));
  ok(JSON.stringify(two.pls.P) === JSON.stringify(['track:' + stName, 'stop:Not copied: Ghost']), 'P has a Stop named for it in its place: ' + JSON.stringify(two.pls.P));
  ok(two.tracks.find(t=> t.name === 'Artless').art === false, 'Artless arrives not marked with artwork it hasn\'t got');

  // Leave out those playlists.
  const c2 = await copyAsk(B, 'All playlists', 'Three', 'Leave out those playlists');
  const three = await libContent(ctx, ids.Three);
  ok(Object.keys(three.pls).join(',') === 'Q' && three.tracks.map(t=> t.name).join(',') === 'Artless', 'P left out, and its tracks with it; Q copied: ' + JSON.stringify(three));
  ok(/Playlists left out with them: 1\./.test(c2.body), 'said: ' + c2.body.replace(/\s+/g, ' '));

  // Take them out.
  await copyAsk(B, 'All playlists', 'Four', 'Take them out');
  const four = await libContent(ctx, ids.Four);
  ok(JSON.stringify(four.pls.P) === JSON.stringify(['track:' + stName]) && four.tracks.length === 2, 'P copied without Ghost: ' + JSON.stringify(four.pls));
  ok(!alerts.length, 'no alert: ' + alerts.join(' / '));
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close();
})().catch(e=>{ console.log('ERR', e); process.exit(1); });
