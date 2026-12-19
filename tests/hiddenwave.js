// Playing's waveform isn't drawn while the window is hidden (2.9.015; the
// timing audit's fix 14, its 2.16: every timeupdate, about four times a
// second, redrew all 720 bars on screen or not). Checked here: drawn while
// playing on screen; not drawn while hidden, through a track and a silence,
// while the times still move on and the next item still starts; drawn once
// the moment the window is shown, with the silence's progress; and the
// canvas no longer asked for willReadFrequently.
//   node hiddenwave.js
const puppeteer = require('puppeteer-core'); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const setHidden = (p, h)=> p.evaluate((h)=>{ Object.defineProperty(document,'hidden',{get:()=>h, configurable:true}); Object.defineProperty(document,'visibilityState',{get:()=> h ? 'hidden' : 'visible', configurable:true}); document.dispatchEvent(new Event('visibilitychange')); }, h);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
  const p = await b.newPage(); p.on('pageerror', e=>console.log('PAGE ERROR:', e.message));
  // Count the waveform's drawings: each begins with a clearRect on its canvas.
  await p.evaluateOnNewDocument(()=>{ window.__draws = 0; const o = CanvasRenderingContext2D.prototype.clearRect; CanvasRenderingContext2D.prototype.clearRect = function(){ if(this.canvas && this.canvas.id === 'waveform') window.__draws++; return o.apply(this, arguments); }; });
  await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await p.evaluate(async()=>{ const r=window.__dbg.getRoot(); const blob = await (await fetch('ten.mp3')).blob(); r.library.push({id:'tk', name:'Ten', duration:10, peaks:new Array(720).fill(0.5)}); await window.__dbg3.put('audio',{id:'tk', blob});
    r.tree.push({id:'pl', kind:'playlist', name:'Morning', items:[{id:'a',kind:'track',refId:'tk',order:0},{id:'si',kind:'silence',seconds:4,order:1},{id:'b',kind:'track',refId:'tk',order:2}]}); await window.__dbg.saveState(); });
  await p.evaluate(()=> window.__play('a'));
  for(let i = 0; i < 50 && !(await p.evaluate(()=> isFinite(document.getElementById('audioEl').duration) && document.getElementById('audioEl').duration > 1 && !document.getElementById('audioEl').paused)); i++) await sleep(100);

  // On screen: drawn as it plays. (4 s and twice at least: headless WebKit
  // and Firefox on GitHub draw only about once in 2 s, Chrome 4 times or
  // more; what counts is drawn here and not when hidden, below.)
  await p.evaluate(()=>{ window.__draws = 0; }); await sleep(4000);
  const shown = await p.evaluate(()=> window.__draws);
  ok(shown >= 2, 'on screen, playing: drawn ' + shown + ' times in 4 s');
  const attrs = await p.evaluate(()=> document.getElementById('waveform').getContext('2d').getContextAttributes());
  ok(!attrs.willReadFrequently, 'the canvas isn\'t asked for willReadFrequently');

  // Hidden: not drawn, though the times move on.
  await setHidden(p, true);
  await p.evaluate(()=>{ window.__draws = 0; window.__t0 = document.getElementById('timeCur').textContent; }); await sleep(2500);
  let h = await p.evaluate(()=> ({draws: window.__draws, t0: window.__t0, t1: document.getElementById('timeCur').textContent, playing: !document.getElementById('audioEl').paused}));
  ok(h.draws === 0, 'hidden, playing: not drawn (' + h.draws + ')');
  ok(h.playing && h.t1 !== h.t0, 'hidden: still playing, the time moved on (' + h.t0 + ' → ' + h.t1 + ')');

  // Shown again: drawn once, at once.
  await setHidden(p, false);
  const back = await p.evaluate(()=> window.__draws);
  ok(back === 1, 'shown again: drawn once, at once (' + back + ')');

  // Hidden through the end of the track and into the silence.
  await setHidden(p, true);
  await p.evaluate(()=>{ const a=document.getElementById('audioEl'); a.currentTime = a.duration - 0.5; window.__draws = 0; });
  let inSilence = false;
  for(let i = 0; i < 40; i++){ await sleep(100); if(await p.evaluate(()=> window.__st().cur === 'si')){ inSilence = true; break; } }
  ok(inSilence, 'hidden: the track ended and the silence began');
  await sleep(1500);
  h = await p.evaluate(()=> ({draws: window.__draws, cur: window.__st().cur}));
  ok(h.draws === 0 && h.cur === 'si', 'hidden, in the silence: not drawn (' + h.draws + ', at ' + h.cur + ')');

  // Shown during the silence: its progress drawn (the green bar, part way).
  await setHidden(p, false);
  const px = await p.evaluate(()=>{ const c = document.getElementById('waveform'), x = c.getContext('2d'); const at = (f)=> Array.from(x.getImageData(Math.floor(c.width*f), c.height/2, 1, 1).data.slice(0,3)).join(','); return {draws: window.__draws, start: at(0.02), end: at(0.98)}; });
  ok(px.draws >= 1 && px.start === '127,169,139' && px.end === '52,57,71', 'shown in the silence: drawn with its progress (' + JSON.stringify(px) + ')');

  // Hidden still: the silence ends on time and the next track starts.
  await setHidden(p, true);
  let reachedB = false;
  for(let i = 0; i < 60; i++){ await sleep(100); const s = await p.evaluate(()=> window.__st()); if(s.cur === 'b' && !s.paused){ reachedB = true; break; } }
  ok(reachedB, 'hidden: the silence ended and the next track started');
  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'ALL OK');
  process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
