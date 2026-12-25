// One window of 37 Player at a time (2.11.015, 2.11.016; TODO.md #13.5,
// kr37 19 Dec 2026). A second tab or window doesn't open the library: it
// stands aside, with "Use it here instead". Asked while the first plays, the
// first stays and keeps playing; not playing, it saves, reloads standing
// aside, and the second opens the library. A window standing aside opens it
// once the other has closed and it's shown or given the focus. A reload of
// the window that has it, with another standing aside, keeps it there
// (2.11.016: a tab standing aside no longer waits in the lock's queue). A
// window that takes over opens the library last used, after a switch of
// library in the other. A window that doesn't answer (asleep) is said to be
// so. Then as Safari before 15.4 (no Web Locks, no BroadcastChannel): the
// windows ask each other through localStorage, and one that was asleep
// stands aside when another has taken it. Last, the test copy's warn mode:
// a second window opens the library anyway, and says it would have stood
// aside.
//   node onewindow.js     (needs www/ten.mp3; only the page server)
const puppeteer = require('puppeteer-core');
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const waitFor = async(p, fn, ms, arg)=>{ for(let t=0; t<ms; t+=200){ if(await p.evaluate(fn, arg).catch(()=>false)) return true; await sleep(200); } return false; };
const APP = 'http://localhost:8861/37-player.html';
const page = (p)=> p.evaluate(()=>{ const el = document.getElementById('oneWindowPage'); return el ? {title: el.querySelector('h3').textContent, state: el.querySelector('.ow-state').textContent, hint: el.querySelector('.ow-hint').textContent} : null; });
const role = (p)=> p.evaluate(()=> window.__ow && window.__ow.role());
const tracks = (p)=> p.evaluate(()=> window.__dbg.getRoot().library.length);

async function open(ctx, name, opts){
  opts = opts || {};
  const p = await ctx.newPage(); await p.setViewport({width:1200, height:850});
  p.on('pageerror', e=>{ console.log(name, 'PAGE ERROR:', e.message); fails++; });
  p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument((noLocks, guard)=>{
    if(guard) window.__p37WindowGuard = guard;
    window.__owAskMs = 600; window.__owAnswerMs = 2000; window.__owReleaseMs = 8000;
    window.__noAutoConverter = true; window.__playableCheckMs = 600000;
    if(noLocks){ Object.defineProperty(Navigator.prototype, 'locks', {get: ()=> undefined, configurable: true}); delete window.BroadcastChannel; }
  }, !!opts.noLocks, opts.guard || null); // (the test copy's own is the real guard since 2.11.018)
  await p.goto(APP, {waitUntil: 'domcontentloaded'});
  await sleep(1500);
  if(opts.welcome !== false){
    for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$','^OK$','^Close$']){ await clickText(p, '.modal button', x); await sleep(250); }
    await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  }
  return p;
}
const useHere = (p)=> p.evaluate(()=> document.getElementById('owUseHere').click());
// Shown again or given the focus (headless Chrome doesn't hand the focus about, so the event is sent too).
const focus = async (p)=>{ await p.bringToFront().catch(()=>{}); await p.evaluate(()=> window.dispatchEvent(new Event('focus'))); };
const reloading = async (p, fn, arg)=>{ const nav = p.waitForNavigation({waitUntil: 'domcontentloaded', timeout: 20000}); await p.evaluate(fn, arg).catch(()=>{}); await nav; await sleep(1500); };
const libId = (p)=> p.evaluate(()=> window.__lib.id());

(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  try{
  // ---- With Web Locks (Chrome, Firefox, Safari 15.4 and later) ----
  const ctx = await b.createBrowserContext();
  const A = await open(ctx, 'A');
  ok(await role(A) === 'holder' && !(await page(A)) && await A.evaluate(()=> window.__ow.read()), 'the first window has the library (' + await role(A) + ')');
  await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.library = []; r.tree = [{id:'pl1', kind:'playlist', name:'P', items:[]}]; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  await A.evaluate(async()=>{ const blob = await (await fetch('/ten.mp3')).blob(); window.__impDone = false; window.__conv.importFiles([new File([blob], 'ten.mp3')], window.__dbg.getRoot().tree[0], null, true).then(()=> window.__impDone = true); });
  ok(await waitFor(A, ()=> window.__impDone === true, 90000), 'a recording imported in the first window');
  await A.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  const itemId = await A.evaluate(async()=>{ await window.__dbg.saveState(); window.__dbg.setMode('playing'); const id = window.__dbg.getRoot().tree[0].items[0].id; window.__play(id); return id; });
  ok(await waitFor(A, ()=> !document.getElementById('audioEl').paused && document.getElementById('audioEl').currentTime > 0.3, 10000), 'it plays in the first window');

  const B = await open(ctx, 'B', {welcome: false});
  let pg = await page(B);
  ok(!!pg && pg.title === 'PujaPlayer is open in another tab or window', 'a second window stands aside (' + (pg && pg.title) + ')');
  ok(await role(B) === 'aside' && !(await B.evaluate(()=> window.__ow.read())) && await tracks(B) === 0, 'and reads nothing of the library');
  ok(pg && /playing there/.test(pg.state), 'it says the other is playing (' + (pg && pg.state) + ')');
  ok(await B.evaluate(()=> !document.getElementById('modalBackdrop').classList.contains('show')), 'no welcome or other dialog behind it');
  ok(await B.evaluate(()=> window.__37aside === true), 'the start watchdog is told it waits on a person');
  ok(/stands aside/.test(await B.evaluate(()=> window.__bglog().join('\n'))), 'the background log says so');

  // Use it here instead, while the first plays: it stays, still playing.
  const t0 = await A.evaluate(()=> document.getElementById('audioEl').currentTime);
  await useHere(B);
  ok(await waitFor(B, ()=> /so it stays there/.test(document.querySelector('#oneWindowPage .ow-state').textContent), 5000), 'asked while it plays: it stays there, and says so (' + (await page(B) || {}).state + ')');
  await sleep(800);
  ok(await A.evaluate((t0)=> !document.getElementById('audioEl').paused && document.getElementById('audioEl').currentTime > t0 + 0.5, t0) && await role(A) === 'holder', 'and the first window carries on playing');
  ok(/stays \(playing\)/.test(await A.evaluate(()=> window.__bglog().join('\n'))), 'its log says why it stayed');

  // A copy into another library under way: it stays too.
  await A.evaluate(()=>{ window.__pause(); window.__ow.copying(true); }); await sleep(2600); // (the 2 s after playing)
  await useHere(B);
  ok(await waitFor(B, ()=> /copying to another library/.test(document.querySelector('#oneWindowPage .ow-state').textContent), 5000), 'while a copy runs there, it stays and says so');
  ok(await role(A) === 'holder', 'the first window still has it');
  await A.evaluate(()=> window.__ow.copying(false));

  // Paused: it saves, stands aside, and the second opens the library.
  const pos = await A.evaluate(()=> document.getElementById('audioEl').currentTime);
  await useHere(B);
  ok(await waitFor(B, ()=> !document.getElementById('oneWindowPage') && window.__ow.role() === 'holder' && window.__ow.read(), 15000), 'not playing: the second window opens the library');
  ok(await tracks(B) === 1 && await B.evaluate((id)=> window.__dbg.getRoot().session.currentItemId === id, itemId), 'with the track, and Playing\'s place (' + pos.toFixed(1) + ' s) put back');
  ok(await B.evaluate(()=> window.__37aside === false), 'the watchdog counts again');
  ok(await waitFor(A, ()=> !!document.getElementById('oneWindowPage') && window.__ow.role() === 'aside', 8000), 'the first window reloaded, standing aside');
  pg = await page(A);
  ok(pg && pg.title === 'PujaPlayer is now open in another tab or window' && await tracks(A) === 0 && !(await A.evaluate(()=> window.__ow.read())), 'it says it moved, and holds no library (' + (pg && pg.title) + ')');
  ok(/stood aside/.test(await A.evaluate(()=> window.__bglog().join('\n'))), 'its log says it stood aside');

  // The one that has it closed: the one standing aside opens it once it's shown again.
  // Closing the page in front shows the one beside it, which opens the
  // library itself: shown before the closing page has let go of the lock,
  // it waits for it a moment (2.11.017). Chrome only; the others are given
  // the focus.
  await B.close();
  const byItself = await waitFor(A, ()=> window.__ow.role() === 'holder', 3000);
  if(!process.env.ENGINE || process.env.ENGINE === 'chromium') ok(byItself, 'closing the page in front shows the first, which opens the library by itself');
  if(!byItself) await focus(A);
  ok(await waitFor(A, ()=> !document.getElementById('oneWindowPage') && window.__ow.role() === 'holder' && window.__ow.read(), 8000), 'shown again, the first opens the library');
  ok(await tracks(A) === 1, 'with its track');

  // A reload isn't another window, and doesn't hand 37 Player to a tab standing aside (2.11.016).
  const C = await open(ctx, 'C', {welcome: false});
  ok(!!(await page(C)) && await role(C) === 'aside', 'a third window stands aside');
  await A.bringToFront().catch(()=>{});
  await A.reload({waitUntil: 'domcontentloaded'}); await sleep(1500);
  ok(await role(A) === 'holder' && !(await page(A)) && await A.evaluate(()=> window.__ow.read()), 'a reload of the one that has it opens the library again, with no page in between');
  ok(await role(C) === 'aside' && !!(await page(C)) && !(await C.evaluate(()=> window.__ow.read())), 'and the tab standing aside is still aside');
  // Leaving (pagehide), it no longer answers "who has it?": the tab shown
  // next as it closes waits for the lock instead (2.11.018; kr37, 19 Dec 2026).
  ok(await C.evaluate(()=> window.__ow.ask(1000)) === 'here', 'the one that has it answers "who has it?"');
  await A.evaluate(()=> window.dispatchEvent(new PageTransitionEvent('pagehide', {persisted: false})));
  ok(await C.evaluate(()=> window.__ow.ask(1000)) === null, 'once it\'s leaving (pagehide), it doesn\'t');
  await A.reload({waitUntil: 'domcontentloaded'}); await sleep(1500);
  ok(await role(A) === 'holder' && await C.evaluate(()=> window.__ow.ask(1000)) === 'here', 'reloaded, it answers again');

  // A switch of library there; the one standing aside, taking over, opens the library last used.
  await reloading(A, ()=> window.__lib.create('Second'));
  await A.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())).catch(()=>{});
  const second = await libId(A);
  ok(second !== 'main' && await role(A) === 'holder' && await role(C) === 'aside', 'a switch of library keeps it in the same window (' + second + ')');
  await useHere(C);
  ok(await waitFor(C, (id)=> window.__ow && window.__ow.role() === 'holder' && window.__ow.read() && window.__lib.id() === id && !document.getElementById('oneWindowPage'), 20000, second), 'the window taking over opens the library last used, not the one it had when it loaded (' + await libId(C).catch(()=> '?') + ')');
  ok(/library last used/.test(await C.evaluate(()=> window.__bglog().join('\n'))), 'and its log says so');
  ok(await waitFor(A, ()=> !!document.getElementById('oneWindowPage') && window.__ow.role() === 'aside', 8000), 'the other stood aside');

  // A window that doesn't answer (asleep in the background): said so.
  await C.evaluate(()=>{ window.__owDeaf = true; });
  const C2w = await open(ctx, 'C2w', {welcome: false});
  ok(!!(await page(C2w)) && await role(C2w) === 'aside', 'beside a window that doesn\'t answer, a new one still stands aside');
  await useHere(C2w);
  ok(await waitFor(C2w, ()=> /didn't answer/.test(document.querySelector('#oneWindowPage .ow-state').textContent), 5000), 'and says the other didn\'t answer (' + (await page(C2w) || {}).state + ')');
  await C.close(); await A.close();
  await focus(C2w);
  ok(await waitFor(C2w, ()=> !document.getElementById('oneWindowPage') && window.__ow.role() === 'holder' && window.__ow.read(), 8000), 'once it\'s closed, the new one opens the library when shown');
  ok(await libId(C2w) === second, 'the library last used');
  // Keys stay on the page: another window, standing aside, takes no Space.
  const D = await open(ctx, 'D', {welcome: false});
  await D.screenshot({path: 'shots/onewindow-aside.png'});
  ok(await D.evaluate(()=> document.activeElement && document.activeElement.id === 'owUseHere'), 'the button has the focus');
  await D.evaluate(()=>{ document.activeElement.blur(); window.__keysSeen = 0; document.addEventListener('keydown', ()=> window.__keysSeen++); });
  await D.keyboard.press('Space'); await D.keyboard.press('KeyE'); await sleep(300);
  ok(!!(await page(D)) && await D.evaluate(()=> window.__keysSeen === 0 && document.getElementById('audioEl').paused), 'a window standing aside takes no shortcut keys');
  await C2w.close(); await D.close();
  await ctx.close();

  // ---- Safari before 15.4: no Web Locks, no BroadcastChannel ----
  const ctx2 = await b.createBrowserContext();
  const A2 = await open(ctx2, 'A2', {noLocks: true});
  ok(await A2.evaluate(()=> !('BroadcastChannel' in window) && !navigator.locks && !window.__ow.locks()), 'as Safari before 15.4 (no Web Locks, no BroadcastChannel)');
  ok(await role(A2) === 'holder' && await A2.evaluate(()=> window.__ow.read()), 'nobody answered: the first window has the library');
  ok(await A2.evaluate(()=>{ const r = JSON.parse(localStorage.getItem('37player.window.owner') || 'null'); return !!r; }), 'and says so in the owner record');
  const B2 = await open(ctx2, 'B2', {noLocks: true, welcome: false});
  ok(!!(await page(B2)) && await role(B2) === 'aside' && !(await B2.evaluate(()=> window.__ow.read())), 'the first answered: a second window stands aside');
  await useHere(B2);
  ok(await waitFor(B2, ()=> !document.getElementById('oneWindowPage') && window.__ow.role() === 'holder' && window.__ow.read(), 15000), 'Use it here instead: the second opens the library');
  ok(await waitFor(A2, ()=> !!document.getElementById('oneWindowPage') && window.__ow.role() === 'aside' && !window.__ow.read(), 8000), 'and the first stands aside, its library unread');
  await B2.close(); await sleep(300);
  await focus(A2);
  ok(await waitFor(A2, ()=> !document.getElementById('oneWindowPage') && window.__ow.role() === 'holder' && window.__ow.read(), 8000), 'shown again, nobody answers: the first opens the library');
  // A reload of the one that has it, another standing aside: it keeps it ("gone" isn't taken as a turn).
  const X2 = await open(ctx2, 'X2', {noLocks: true, welcome: false});
  ok(await role(X2) === 'aside', 'another window stands aside');
  await A2.reload({waitUntil: 'domcontentloaded'}); await sleep(2000);
  ok(await role(A2) === 'holder' && !(await page(A2)) && await role(X2) === 'aside', 'a reload of the one that has it keeps it there');
  await X2.close();
  // A window asleep: another takes it, and the sleeper stands aside.
  await A2.evaluate(()=>{ window.__owDeaf = true; });
  const C2 = await open(ctx2, 'C2', {noLocks: true, welcome: false});
  ok(!(await page(C2)) && await role(C2) === 'holder', 'beside a window asleep, a new one takes the library');
  ok(await waitFor(A2, ()=> !!document.getElementById('oneWindowPage') && window.__ow.role() === 'aside', 10000), 'and the one asleep stands aside once it hears');
  ok(/wasn't answering/.test(await A2.evaluate(()=> window.__bglog().join('\n'))) || /stood aside/.test(await A2.evaluate(()=> window.__bglog().join('\n'))), 'its log says why');
  await ctx2.close();

  // ---- The test copy's warn mode ----
  const ctx3 = await b.createBrowserContext();
  const A3 = await open(ctx3, 'A3', {guard: 'warn'});
  const B3 = await open(ctx3, 'B3', {guard: 'warn'});
  ok(await B3.evaluate(()=> window.__p37WindowGuard === 'warn' && window.__p37WouldStandAside === 1 && window.__ow.read() && !document.getElementById('oneWindowPage')), 'warn mode: a second window opens the library, and counts that it would have stood aside');
  ok(await role(A3) === 'holder', 'the first still has the lock');
  await ctx3.close();
  } finally { await b.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
