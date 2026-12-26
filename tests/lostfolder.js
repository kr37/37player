// The only library's folder is gone and there is nothing to find (2.14.010;
// kr37's new Pixel, 26 Dec 2026: "My library" moved out of the app's place,
// and folders of recordings without a library's other files moved in). With
// the stand-in shell (fake-shell.js) as the phone app is, with no folder
// chooser:
//  - "Where is this library's folder?" offers Start a new library when there
//    is no other library to open (and Open another library when there is);
//  - Find a library folder… with no library folder in the place says where
//    it looked and what a library's folder has in it, not "already on the
//    list";
//  - Start a new library asks first; Cancel comes back to the question; Start
//    opens a new library named apart from the lost one, as a first start
//    would, and the lost one stays on the list, its folder never made again.
//   node lostfolder.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
const SHELL = fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modalText = (p)=> p.evaluate(()=> [...document.querySelectorAll('.modal')].filter(m=> m.offsetParent !== null).map(m=> m.innerText).join(' | '));
const waitModal = async (p, re, ms)=>{ for(let i = 0; i < (ms || 15000) / 200; i++){ const tx = await modalText(p).catch(()=> ''); if(re.test(tx)) return tx; await sleep(200); } return await modalText(p).catch(()=> ''); };
const choices = (p)=> p.evaluate(()=> [...document.querySelectorAll('.modal .ask-buttons button')].filter(x=> x.offsetParent !== null).map(x=> x.textContent.trim()));
const waitLoaded = async (p)=>{ for(let i = 0; i < 150; i++){ if(await p.evaluate(()=> !!(window.__dbg && window.__dbg.getRoot && document.getElementById('btnLibrary'))).catch(()=> false)) break; await sleep(200); } await sleep(1500); };
const shellFiles = (p)=> p.evaluate(async()=>{
  const out = []; let top; try{ top = await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell'); }catch(e){ return out; }
  const walk = async (d, at)=>{ for await (const [n, h] of d.entries()){ if(h.kind === 'directory') await walk(h, at + n + '/'); else out.push(at + n); } };
  await walk(top, ''); return out;
});
const list = (p)=> p.evaluate(()=> JSON.parse(localStorage.getItem('37player.libraries')));
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 420, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
  p.on('dialog', async d=>{ console.log('ALERT:', d.message()); await d.accept(); });
  await p.evaluateOnNewDocument((shell)=>{ window.__noAutoConverter = true; window.__fakeShellNoPlace = true; window.__fakeShellNoChooser = true; (0, eval)(shell); }, SHELL);
  await p.goto(APP, {waitUntil: 'domcontentloaded'});
  await waitModal(p, /Where should your libraries live/);
  await clickText(p, '.modal button', '^Use this place$'); await sleep(1500);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await waitLoaded(p);
  const first = await list(p), mainId = first.list[0].id;
  const before = await shellFiles(p);
  ok(first.list.length === 1 && before.some(f=> /^Music\/37 Player Libraries\/My library\/37 Player library\.json$/.test(f)), 'a first library, in its folder in the place (' + first.list.length + ' on the list)');

  // The library's folder moved out of the place, and a folder of recordings
  // with no library's files put in.
  await p.evaluate(async()=>{
    const top = await (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell');
    const place = await (await top.getDirectoryHandle('Music')).getDirectoryHandle('37 Player Libraries');
    await place.removeEntry('My library', {recursive: true});
    const music = await (await place.getDirectoryHandle('Old phone', {create: true})).getDirectoryHandle('music', {create: true});
    const w = await (await music.getFileHandle('a.mp3', {create: true})).createWritable(); await w.write(new Uint8Array(2000)); await w.close();
  });
  await p.reload({waitUntil: 'domcontentloaded'});
  let m = await waitModal(p, /Where is this library's folder/), c = await choices(p);
  ok(/can't find the folder of “My library”/.test(m) && c.join('|') === 'Try again|Find a library folder…|Start a new library', 'the only library\'s folder gone: the question offers Start a new library (' + c.join(', ') + ')');

  await clickText(p, '.modal button', '^Try again$'); await sleep(800);
  m = await waitModal(p, /Where is this library's folder/);
  ok(/Where is this library's folder/.test(m), 'Try again with the folder still gone: the question again');

  await clickText(p, '.modal button', '^Find a library folder');
  m = await waitModal(p, /Bring back a library/);
  ok(/No library folder was found in Music\/37 Player Libraries\. A library's folder has the file “37 Player library\.json” in it; a folder that holds only recordings isn't one\./.test(m) && !/already on the list/.test(m), 'Find a library folder… with none there: where it looked and what a library\'s folder has (' + m.replace(/\s+/g, ' ').slice(0, 200) + ')');
  await clickText(p, '.modal button', '^OK$'); await sleep(600);
  m = await waitModal(p, /Where is this library's folder/);

  await clickText(p, '.modal button', '^Start a new library$');
  m = await waitModal(p, /A new, empty library opens instead/);
  c = await choices(p);
  ok(/“My library” stays on your list of libraries, so it can open again if its folder comes back/.test(m) && c.join('|') === 'Start a new library|Cancel', 'Start a new library asks first, saying the lost one stays on the list (' + c.join(', ') + ')');
  await clickText(p, '.modal button', '^Cancel$'); await sleep(600);
  m = await waitModal(p, /Where is this library's folder/);
  ok(/Where is this library's folder/.test(m) && (await list(p)).list.length === 1, 'Cancel: the question again, and no library made');

  await clickText(p, '.modal button', '^Start a new library$');
  await waitModal(p, /A new, empty library opens instead/);
  await clickText(p, '.modal button', '^Start a new library$');
  // The new library starts as a first start does.
  m = await waitModal(p, /shared library|Welcome|backup|Back up/i, 20000);
  console.log('     the new library\'s first question: ' + m.replace(/\s+/g, ' ').slice(0, 160));
  for(const x of ['^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(400); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await waitLoaded(p);
  const reg = await list(p), now = await p.evaluate(()=> ({id: window.__disk.id(), stuck: [...document.querySelectorAll('.modal')].some(x=> x.offsetParent !== null && /Where is this library's folder/.test(x.innerText))}));
  const made = reg.list.find(l=> l.id !== mainId) || {};
  ok(reg.list.length === 2 && now.id === made.id && reg.last === made.id && made.name === 'My library 2' && !now.stuck, 'Start: a new library, “My library 2”, is open and is the one a new start opens (' + JSON.stringify({n: reg.list.length, name: made.name, open: now.id === made.id}) + ')');
  ok(reg.list.some(l=> l.id === mainId && l.desktopMade), 'the lost library is still on the list');
  await p.evaluate(()=> window.__dbg4 && window.__dbg4.saveNow ? window.__dbg4.saveNow() : null).catch(()=>{}); await sleep(2500);
  let files = await shellFiles(p);
  ok(files.some(f=> /^Music\/37 Player Libraries\/My library 2\/37 Player library\.json$/.test(f)) && !files.some(f=> f.startsWith('Music/37 Player Libraries/My library/')), 'the new library has its own folder, and the lost one\'s folder isn\'t made again (' + files.filter(f=> /library\.json$/.test(f)).join(', ') + ')');

  // A new start opens the new library, with no question.
  await p.reload({waitUntil: 'domcontentloaded'}); await waitLoaded(p);
  ok(await p.evaluate((id)=> window.__disk.id() === id && ![...document.querySelectorAll('.modal')].some(x=> x.offsetParent !== null && /Where is this library's folder/.test(x.innerText)), made.id), 'a new start opens the new library, without the question');

  // The lost one, opened again: now there is another library to open instead.
  await p.evaluate((id)=>{ const r = JSON.parse(localStorage.getItem('37player.libraries')); r.last = id; localStorage.setItem('37player.libraries', JSON.stringify(r)); }, mainId);
  await p.reload({waitUntil: 'domcontentloaded'});
  m = await waitModal(p, /Where is this library's folder/); c = await choices(p);
  ok(c.join('|') === 'Try again|Find a library folder…|Open another library', 'with another library on the list, the question offers Open another library instead (' + c.join(', ') + ')');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
