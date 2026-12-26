// ☰ is the menu on every screen and tab (kr37, 13 Dec 2026, 2.9.063): the
// version, the library (with more than one), Display, Import / Export and
// Settings (the PIN asked on Playing), Help, About, Send feedback, Check for
// updates, Refresh. The top bar keeps ☰ (big enough for a thumb), the name,
// the tabs, ? and the warnings; the version, the library's name, ⇄, ⚙ and ◐
// are gone from it. On a phone ☰ opens the menu, not the playlists.
//   node mainmenu.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const p = await b.newPage(); await p.setViewport({width:1200, height:800});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=>{ document.querySelector('.modal [data-close]')?.click(); window.__dbg.setMode('playing'); });
  await sleep(400);
  const vis = id=> p.evaluate(id=>{ const e = document.getElementById(id); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; }, id);
  const items = ()=> p.evaluate(()=> [...document.querySelectorAll('#mainMenu .mm-item')].map(e=> e.dataset.act));
  const openMenu = async ()=>{ if(!await p.$('#mainMenu')){ await p.click('#railToggle'); await sleep(250); } };
  const pick = async act=>{ await openMenu(); await p.click(`#mainMenu .mm-item[data-act="${act}"]`); await sleep(500); };
  const closeAll = ()=> p.evaluate(()=>{ document.getElementById('settingsClose')?.click(); document.getElementById('helpClose')?.click(); document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()); });

  // The top bar.
  const box = await p.evaluate(()=>{ const r = document.getElementById('railToggle').getBoundingClientRect(); return {w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left)}; });
  ok(box.w >= 44 && box.h >= 40 && box.x < 30, '☰ at the far left, ' + box.w + '×' + box.h + ' px');
  let gone = true; for(const id of ['appVersion','btnLibrary','btnImportExport','btnSettings','btnDisplaySettings']) if(await vis(id)){ gone = false; console.log('  still shown:', id); }
  ok(gone, 'the version, the library, ⇄, ⚙ and ◐ are gone from the top bar');
  // A test copy (test.pujaplayer.com, or the desktop app's test channel) shows
  // the version in the top bar again, phones too, right of ☰ (2.9.071).
  const testVer = async()=> p.evaluate(()=>{ window.__p37TestChannel = true; window.__renderVersion(); const v = document.getElementById('appVersion'), m = document.getElementById('railToggle').getBoundingClientRect(), r = v.getBoundingClientRect(); return {shown: v.getClientRects().length > 0 && r.width > 0, text: v.textContent, right: r.left >= m.right, row: r.top < m.bottom && r.bottom > m.top}; });
  const tvWide = await testVer();
  await p.setViewport({width:390, height:800}); await sleep(400);
  const tvPhone = await testVer();
  await p.setViewport({width:1200, height:800}); await sleep(300);
  await p.evaluate(()=>{ window.__p37TestChannel = false; window.__renderVersion(); });
  ok(tvWide.shown && /^v\d+\.\d+\.\d+/.test(tvWide.text) && tvWide.right && tvWide.row && tvPhone.shown && tvPhone.right && tvPhone.row && !(await vis('appVersion')), 'on a test copy the version shows right of ☰, wide and on a phone; not on 37player.com: ' + JSON.stringify({tvWide, tvPhone}));
  ok(await vis('btnHelp') && await vis('tabPlaying'), 'the tabs and ? stay');
  await p.evaluate(()=> window.__dbg.setMode('editing')); await sleep(300);
  gone = true; for(const id of ['btnImportExport','btnSettings']) if(await vis(id)) gone = false;
  ok(gone, 'on Edit Playlists too');
  await p.evaluate(()=> window.__dbg.setMode('playing')); await sleep(300);

  // The menu.
  await openMenu();
  let list = await items();
  console.log('items:', list.join(', '));
  ok(list.join(',') === 'display,import,settings,help,about,feedback,update,refresh', 'one library: Display, Import / Export, Settings, Help, About, Send feedback, Check for updates, Refresh');
  const head = await p.evaluate(()=> document.querySelector('#mainMenu .mm-head').innerText);
  const ver = await p.evaluate(()=> document.querySelector('meta[name="app-version"]').content);
  ok(head.includes(ver), 'its head has the version (' + ver + ')');
  ok(await p.evaluate(()=> document.getElementById('railToggle').getAttribute('aria-expanded')) === 'true', 'and ☰ says it\'s open');
  await p.keyboard.press('Escape'); await sleep(200);
  ok(!await p.$('#mainMenu'), 'Escape closes it');
  await openMenu(); await p.mouse.click(700, 500); await sleep(200);
  ok(!await p.$('#mainMenu'), 'a press elsewhere closes it');
  await openMenu(); await p.click('#railToggle'); await sleep(200);
  ok(!await p.$('#mainMenu'), '☰ again closes it');

  // Each item.
  await pick('display');
  const dp = await p.evaluate(()=>{ const d = document.getElementById('displayPopover'), r = d.getBoundingClientRect(); return {shown: d.classList.contains('show'), left: Math.round(r.left)}; });
  ok(dp.shown && dp.left < 60, 'Display opens the display settings, under ☰ (left ' + dp.left + ')');
  await p.mouse.click(700, 600); await sleep(200);
  ok(await p.evaluate(()=> !document.getElementById('displayPopover').classList.contains('show')), 'and they close as before');
  await pick('settings');
  ok(await p.evaluate(()=> !!document.getElementById('settingsPage')), 'Settings opens Settings, from Playing with no PIN set');
  await closeAll(); await sleep(300);
  await pick('import');
  ok(await p.evaluate(()=> !!document.querySelector('.modal') && /Import/.test(document.querySelector('.modal').innerText)), 'Import / Export opens its dialog');
  await closeAll(); await sleep(300);
  await pick('help');
  ok(await p.evaluate(()=> !!document.getElementById('helpPage')), 'Help opens Help');
  await closeAll(); await sleep(300);
  await pick('about');
  ok(await p.evaluate(()=> !!document.querySelector('#helpPage #helpAboutBody')), 'About opens Help\'s About');
  await closeAll(); await sleep(300);
  await pick('feedback');
  ok(await p.evaluate(()=> !!document.querySelector('.modal') && /feedback/i.test(document.querySelector('.modal').innerText)), 'Send feedback opens its dialog');
  await closeAll(); await sleep(300);

  // A PIN: asked on Playing, not on Edit Playlists.
  await p.evaluate(async()=>{ window.__dbg.getRoot().settings.pin = '1234'; await window.__dbg.saveState(); });
  await pick('settings');
  ok(await p.evaluate(()=> !!document.getElementById('pinInput2') && !document.getElementById('settingsPage')), 'with a PIN, Settings on Playing asks for it first');
  await p.type('#pinInput2', '1234'); await p.click('#pinGo2'); await sleep(500);
  ok(await p.evaluate(()=> !!document.getElementById('settingsPage')), 'and opens once it\'s given');
  await closeAll(); await sleep(300);

  // A second library: its name leads the menu and opens the switcher.
  await p.evaluate(()=> localStorage.setItem('37player.libraries', JSON.stringify({list: [{id: 'main', name: 'My library'}, {id: 'second', name: 'Second'}], current: 'main'})));
  await openMenu();
  list = await items();
  const libLabel = await p.evaluate(()=> document.querySelector('#mainMenu .mm-item[data-act="library"]')?.innerText || '');
  ok(list[0] === 'library' && /My library|library/i.test(libLabel), 'with two libraries, the library leads the menu: ' + libLabel.replace(/\n/g, ' / '));
  await p.click('#mainMenu .mm-item[data-act="library"]'); await sleep(300);
  ok(await p.evaluate(()=> /Second/.test(document.getElementById('libraryPopover')?.innerText || '')), 'and opens the switcher');
  await p.evaluate(()=> document.getElementById('libraryPopover')?.remove());

  // A phone: ☰ opens the menu, not the playlists.
  await p.setViewport({width:390, height:800}); await sleep(500);
  const pbox = await p.evaluate(()=>{ const r = document.getElementById('railToggle').getBoundingClientRect(); return {w: Math.round(r.width), h: Math.round(r.height)}; });
  ok(pbox.w >= 44 && pbox.h >= 40, 'on a phone, ☰ is ' + pbox.w + '×' + pbox.h + ' px');
  await p.click('#railToggle'); await sleep(300);
  ok(await p.$('#mainMenu') && await p.evaluate(()=> !document.getElementById('rail').classList.contains('open')), 'on a phone, ☰ opens the menu, not the drawer');
  await p.screenshot({path: 'shots/mainmenu-phone.png'});
  await p.evaluate(()=>{ window.__beforeRefresh = 1; });
  await Promise.all([p.waitForNavigation({waitUntil:'load', timeout: 10000}).catch(()=>{}), p.click('#mainMenu .mm-item[data-act="refresh"]').catch(()=>{})]);
  await sleep(500);
  ok(await p.evaluate(()=> window.__beforeRefresh === undefined), 'Refresh reloads');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
