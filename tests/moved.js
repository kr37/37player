// The move from 37player.com (and, before, player.37dakinis.net) to
// pujaplayer.com (2.14.005). At an old address
// (pretended here with window.__p37MovedTo), a browser that never used it is
// sent straight to the new one; one with a library stays, and is shown
// "PujaPlayer has moved" in the top bar, which opens the way across for that
// library (nothing pops up by itself). Saved
// addresses (sync.php, the update check) follow the move.
//   node moved.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const APP = 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modal = p=> p.evaluate(()=> document.getElementById('modalBackdrop')?.classList.contains('show') ? (document.querySelector('.modal')?.innerText || '') : '');
const OLD = {to: 'pujaplayer.com', base: 'http://localhost:8861/landing'};
async function page(ctx, moved){
  const p = await ctx.newPage();
  await p.setViewport({width: 1200, height: 900});
  await p.evaluateOnNewDocument((o)=>{
    window.__noAutoConverter = true;
    if(o){ window.__p37MovedTo = o.to; window.__p37MovedBase = o.base; }
  }, moved || null);
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
  p.on('dialog', d=> d.dismiss());
  return p;
}
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});

  // ---- A browser that never used the old address goes straight to the new one
  let ctx = await b.createBrowserContext();
  let p = await page(ctx, OLD);
  await p.goto(APP + '?x=1', {waitUntil: 'networkidle0'}).catch(()=>{}); await sleep(800);
  ok(p.url() === 'http://localhost:8861/landing/pujaplayer.html?x=1', 'never used here: sent on to the new address (the page\'s name there, 2.14.007), keeping the query (' + p.url() + ')');
  await ctx.close();

  // ---- A browser with a library at the old address stays
  ctx = await b.createBrowserContext();
  p = await page(ctx, null);
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700);
  await clickText(p, '.modal button', '^English$'); await sleep(400);
  await clickText(p, '.modal button', '^No, just start$'); await sleep(300);
  await clickText(p, '.modal button', '^Skip for now$'); await sleep(300);
  await clickText(p, '.modal button', '^Finish$'); await sleep(300);
  await p.evaluate(async()=>{ const blob = await (await fetch('/ten.mp3')).blob(); window.__dbg.bulkImportFolder([new File([blob], 'ten.mp3', {type: 'audio/mpeg'})]); });
  for(let k = 0; k < 60; k++){ const h = await p.evaluate(()=> document.querySelector('.modal h3')?.textContent || ''); if(/Review/.test(h)) await clickText(p, '.modal button', '^Import$'); if(/Import finished/.test(h)) break; await sleep(150); }
  await p.evaluate(()=> document.querySelector('.modal button')?.click()); await sleep(300);
  // old addresses saved in settings
  await p.evaluate(async()=>{ const s = window.__dbg.getRoot().settings; s.sharedLastUrl = 'https://player.37dakinis.net/sync.php'; s.serverUrl = 'https://37player.com/sync.php'; s.updateUrl = 'https://test.37player.com/37-player.html'; s.librariesUrl = 'https://example.org/libraries/'; await window.__dbg.saveState(); });
  ok(!(await p.evaluate(()=> document.getElementById('btnMoved').offsetParent)), 'at the new address: no "has moved" in the top bar');
  let p2 = await page(ctx, OLD);
  await p.close();
  await p2.goto(APP, {waitUntil: 'networkidle0'}); await sleep(1200);
  ok(p2.url() === APP, 'used here: stays at the old address');
  const s = await p2.evaluate(()=> window.__dbg.getRoot().settings);
  ok(s.sharedLastUrl === 'https://pujaplayer.com/sync.php' && s.serverUrl === 'https://pujaplayer.com/sync.php' && s.updateUrl === 'https://test.pujaplayer.com/pujaplayer.html' && s.librariesUrl === 'https://example.org/libraries/', 'saved addresses follow the move, from either old name: ' + [s.sharedLastUrl, s.serverUrl, s.updateUrl, s.librariesUrl].join(', '));
  ok(!(await modal(p2)), 'nothing pops up by itself: just the button in the top bar');
  ok(await p2.evaluate(()=> document.getElementById('btnMoved').textContent) === 'PujaPlayer has moved', 'the top bar says "PujaPlayer has moved"');
  await p2.evaluate(()=> document.getElementById('btnMoved').click()); await sleep(400);
  let m = await modal(p2);
  ok(/PujaPlayer has a new address/.test(m) && /PujaPlayer \(formerly 37 Player\) now lives at pujaplayer\.com/.test(m), 'the button opens the "new address" notice, which says what it was called');
  ok(/export it here/.test(m) && /Export…/.test(m) && !/join code/.test(m), 'a library of its own: export here, import there');
  ok(/change your bookmark to pujaplayer\.com/.test(m) && !/Home Screen/.test(m), 'in a browser tab on a computer: change the bookmark (no Home Screen talk)');
  await p2.screenshot({path: 'shots/moved-notice.png'});
  await clickText(p2, '.modal button', '^Decide later$'); await sleep(400);
  // the top bar button opens it; Export… opens Import / Export
  await p2.evaluate(()=> document.getElementById('btnMoved').click()); await sleep(400);
  ok(/new address/.test(await modal(p2)), 'the top bar button opens it');
  await clickText(p2, '.modal button', '^Export…$'); await sleep(500);
  ok(/Import|Export/.test(await modal(p2)) && !/new address/.test(await modal(p2)), 'Export… opens Import / Export');
  await p2.close();
  p2 = await page(ctx, OLD);
  await p2.goto(APP, {waitUntil: 'networkidle0'}); await sleep(1200);
  // a shared library: join again with the code
  await p2.evaluate(()=> window.__moved.setShared({url: 'https://37player.com/sync.php', code: 'ikrc Death comes to us all', deviceName: 'Laptop'}));
  await p2.evaluate(()=>{ window.__moved.open(); }); await sleep(400);
  m = await modal(p2);
  ok(/nothing to carry over/.test(m) && /ikrc Death comes to us all/.test(m) && /In sync/.test(m) && !/Export…/.test(m), 'a shared library: join again with its code, once "In sync"');
  await clickText(p2, '.modal button', '^Decide later$'); await sleep(300);
  await p2.evaluate(()=> window.__moved.setShared({kind: 'gdrive', url: 'gdrive', code: 'gdrive abc', libraryName: 'IKRC Library'}));
  await p2.evaluate(()=>{ window.__moved.open(); }); await sleep(400);
  m = await modal(p2);
  ok(/Google Drive/.test(m) && /IKRC Library/.test(m) && !/gdrive abc/.test(m), 'on Google Drive: choose Google Drive and pick the library');
  await clickText(p2, '.modal button', '^Decide later$'); await sleep(300);
  await p2.evaluate(()=> window.__moved.setShared(null));
  // a library kept in a folder (2.14.005): the new address opens the folder, nothing is exported
  await p2.evaluate(()=> window.__moved.setFolder('Puja music'));
  await p2.evaluate(()=>{ window.__moved.open(); }); await sleep(400);
  m = await modal(p2);
  ok(/kept in the folder “Puja music”/.test(m) && /at pujaplayer\.com, choose “Find a library folder” in Settings and pick that folder/.test(m) && /open it only at pujaplayer\.com/.test(m) && !/export it here/.test(m) && !/Export…/.test(m), 'a library kept in a folder: opened at the new address with Find a library folder, nothing to export');
  await clickText(p2, '.modal button', '^Decide later$'); await sleep(300);
  await p2.evaluate(()=> window.__moved.setFolder(null));
  // addresses
  const a = await p2.evaluate(()=> ['https://player.37dakinis.net/sync.php', 'https://PLAYER.37dakinis.net', 'https://playertest.37dakinis.net/token.php?op=status', 'https://myplayer.37dakinis.net/x', 'https://player.37dakinis.net.evil.com/',
    'https://37player.com/sync.php', 'http://37PLAYER.com', 'https://test.37player.com/libraries/', 'https://www.37player.com/x', 'https://37player.com.evil.com/', 'https://my37player.com/sync.php', 'https://pujaplayer.com/sync.php', 'https://example.org/?u=https://37player.com/'].map(window.__moved.newAddress));
  ok(a[0] === 'https://pujaplayer.com/sync.php' && a[1] === 'https://pujaplayer.com' && a[2] === 'https://test.pujaplayer.com/token.php?op=status' && a[3] === 'https://myplayer.37dakinis.net/x' && a[4] === 'https://player.37dakinis.net.evil.com/', 'the two oldest names are rewritten, and only they: ' + a.slice(0, 5).join(' | '));
  ok(a[5] === 'https://pujaplayer.com/sync.php' && a[6] === 'https://pujaplayer.com' && a[7] === 'https://test.pujaplayer.com/libraries/' && a[8] === 'https://www.37player.com/x' && a[9] === 'https://37player.com.evil.com/' && a[10] === 'https://my37player.com/sync.php' && a[11] === 'https://pujaplayer.com/sync.php' && a[12] === 'https://example.org/?u=https://37player.com/', '37player.com\'s two as well, and nothing that only looks like them: ' + a.slice(5).join(' | '));
  // The page itself (a saved update address): its name at the site, 2.14.007.
  const pg = await p2.evaluate(()=> ['https://37player.com/37-player.html', 'https://test.37player.com/37-player.html?nosync', 'https://pujaplayer.com/37-player.html#try', 'https://pujaplayer.com/37-player.html.bak', 'https://pujaplayer.com/old/37-player.html', 'https://example.org/37-player.html', 'https://pujaplayer.com/pujaplayer.html'].map(window.__moved.newAddress));
  ok(pg[0] === 'https://pujaplayer.com/pujaplayer.html' && pg[1] === 'https://test.pujaplayer.com/pujaplayer.html?nosync' && pg[2] === 'https://pujaplayer.com/pujaplayer.html#try', 'the page\'s own address: pujaplayer.html at the site (' + pg.slice(0, 3).join(' | ') + ')');
  ok(pg[3] === 'https://pujaplayer.com/37-player.html.bak' && pg[4] === 'https://pujaplayer.com/old/37-player.html' && pg[5] === 'https://example.org/37-player.html' && pg[6] === 'https://pujaplayer.com/pujaplayer.html', 'and only that file, only there (' + pg.slice(3).join(' | ') + ')');
  // "No server named" is the same server under either name (tokens and links made by a page before 2.14.005).
  const d = await p2.evaluate(()=> ['https://pujaplayer.com/sync.php', 'https://37player.com/sync.php', 'https://player.37dakinis.net/sync.php', 'https://test.37player.com/sync.php', 'https://example.org/sync.php', ''].map(window.__moved.isDefault));
  ok(d.join() === 'true,true,true,false,false,false', 'the site\'s sync.php is the default server under its new name and its old ones: ' + d.join());
  // A Drive library's token.php stays at the name Google knows.
  const tk = await p2.evaluate(()=>{ const s = {sharedLibrary: {kind: 'gdrive', url: 'gdrive', tokenUrl: 'https://37player.com/token.php'}}; window.__moved.settings(s); const s2 = {sharedLibrary: {kind: 'gdrive', url: 'gdrive', tokenUrl: 'https://playertest.37dakinis.net/token.php'}}; window.__moved.settings(s2); return [s.sharedLibrary.tokenUrl, s2.sharedLibrary.tokenUrl]; });
  ok(tk[0] === 'https://37player.com/token.php' && tk[1] === 'https://test.37player.com/token.php', 'a Drive library keeps signing in through 37player.com\'s token.php, which Google knows: ' + tk.join(' | '));
  await ctx.close();
  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
