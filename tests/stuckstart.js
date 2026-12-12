// A start that can't get past a library (2.8.033). On kr37's Pixel (Chrome
// 158, 4 Dec 2026; reports 2026-12-04-173120 and -174128) a library kept in a
// folder never got past the start's folder check: the browser never answered.
// "Storage isn't responding" offered only Try again, which opened the same
// library; the library picker did nothing (the switch waited on a save that
// never finished); closing the app came back to the same library.
// Simulated: the folders' own database ("37player-folders") never answers,
// or answers late; the library's database never answers (as notloaded.js).
//   1. The folder check: asked after 5 s (Try again, Find the folder, Open
//      another library), said in the playback log; another library opens
//      and becomes the one a new start opens.
//   2. A folder check that answers late: the question closes by itself and
//      the start goes on.
//   3. "Storage isn't responding" names the library and offers another one;
//      cancelled, it comes back; picked, the other opens.
//   4. Switching library before the library was read doesn't wait on a save
//      (the save would never finish: the library's storage never answered).
//   5. Switching from a library that was read, its save never finishing:
//      asked after 8 s (Cancel stays, Switch anyway goes).
const puppeteer = require('puppeteer-core');
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const URL = 'http://localhost:8861/37-player.html';
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const dialog = p=> p.evaluate(()=> document.querySelector('.modal-backdrop.show .modal')?.innerText || '');
const buttons = p=> p.evaluate(()=> [...document.querySelectorAll('.modal-backdrop.show .modal button')].filter(b=> b.offsetParent!==null).map(b=> b.textContent.trim()));
const settle = async p=>{ for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); } await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(b=>b.click())); await sleep(300); };
const waitFor = async (p, fn, ms)=>{ const end = Date.now() + ms; while(Date.now() < end){ if(await p.evaluate(fn).catch(()=> false)) return true; await sleep(250); } return false; };
const log = p=> p.evaluate(()=> window.__bglog ? window.__bglog().join('\n') : '');
// From the start of every page (localStorage flags, so a reload keeps them):
// __foldersHang: "37player-folders" never answers; __foldersLate: it answers
// after that many ms; __stuck: the libraries' databases never answer.
const PRETEND = ()=>{
  try{
    const o = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function(n, v){
      n = String(n);
      if(n === '37player-folders'){
        if(localStorage.getItem('__foldersHang') === '1') return {};
        const late = +localStorage.getItem('__foldersLate') || 0;
        if(late){
          const fake = {}, self = this;
          setTimeout(()=>{ const r = o.call(self, n, v); r.onupgradeneeded = e=> fake.onupgradeneeded && fake.onupgradeneeded(e); r.onsuccess = ()=>{ fake.result = r.result; fake.onsuccess && fake.onsuccess(); }; r.onerror = ()=>{ fake.error = r.error; fake.onerror && fake.onerror(); }; }, late);
          return fake;
        }
      }
      if(localStorage.getItem('__stuck') === '1' && n.indexOf('temple-sound-library') === 0) return {};
      return o.call(this, n, v);
    };
  }catch(e){}
};
const setFlags = (p, flags)=> p.evaluate(f=>{ for(const k of ['__foldersHang','__foldersLate','__stuck']) localStorage.removeItem(k); for(const [k, v] of Object.entries(f)) localStorage.setItem(k, v); }, flags);
const setLast = (p, id)=> p.evaluate(id=>{ const r = JSON.parse(localStorage.getItem('37player.libraries')); r.last = id; localStorage.setItem('37player.libraries', JSON.stringify(r)); sessionStorage.clear(); }, id);
const lastOf = p=> p.evaluate(()=> JSON.parse(localStorage.getItem('37player.libraries')).last);

(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage(); await p.setViewport({width:1300,height:900});
  p.on('pageerror', e=>console.log('PAGE ERROR:', e.message));
  p.on('dialog', d=>{ console.log('ALERT:', d.message()); d.dismiss(); });
  await p.evaluateOnNewDocument(PRETEND);
  await p.goto(URL, {waitUntil:'networkidle0'}); await sleep(800); await settle(p);
  // A second library ("Home"), and a third kept in a folder ("Center"):
  // a real folder (a stand-in in the browser's private file system) with its
  // marker, and its note in "37player-folders", as Keep it in a folder leaves them.
  await p.evaluate(async ()=>{
    const r = JSON.parse(localStorage.getItem('37player.libraries'));
    r.list.push({id: 'home', name: 'Home'}, {id: 'center', name: 'Center', folder: 'Center'});
    localStorage.setItem('37player.libraries', JSON.stringify(r));
    const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('Center', {create: true});
    const w = await (await dir.getFileHandle('37 Player library.json', {create: true})).createWritable();
    await w.write(JSON.stringify({format: '37player-library', id: 'center', name: 'Center', createdAt: Date.now()})); await w.close();
    await new Promise((res, rej)=>{ const q = indexedDB.open('37player-folders', 1); q.onupgradeneeded = e=> e.target.result.createObjectStore('h', {keyPath: 'id'}); q.onsuccess = ()=>{ const d = q.result, tx = d.transaction('h', 'readwrite'); tx.objectStore('h').put({id: 'center', handle: dir}); tx.oncomplete = ()=>{ d.close(); res(); }; tx.onerror = ()=> rej(tx.error); }; q.onerror = ()=> rej(q.error); });
  });

  // --- 1. The folder check never answers
  await setFlags(p, {__foldersHang: '1'}); await setLast(p, 'center');
  const t0 = Date.now();
  await p.goto(URL, {waitUntil:'domcontentloaded'});
  await sleep(3500);
  ok(!/didn't answer/.test(await dialog(p)), 'not asked too soon');
  const asked = await waitFor(p, ()=> /hasn't answered/.test(document.querySelector('.modal-backdrop.show .modal')?.innerText || ''), 6000);
  const secs = (Date.now() - t0) / 1000;
  ok(asked && secs < 8, 'the folder that never answers: asked after about 5 s, before the 8 s watch (' + secs.toFixed(1) + ' s): ' + JSON.stringify((await dialog(p)).slice(0, 120)));
  let bt = await buttons(p);
  ok(bt[0] === 'Try again' && bt.includes('Find the folder…') && bt.includes('Open another library'), 'Try again, Find the folder, Open another library (' + bt.join(' | ') + ')');
  ok(/the library's folder didn't answer in 5 s/.test(await log(p)), 'said in the playback log');
  await sleep(4000);
  ok(!/isn't responding/.test(await dialog(p)), 'the question stays; "Storage isn\'t responding" doesn\'t replace it');
  await clickText(p, '.modal button', '^Try again$');
  ok(await waitFor(p, ()=> /hasn't answered/.test(document.querySelector('.modal-backdrop.show .modal')?.innerText || ''), 8000), 'Try again, still no answer: asked again');
  await clickText(p, '.modal button', '^Open another library$'); await sleep(400);
  bt = await buttons(p);
  ok(bt.includes('Home') && bt.includes('Cancel') && !bt.includes('Center'), 'which library: the others, and Cancel (' + bt.join(' | ') + ')');
  await clickText(p, '.modal button', '^Cancel$');
  ok(await waitFor(p, ()=> /hasn't answered/.test(document.querySelector('.modal-backdrop.show .modal')?.innerText || ''), 8000), 'Cancel: the folder question comes back');
  await clickText(p, '.modal button', '^Open another library$'); await sleep(400);
  await clickText(p, '.modal button', '^Home$');
  ok(await waitFor(p, ()=> window.__lib && window.__lib.id() === 'home' && /started:/.test(JSON.parse(localStorage.getItem('37player.backgroundLog') || '[]').map(e=> e.l || e).slice(-3).join('\n')), 15000), 'Home opens, and starts');
  ok(await lastOf(p) === 'home', 'and it\'s the library a new start opens (the list\'s last: ' + await lastOf(p) + ')');
  // A new start (the app closed and opened again: sessionStorage gone).
  await p.evaluate(()=> sessionStorage.clear());
  await p.goto(URL, {waitUntil:'domcontentloaded'});
  ok(await waitFor(p, ()=> window.__lib && window.__lib.id() === 'home', 8000), 'closed and opened again: Home, not the stuck library');

  // --- 2. The folder check answers late (7 s)
  await settle(p);
  await setFlags(p, {__foldersLate: '7000'}); await setLast(p, 'center');
  await p.goto(URL, {waitUntil:'domcontentloaded'});
  ok(await waitFor(p, ()=> /hasn't answered/.test(document.querySelector('.modal-backdrop.show .modal')?.innerText || ''), 7000), 'a folder that answers late: asked first');
  ok(await waitFor(p, ()=> !document.getElementById('folderSlowAsk'), 6000), 'then the question closes by itself');
  ok(await waitFor(p, ()=> window.__lib && window.__lib.id() === 'center' && /started:/.test(JSON.parse(localStorage.getItem('37player.backgroundLog') || '[]').map(e=> e.l || e).slice(-4).join('\n')), 15000), 'and the library in the folder opens');
  ok(/the library's folder answered/.test(await log(p)), 'said in the playback log');

  // --- 3. Storage that doesn't answer: another library offered
  await setFlags(p, {__stuck: '1'}); await setLast(p, 'home');
  await p.goto(URL, {waitUntil:'domcontentloaded'});
  ok(await waitFor(p, ()=> !!document.getElementById('storageStuckTry'), 12000), 'storage that never answers: "isn\'t responding" after 8 s');
  let dt = await dialog(p);
  ok(/The library it's opening: “Home”/.test(dt), 'it names the library (' + JSON.stringify(dt.slice(-80)) + ')');
  bt = await buttons(p);
  ok(bt.includes('Open another library') && bt.includes('Try again'), 'Open another library and Try again (' + bt.join(' | ') + ')');
  await p.click('#storageStuckOther'); await sleep(400);
  bt = await buttons(p);
  ok(bt.includes('Center') && bt.includes('Cancel') && !bt.includes('Home'), 'which library: the others (' + bt.join(' | ') + ')');
  await clickText(p, '.modal button', '^Cancel$');
  ok(await waitFor(p, ()=> !!document.getElementById('storageStuckTry'), 4000), 'Cancel: "isn\'t responding" comes back');
  // The library chosen here opens with storage answering again (only the
  // flag's own page couldn't); its storage is the same database family, so
  // the flag goes first, as a person's storage might come back.
  await p.evaluate(()=> localStorage.removeItem('__stuck'));
  await p.click('#storageStuckOther'); await sleep(400);
  await clickText(p, '.modal button', '^Center$');
  ok(await waitFor(p, ()=> window.__lib && window.__lib.id() === 'center' && /started:/.test(JSON.parse(localStorage.getItem('37player.backgroundLog') || '[]').map(e=> e.l || e).slice(-4).join('\n')), 15000), 'picked: Center opens');
  ok(await lastOf(p) === 'center', 'and becomes the list\'s last (' + await lastOf(p) + ')');

  // --- 4. Switching before the library was read
  await setFlags(p, {__stuck: '1'}); await setLast(p, 'home');
  await p.goto(URL, {waitUntil:'domcontentloaded'});
  ok(await waitFor(p, ()=> !!document.getElementById('storageStuckTry'), 12000), 'stuck again');
  await p.evaluate(()=> localStorage.removeItem('__stuck'));
  const t1 = Date.now();
  await p.evaluate(()=>{ window.__lib.switchTo('main'); });
  const switched = await waitFor(p, ()=> window.__lib && window.__lib.id() === 'main', 8000);
  ok(switched && Date.now() - t1 < 6000, 'the switch goes at once, not waiting on a save that can\'t finish (' + ((Date.now() - t1) / 1000).toFixed(1) + ' s)');
  // --- 5. Switching while a save never finishes (the library was read)
  await settle(p);
  ok(await p.evaluate(()=> window.__lib.id()) === 'main', 'on My library');
  await p.evaluate(()=>{ const st = window.__disk.libStore(); st.put = ()=> new Promise(()=>{}); window.__lib.switchTo('home'); });
  await sleep(5000);
  ok(!/Saving hasn't finished/.test(await dialog(p)) && await p.evaluate(()=> window.__lib.id()) === 'main', 'not asked too soon');
  ok(await waitFor(p, ()=> /Saving hasn't finished/.test(document.querySelector('.modal-backdrop.show .modal')?.innerText || ''), 6000), 'the save not finished after 8 s: asked (' + JSON.stringify((await dialog(p)).slice(0, 110)) + ')');
  bt = await buttons(p);
  ok(bt[0] === 'Cancel' && bt.includes('Switch anyway'), 'Cancel, Switch anyway (' + bt.join(' | ') + ')');
  ok(/switching library: saving hadn't finished after 8 s \(waiting on /.test(await log(p)), 'said in the playback log');
  await clickText(p, '.modal button', '^Cancel$'); await sleep(1500);
  ok(await p.evaluate(()=> window.__lib.id()) === 'main', 'Cancel: stays');
  await p.evaluate(()=>{ window.__lib.switchTo('home'); });
  ok(await waitFor(p, ()=> /Saving hasn't finished/.test(document.querySelector('.modal-backdrop.show .modal')?.innerText || ''), 10000), 'asked again');
  await clickText(p, '.modal button', '^Switch anyway$');
  ok(await waitFor(p, ()=> window.__lib && window.__lib.id() === 'home', 10000), 'Switch anyway: Home opens');

  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
