// Converting keeps out of the way of playback, and the "Only when nothing is
// playing" switch (Settings → File conversion) lets it run during playback
// when turned off. (Until 2.11.018 the playing was in another window; with
// one window of 37 Player at a time it's this one's.)
//   node conv4.js     (servers from serve.sh; www/ffmpeg/ and www/conv/ as for conv3.js)
const puppeteer = require('puppeteer-core');
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox','--autoplay-policy=no-user-gesture-required'], protocolTimeout: 60000});
  const ctx = await b.createBrowserContext();
  const open = async (name)=>{
    const p = await ctx.newPage(); await p.setViewport({width:1200,height:850});
    p.on('pageerror', e=>console.log(name,'PAGE ERROR:', e.message));
    p.on('dialog', d=>{ console.log(name,'ALERT:', d.message()); d.dismiss(); });
    await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
    for(const x of ['^English$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
    await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
    return p;
  };
  const A = await open('A'), B = A;
  // No converter while it imports, so what it imports stays unconverted until
  // it's asked (until 2.11.018 the second window did the converting).
  let noConverter = true;
  await A.setRequestInterception(true); A.on('request', r=> noConverter && r.url().includes('/ffmpeg/') ? r.abort() : r.continue());
  await A.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.library = []; r.tree = [{id:'pl1', kind:'playlist', name:'Session', items:[]}]; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  await A.evaluate(async()=>{
    for(const n of ['playme.mp3','longtalk.wma','talk.wma']){ const blob = await (await fetch('/conv/' + n)).blob(); await window.__conv.importFiles([new File([blob], n)], window.__dbg.getRoot().tree[0], null, true); document.querySelectorAll('.modal [data-close]').forEach(b=> b.click()); }
  });
  await sleep(500);
  const ids = await A.evaluate(()=>{ const r = window.__dbg.getRoot(); const f = n=> r.library.find(t=> t.filename === n).id; return {play: r.tree[0].items.find(it=> it.refId === f('playme.mp3')).id, long: f('longtalk.wma'), talk: f('talk.wma')}; });
  ok(await A.evaluate(()=> window.__dbg.getRoot().library.length) === 3, 'three tracks imported, unconverted');
  noConverter = false;

  // It plays; it's asked to convert.
  await B.evaluate(()=>{ window.__dbg.getRoot().settings.standardizeOnlyWhenIdle = true; }); // "Only when not playing" (a computer's default is now "Any time")
  await A.evaluate((id)=>{ window.__play(id); }, ids.play); await sleep(5000);
  await B.evaluate((id)=>{ window.__conv.convert([id]); }, ids.talk); await sleep(600);
  await clickText(B, '.modal button', '^Download and convert$');
  await sleep(6000);
  const s1 = await B.evaluate(()=> window.__conv.state());
  console.log('while it plays:', JSON.stringify(s1));
  ok(!(await A.evaluate(()=> window.__st().paused)), 'it is playing');
  ok(s1.queue.length === 1 && !s1.worker && /once nothing is playing/.test(s1.bar || ''), 'converting waits, saying so, because it is playing');
  // The converting line has Settings and Help after Stop (2.2.038, kr37).
  const btns = await B.evaluate(()=> [...document.querySelectorAll('#globalOperationBar .op-part button')].map(b=> b.textContent.trim()));
  ok(btns.join(',') === 'Stop,Settings,Help', 'the converting line has Stop, Settings and Help (' + btns.join(', ') + ')');
  await B.evaluate(()=> [...document.querySelectorAll('#globalOperationBar .op-part button')].find(b=> b.textContent.trim() === 'Settings').click()); await sleep(500);
  const sec = await B.evaluate(()=> ({open: !!document.getElementById('settingsPage'), active: document.querySelector('#settingsNav .active')?.textContent || ''}));
  ok(sec.open && /File conversion/.test(sec.active), 'Settings opens on File conversion (' + JSON.stringify(sec) + ')');
  await B.evaluate(()=> [...document.querySelectorAll('#globalOperationBar .op-part button')].find(b=> b.textContent.trim() === 'Help').click()); await sleep(500);
  const help = await B.evaluate(()=> ({settings: !!document.getElementById('settingsPage'), help: !!document.getElementById('helpPage'), topic: document.querySelector('#helpPage .playlist-row.active')?.textContent || ''}));
  ok(!help.settings && help.help && /iTunes/.test(help.topic), 'Help opens on the topic about converting, in place of Settings (' + JSON.stringify(help) + ')');
  await B.evaluate(()=> document.getElementById('helpPage') && document.querySelector('#helpPage .settings-close, #helpPage #helpClose')?.click()); await sleep(300);
  await A.evaluate(()=>{ window.__pause(); });
  for(let k=0; k<120; k++){ const s = await B.evaluate(()=> window.__conv.state()); if(!s.running && !s.queue.length) break; await sleep(250); }
  const talk = await B.evaluate((id)=> window.__dbg.getRoot().library.find(t=> t.id === id), ids.talk);
  ok(talk.filename === 'talk.mp3' && !talk.needsConvert, 'once paused, it converts it');
  // It asks whether to keep the original: answered, as a person would.
  for(let k=0; k<20 && !(await B.$('#keepOrigDiscard')); k++) await sleep(250);
  await B.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(300);

  // The switch off: it converts while playing.
  await B.evaluate(async()=>{ window.__dbg.getRoot().settings.standardizeOnlyWhenIdle = false; await window.__dbg.saveState(); });
  await A.evaluate((id)=>{ window.__play(id); }, ids.play); await sleep(5000);
  // (Looked at as soon as it is converting, not after a fixed 5 s: a fast computer has the whole file converted by then.)
  await B.evaluate((id)=>{ window.__conv.convert([id]); }, ids.long);
  for(let k = 0; k < 40; k++){ const s = await B.evaluate(()=> window.__conv.state()); if(s.worker && /^Converting/.test(s.bar || '')) break; await sleep(250); }
  const s2 = await B.evaluate(()=> window.__conv.state());
  console.log('with the switch off:', JSON.stringify(s2));
  ok(!(await A.evaluate(()=> window.__st().paused)) && s2.worker && /^Converting/.test(s2.bar || ''), 'with "Only when nothing is playing" off, it converts while playing');
  // (Told as the switch in Settings tells it: until 2.9.055 a 1 s watch noticed the setting by itself.)
  await B.evaluate(()=>{ window.__dbg.getRoot().settings.standardizeOnlyWhenIdle = true; window.__board.during(); });
  await sleep(2500);
  const s3 = await B.evaluate(()=> window.__conv.state());
  console.log('with the switch back on:', JSON.stringify(s3));
  ok(!s3.worker && /once nothing is playing/.test(s3.bar || ''), 'turned back on, it stops and waits again');
  await A.evaluate(()=>{ window.__pause(); });
  for(let k=0; k<600; k++){ const s = await B.evaluate(()=> window.__conv.state()); if(!s.running && !s.queue.length) break; await sleep(250); }
  const lt = await B.evaluate((id)=> window.__dbg.getRoot().library.find(t=> t.id === id), ids.long);
  ok(lt.filename === 'longtalk.mp3', 'and finishes once paused');

  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})().catch(e=>{ console.log('ERROR', e); process.exit(1); });
