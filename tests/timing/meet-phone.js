// The Wi-Fi share's audit (desktop/AUDIT-wifi-share.md, "A page hidden in
// the middle of a transfer"): an Android phone's Chrome leaving the screen
// in the middle of a transfer. This computer's Chrome ("Laptop", under
// Puppeteer) and the phone's Chrome ("Phone", driven over USB) join one
// library on the local test server and connect over the Wi-Fi they share.
//   1. the Phone serving 64 MB, Home pressed 4 s in, back after 70 s
//   2. the Phone receiving 32 MB, the same
//   3. the Phone serving 64 MB, the power button pressed 4 s in
// It opens a tab in the phone's Chrome and at the end clears that tab's
// storage and closes it. THE THIRD LEAVES THE PHONE LOCKED (ONLY=12 skips
// it). The phone: on USB with USB debugging, unlocked, on the same Wi-Fi,
// "Nearby devices" allowed for Chrome.
//   PHONE=1 ./meet.sh
const puppeteer = require('puppeteer-core'), {execFileSync} = require('child_process');
const sleep = ms=> new Promise(r=> setTimeout(r, ms));
const CODE = process.argv[2], SYNC = process.env.SYNC_URL, PAGE = process.env.PAGE_URL, ADB = process.env.ADB || 'adb', ONLY = process.env.ONLY || '123';
const adb = (...a)=>{ try{ return execFileSync(ADB, a, {encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'ignore']}); }catch(err){ return 'ADB FAILED: ' + String(err.message).split('\n')[0]; } };
const clickText = (p, sel, src)=> p.evaluate((sel, src)=>{ const re = new RegExp(src); const el = [...document.querySelectorAll(sel)].find(e=> e.offsetParent !== null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const T0 = Date.now(), at = ()=> ((Date.now() - T0) / 1000).toFixed(1).padStart(6) + ' s ';
const within = (pr, ms)=> Promise.race([pr, sleep(ms).then(()=> 'NO ANSWER in ' + ms / 1000 + ' s')]).catch(e=> 'THREW ' + String(e.message || e).slice(0, 80));
async function setUp(p, name){
  p.on('pageerror', e=> console.log(name, 'PAGE ERROR:', e.message));
  await sleep(1500);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(400); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(b=> b.click())); await sleep(300);
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  await p.evaluate((c, u, n)=> window.__dbg3.join(u, c, n), CODE, SYNC, name); await sleep(3000);
  await p.evaluate(()=> window.__peer.meet(true));
}
const PROBE = `(async()=>{ const l = window.__L; if(!l) return null; const o = {state: l.state, ice: l.pc.iceConnectionState, dc: l.dc && l.dc.readyState, buf: l.dc ? l.dc.bufferedAmount : 0, vis: document.visibilityState}; const st = await l.pc.getStats(); st.forEach(r=>{ if(r.type === 'data-channel'){ o.recv = r.bytesReceived; o.sent = r.bytesSent; } }); return o; })()`;
const probe = (p)=> within(p.evaluate(s=> window.__ev(s), PROBE), 3000);
const keep = (p, other)=> p.evaluate(n=> window.__ev('window.__L = peerLinks.get(' + JSON.stringify(n) + ')') && 1, other);
const said = (p)=> within(p.evaluate(()=> window.__peer.said()), 3000);
const frozen = ()=>{ // what Android says of Chrome's processes
  const out = adb('shell', 'dumpsys activity processes'); let name = null; const o = {};
  for(const l of out.split('\n')){ const m = /ProcessRecord\{\S+ \d+:([^\/\s]+)\//.exec(l); if(m && /^\s*\*?(APP|PERS)/.test(l)){ name = m[1]; continue; } const f = /isFrozen=(\w+)/.exec(l); if(f && name && /chrome/.test(name)) o[name.replace('com.android.chrome', 'chrome').replace(/sandboxed_process/, 'page')] = f[1]; }
  const v = Object.values(o); return v.length ? v.filter(x=> x === 'true').length + ' of ' + v.length + ' frozen' : 'not read';
};
const awake = ()=> /mWakefulness=(\w+)/.exec(adb('shell', 'dumpsys power'))?.[1] + (/(mShowingLockscreen|isKeyguardShowing|KeyguardShowing)=true/i.test(adb('shell', 'dumpsys window')) ? ', lock screen showing' : '');
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME, args: ['--no-sandbox'], protocolTimeout: 600000});
  const A = await (await b.createBrowserContext()).newPage(); await A.goto(PAGE, {waitUntil: 'networkidle0'}); await setUp(A, 'Laptop');
  console.log(at() + 'the phone: ' + awake() + '; Chrome: ' + frozen());
  for(const old of (await (await fetch('http://127.0.0.1:9334/json/list')).json()).filter(x=> x.url.startsWith(PAGE))) await fetch('http://127.0.0.1:9334/json/close/' + old.id).catch(()=>{}); // (a tab an earlier run left)
  adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', PAGE, 'com.android.chrome'); await sleep(4000);
  // (Puppeteer's connect() never returned with this Chrome's other tabs asleep: the page is spoken to directly.)
  let tab = null; for(let i = 0; i < 10 && !tab; i++){ tab = (await (await fetch('http://127.0.0.1:9334/json/list')).json()).find(x=> x.url.startsWith(PAGE)); if(!tab) await sleep(1000); }
  if(!tab){ console.log('the page did not open in the phone\'s Chrome'); process.exit(1); }
  const B = await new Promise((resolve, reject)=>{
    const ws = new (require('ws'))(tab.webSocketDebuggerUrl, {perMessageDeflate: false}), waiting = new Map(); let id = 0;
    const send = (method, params)=> new Promise((res, rej)=>{ waiting.set(++id, {res, rej}); ws.send(JSON.stringify({id, method, params: params || {}})); });
    ws.on('message', m=>{ const o = JSON.parse(m), w = o.id && waiting.get(o.id); if(!w) return; waiting.delete(o.id); o.error ? w.rej(new Error(o.error.message)) : w.res(o.result); });
    ws.on('error', reject);
    ws.on('open', ()=> resolve({send, on(){}, close: ()=> send('Page.close'),
      evaluate: async (fn, ...args)=>{ const r = await send('Runtime.evaluate', {expression: '(' + fn.toString() + ')(' + args.map(x=> JSON.stringify(x)).join(',') + ')', awaitPromise: true, returnByValue: true}); if(r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails.exception || r.exceptionDetails).slice(0, 200)); return r.result.value; }}));
  });
  console.log(at() + 'the phone\'s Chrome has the page: ' + await B.evaluate(()=> navigator.userAgent.replace(/^.*(Chrome\/[\d.]+).*$/, '$1') + ', ' + document.visibilityState)); await setUp(B, 'Phone');
  let stay = true; (async()=>{ while(stay !== null){ if(stay) adb('shell', 'input', 'keyevent', 'KEYCODE_WAKEUP'); await sleep(15000); } })();
  const open = async ()=> (await within(A.evaluate(()=> window.__peer.links().some(l=> l.state === 'open')), 3000)) === true && (await within(B.evaluate(()=> window.__peer.links().some(l=> l.state === 'open')), 3000)) === true;
  const connect = async ()=>{
    await A.evaluate(()=> window.__peer.look()); await B.evaluate(()=> window.__peer.look()); await sleep(1500);
    const c = A.evaluate(()=> window.__peer.connect('Phone', {byHand: true})); await sleep(1500); await B.evaluate(()=> window.__peer.look());
    const r = await c; for(let i = 0; i < 30 && !(await open()); i++) await sleep(500); // (the answering end opens a moment after the offering one)
    await keep(A, 'Phone'); await keep(B, 'Laptop'); return r;
  };
  console.log(at() + 'connected: ' + JSON.stringify(await connect()));
  console.log(at() + '8 MB to the Laptop, both on screen: ' + JSON.stringify(await A.evaluate(()=> window.__peer.pull('Phone', 8 * 1048576))));
  console.log(at() + '8 MB to the Phone, both on screen: ' + JSON.stringify(await B.evaluate(()=> window.__peer.pull('Laptop', 8 * 1048576))));
  // One trial: `asker` asks `size` of the other; 4 s in, `key` is pressed on the phone; watched for `watch` s.
  const trial = async (title, asker, size, key, watch, back)=>{
    console.log('\n' + title);
    if(!(await open())){ console.log(at() + 'connecting again: ' + JSON.stringify(await connect())); }
    const from = asker === A ? 'Phone' : 'Laptop', nA = ((await said(A)) || []).length, nB = ((await said(B)) || []).length, t = Date.now();
    let res; const pull = asker.evaluate((n, s)=> window.__peer.pull(n, s), from, size).then(x=>{ res = x; }, e=>{ res = {threw: String(e).slice(0, 100)}; });
    await sleep(4000); const p0 = await probe(A); if(key === 'KEYCODE_POWER') stay = false;
    adb('shell', 'input', 'keyevent', key); const tk = Date.now(); console.log(at() + key + ' pressed; the Laptop\'s end: ' + JSON.stringify(p0));
    let last = p0 && p0.recv != null ? p0.recv + p0.sent : 0, lastT = Date.now(), told = false;
    while(Date.now() - tk < watch * 1000){
      await sleep(2000); const a = await probe(A), bb = await probe(B), now = a && a.recv != null ? a.recv + a.sent : last;
      const rate = ((now - last) / 1048576 / ((Date.now() - lastT) / 1000)).toFixed(2); last = now; lastT = Date.now();
      console.log(at() + '+' + ((Date.now() - tk) / 1000).toFixed(0).padStart(3) + ' s  ' + rate + ' MB/s  Laptop ' + JSON.stringify(a) + '  Phone ' + (typeof bb === 'string' ? bb : JSON.stringify(bb)) + '  Chrome: ' + frozen());
      if(res !== undefined && !told){ told = true; console.log(at() + 'the request ended ' + ((Date.now() - t) / 1000).toFixed(1) + ' s after it was asked: ' + JSON.stringify(res).slice(0, 300)); }
    }
    for(const l of ((await said(A)) || []).slice?.(nA) || []) console.log('      Laptop: ' + String(l).slice(0, 240));
    if(!back){ console.log(at() + 'the phone: ' + awake()); return; }
    adb('shell', 'monkey', '-p', 'com.android.chrome', '-c', 'android.intent.category.LAUNCHER', '1'); console.log(at() + 'Chrome brought back to the screen'); await sleep(5000);
    if(res === undefined) await within(pull, 70000);
    console.log(at() + 'the request: ' + JSON.stringify(res === undefined ? 'still not ended' : res).slice(0, 300));
    const sb = await said(B); for(const l of (Array.isArray(sb) ? sb.slice(nB) : [sb])) console.log('      Phone: ' + String(l).slice(0, 240));
    for(const l of ((await said(A)) || []).slice?.(nA) || []) console.log('      Laptop (all since the start): ' + String(l).slice(0, 240));
    console.log(at() + 'the Laptop\'s end: ' + JSON.stringify(await probe(A)) + '; the Phone\'s: ' + JSON.stringify(await probe(B)));
    if(await open()) console.log(at() + 'asked 1,000 bytes over the same connection: ' + JSON.stringify(await within(A.evaluate(()=> window.__peer.pull('Phone', 1000)), 40000)));
  };
  if(ONLY.includes('1')) await trial('1. The Phone serving 64 MB; Home pressed 4 s in; back after 70 s', A, 64 * 1048576, 'KEYCODE_HOME', 70, true);
  if(ONLY.includes('2')) await trial('2. The Phone receiving 32 MB; Home pressed 4 s in; back after 70 s', B, 32 * 1048576, 'KEYCODE_HOME', 70, true);
  if(ONLY.includes('3')) await trial('3. The Phone serving 64 MB; the power button pressed 4 s in (the screen off and locked)', A, 64 * 1048576, 'KEYCODE_POWER', 150, false);
  stay = null;
  // Leave the phone's Chrome as it was: the library left, this address's storage cleared, the tab closed.
  console.log(at() + 'tidying the phone\'s Chrome: ' + await within((async()=>{ await B.send('Storage.clearDataForOrigin', {origin: new URL(PAGE).origin, storageTypes: 'all'}); await B.close(); return 'storage cleared, tab closed'; })(), 8000));
  await b.close(); process.exit(0);
})().catch(e=>{ console.error(e); process.exit(1); });
