// Saving a file the page made in the Android app (2.11.005; the android
// branch's shell, p37_save_out): its web view takes no downloads, so the
// file goes into the shell's outbox by the file server, in pieces, and
// Android's Save to… screen puts it where the person picks. Through the
// stand-in shell (__fakeBytesHttp, __fakeSaveOut), with the playback log's
// Save as a file:
//  - saved: the whole text arrives (sent in many small pieces), named as a
//    download would be, and "Saved" is said; no download;
//  - backed out of: nothing saved, nothing said, the outbox empty;
//  - the place refusing it: said, and the outbox empty.
//   node saveout.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), os = require('os');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
const SHELL = fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modalText = (p)=> p.evaluate(()=> [...document.querySelectorAll('.modal')].filter(m=> m.offsetParent !== null).map(m=> m.innerText).join(' | '));
const waitModal = async (p, re, ms)=>{ for(let i = 0; i < (ms || 15000) / 200; i++){ const tx = await modalText(p).catch(()=> ''); if(re.test(tx)) return tx; await sleep(200); } return ''; };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
  const alerts = []; p.on('dialog', async d=>{ alerts.push(d.message()); await d.accept(); });
  const dl = fs.mkdtempSync(path.join(os.tmpdir(), 'p37saveout-'));
  const cdp = await p.createCDPSession(); await cdp.send('Page.setDownloadBehavior', {behavior: 'allow', downloadPath: dl});
  await p.evaluateOnNewDocument((shell)=>{
    window.__noAutoConverter = true; window.__fakeShellNoPlace = true; window.__diskBlobMin = 1048576;
    window.__fakeShellSlowRoute = true; window.__fakeBytesHttp = true; window.__fakeSaveOut = 'save'; window.__saveOutPiece = 500;
    // Android's web view has no file sharing (navigator.share), so the log's button is Save as a file there.
    try{ Object.defineProperty(Navigator.prototype, 'share', {value: undefined, configurable: true}); Object.defineProperty(Navigator.prototype, 'canShare', {value: undefined, configurable: true}); }catch(err){}
    (0, eval)(shell);
  }, SHELL);
  await p.goto(APP, {waitUntil: 'domcontentloaded'});
  await waitModal(p, /Where should your libraries live/);
  await clickText(p, '.modal button', '^Use this place$'); await sleep(1500);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await sleep(1500);
  await p.evaluate(()=>{ window.__dbg4.settings(); window.__dbg4.section('playback'); }); await sleep(500);
  const share = '[data-log="play"] [data-log-act="share"]';
  ok(await p.evaluate((s)=> document.querySelector(s)?.textContent, share) === 'Save as a file', 'the playback log offers Save as a file');
  const state = ()=> p.evaluate(()=> ({saved: (window.__fakeSavedOut || []).map(x=> ({name: x.name, mime: x.mime, size: x.size, text: new TextDecoder().decode(x.bytes)})), outbox: Object.keys(window.__fakeOutbox || {}).length, puts: window.__fakeBytesPuts || 0, toast: [...document.querySelectorAll('.toast, #toast')].map(e=> e.textContent).join(' ')}));
  // ---- Saved
  await p.evaluate(()=>{ window.__fakeBytesPuts = 0; });
  await p.click(share); await sleep(2500);
  let s = await state();
  const f = s.saved[0] || {};
  ok(s.saved.length === 1 && /^37player-playback-log-.*\.txt$/.test(f.name) && /^PujaPlayer playback log\n/.test(f.text) && f.size > 1500, 'saved: the whole log arrived, named as a download would be (' + f.name + ', ' + f.size + ' bytes)');
  ok(s.puts >= Math.ceil(f.size / 500), 'sent by the file server in pieces (' + s.puts + ' PUTs)');
  ok(s.outbox === 0, 'the outbox is empty after');
  ok(/Saved: 37player-playback-log-/.test(s.toast), '"Saved" is said (' + s.toast.trim() + ')');
  ok(fs.readdirSync(dl).length === 0, 'nothing was downloaded');
  // ---- Backed out of
  await p.evaluate(()=>{ window.__fakeSaveOut = 'cancel'; window.__fakeSavedOut = []; });
  await p.click(share); await sleep(2500);
  s = await state();
  ok(s.saved.length === 0 && s.outbox === 0 && alerts.length === 0, 'backed out of: nothing saved, nothing said, the outbox empty');
  // ---- The place refused it
  await p.evaluate(()=>{ window.__fakeSaveOut = 'fail'; });
  await p.click(share); await sleep(2500);
  s = await state();
  ok(alerts.length === 1 && /^Couldn't save 37player-playback-log-.*the place picked can't be written to/.test(alerts[0]), 'refused: said (' + alerts[0] + ')');
  ok(s.outbox === 0 && fs.readdirSync(dl).length === 0, 'and the outbox is empty, nothing downloaded');
  await b.close();
  fs.rmSync(dl, {recursive: true, force: true});
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
