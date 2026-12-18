// Edit Playlists' preview waits for its player with a limit (2.9.016; the
// timing audit's fix 15, its 2.13: ensureEditorPreviewSource waited for
// loadedmetadata with no limit, so a player that never answered held the
// press for good). A stand-in player that takes the track and never loads
// it: Play goes on after 5 s and the playback log says so; a click in the
// waveform made while it hangs seeks there once the player does know the
// length; a press whose track was replaced meanwhile doesn't play the
// emptied player; and with a real player, Play plays at once, with no line.
//   node previewwait.js
const puppeteer = require('puppeteer-core'); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const LINE = /Edit Playlists' preview: the player didn't have the track after 5 s/;
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
  const p = await b.newPage(); p.on('pageerror', e=>console.log('PAGE ERROR:', e.message));
  await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await p.evaluate(async()=>{ const r=window.__dbg.getRoot(); const blob = await (await fetch('ten.mp3')).blob();
    for(const id of ['tk', 'tk2']){ r.library.push({id, name: id === 'tk' ? 'Ten' : 'Ten again', artist: 'A', album: 'B', duration:600, peaks:new Array(720).fill(0.5)}); await window.__dbg3.put('audio',{id, blob}); }
    r.tree.push({id:'pl', kind:'playlist', name:'Morning', items:[{id:'a',kind:'track',refId:'tk',order:0}]}); await window.__dbg.saveState(); });
  await p.evaluate(()=> document.getElementById('tabEditing').click()); await sleep(800);
  // The stand-in: the player takes the address and never loads it (no events, readyState 0). Its play() calls are counted.
  const standIn = ()=> p.evaluate(()=>{ const a = document.getElementById('edPreviewAudio'); a.pause(); window.__plays = 0;
    Object.defineProperty(a, 'src', {configurable: true, get(){ return this._fake || ''; }, set(v){ this._fake = v; }});
    a.play = function(){ window.__plays++; return HTMLMediaElement.prototype.play.call(this); }; });
  const realPlayer = ()=> p.evaluate(()=>{ const a = document.getElementById('edPreviewAudio'); delete a.src; delete a.play; });
  const lines = ()=> p.evaluate((re)=> window.__log().filter(l=> new RegExp(re).test(l)).length, LINE.source);

  // 1. Play, with a player that never answers: the press goes on after 5 s.
  await standIn();
  await p.evaluate(()=> window.__edPrev('tk'));
  await sleep(3000);
  ok(await lines() === 0 && await p.evaluate(()=> window.__plays) === 0, 'Play: still waiting at 3 s');
  await sleep(2700);
  ok(await lines() === 1, 'Play: went on after 5 s, and the playback log says so');
  for(let i = 0; i < 20 && await p.evaluate(()=> window.__plays) === 0; i++) await sleep(100);
  ok(await p.evaluate(()=> window.__plays) >= 1, 'Play: the press went on to play()');

  // 2. A click in the waveform while it hangs: seeks there once the length is known.
  await realPlayer(); await p.evaluate(()=> window.__edPrevLoad('tk2')); await sleep(300); await standIn();
  await p.evaluate(()=> window.__edPrevLoad('tk')); await sleep(300);
  const box = await p.evaluate(()=>{ const r = document.getElementById('edPreviewWave').getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height}; });
  ok(box.w > 50, 'the preview\'s waveform is on screen (' + Math.round(box.w) + ' px)');
  await p.mouse.click(box.x + box.w * 0.5, box.y + box.h / 2);
  await sleep(5700);
  ok(await lines() === 2, 'a click in the waveform: went on after 5 s');
  await p.evaluate(()=>{ const a = document.getElementById('edPreviewAudio'); const u = a._fake; delete a.src; delete a.play; a.src = u; });
  for(let i = 0; i < 50 && await p.evaluate(()=> document.getElementById('edPreviewAudio').readyState < 1); i++) await sleep(100);
  await sleep(500);
  const at = await p.evaluate(()=> document.getElementById('edPreviewAudio').currentTime);
  ok(at > 270 && at < 330, 'the length known later: it seeks to the click (' + at.toFixed(1) + ' s of 600)');

  // 3. Another track chosen while a press waits: that press doesn't play the emptied player.
  await realPlayer(); await p.evaluate(()=>{ const a = document.getElementById('edPreviewAudio'); a.pause(); }); await p.evaluate(()=> window.__edPrevLoad('tk2')); await sleep(300);
  await standIn();
  await p.evaluate(()=>{ window.__edPrevLoad('tk'); document.getElementById('edPreviewPlay').click(); });
  await sleep(300);
  await p.evaluate(()=> window.__edPrevLoad('tk2'));
  await sleep(5800);
  ok(await p.evaluate(()=> window.__plays) === 0, 'another track chosen meanwhile: the old press didn\'t play');

  // 4. A real player: Play plays at once, with no line.
  await realPlayer(); await p.evaluate(()=> window.__edPrevLoad('tk')); await sleep(300);
  const before = await lines();
  await p.evaluate(()=> window.__edPrev('tk2'));
  let playing = false;
  for(let i = 0; i < 30; i++){ await sleep(100); if(!(await p.evaluate(()=> window.__edPrevPaused()))){ playing = true; break; } }
  ok(playing, 'a real player: Play plays within 3 s');
  await sleep(500);
  ok(await lines() === before, 'and nothing is written to the playback log');
  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'ALL OK');
  process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
