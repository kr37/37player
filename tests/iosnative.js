// The iOS app's own player as the page's main player (2.10.003): the
// page, marked by the plugin (window.__p37NativeAudio), plays through a
// stand-in for its audio element; the app's player holds the playlist and
// is the only thing that moves on; the page follows it, also after being
// off screen. A fake app's player here (its own clock: a track lasts 3 s)
// on top of the stand-in shell, the page as an iPad. Needs www/ten.mp3.
//   node iosnative.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
const SHELL = fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modalText = (p)=> p.evaluate(()=> [...document.querySelectorAll('.modal')].filter(m=> m.offsetParent !== null).map(m=> m.innerText).join(' | '));
const waitModal = async (p, re, ms)=>{ for(let i = 0; i < (ms || 15000) / 200; i++){ const tx = await modalText(p).catch(()=> ''); if(re.test(tx)) return tx; await sleep(200); } return ''; };
const waitFor = async(p, fn, ms)=>{ for(let t=0; t<ms; t+=100){ if(await p.evaluate(fn).catch(()=>false)) return true; await sleep(100); } return false; };

// The fake app's player, answering p37_native_* as the Swift one does.
function fakeNative(){
  window.__p37NativeAudio = true;
  const N = window.__nat = {calls: [], items: [], index: 0, pos: 0, playing: false, has: false, atEnd: false, active: false, log: [], seq: 0, trackLen: 3};
  const cur = ()=> N.items[N.index];
  const note = s=>{ N.seq++; N.log.push([N.seq, s]); };
  const go = (i, at, play)=>{
    if(i >= N.items.length){ N.atEnd = true; N.playing = false; N.index = N.items.length - 1; note('end of the playlist'); return; }
    N.atEnd = false; N.index = Math.max(0, i); N.pos = at || 0;
    const it = cur(); N.playing = it.kind === 'stop' ? false : !!play;
    note((play ? 'start ' : 'queued ') + it.kind + ' ' + it.id);
  };
  N.go = go;
  setInterval(()=>{
    if(!N.has || !N.playing || N.atEnd) return;
    N.pos += 0.1;
    const it = cur(), len = it.kind === 'track' ? N.trackLen : it.seconds;
    if(N.pos >= len) go(N.index + 1, 0, true);
  }, 100);
  N.resume = ()=>{ if(N.atEnd) return; if(cur().kind === 'stop') go(N.index + 1, 0, true); else N.playing = true; };
  const st = ()=>{ const it = cur(); return {has: N.has, id: it ? it.id : null, kind: it ? it.kind : null, index: N.index, position: N.pos, duration: it ? (it.kind === 'track' ? N.trackLen : it.seconds || 0) : 0, playing: N.playing, atEnd: N.atEnd, failed: null, active: N.active, logTo: N.seq, log: []}; };
  const orig = window.__TAURI_INTERNALS__.invoke;
  const inv = async (cmd, args, opts)=>{
    if(cmd === 'p37_shell_info'){ const r = await orig(cmd, args, opts); r.native_audio = true; return r; }
    if(cmd === 'p37_native_play'){ N.calls.push({cmd, index: args.index, position: args.position, playing: args.playing, items: args.items}); N.items = args.items; N.has = true; N.active = true; go(args.index, args.position, args.playing); return null; }
    if(cmd === 'p37_native_update'){ N.calls.push({cmd, index: args.index, items: args.items}); N.items = args.items; if(args.index >= 0) N.index = args.index; return null; }
    if(cmd === 'p37_native_cmd'){
      const c = args.cmd;
      if(c !== 'state' && c !== 'relayout') N.calls.push({cmd: c, value: args.value});
      if(c === 'state'){ const s = st(); s.log = N.log.filter(x=> x[0] > (args.value || 0)).map(x=> x[1]); return s; }
      if(c === 'pause') N.playing = false;
      if(c === 'resume'){ N.active = true; N.resume(); }
      if(c === 'release'){ N.playing = false; N.active = false; N.releasedAt = performance.now(); }
      if(c === 'seek') N.pos = args.value;
      return st();
    }
    return orig(cmd, args, opts);
  };
  window.__TAURI_INTERNALS__.invoke = inv;
  if(window.__TAURI__ && window.__TAURI__.core) window.__TAURI__.core.invoke = inv;
}
const hide = (p, on)=> p.evaluate(on=>{
  Object.defineProperty(document, 'hidden', {get: ()=> on, configurable: true});
  Object.defineProperty(document, 'visibilityState', {get: ()=> on ? 'hidden' : 'visible', configurable: true});
  document.dispatchEvent(new Event('visibilitychange'));
}, on);
const nat = p=> p.evaluate(()=>{ const N = window.__nat, it = N.items[N.index]; return {id: it && it.id, kind: it && it.kind, playing: N.playing, atEnd: N.atEnd, pos: N.pos, calls: N.calls.map(c=> c.cmd + (c.index !== undefined ? '@' + c.index : '') + (c.playing !== undefined ? (c.playing ? '+' : '-') : '') + (c.value !== undefined && c.cmd === 'seek' ? '=' + c.value : ''))}; });
const st = p=> p.evaluate(()=> window.__st());

(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  const p = await (await b.createBrowserContext()).newPage();
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.accept());
  await p.emulate({viewport: {width: 1024, height: 768, isMobile: true, hasTouch: true, deviceScaleFactor: 1}, userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) Mobile'});
  await p.evaluateOnNewDocument((shell, fake)=>{
    window.__noAutoConverter = true; window.__fakeShellNoPlace = true;
    (0, eval)(shell);
    (0, eval)('(' + fake + ')()');
    // Every WebKit player the page starts, counted (the app's player should be the only sound).
    window.__webPlays = 0; const pl = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function(){ window.__webPlays++; window.__webPlayIds = (window.__webPlayIds || []).concat(this.id || '?'); return pl.apply(this, arguments); };
  }, SHELL, fakeNative.toString());
  await p.goto(APP, {waitUntil: 'domcontentloaded'});
  await waitModal(p, /Where should your libraries live/);
  await clickText(p, '.modal button', '^Use this place$'); await sleep(1500);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await sleep(1000);
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.library = []; r.tree = [{id:'pl1', kind:'playlist', name:'P', items:[]}]; delete r.settings.starterPlaylistId; r.settings.levelMode = 'off'; await window.__dbg.saveState(); });
  await p.evaluate(async()=>{ const blob = await (await fetch('/ten.mp3')).blob(); window.__impDone = false; window.__conv.importFiles([new File([blob], 'ten.mp3')], window.__dbg.getRoot().tree[0], null, true).then(()=> window.__impDone = true); });
  await waitFor(p, ()=> window.__impDone === true, 90000);
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await p.evaluate(async()=>{
    const r = window.__dbg.getRoot(), tk = r.library[0].id;
    r.tree[0].items = [{id:'a', kind:'track', refId: tk, order:0}, {id:'s1', kind:'silence', seconds: 2, name: 'Pause', order:1}, {id:'b', kind:'track', refId: tk, order:2}, {id:'st', kind:'stop', name:'Teaching', order:3}, {id:'c', kind:'track', refId: tk, order:4}];
    await window.__dbg.saveState(); window.__dbg.setMode('playing');
  });
  await sleep(800);
  ok(await p.evaluate(()=> !!document.getElementById('audioEl')._p37native), 'the main player is the stand-in');

  // Play: the app's player gets the playlist from the item.
  await p.evaluate(()=> window.__play('a'));
  await waitFor(p, ()=> window.__nat.calls.some(c=> c.cmd === 'p37_native_play'), 8000);
  let n = await nat(p), s = await st(p);
  const first = await p.evaluate(()=> window.__nat.calls.find(c=> c.cmd === 'p37_native_play'));
  ok(first && first.index === 0 && first.playing && first.items.length === 5, 'Play gives the app\'s player the playlist from item 1, playing (' + JSON.stringify(n.calls) + ')');
  ok(first && first.items[0].root && first.items[0].path && typeof first.items[0].db === 'number' && first.items[1].seconds === 2 && first.items[3].kind === 'stop', 'tracks as their files with a gain in dB, silences with their length, stops (' + JSON.stringify(first && first.items[0]) + ')');
  await sleep(1000); s = await st(p);
  ok(!s.paused && s.t > 0.5 && s.cur === 'a', 'Playing shows the track playing, its time running (' + s.t.toFixed(2) + ')');

  // The app's player moves on to the silence; the page follows.
  ok(await waitFor(p, ()=> window.__st().cur === 's1' && window.__st().sil, 5000), 'the page follows the app\'s player into the silence');
  n = await nat(p);
  ok(n.calls.filter(c=> /^p37_native_play/.test(c)).length === 1 && !n.calls.includes('pause'), 'following sends the app\'s player nothing (' + JSON.stringify(n.calls) + ')');

  // Off screen (the page suspended in the app): the app's player carries on alone.
  await hide(p, true);
  await waitFor(p, ()=> window.__nat.items[window.__nat.index].kind === 'stop', 12000);
  n = await nat(p); s = await st(p);
  ok(n.kind === 'stop' && !n.playing, 'off screen, the app\'s player went through the silence and the track to the stop (' + n.id + ')');
  ok(s.cur === 's1', 'the page, off screen, didn\'t move or push (' + s.cur + ', ' + JSON.stringify(n.calls) + ')');
  ok(n.calls.filter(c=> /^p37_native_play/.test(c)).length === 1, 'no play from the page while off screen');
  // Back on screen: the page catches up.
  await hide(p, false);
  ok(await waitFor(p, ()=> window.__st().cur === 'st', 3000), 'back on screen, the page is at the stop');
  // The lock screen's Play goes on past it.
  await p.evaluate(()=> window.__nat.resume());
  ok(await waitFor(p, ()=> window.__st().cur === 'c' && !window.__st().paused, 3000), 'the lock screen\'s Play at the stop: the page follows to the next track, playing');
  await p.evaluate(()=>{ window.__nat.trackLen = 60; }); // (time for what follows)
  // Off screen, the 5 s save asks the app's player (report 2026-12-17-151716-46f441): the page's
  // clock follows it, and its item and place are what's saved for a restart.
  await hide(p, true); await sleep(500);
  await p.evaluate(()=>{ window.__nat.pos = 30; }); // the lock screen's forward, three times
  await sleep(6000);
  const hc = await p.evaluate(()=>{ const s = window.__dbg.getRoot().session || {}; return {t: document.getElementById('audioEl').currentTime, n: window.__nat.pos, item: s.currentItemId, saved: s.positionSeconds}; });
  ok(Math.abs(hc.t - hc.n) < 1.5, 'off screen, the page\'s clock follows the app\'s player after a skip on the lock screen (page ' + hc.t.toFixed(1) + ', player ' + hc.n.toFixed(1) + ')');
  ok(hc.item === 'c' && Math.abs(hc.saved - hc.n) < 6, 'and the place saved for a restart is the player\'s (' + hc.item + ' at ' + hc.saved + ', player ' + hc.n.toFixed(1) + ')');
  const moved = await p.evaluate(()=>{ const N = window.__nat; const i = N.items.findIndex(x=> x.id !== 'c' && x.kind === 'track'); N.go(i, 0, true); return N.items[N.index].id; });
  await sleep(6000);
  const hs = await p.evaluate(()=>{ const s = window.__dbg.getRoot().session || {}; return {item: s.currentItemId, saved: s.positionSeconds, page: String(window.__st().cur)}; });
  ok(hs.item === moved && hs.page === 'c', 'the player moved on off screen: its item is saved, though the page waits for the screen to follow (' + JSON.stringify(hs) + ', player on ' + moved + ')');
  await p.evaluate(()=>{ const N = window.__nat; N.go(N.items.findIndex(x=> x.id === 'c'), 31, true); }); // (back on c for what follows)
  await hide(p, false); await sleep(800);

  // The page's own buttons press the app's player's.
  await p.evaluate(()=> window.__pause());
  await sleep(400); n = await nat(p); s = await st(p);
  ok(n.calls.includes('pause') && !n.playing && s.paused, 'Pause here pauses the app\'s player (' + JSON.stringify(n.calls.slice(-3)) + ')');
  await p.evaluate(()=>{ document.getElementById('audioEl').currentTime = 1.5; });
  await sleep(300); n = await nat(p);
  ok(n.calls.includes('seek=1.5') && Math.abs(n.pos - 1.5) < 0.01, 'a seek here moves the app\'s player');
  await p.evaluate(()=> document.getElementById('audioEl').play());
  await sleep(400); n = await nat(p); s = await st(p);
  ok(n.calls.includes('resume') && n.playing && !s.paused, 'Play here resumes it');
  // A paused-then-resumed track from the lock screen: the page hears it.
  await p.evaluate(()=>{ window.__nat.playing = false; }); await sleep(900); s = await st(p);
  ok(s.paused, 'a pause made on the lock screen shows here');
  await p.evaluate(()=>{ window.__nat.playing = true; }); await sleep(900); s = await st(p);
  ok(!s.paused, 'and its play, without the page\'s guard pausing it again');
  // A change of the playing playlist's loudness goes to the app's player.
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.settings.levelMode = 'track'; await window.__dbg.saveState(); });
  ok(await waitFor(p, ()=> window.__nat.calls.some(c=> c.cmd === 'p37_native_update'), 3000), 'a loudness change updates the app\'s player\'s playlist');

  // A preview played over it: the app's player lets go first, keeping its place; Playing shows it paused there.
  // Pressed again, the track playing starts again from its start (not resumed where it was).
  await p.evaluate(()=>{ window.__nat.pos = 20; window.__play('c'); });
  await sleep(600); n = await nat(p);
  ok(n.id === 'c' && n.pos < 2 && n.calls.slice(-1)[0] === 'p37_native_play@4+', 'pressing the track playing plays it again from its start (' + n.pos.toFixed(1) + ', ' + JSON.stringify(n.calls.slice(-2)) + ')');
  await waitFor(p, ()=> window.__nat.items[window.__nat.index].id === 'c' && window.__nat.playing && window.__nat.pos > 5 && window.__st().t > 4.5, 10000);
  await p.evaluate(async()=>{ const a = document.getElementById('edPreviewAudio'); a.src = URL.createObjectURL(await (await fetch('/ten.mp3')).blob()); /* from a blob: WebKit on GitHub refuses the address */ const t0 = performance.now(); await a.play(); window.__prevPlayedAt = t0; window.__prevAfterRelease = window.__nat.releasedAt != null; });
  await sleep(900); n = await nat(p); s = await st(p);
  const prev = await p.evaluate(()=> ({after: window.__prevAfterRelease, playing: !document.getElementById('edPreviewAudio').paused}));
  ok(n.calls.slice(-1)[0] === 'release' && prev.after && prev.playing, 'a preview asks the app\'s player to let go before it plays, and plays (' + JSON.stringify(n.calls.slice(-2)) + ')');
  ok(s.paused && s.t > 4.5, 'Playing shows its track paused where it was, not at 0:00 (' + s.t.toFixed(2) + ')');
  await p.evaluate(()=> document.getElementById('edPreviewAudio').play());
  await sleep(300); n = await nat(p);
  ok(n.calls.filter(c=> c === 'release').length === 1, 'a second preview play doesn\'t ask again (the player has let go)');
  await p.evaluate(()=> document.getElementById('audioEl').play());
  await sleep(600); n = await nat(p); s = await st(p);
  ok(n.playing && n.calls.slice(-1)[0] === 'resume' && !s.paused && await p.evaluate(()=> document.getElementById('edPreviewAudio').paused), 'Play on Playing takes the sound back and the preview stops');
  await p.evaluate(()=>{ window.__nat.trackLen = 3; });

  // The end of the playlist.
  ok(await waitFor(p, ()=> window.__nat.atEnd && !window.__st().cur, 6000), 'at the playlist\'s end the page ends too');
  // A silence started here plays there.
  await p.evaluate(()=> window.__play('s1'));
  await sleep(600); n = await nat(p);
  ok(n.calls.slice(-1)[0] === 'p37_native_play@1+' && n.kind === 'silence' && n.playing, 'a silence started here starts there (' + JSON.stringify(n.calls.slice(-2)) + ')');
  await p.evaluate(()=> window.__pause());
  await sleep(400); n = await nat(p);
  ok(!n.playing && n.calls.slice(-1)[0] === 'pause', 'pausing the silence here pauses it there');
  await p.evaluate(()=> window.__pause());
  await sleep(400); n = await nat(p);
  ok(n.playing && n.calls.slice(-1)[0] === 'resume', 'and Play resumes it');

  const web = await p.evaluate(()=> ({n: window.__webPlays, ids: window.__webPlayIds || [], ka: window.__st().ka}));
  ok(web.ids.every(id=> id === 'edPreviewAudio'), 'no sound of WebKit\'s own on Playing, only the preview asked for (' + JSON.stringify(web) + ')');
  const log = await p.evaluate(()=> window.__log());
  ok(log.some(l=> /app's player: start track a/.test(l)), 'the app\'s player\'s lines are in the playback log');
  console.log(log.slice(-25).join('\n'));
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
