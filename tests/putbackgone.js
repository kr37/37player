// A track Playing was on whose file is gone from the disk can't stop the
// start (2.10.008; reports 2026-12-18-064239-4bbdff, -141228-fbaa7a): the
// theme is applied, the start is logged, the desktop app is told the page
// started (p37_page_ok), and no page error. Before, getAudioUrl handed
// URL.createObjectURL a null blob and restoreSession threw. Through the
// stand-in shell.
//   node putbackgone.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
const SHELL = fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8');
const TONE = fs.readFileSync(path.join(__dirname, 'fixtures', 'tone.mp3')).toString('base64');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modalText = (p)=> p.evaluate(()=> [...document.querySelectorAll('.modal')].filter(m=> m.offsetParent !== null).map(m=> m.textContent).join(' | '));
const waitModal = async (p, re, ms)=>{ for(let i = 0; i < (ms || 15000) / 200; i++){ const tx = await modalText(p).catch(()=> ''); if(re.test(tx)) return tx; await sleep(200); } return ''; };
const waitFor = async (p, fn, arg, ms)=>{ for(let i = 0; i < (ms || 30000) / 250; i++){ if(await p.evaluate(fn, arg).catch(()=> false)) return true; await sleep(250); } return false; };
const putFile = (p, at, b64)=> p.evaluate(async (at, b64)=>{
  let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell', {create: true});
  const parts = at.split('/'), name = parts.pop();
  for(const x of parts) d = await d.getDirectoryHandle(x, {create: true});
  const bytes = Uint8Array.from(atob(b64), c=> c.charCodeAt(0));
  const w = await (await d.getFileHandle(name, {create: true})).createWritable(); await w.write(bytes); await w.close();
}, at, b64);
const shellFiles = (p)=> p.evaluate(async()=>{
  const out = []; let top; try{ top = await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell'); }catch(e){ return out; }
  const walk = async (d, at)=>{ for await (const [n, h] of d.entries()){ if(h.kind === 'directory') await walk(h, at + n + '/'); else out.push(at + n); } };
  await walk(top, ''); return out;
});
const removeFile = (p, at)=> p.evaluate(async (at)=>{ let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell'); const parts = at.split('/'), name = parts.pop(); for(const x of parts) d = await d.getDirectoryHandle(x); await d.removeEntry(name); }, at);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  const errors = []; p.on('pageerror', e=>{ errors.push(e.message); console.log('PAGE ERROR:', e.message); });
  p.on('dialog', async d=>{ console.log('ALERT:', d.message()); await d.accept(); });
  await p.evaluateOnNewDocument((shell)=>{ window.__noAutoConverter = true; window.__fakeShellPages = true; (0, eval)(shell); }, SHELL);
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });

  // Tone copied in, in a playlist, put on Playing; the light theme chosen.
  await putFile(p, 'Users/Me/Music/In/Tone.mp3', TONE);
  await p.evaluate(()=>{ window.__fakeShellPick = 'Users/Me/Music/In'; window.__disk.openImportChoice(); }); await sleep(400);
  await clickText(p, '.modal button', '^Choose a folder');
  await waitModal(p, /How should PujaPlayer take these recordings/);
  await clickText(p, '.modal button', '^Copy into the library$');
  for(let i = 0; i < 60; i++){ await sleep(250); if(await p.$('#folderImportGo')) break; }
  await p.click('#folderImportGo').catch(()=>{});
  ok(await waitFor(p, ()=> window.__dbg.getRoot().library.length === 1, null, 30000), 'Tone is in the library');
  await sleep(1500);
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  const before = await shellFiles(p);
  await p.evaluate(async()=>{
    const r = window.__dbg.getRoot(), t = r.library[0];
    const itemId = 'it' + Date.now();
    r.tree.push({id: 'f1', kind: 'folder', name: 'Archive', order: 0, children: [{id: 'pl1', kind: 'playlist', name: 'Gone', order: 0, items: [{id: itemId, kind: 'track', refId: t.id}]}]});
    r.settings.theme = 'light';
    r.session = {viewedPlaylistId: 'pl1', currentItemId: itemId, positionSeconds: 3};
    await window.__dbg.saveState();
  });
  await sleep(500);
  // The library's own copy of Tone's audio deleted from the disk.
  const all = await shellFiles(p); if(process.env.FILES) console.log(all.join('\n'));
  const libAudio = all.filter(f=> /My library\//.test(f) && /\.mp3$/i.test(f));
  ok(libAudio.length === 1, 'the library keeps one audio file (' + libAudio.join(', ') + ')');
  for(const f of libAudio) await removeFile(p, f);

  errors.length = 0;
  await p.evaluate(()=>{ window.__pageOk = []; });
  await p.reload({waitUntil: 'networkidle0'}); await sleep(2500);
  ok(!errors.length, 'no page error at the start (' + errors.join('; ') + ')');
  ok(await p.evaluate(()=> document.body.classList.contains('theme-light')), 'the light theme is applied');
  const started = await p.evaluate(()=> (window.__fakePageOk || []).length);
  ok(started >= 1, 'the desktop app is told the page started (p37_page_ok ' + started + ')');
  ok(await p.evaluate(()=> !!document.querySelector('#playingScreen, .playing')), 'Playing is there');
  // Play pressed: it says the recording is missing, and doesn't pretend to play (2.11.001).
  await p.evaluate(()=> window.__disk.togglePlay()); await sleep(2500);
  const st = await p.evaluate(()=> ({modal: [...document.querySelectorAll('.modal')].filter(m=> m.offsetParent !== null).map(m=> m.textContent).join(' | '), paused: document.querySelector('audio') ? [...document.querySelectorAll('audio')].every(a=> a.paused) : true}));
  ok(/missing|isn't here|not here|can't be found|no audio/i.test(st.modal), 'Play says the recording is missing (' + st.modal.replace(/\s+/g, ' ').slice(0, 120) + ')');
  ok(st.paused, 'and nothing plays');
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
