// "Bring everything here?" (a shared library's Only what I choose, back to
// Everything) says how much room there is, in the apps (2.14.008; kr37, 23
// Dec 2026: the disk's real number, in the apps only, since a browser knows
// only its own allowance). The shell's fs_disk_free (shell 2.13.0) is asked
// about this library's folder; no answer in 3 s, an older shell or a
// browser: nothing is said, and the dialog isn't held up.
//   node diskfree.js
const puppeteer = require('puppeteer-core'); const fs = require('fs'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const FAKE = fs.readFileSync(__dirname + '/fake-shell.js', 'utf8');
const start = async (b, free, shell)=>{
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width:1300, height:900});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; }); p.on('dialog', d=> d.accept());
  await p.evaluateOnNewDocument((f)=>{ window.__noAutoConverter = true; if(f != null) window.__fakeDiskFree = f; }, free);
  if(shell) await p.evaluateOnNewDocument(FAKE);
  await p.goto('http://localhost:8861/37-player.html', {waitUntil:'networkidle0'}); await sleep(1000);
  for(const x of ['^English$','^Keep them there$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$','^OK$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(500);
  return p;
};
const text = (html)=> html.replace(/<\/p>/g, '\n').replace(/<[^>]+>/g, '').trim();
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  // ---- In the app, with room
  let p = await start(b, 24.6e9, true);
  let r = await p.evaluate(async()=>({free: await window.__diskFree.get(), asked: window.__fakeDiskFreeAsked, root: window.__diskFree.root()}));
  ok(r.free === 24.6e9 && r.asked === r.root && /^lib-/.test(r.root), 'in the app, the shell is asked about this library\'s folder (' + JSON.stringify(r) + ')');
  let h = text(await p.evaluate(async()=> window.__diskFree.html(12, 3.2e9, await window.__diskFree.get())));
  console.log(h);
  ok(/12 more tracks, about 2\.98 GB/.test(h) && /\nFree space where this library is kept: 22\.91 GB\.$/.test(h), 'the dialog says how much will come, then the room there is');
  h = text(await p.evaluate(()=> window.__diskFree.html(900, 40e9, 24.6e9)));
  console.log(h);
  ok(/That is more than the free space where this library is kept \(22\.91 GB\): it won(&#39;|')t all fit\.$/.test(h) && !/\nFree space where/.test(h), 'more than the room: it says so instead');
  for(const lang of ['es', 'fr', 'pt', 'de', 'zh', 'vi', 'el', 'it']){
    const two = await p.evaluate((lang)=>{ const r = window.__dbg.getRoot(), was = r.settings.language; r.settings.language = lang; const out = [window.__diskFree.html(2, 1e9, 5e9), window.__diskFree.html(2, 9e9, 5e9)]; r.settings.language = was; return out; }, lang);
    ok(two.every(x=> /<\/p><p>[^<{]*4[.,]66 GB[^<{]*<\/p>$/.test(x)) && two[0] !== two[1] && !/Free space|That is more/.test(two.join('')), lang + ': both sentences, in its own words (' + text(two[1]).split('\n')[1].slice(0, 60) + '…)');
  }
  await p.close();
  // ---- A shell that doesn't answer: nothing said, after 3 s at most
  p = await start(b, 'slow', true);
  const t0 = Date.now();
  r = await p.evaluate(async()=> window.__diskFree.get());
  const took = Date.now() - t0;
  ok(r === null && took >= 2500 && took < 5000, 'no answer from the shell: nothing to say, after ' + (took / 1000).toFixed(1) + ' s');
  ok(!/Free space|more than/.test(await p.evaluate(()=> window.__diskFree.html(12, 3.2e9, null))), 'and the dialog says only how much will come');
  await p.close();
  // ---- A shell from before 2.13.0, and a browser
  p = await start(b, null, true);
  r = await p.evaluate(async()=>({free: await window.__diskFree.get(), asked: window.__fakeDiskFreeAsked || null}));
  ok(r.free === null && r.asked === null, 'a shell that doesn\'t offer it isn\'t asked');
  await p.close();
  p = await start(b, null, false);
  ok(await p.evaluate(async()=> window.__diskFree.get()) === null, 'in a browser: nothing (it knows only its own allowance)');
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
