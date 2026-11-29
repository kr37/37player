// The gate for redraws nobody pressed for (2.7.036; desktop/PLAN-redraws.md,
// step 1). A redraw landing between a press and its release replaced what
// was pressed, and the press did nothing. With the gate, a background redraw
// waits for the release:
// - press Play, Next, a row, a playlist in column A, a row in the overlay
//   (another playlist looked at while one is loaded); a background redraw is
//   asked for; release: the click reaches what was pressed, and the redraw
//   follows straight after;
// - a volume drag across a background redraw keeps following the mouse;
// - the same with a finger (Chrome emulating a tablet);
// - five asks make one redraw; an ask for another screen draws nothing;
// - a press whose release never comes holds a redraw for 10 s at most.
// The clicks are stopped before they reach the app (a capture listener on
// the document records them). Each playlist starts with a long silence,
// which is started so the transport shows; no audio.
//   node redrawgate.js     (needs only the page server, ./serve.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
async function open(b, mobile){
  const p = await (await b.createBrowserContext()).newPage();
  if(mobile) await p.emulate({viewport: {width: 1024, height: 768, isMobile: true, hasTouch: true, deviceScaleFactor: 2}, userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'});
  else await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; window.__playableCheckMs = 600000; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await p.evaluate(()=>{
    const r = window.__dbg.getRoot(); const lib = [];
    for(let i=0;i<60;i++) lib.push({id:'t'+i, name:'Track '+i, artist:'A', album:'B', trackNo:i+1, duration:200, peaks:[0.15,0.15,0.15], filename:'t'+i+'.mp3', fileSize:4e6+i, sampleRate:44100, channels:2});
    r.library = lib;
    r.tree = [0,1,2,3].map(n=> ({id:'pl'+n, kind:'playlist', name:'List '+n, order:n, items: [{id:'s'+n, kind:'silence', name:'Silence', seconds: 900}].concat(lib.slice(n*10, n*10+20).map((t,k)=>({id:'e'+n+'_'+k, kind:'track', refId:t.id})))}));
    delete r.settings.starterPlaylistId;
    window.__dbg.setMode('playing');
  });
  await p.evaluate(()=>{ const row = [...document.querySelectorAll('#rail .playlist-row')].find(x=> /List 0/.test(x.textContent)); row && row.click(); }); await sleep(700);
  // Its first item, a silence, started: the transport is there (no audio needed).
  await p.evaluate(()=> document.getElementById('btnStartPlaylist').click()); await sleep(700);
  // Clicks are recorded, and stopped before the app's handlers (nothing plays).
  await p.evaluate(()=>{
    window.__clicks = [];
    document.addEventListener('click', (e)=>{
      const el = e.target.closest ? e.target.closest('#btnPlay, #btnNext, .item-row, .playlist-row') : null;
      window.__clicks.push(el ? (el.id || el.dataset.id || el.className) : e.target.tagName);
      if(window.__stopClicks) { e.stopPropagation(); e.preventDefault(); }
    }, true);
    window.__stopClicks = true;
    // Each new Playing screen has a new Play button: counted, frame by frame.
    window.__draws = 0; let last = document.getElementById('btnPlay');
    (function tick(){ const now = document.getElementById('btnPlay'); if(now !== last){ window.__draws++; window.__drawAt = performance.now(); last = now; } requestAnimationFrame(tick); })();
  });
  return p;
}
// Nothing waiting: no redraw asked for or held, and none for a moment.
const settle = async (p)=>{ for(let i=0;i<40;i++){ const n = await p.evaluate(()=> window.__draws); await sleep(150); if(await p.evaluate(()=> window.__draws) === n && !(await p.evaluate(()=> window.__redraw.held()))) return; } };
// Waits up to 2 s after a release for the redraw: how many came, and how
// long after the release the first did.
const afterRelease = async (p, upAt)=>{ for(let i=0;i<20;i++){ const g = await p.evaluate(()=> ({draws: window.__draws, at: window.__drawAt})); if(g.draws) { await sleep(300); const g2 = await p.evaluate(()=> window.__draws); return {draws: g2, ms: Math.round(g.at - upAt)}; } await sleep(100); } return {draws: 0, ms: '-'}; };
const center = (p, sel)=> p.evaluate((sel)=>{ const r = document.querySelector(sel).getBoundingClientRect(); return {x: r.left + r.width/2, y: r.top + r.height/2}; }, sel);
const reset = (p)=> p.evaluate(()=>{ window.__clicks = []; window.__draws = 0; });
const got = (p)=> p.evaluate(()=> ({clicks: window.__clicks, draws: window.__draws}));

(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await open(b, false);
  // --- a press with a background redraw asked for in the middle
  const pressCase = async (label, sel, want)=>{
    const c = await center(p, sel);
    const id = want || await p.evaluate((sel)=>{ const el = document.querySelector(sel); return el.dataset.id || el.className; }, sel);
    await p.mouse.move(c.x, c.y); await settle(p); await reset(p); await p.mouse.down();
    await p.evaluate(()=> window.__redraw.soon()); await sleep(400);
    const during = await got(p);
    await p.mouse.up(); const upAt = await p.evaluate(()=> performance.now()); await sleep(50);
    const at = await got(p);
    const after = await afterRelease(p, upAt);
    ok(during.draws === 0, label + ': no redraw while it\'s held down');
    ok(at.clicks.length === 1 && at.clicks[0] === id, label + ': the click reaches it (' + JSON.stringify(at.clicks) + ')');
    ok(after.draws === 1, label + ': the redraw follows the release (' + after.draws + ', ' + after.ms + ' ms after it)');
  };
  for(const [label, sel, want] of [['Play', '#btnPlay', 'btnPlay'], ['Next', '#btnNext', 'btnNext'], ['a row', '#playingTrackList .item-row:nth-child(6)', null], ['a playlist in column A', '#rail .playlist-row:nth-child(3)', null]]) await pressCase(label, sel, want);
  // The overlay (another playlist looked at while one is loaded): it's part
  // of Playing, drawn again with it, so the gate covers its rows too.
  await p.evaluate(()=>{ window.__stopClicks = false; const r = [...document.querySelectorAll('#rail .playlist-row')].find(x=> /List 1/.test(x.textContent)); r.click(); }); await sleep(700);
  await p.evaluate(()=>{ window.__stopClicks = true; });
  ok(await p.evaluate(()=> !!document.getElementById('plOverlayWrap')), 'the overlay is open on another playlist');
  await pressCase('a row in the overlay', '#plOverlayWrap .plov-list .item-row:nth-child(4)', null);
  await p.keyboard.press('Escape'); await sleep(300);
  // --- without the press, a redraw comes at once (next frame)
  await settle(p); await reset(p); await p.evaluate(()=> window.__redraw.soon()); await sleep(100);
  let g = await got(p); ok(g.draws === 1, 'nothing pressed: the redraw comes in the next frame');
  // --- merged
  await sleep(300); await reset(p);
  await p.evaluate(()=>{ for(let i=0;i<5;i++) window.__redraw.soon(); }); await sleep(300);
  g = await got(p); ok(g.draws === 1, 'five asks make one redraw (' + g.draws + ')');
  await sleep(300); await reset(p);
  await p.evaluate(()=> window.__redraw.soon('library')); await sleep(300);
  g = await got(p); ok(g.draws === 0, 'an ask for the Library\'s redraw draws nothing on Playing');
  // --- volume drag
  const s = await p.evaluate(()=>{ const r = document.getElementById('volSlider').getBoundingClientRect(); return {x: r.left, y: r.top + r.height/2, w: r.width}; });
  if(s.w > 20){
    await p.evaluate(()=>{ window.__stopClicks = false; });
    await p.mouse.move(s.x + s.w*0.9, s.y); await p.mouse.down(); await p.mouse.move(s.x + s.w*0.7, s.y, {steps: 3});
    await p.evaluate(()=> window.__redraw.soon()); await sleep(200);
    await p.mouse.move(s.x + s.w*0.3, s.y, {steps: 4});
    const v = await p.evaluate(()=> parseFloat(document.getElementById('volSlider').value) / parseFloat(document.getElementById('volSlider').max || 1));
    await p.mouse.up(); await sleep(500);
    ok(Math.abs(v - 0.3) < 0.08, 'a volume drag across a background redraw keeps following the mouse (' + v.toFixed(2) + ' of the way)');
    await p.evaluate(()=>{ window.__stopClicks = true; });
  } else ok(false, 'the volume slider is on screen');
  // --- a press whose release never comes
  await settle(p); await reset(p);
  await p.evaluate(()=>{ document.dispatchEvent(new PointerEvent('pointerdown', {pointerId: 77, pointerType: 'pen', bubbles: true})); window.__redraw.soon(); });
  await sleep(4000); g = await got(p);
  ok(g.draws === 0 && await p.evaluate(()=> window.__redraw.down()), 'a press with no release: the redraw waits (4 s)');
  await sleep(7000); g = await got(p);
  ok(g.draws === 1 && !(await p.evaluate(()=> window.__redraw.down())), 'and comes by 11 s: the press is let go after 10 s (' + g.draws + ')');
  // --- a finger (Chrome only: the WebKit and Firefox runs have no touch screen)
  const t = await open(b, true);
  if(!t.touchscreen){ console.log('     a finger: skipped (no touch screen in this browser\'s run)'); console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close(); process.exit(fails ? 1 : 0); }
  const tc = await center(t, '#btnPlay');
  await reset(t); await t.touchscreen.touchStart(tc.x, tc.y);
  await t.evaluate(()=> window.__redraw.soon()); await sleep(300);
  const td = await got(t);
  await t.touchscreen.touchEnd(); await sleep(700);
  g = await got(t);
  ok(td.draws === 0 && g.clicks.length === 1 && g.clicks[0] === 'btnPlay' && g.draws === 1, 'a finger on Play: no redraw while it\'s down, the tap reaches Play, the redraw after (' + JSON.stringify(g) + ')');
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
