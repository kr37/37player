// The Wi-Fi share's audit (desktop/AUDIT-wifi-share.md, 1.4): two pages of
// one library, connected, and one of them frozen in the middle of a
// transfer, as a phone freezes a page left in the background (Chrome's
// Page.setWebLifecycleState): first the one serving, then the one
// receiving. What each end says and when, and whether both recover.
//   FROZEN=1 ./meet.sh      (or: node meet-frozen.js "<join code>", with meet.sh's servers up)
const puppeteer = require('puppeteer-core');
const sleep = ms=> new Promise(r=> setTimeout(r, ms));
const CODE = process.argv[2], SYNC = process.env.SYNC_URL || 'http://127.0.0.1:8871/sync.php', PAGE = process.env.PAGE_URL || 'http://localhost:8862/37-player.html';
const clickText = (p, sel, src)=> p.evaluate((sel, src)=>{ const re = new RegExp(src); const el = [...document.querySelectorAll(sel)].find(e=> e.offsetParent !== null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const T0 = Date.now(), at = ()=> ((Date.now() - T0) / 1000).toFixed(1).padStart(6) + ' s ';
async function device(b, name){
  const ctx = await b.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log(name, 'PAGE ERROR:', e.message));
  await p.goto(PAGE, {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(b=> b.click())); await sleep(300);
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  await p.evaluate((c, u, n)=> window.__dbg3.join(u, c, n), CODE, SYNC, name); await sleep(3000);
  await p.evaluate(()=> window.__peer.meet(true));
  p.cdp = await p.createCDPSession();
  return p;
}
const said = async (p, from)=> (await p.evaluate(()=> window.__peer.said())).slice(from || 0);
const show = async (p, label, from)=>{ for(const l of await said(p, from)) console.log('      ' + label + ': ' + String(l).slice(0, 260)); };
const links = p=> p.evaluate(()=> JSON.stringify(window.__peer.links().map(l=> ({name: l.name, state: l.state, busy: l.busy}))));
const open = p=> p.evaluate(()=> window.__peer.links().some(l=> l.state === 'open'));
const freeze = (p, on)=> p.cdp.send('Page.setWebLifecycleState', {state: on ? 'frozen' : 'active'});
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'], protocolTimeout: 600000});
  const A = await device(b, 'Laptop'), B = await device(b, 'Phone');
  await A.evaluate(()=> window.__peer.look()); await B.evaluate(()=> window.__peer.look()); await sleep(1500);
  const connect = async ()=>{ const c = A.evaluate(()=> window.__peer.connect('Phone', {byHand: true})); await sleep(1500); await B.evaluate(()=> window.__peer.look()); return c; };
  console.log(at() + 'connected: ' + JSON.stringify(await connect()));
  let r = await A.evaluate(()=> window.__peer.pull('Phone', 20 * 1048576)); console.log(at() + '20 MB, both awake: ' + JSON.stringify(r));

  console.log('\n1. The Phone, serving 64 MB, is frozen 150 ms after the Laptop asks');
  let nA = (await said(A)).length, nB = (await said(B)).length, t = Date.now();
  const pull = A.evaluate(()=> window.__peer.pull('Phone', 64 * 1048576));
  await sleep(150); await freeze(B, true); console.log(at() + 'frozen');
  r = await pull; console.log(at() + 'the Laptop\'s request ended after ' + ((Date.now() - t) / 1000).toFixed(1) + ' s: ' + JSON.stringify(r).slice(0, 300));
  console.log(at() + 'the Laptop\'s connections: ' + await links(A)); await show(A, 'Laptop', nA); nA = (await said(A)).length;
  t = Date.now(); r = await A.evaluate(()=> window.__peer.pull('Phone', 1000)); console.log(at() + 'asked again while it is still frozen, ended after ' + ((Date.now() - t) / 1000).toFixed(1) + ' s: ' + JSON.stringify(r).slice(0, 300));
  console.log(at() + 'the Laptop\'s connections: ' + await links(A)); await show(A, 'Laptop', nA); nA = (await said(A)).length;
  await freeze(B, false); console.log(at() + 'the Phone awake again'); await sleep(3000);
  console.log(at() + 'the Phone\'s connections: ' + await links(B) + '; the Laptop\'s: ' + await links(A)); await show(B, 'Phone', nB); await show(A, 'Laptop', nA);
  r = await open(A) ? await A.evaluate(()=> window.__peer.pull('Phone', 1000)) : 'no connection'; console.log(at() + 'asked once more: ' + JSON.stringify(r).slice(0, 200));

  if(!(await open(A))){ await sleep(1000); console.log(at() + 'connected again: ' + JSON.stringify(await connect())); }
  console.log('\n2. The Phone, receiving 64 MB, is frozen 150 ms after it asks, for 75 s');
  nA = (await said(A)).length; nB = (await said(B)).length; t = Date.now();
  let res = null; const pull2 = B.evaluate(()=> window.__peer.pull('Laptop', 64 * 1048576)).then(x=>{ res = x; }, e=>{ res = {threw: String(e)}; });
  await sleep(150); await freeze(B, true); console.log(at() + 'frozen');
  for(const s of [5, 35, 70]){ await sleep(Math.max(0, s * 1000 - (Date.now() - t))); console.log(at() + 'the Laptop\'s connections: ' + await links(A)); await show(A, 'Laptop', nA); nA = (await said(A)).length; }
  await sleep(5000); await freeze(B, false); console.log(at() + 'the Phone awake again'); await sleep(4000); await pull2;
  console.log(at() + 'the Phone\'s request: ' + JSON.stringify(res).slice(0, 300)); await show(B, 'Phone', nB); await show(A, 'Laptop', nA);
  console.log(at() + 'the Phone\'s connections: ' + await links(B) + '; the Laptop\'s: ' + await links(A));
  await b.close();
})().catch(e=>{ console.error(e); process.exit(1); });
