// Getting a log off a device (1.4.077): Copy all puts the whole log on the
// clipboard with a header saying which version, device and browser it came
// from and how to read it; Share… (Save as a file where the browser can't
// share files) gives the same text as a dated .txt. Both logs: playback
// (Settings → Playback) and background (Settings → About; the sync log
// under Settings → Shared library until 2.9.052).
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const CODE = process.argv[2];
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const ctx = b.defaultBrowserContext();
  await ctx.overridePermissions('http://localhost:8861', ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
  const p = await b.newPage(); await p.setViewport({width:1300,height:900});
  // No file sharing, as in the Chrome GitHub runs (Linux): Chrome on a Mac has navigator.share, and Share… would open its sheet.
  await p.evaluateOnNewDocument(()=>{ try{ Object.defineProperty(Navigator.prototype, 'share', {value: undefined, configurable: true}); Object.defineProperty(Navigator.prototype, 'canShare', {value: undefined, configurable: true}); }catch(err){} });
  p.on('pageerror', e=>console.log('PAGE ERROR:', e.message));
  const dl = fs.mkdtempSync(path.join(os.tmpdir(), 'p37logs-'));
  const cdp = await p.createCDPSession(); await cdp.send('Page.setDownloadBehavior', {behavior: 'allow', downloadPath: dl});
  await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$','^OK$','^Close$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(800);
  for(const x of ['^English$','^Skip for now$','^Finish$','^OK$','^Close$']){ await clickText(p,'.modal button',x); await sleep(300); }

  // Playback log
  await p.evaluate(()=>{ window.__dbg4.settings(); window.__dbg4.section('playback'); }); await sleep(500);
  await p.evaluate(()=>{ const d = document.getElementById('playLog').closest('details'); if(d) d.open = true; /* always shown since 2.9.077 */ });
  ok(await p.evaluate(()=> !!document.querySelector('[data-log="play"] [data-log-act="copy"]')), 'playback log has Copy all');
  await p.click('[data-log="play"] [data-log-act="copy"]'); await sleep(600);
  let clip = await p.evaluate(()=> navigator.clipboard.readText());
  ok(/^PujaPlayer playback log\n/.test(clip), 'the copied text starts with its header');
  ok(/Version: \d+\.\d+\.\d+/.test(clip) && /Browser: /.test(clip) && /Storage: /.test(clip), 'with version, browser and storage');
  ok(/How to read it:/.test(clip) && /NOTES\.md/.test(clip), 'with how to read it and where to read more');
  ok(/— PujaPlayer opened \(/.test(clip.split('----')[1] || ''), 'and the log lines after the header');
  ok(await p.evaluate(()=> document.querySelector('[data-log="play"] [data-log-act="copy"]').textContent) === 'Copied ✓', 'the button says Copied ✓');

  // Share… falls back to Save as a file in headless Chrome (no file sharing)
  const shareLabel = await p.evaluate(()=> document.querySelector('[data-log="play"] [data-log-act="share"]').textContent);
  console.log('  share button:', shareLabel);
  await p.click('[data-log="play"] [data-log-act="share"]');
  let f = null; for(let i=0;i<40 && !f;i++){ await sleep(200); f = fs.readdirSync(dl).find(n=> /^37player-playback-log-.*\.txt$/.test(n)); }
  ok(!!f, 'Save as a file writes 37player-playback-log-….txt (' + f + ')');
  if(f) ok(/^PujaPlayer playback log\n/.test(fs.readFileSync(path.join(dl, f), 'utf8')), 'with the same header');

  // The background log (2.9.052): Settings → About, on every device, joined or not.
  await p.evaluate(()=>{ window.__dbg4.settings(); window.__dbg4.section('about'); }); await sleep(600);
  ok(await p.evaluate(()=> !!document.querySelector('[data-log="background"] [data-log-act="copy"]') && !!document.getElementById('bgLog')), 'the background log is in Settings → About, with Copy all, with no shared library');
  await p.evaluate(()=> document.getElementById('bgLog').closest('details').open = true);
  ok(/PujaPlayer opened/.test(await p.evaluate(()=> document.getElementById('bgLog').textContent)), 'and shows its lines');
  await p.click('[data-log="background"] [data-log-act="copy"]'); await sleep(600);
  clip = await p.evaluate(()=> navigator.clipboard.readText());
  ok(/^PujaPlayer background log\n/.test(clip) && /Shared library: not joined/.test(clip), 'its copy has the header, not joined');
  if(CODE){
    await p.evaluate(()=> window.__radio && window.__radio('Combine'));
    const j = p.evaluate((c)=> window.__dbg3.join('http://127.0.0.1:8870/sync.php', c, 'Test laptop'), CODE).catch(e=> console.log('join:', e.message));
    for(let i=0;i<20;i++){ await sleep(300); await p.evaluate(()=> window.__radio && window.__radio('Combine')); await clickText(p,'.modal button','^(Continue|Do it now)$'); }
    await j; await sleep(1500);
    await p.evaluate(()=>{ window.__dbg4.settings(); window.__dbg4.section('shared'); }); await sleep(600);
    ok(await p.evaluate(()=> !document.querySelector('[data-log]') && !document.getElementById('shLog')), 'the Shared library page has no log of its own any more');
    await p.evaluate(()=>{ window.__dbg4.settings(); window.__dbg4.section('about'); }); await sleep(600);
    await p.evaluate(()=> document.getElementById('bgLog').closest('details').open = true);
    await p.click('[data-log="background"] [data-log-act="copy"]'); await sleep(600);
    clip = await p.evaluate(()=> navigator.clipboard.readText());
    if(process.env.SHOW) console.log(clip.split('----')[0] + '----\n' + clip.split('----')[1].split('\n').slice(1,6).join('\n'));
    ok(/^PujaPlayer background log\n/.test(clip) && /Device: Test laptop/.test(clip) && /Shared library: “/.test(clip), 'once joined, the background log names the device and the shared library');
    ok(/saved version|received changes|checked: nothing new/.test(clip.split('----')[1] || ''), 'and has the sync rounds');
  }
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
