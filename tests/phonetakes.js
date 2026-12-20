// The phone taking the sound (2.11.036; report 2026-12-20-053053-6f1bb1: an
// iPhone recording a WhatsApp voice message while 37 Player was paused off
// screen). iOS sent a lock-screen "pause", which the pause hold took as
// "pause while paused: resuming"; the track and the silent loop kept taking
// the sound back. Now:
// - under the pause hold, the lock screen is told "paused" again as the loop
//   really starts (WebKit sets "playing" then), so it shows ▶;
// - a lock-screen pause while paused is ignored; play still resumes;
// - the phone pausing the loop ends the pause hold, and the loop stays off;
// - the phone pausing a playing track sets no pause hold (nothing restarts).
// The "phone" is the media element's own pause, past the page's wrapper.
//   node phonetakes.js
const puppeteer = require('puppeteer-core'); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
  const p = await b.newPage(); p.on('pageerror', e=>console.log('PAGE ERROR:', e.message));
  await p.evaluateOnNewDocument(()=>{ window.__ah = {}; const o = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession); navigator.mediaSession.setActionHandler = (k,f)=>{ window.__ah[k]=f; o(k,f); }; });
  await p.emulate({viewport:{width:1024,height:768,isMobile:true,hasTouch:true,deviceScaleFactor:1}, userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Mobile'});
  await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await p.evaluate(async()=>{ const r=window.__dbg.getRoot(); const blob = await (await fetch('ten.mp3')).blob(); r.library.push({id:'tk', name:'Ten', duration:600, peaks:Array.from({length:720},(_, i)=>i%5/5)}); await window.__dbg3.put('audio',{id:'tk', blob}); r.tree.push({id:'pl', kind:'playlist', name:'P', items:[{id:'it', kind:'track', refId:'tk', order:0}]}); await window.__dbg.saveState(); });
  await p.evaluate(()=> window.__play('it')); await sleep(1500);
  await p.evaluate(()=>{ Object.defineProperty(document,'hidden',{get:()=>true, configurable:true}); Object.defineProperty(document,'visibilityState',{get:()=>'hidden', configurable:true}); document.dispatchEvent(new Event('visibilitychange')); });
  await sleep(500);
  const tail = async(from)=> (await p.evaluate(()=> window.__log())).slice(from).join(' | ');
  const logLen = async()=> (await p.evaluate(()=> window.__log())).length;

  // 1. Paused from the lock screen, off screen: the pause hold, the loop on.
  await p.evaluate(()=> window.__ah.pause()); await sleep(800);
  let s = await p.evaluate(()=> window.__st());
  ok(s.paused && s.pauseHold && s.ka && s.ms === 'paused', 'paused off screen: the pause hold, the loop on, "paused" (' + JSON.stringify({paused: s.paused, hold: s.pauseHold, ka: s.ka, ms: s.ms}) + ')');

  // 2. WebKit sets "playing" as the loop really starts: told "paused" again.
  ok(await p.evaluate(()=> window.__loopReallyStarts()) === 'paused', 'the loop really starting: the lock screen is told "paused" again');

  // 3. A lock-screen pause while paused (what an iPhone sends as another app takes the sound): ignored.
  let n = await logLen();
  await p.evaluate(()=> window.__ah.pause()); await sleep(800);
  s = await p.evaluate(()=> window.__st());
  let t = await tail(n);
  ok(s.paused && s.pauseHold && s.ka, 'a pause while paused: still paused, the hold and the loop as they were');
  ok(/pause \(already paused: ignored\)/.test(t) && !/resuming/.test(t), 'and the log says it was ignored (' + t + ')');

  // 4. The phone pauses the loop: the hold ends, and the loop isn't started again.
  n = await logLen();
  await p.evaluate(()=> window.__phoneTakes('loop')); await sleep(1500);
  s = await p.evaluate(()=> window.__st());
  t = await tail(n);
  ok(s.paused && !s.pauseHold && !s.ka && !s.hold, 'the phone takes the loop\'s sound: the hold ends, the loop stays off (' + JSON.stringify({hold: s.pauseHold, ka: s.ka, loopHold: s.hold}) + ')');
  ok(/pause hold ended \(the phone took the sound\)/.test(t) && !/silent loop on/.test(t), 'and the log says so (' + t + ')');

  // 5. The lock screen's play still resumes.
  await p.evaluate(()=> window.__ah.play()); await sleep(1200);
  s = await p.evaluate(()=> window.__st());
  ok(!s.paused && s.ka, 'lock-screen play resumes, the loop on again for playing off screen');

  // 6. The phone pauses the playing track (over 5 s after its start): no pause hold, the loop goes off.
  await sleep(5200);
  n = await logLen();
  await p.evaluate(()=> window.__phoneTakes('track')); await sleep(1500);
  s = await p.evaluate(()=> window.__st());
  t = await tail(n);
  ok(s.paused && !s.pauseHold && !s.ka, 'the phone pauses the track: no pause hold, the loop off (' + JSON.stringify({paused: s.paused, hold: s.pauseHold, ka: s.ka}) + ')');
  ok(/paused by the phone/.test(t) && /lock screen not kept ready: the phone took the sound/.test(t) && !/kept ready \(|paused off screen: lock screen kept ready/.test(t), 'and the log says so (' + t + ')');
  await sleep(1500);
  ok((await p.evaluate(()=> window.__st())).paused, 'nothing starts it again');

  // 7. A pause 37 Player made still keeps the lock screen ready.
  await p.evaluate(()=> window.__ah.play()); await sleep(1200);
  await p.evaluate(()=> window.__ah.pause()); await sleep(800);
  s = await p.evaluate(()=> window.__st());
  ok(s.paused && s.pauseHold && s.ka, 'after play, a lock-screen pause: the pause hold again');

  console.log(fails? fails+' FAILED':'ALL OK'); await b.close();
})();
