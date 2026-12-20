const puppeteer = require('puppeteer-core'); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
  const p = await b.newPage(); p.on('pageerror', e=>console.log('PAGE ERROR:', e.message));
  await p.evaluateOnNewDocument(()=>{ window.__ah = {}; const o = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession); navigator.mediaSession.setActionHandler = (k,f)=>{ window.__ah[k]=f; o(k,f); }; });
  await p.emulate({viewport:{width:1024,height:768,isMobile:true,hasTouch:true,deviceScaleFactor:1}, userAgent:'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) Mobile'});
  await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await p.evaluate((u,c)=> window.__dbg3.join(u,c,'iPad'), 'http://127.0.0.1:8870/sync.php', process.argv[2]); await sleep(1500);
  console.log('server version seen:', await p.evaluate(()=> window.__srv()));
  await p.evaluate(async()=>{ const r=window.__dbg.getRoot(); r.settings.sharedLibrary.keepAwake = true; const blob = await (await fetch('ten.mp3')).blob(); r.library.push({id:'tk', name:'Ten', duration:600, peaks:Array.from({length:720},(_, i)=>i%5/5)}); await window.__dbg3.put('audio',{id:'tk', blob}); r.tree.push({id:'pl', kind:'playlist', name:'P', items:[{id:'it', kind:'track', refId:'tk', order:0}]}); await window.__dbg.saveState(); window.__fakeOut = true; });
  await p.evaluate(()=> window.__play('it')); await sleep(2500);
  await p.evaluate(()=> window.__ah.pause()); await sleep(1500);
  let s = await p.evaluate(()=> window.__st()); console.log(JSON.stringify(s));
  ok(await p.evaluate(()=> window.__aw()), 'paused from the lock screen: syncing carries on');
  ok(s.title === 'Ten' && /Paused/.test(s.artist) && s.ms === 'paused', 'lock screen still shows the paused track');
  await p.evaluate(()=> window.__ah.play()); await sleep(1500);
  s = await p.evaluate(()=> window.__st()); console.log(JSON.stringify(s));
  ok(!s.paused && s.t > 2 && !(await p.evaluate(()=> window.__aw())) && s.title === 'Ten' && !/Paused/.test(s.artist||''), 'lock-screen play resumes the track where it was');
  await p.evaluate(()=> window.__ah.pause()); await sleep(1500);
  await p.evaluate(()=> window.__ah.pause()); await sleep(1500); // a pause while paused (an iPhone's, as another app takes the sound)
  s = await p.evaluate(()=> window.__st());
  ok(s.paused && !(await p.evaluate(()=> window.__aw())), 'a pause while paused during syncing: the track stays paused, syncing held (2.11.036: it resumed the track)');
  // Syncing again (back on screen lets it go), then the phone takes its loop's sound: it stops, held.
  await p.evaluate(()=> document.dispatchEvent(new Event('visibilitychange'))); await sleep(1500);
  ok(await p.evaluate(()=> window.__aw()), 'back on screen: syncing carries on');
  await p.evaluate(()=> window.__phoneTakes('awake')); await sleep(1500);
  ok(!(await p.evaluate(()=> window.__aw())) && (await p.evaluate(()=> window.__bglog())).some(l=> /screen-off syncing stopped: the phone took the sound/.test(l)), 'the phone takes the sound: screen-off syncing stops, and the log says so');
  await sleep(5500);
  ok(!(await p.evaluate(()=> window.__aw())), 'and it isn\'t started again');
  // Sending and receiving follow File conversion's switch: held while playing, unless "Any time"
  s = await p.evaluate(()=> window.__st());
  if(s.paused){ await p.evaluate(()=> window.__ah.play()); await sleep(1200); }
  await p.evaluate(()=>{ delete window.__dbg.getRoot().settings.standardizeOnlyWhenIdle; });
  ok(await p.evaluate(()=> window.__hold()) === 'playing', 'never set, on an iPad: files wait while playing');
  await p.evaluate(()=>{ window.__dbg.getRoot().settings.standardizeOnlyWhenIdle = true; });
  ok(await p.evaluate(()=> window.__hold()) === 'playing', '"Only when not playing": files wait while playing');
  await p.evaluate(()=>{ window.__dbg.getRoot().settings.standardizeOnlyWhenIdle = false; });
  ok(await p.evaluate(()=> window.__hold()) === null, '"Any time": files go on during playback');
  await p.evaluate(()=>{ window.__dbg.getRoot().settings.standardizeOnlyWhenIdle = true; });
  // Settings sits above the bar at the bottom while it shows
  await p.evaluate(()=> window.__dbg4.settings()); await sleep(400);
  await p.evaluate(()=> window.__opbar(false)); await sleep(400); // the sync's own job may be in the bar already: measured from none
  const gap0 = await p.evaluate(()=> parseFloat(getComputedStyle(document.querySelector('.settings-page')).bottom));
  await p.evaluate(()=> window.__opbar(true)); await sleep(400);
  const bar = await p.evaluate(()=> document.getElementById('globalOperationBar').getBoundingClientRect().height);
  const gap1 = await p.evaluate(()=> parseFloat(getComputedStyle(document.querySelector('.settings-page')).bottom));
  await p.evaluate(()=> window.__opbar(false)); await sleep(400);
  const gap2 = await p.evaluate(()=> parseFloat(getComputedStyle(document.querySelector('.settings-page')).bottom));
  ok(bar > 20 && Math.abs(gap1 - (gap0 + bar)) < 2 && Math.abs(gap2 - gap0) < 1, 'Settings moves up above the bottom bar, and back: ' + [gap0, bar, gap1, gap2].map(Math.round).join(' / '));
  console.log(fails? fails+' FAILED':'ALL OK'); await b.close();
})();
