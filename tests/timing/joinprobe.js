// Does Chrome end the page just after joining? (Found 10 Dec 2026 on
// 2.9.042, docs/history/2.9.md: section 2 of run.sh never got past its
// join, because Chrome ended the page, "Bad blob references in
// BlobRegistry::Register".) The same seed and join as joined.js, then one
// question 12 s later. Chrome's own words for it go to stderr (dumpio).
//   ./joinprobe.sh [tries]     (it starts the servers; this file is one try)
const puppeteer = require('puppeteer-core');
const {sleep, seed} = require('./common.js');
const N = +(process.env.N || 2800), WAITING = +(process.env.WAITING || 400);
const CODE = process.argv[2], URL_SYNC = process.env.SYNC_URL || 'http://127.0.0.1:8871/sync.php';
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', dumpio: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--enable-logging=stderr', '--v=0']});
  const p = await b.newPage(); await p.setViewport({width: 1300, height: 900});
  let ended = false;
  p.on('error', ()=>{ ended = true; });
  p.on('dialog', d=> d.dismiss());
  const clickText = (sel, src)=> p.evaluate((sel, src)=>{ const re = new RegExp(src); const el = [...document.querySelectorAll(sel)].find(e=> e.offsetParent !== null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
  await p.goto(process.env.PAGE_URL || 'http://localhost:8862/37-player.html', {waitUntil: 'load'}); await sleep(1500);
  for(const x of ['^English$', '^Skip for now$', '^Finish$']){ await clickText('.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  const version = await p.evaluate(()=> document.querySelector('meta[name="app-version"]').content);
  await seed(p, N, true, WAITING);
  await p.evaluate((c, u)=> window.__dbg3.join(u, c, 'Laptop'), CODE, URL_SYNC);
  await sleep(12000);
  const answers = ended ? 0 : await Promise.race([p.evaluate(()=> 1).catch(()=> 0), sleep(5000).then(()=> 0)]);
  console.log(version + ': ' + (answers ? 'the page still answers 12 s after joining' : 'CHROME ENDED THE PAGE after joining'));
  await b.close().catch(()=>{});
  process.exit(answers ? 0 : 2);
})().catch(e=>{ console.error(String(e).slice(0, 300)); process.exit(1); });
