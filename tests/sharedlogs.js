// Devices' logs in the shared library (1.4.137): each device sends its logs
// at most every half hour (playback and background since 2.9.052: only this
// library's lines and the untagged ones), and Send feedback lists the
// other devices' logs, none chosen until Select all (2.6.000); this device's own copy isn't listed.
//   node sharedlogs.js CODE        (servers from serve.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php', APP = 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
async function device(b, name){
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=>{ console.log(name, 'PAGE ERROR:', e.message); fails++; });
  p.on('dialog', d=> d.dismiss());
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$', '^No, just start$']){ await clickText(p, '.modal button', x); await sleep(300); }
  const r = await p.evaluate((u, c, n)=> window.__dbg3.join(u, c, n, {}), URL_SYNC, CODE, name);
  await sleep(500);
  await p.evaluate(()=> window.__dbg3.sync()); await sleep(1500);
  return p;
}
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  try{
    const A = await device(b, 'Gompa iPad'), B = await device(b, 'Office laptop');
    ok(await A.evaluate(()=> !!window.__dbg.getRoot().settings.sharedLibrary) && await B.evaluate(()=> !!window.__dbg.getRoot().settings.sharedLibrary), 'both devices joined');
    // lines in A's logs: this library's, the device's, and another library's (2.9.052), then its logs sent
    await A.evaluate(async()=>{
      const L = window.__dlogs;
      L.bgLog('converting “Center prayer”'); L.bgDevice('checked for a newer page: 200');
      L.add('background', 'received “A personal teaching” (#ab12, 3.0 MB)', 'otherlib'); L.add('play', 'start “A personal teaching”', 'otherlib');
      L.playLog('start “Center prayer”', L.libId());
      await window.__logs.send(true);
    });
    const fromB = await B.evaluate(()=> window.__logs.others());
    ok(fromB.some(o=> o.device === 'Gompa iPad' && o.kind === 'background'), 'B sees A\'s logs in the shared library: ' + JSON.stringify(fromB.map(o=> o.device + '/' + o.kind)));
    ok(!(await A.evaluate(()=> window.__logs.others())).some(o=> o.device === 'Gompa iPad'), 'A doesn\'t list its own');
    // What reached the shared library: this library's lines and the untagged ones, never another library's.
    const sent = await B.evaluate(async(list)=>{ const out = {}; for(const o of list) out[o.kind] = await window.__dlogs.fetchLog(o.name); return out; }, fromB.filter(o=> o.device === 'Gompa iPad'));
    ok(/^PujaPlayer background log\n/.test(sent.background || '') && /converting “Center prayer”/.test(sent.background) && /checked for a newer page/.test(sent.background), 'A\'s background log there has this library\'s lines and the device\'s');
    ok(!/A personal teaching/.test((sent.background || '') + (sent.play || '')), 'and none of another library\'s, in either log');
    ok(/start “Center prayer”/.test(sent.play || '') && /PujaPlayer opened/.test(sent.play || ''), 'A\'s playback log there has its lines');
    ok(!fromB.some(o=> o.kind === 'sync'), 'no sync log is sent any more');
    // half an hour between sends, unless forced
    const t0 = await A.evaluate(()=> localStorage.getItem([...Object.keys(localStorage)].find(k=> /logsSentAt/.test(k))));
    await A.evaluate(()=> window.__logs.send()); 
    ok(await A.evaluate(()=> localStorage.getItem([...Object.keys(localStorage)].find(k=> /logsSentAt/.test(k)))) === t0, 'not sent again within half an hour');
    // Send feedback on B lists them, none chosen to begin with (2.6.000), with Select all / Select none
    await B.evaluate(()=> window.__logs.feedback()); await sleep(1200);
    const others = ()=> B.evaluate(()=> [...document.querySelectorAll('[data-fb-other]')].map(c=> (c.checked ? '[x] ' : '[ ] ') + c.parentNode.textContent.trim()));
    let other = await others();
    ok(other.some(x=> /Gompa iPad: (background|playback) log, /.test(x)) && other.every(x=> x.startsWith('[ ] ')), 'B\'s Send feedback lists A\'s logs, none chosen: ' + JSON.stringify(other));
    await B.evaluate(()=> document.querySelector('[data-fb-others="all"]').click());
    other = await others();
    ok(other.length && other.every(x=> x.startsWith('[x] ')), 'Select all chooses them all: ' + JSON.stringify(other));
    await B.evaluate(()=> document.querySelector('[data-fb-others="none"]').click());
    ok((await others()).every(x=> x.startsWith('[ ] ')), 'Select none clears them');
    await B.evaluate(()=> document.querySelector('[data-fb-others="all"]').click());
    await B.screenshot({path: 'shots/sharedlogs-feedback.png'});
  } finally { await b.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
