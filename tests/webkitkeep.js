// What WebKit stores as bytes of its own (2.11.012). WebKit stores again a
// Blob it read from IndexedDB by pointing at the same file, so a kept copy
// went when the record it came from did (undofiles, absentrace in Safari);
// and a copy made for it lost a File's name (conv3: a kept WMA exported as
// ".mp3"). window.__p37WebKit pretends to be Safari, and __wkOwnAlways lowers
// the size copied whatever it is (256 MB) to 1000 bytes:
// - a File stored keeps its name and date, copied;
// - Undo's kept copies of a recording and a picture are copied, and so is a
//   recording kept inside a state record (joining's "audio");
// - a File over the limit, picked as it is, is stored as it is; read back
//   and kept by Undo, it's copied (it came from a record);
// - saving the library copies nothing;
// - Undo and Redo of the replaced recording bring back the right bytes;
// - not WebKit: nothing copied, the name kept as it is.
// In WebKit and Firefox themselves (the engines workflow) the same checks run
// with the page's own engine test.
//   node webkitkeep.js     (needs only the page server)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  // In WebKit itself, __p37WebKit is left to the page; in Chrome and Firefox, both ways.
  const engine = process.env.ENGINE || 'chrome';
  for(const wk of engine === 'webkit' ? [null] : [true, false]){
    const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
    await p.evaluateOnNewDocument((wk)=>{ window.__noAutoConverter = true; if(wk != null) window.__p37WebKit = wk; window.__wkOwnAlways = 1000; }, wk);
    p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; }); p.on('dialog', d=> d.dismiss());
    await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(800);
    for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
    await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
    const asWk = await p.evaluate(()=> window.__wkKeep.engine());
    const tag = asWk ? '(as WebKit) ' : '(not WebKit) ';
    const r = await p.evaluate(async()=>{
      const out = {}, n = ()=> window.__wkCopies;
      window.__dmg.countCopies();
      const root = window.__dbg.getRoot(); root.tree = []; delete root.settings.starterPlaylistId;
      root.library = [{id: 't1', name: 'One', duration: 60, filename: 'talk.wma', fileSize: 900}, {id: 't2', name: 'Big', duration: 60, filename: 'big.mp3', fileSize: 5000}];
      await window.__dbg.saveState(); await new Promise(r=> setTimeout(r, 1500));
      // A File stored: its name and date
      let c = n();
      await window.__undo.put('audio', {id: 't1', blob: new File([new Uint8Array(900).fill(1)], 'talk.wma', {type: 'audio/x-ms-wma', lastModified: 1000})});
      const back = (await window.__undo.get('audio', 't1')).blob;
      out.stored = {copies: n() - c, name: back.name, date: back.lastModified, size: back.size};
      // Undo's kept copies, a recording's and a picture's
      await window.__undo.put('artwork', {id: 't1', blob: new Blob([new Uint8Array(500).fill(2)], {type: 'image/jpeg'})});
      c = n(); await window.__undo.keepFile('t1', 'audio'); out.keptAudio = n() - c;
      c = n(); await window.__undo.keepFile('t1', 'art'); out.keptArt = n() - c;
      // A recording kept inside a state record (joining's)
      c = n(); await window.__undo.put('state', {key: 'undotrash:' + Date.now() + ':t9', id: 't9', audio: await window.__undo.get('audio', 't1'), art: null}); out.mark = n() - c;
      // Saving the library
      c = n(); await window.__dbg.saveState(); out.save = n() - c;
      // A File over the limit, picked as it is, then kept by Undo
      c = n(); await window.__undo.put('audio', {id: 't2', blob: new File([new Uint8Array(5000).fill(3)], 'big.mp3', {type: 'audio/mpeg'})}); out.bigStored = n() - c;
      c = n(); await window.__undo.keepFile('t2', 'audio'); out.bigKept = n() - c;
      // Undo and Redo of a replaced recording
      const t1 = window.__dbg.getRoot().library.find(x=> x.id === 't1');
      await window.__undo.keepFile('t1', 'audio');
      await window.__undo.put('audio', {id: 't1', blob: new File([new Uint8Array(1200).fill(4)], 'talk.mp3', {type: 'audio/mpeg'})});
      t1.filename = 'talk.mp3'; t1.fileSize = 1200; await window.__dbg.saveState(); await new Promise(r=> setTimeout(r, 1500));
      const first = async ()=>{ const r = await window.__undo.get('audio', 't1'); try{ const a = new Uint8Array(await r.blob.arrayBuffer()); return a.length + 'x' + a[0]; }catch(e){ return 'ERROR ' + e.name; } };
      await window.__undo.undo(); await new Promise(r=> setTimeout(r, 900)); out.undone = await first();
      await window.__undo.redo(); await new Promise(r=> setTimeout(r, 900)); out.redone = await first();
      await window.__undo.undo(); await new Promise(r=> setTimeout(r, 900)); out.undoneAgain = await first();
      return out;
    });
    console.log(tag + JSON.stringify(r));
    if(asWk){
      ok(r.stored.copies === 1 && r.stored.name === 'talk.wma' && r.stored.date === 1000 && r.stored.size === 900, tag + 'a File stored is copied and keeps its name and date');
      ok(r.keptAudio === 1 && r.keptArt === 1, tag + 'Undo\'s kept copies of a recording and a picture are copied');
      ok(r.mark === 1, tag + 'a recording kept inside a state record is copied');
      ok(r.save === 0, tag + 'saving the library copies nothing');
      ok(r.bigStored === 0 && r.bigKept === 1, tag + 'a big File picked is stored as it is; read back and kept by Undo, it\'s copied');
    } else {
      ok(r.stored.copies + r.keptAudio + r.keptArt + r.mark + r.save + r.bigStored + r.bigKept === 0, tag + 'nothing is copied');
      ok(r.stored.name === 'talk.wma' && r.stored.date === 1000, tag + 'a File stored keeps its name and date');
    }
    ok(r.undone === '900x1' && r.redone === '1200x4' && r.undoneAgain === '900x1', tag + 'Undo, Redo and Undo of the replaced recording bring back the right bytes');
    await p.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
