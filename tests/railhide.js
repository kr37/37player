// Playing's playlists column folds away by a tab on its right edge, like
// the toolbar's, saying "Playlists" in the page's language; the column can
// still be stretched, and keeps its width while hidden. Auto-hide in the
// toolbar folds the toolbar and the column after a minute with nothing
// touched (kr37, 13 Dec 2026, TODO Next 1a and 1b). The minute is shortened
// here (__p37AutoHideMs).
//   node railhide.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const p = await b.newPage(); await p.setViewport({width:1200, height:800});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await p.evaluate(async()=>{
    const r = window.__dbg.getRoot();
    r.library.push({id:'rh', name:'Liberating Prayer', album:'Prayers', duration:60, peaks:[0.2,0.4]});
    r.tree.push({id:'plr', kind:'playlist', name:'Morning', items:[{id:'r1', kind:'track', refId:'rh', order:0}]});
    await window.__dbg.saveState();
  });
  await p.reload({waitUntil:'networkidle0'}); await sleep(1200);
  await p.evaluate(()=>{ document.querySelector('.modal [data-close]')?.click(); window.__dbg.setMode('playing'); [...document.querySelectorAll('.playlist-row')].find(r=> /Morning/.test(r.textContent))?.click(); });
  await sleep(500);
  const look = ()=> p.evaluate(()=>{
    const vis = el=> !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
    const rail = document.getElementById('rail'), tab = document.getElementById('railTab'), handle = rail.nextElementSibling;
    const tr = tab.getBoundingClientRect(), pr = document.getElementById('player').getBoundingClientRect();
    return {rail: vis(rail), railW: Math.round(rail.getBoundingClientRect().width), handle: vis(handle) && handle.classList.contains('col-resize-handle'),
      tab: vis(tab), tabX: Math.round(tr.left), tabText: tab.textContent.trim(), tabLabel: tab.getAttribute('aria-label'), playerX: Math.round(pr.left),
      toolbar: !document.querySelector('#player .ctx-playing').hidden, stored: localStorage.getItem('37player.playingRailHidden'),
      autoOn: !!document.querySelector('#player .ctx-playing .tb-btn.on[title^="After a minute"]')};
  });

  // 1a. The tab, hiding and showing the column.
  let s = await look();
  console.log('start:', JSON.stringify(s));
  ok(s.rail && s.tab && s.tabText === 'Playlists' && s.tabLabel === 'Hide the playlists', 'the column shows, with a tab saying "Playlists" on its edge');
  ok(Math.abs(s.tabX - s.railW) <= 2, 'the tab hangs from the column\'s line (' + s.tabX + ' vs ' + s.railW + ')');
  // Stretchable: drag the line 80 px to the right.
  const hb = await p.evaluate(()=>{ const r = document.getElementById('rail').nextElementSibling.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + 40}; });
  await p.mouse.move(hb.x, hb.y); await p.mouse.down(); await p.mouse.move(hb.x + 40, hb.y, {steps: 4}); await p.mouse.move(hb.x + 80, hb.y, {steps: 4}); await p.mouse.up(); await sleep(300);
  const wide = (await look()).railW;
  ok(wide >= s.railW + 70, 'the column can still be stretched (' + s.railW + ' → ' + wide + ' px)');
  await p.click('#railTab'); await sleep(300);
  s = await look();
  console.log('hidden:', JSON.stringify(s));
  ok(!s.rail && !s.handle, 'the tab hides the column and its line');
  ok(s.tab && s.tabX <= 1 && s.playerX <= 30 && s.tabLabel === 'Show the playlists', 'the tab stays, at the window\'s edge, and the player takes the room');
  ok(s.stored === 'true', 'kept for this browser');
  await p.reload({waitUntil:'networkidle0'}); await sleep(1200);
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  s = await look();
  ok(!s.rail && s.tab, 'still hidden after a reload');
  await p.click('#railTab'); await sleep(300);
  s = await look();
  ok(s.rail && s.handle && Math.abs(s.railW - wide) <= 2, 'shown again at the width it was stretched to (' + s.railW + ' px)');
  // The word follows the language.
  await p.evaluate(()=>{ const sel = document.getElementById('languageSelect'); sel.value = 'es'; sel.dispatchEvent(new Event('change')); }); await sleep(500);
  s = await look();
  ok(s.tabText === 'Listas' && s.tabLabel === 'Ocultar las listas', 'in Spanish the tab says "' + s.tabText + '"');
  await p.evaluate(()=>{ const sel = document.getElementById('languageSelect'); sel.value = 'en'; sel.dispatchEvent(new Event('change')); }); await sleep(500);
  // A narrow window has the ☰ drawer instead: no tab, and a hidden column
  // still opens there.
  await p.click('#railTab'); await sleep(200);
  await p.setViewport({width:600, height:800}); await sleep(400);
  s = await look();
  ok(!s.tab, 'no tab in the ☰ drawer layout');
  await p.click('#railToggle'); await sleep(300);
  ok(await p.evaluate(()=>{ const r = document.getElementById('rail'); return r.classList.contains('open') && getComputedStyle(r).display !== 'none'; }), 'and ☰ still opens the drawer while the column is hidden');
  await p.click('#railToggle'); await sleep(200);
  await p.setViewport({width:1200, height:800}); await sleep(400);
  await p.click('#railTab'); await sleep(200);

  // 1b. Auto-hide.
  await p.evaluate(()=>{ window.__p37AutoHideMs = 1500; });
  const btn = await p.$('#player .ctx-playing .tb-btn[title^="After a minute"]');
  ok(!!btn, 'the toolbar has an Auto-hide button');
  s = await look();
  ok(s.toolbar && s.rail && !s.autoOn, 'off at first');
  await sleep(2200);
  s = await look();
  ok(s.toolbar && s.rail, 'off, nothing folds away');
  await btn.click(); await sleep(200);
  s = await look();
  ok(s.autoOn, 'Auto-hide on');
  // Presses keep it open.
  for(let i = 0; i < 4; i++){ await sleep(700); await p.mouse.click(700, 500); }
  s = await look();
  ok(s.toolbar && s.rail, 'presses every 0.7 s keep the toolbar and the column open');
  await sleep(2200);
  s = await look();
  console.log('after the wait:', JSON.stringify(s));
  ok(!s.toolbar && !s.rail && s.tab, 'with nothing touched, the toolbar and the column fold away');
  // Opened again by hand, they fold again after the wait.
  await p.click('#railTab'); await p.click('#player .playing-toolbar-toggle'); await sleep(200);
  s = await look();
  ok(s.toolbar && s.rail, 'opened again by hand');
  ok(await p.evaluate(()=> localStorage.getItem('37player.playingAutoHide')) === 'true', 'Auto-hide kept for this browser');
  // Not on another tab; the wait starts again on coming back.
  await p.evaluate(()=> window.__dbg.setMode('library')); await sleep(2200);
  await p.evaluate(()=> window.__dbg.setMode('playing')); await sleep(300);
  s = await look();
  ok(s.toolbar && s.rail, 'coming back from another tab, they are open, the wait starting again');
  await sleep(2000);
  s = await look();
  ok(!s.toolbar && !s.rail, 'and fold after it');
  // Off again: the button shows only with the toolbar open.
  await p.click('#player .playing-toolbar-toggle'); await sleep(200);
  await p.click('#player .ctx-playing .tb-btn[title^="After a minute"]'); await sleep(200);
  await sleep(2200);
  s = await look();
  ok(s.toolbar && !s.autoOn, 'turned off, the toolbar stays open');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
