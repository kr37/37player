// A window from before one window at a time (2.11.015) beside a new one: it
// takes no lock, so both open the library, and the new one tells it a newer
// version is open: it stops syncing and asks to be reloaded (1.3.047; taken
// out in 2.11.018, back in 2.11.019 for the windows open when the guard
// reaches main). old.html stands in for it: the test copy claiming 1.0.000,
// with the guard off.
//   node twowin.js
const puppeteer = require('puppeteer-core'); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const ctx = await b.createBrowserContext();
  // the new one first, then an old one opened later
  const N = await ctx.newPage(); N.on('pageerror', e=>console.log('N ERR', e.message)); await N.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  const O = await ctx.newPage(); O.on('pageerror', e=>console.log('O ERR', e.message)); await O.goto('http://localhost:8861/old.html',{waitUntil:'networkidle0'}); await sleep(1500);
  const ban = async p=> p.evaluate(()=>{ const e=document.getElementById('newerVersionBanner'); return e ? e.innerText : null; });
  console.log('old window banner:', await ban(O));
  ok(!!(await ban(O)), 'an older window opened later is told, and says so');
  ok(!(await ban(N)), 'the newer window is left alone');
  // the other way round: old open first, new opened later
  const ctx2 = await b.createBrowserContext();
  const O2 = await ctx2.newPage(); await O2.goto('http://localhost:8861/old.html',{waitUntil:'networkidle0'}); await sleep(800);
  const N2 = await ctx2.newPage(); await N2.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(1500);
  ok(!!(await ban(O2)), 'an older window already open is told when the new one opens');
  ok(await N2.evaluate(()=> window.__ow.role() === 'holder' && !document.getElementById('oneWindowPage') && !document.getElementById('newerVersionBanner')), 'and the new one, opened beside it, has 37 Player: the old one took no lock');
  console.log(fails? fails+' FAILED':'ALL OK'); await b.close();
})();
