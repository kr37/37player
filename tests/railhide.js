// Playing's playlists column folds away by a tab on its right edge, like
// the toolbar's, saying "Playlists" in the page's language; the column can
// still be stretched, and keeps its width while hidden. Auto-hide in the
// toolbar folds the toolbar and the column after a minute with nothing
// touched (kr37, 13 Dec 2026, TODO Next 1a and 1b). The minute is shortened
// here (__p37AutoHideMs). And (2.9.061, kr37 the same night) the tab is a
// place to drag the width from too, and the column slides as it goes.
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
  // Its place (2.12.012): beside the player's own space, halfway between Playing's toolbar and the line under the waveform.
  const place = ()=> p.evaluate(()=>{
    const tab = document.getElementById('railTab').getBoundingClientRect(), shell = document.querySelector('#player .playing-toolbar-shell').getBoundingClientRect(), fixed = document.querySelector('#player .now-playing-fixed').getBoundingClientRect();
    const scale = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-scale')) || 1;
    return {mid: Math.round((tab.top + tab.bottom) / 2), want: Math.round((shell.bottom + fixed.bottom) / 2), top: Math.round(tab.top), from: Math.round(shell.bottom), to: Math.round(fixed.bottom), win: innerHeight, scale};
  });
  let pl = await place();
  console.log('the tab\'s place:', JSON.stringify(pl));
  ok(Math.abs(pl.mid - pl.want) <= 2 && pl.mid < pl.win * 0.4, 'the tab is halfway between Playing\'s toolbar and the line under the waveform, not halfway down the window (its middle ' + pl.mid + ', the space ' + pl.from + ' to ' + pl.to + ', the window ' + pl.win + ')');
  await p.click('#player .playing-toolbar-toggle'); await sleep(300);
  const pl2 = await place();
  ok(Math.abs(pl2.mid - pl2.want) <= 2 && pl2.from !== pl.from, 'the toolbar folded or opened, it moves with the space (' + pl.from + ' → ' + pl2.from + ', its middle ' + pl.mid + ' → ' + pl2.mid + ')');
  await p.click('#player .playing-toolbar-toggle'); await sleep(300);
  pl = await place();
  ok(Math.abs(pl.mid - pl.want) <= 2, 'and back');
  // Stretchable: drag the line 80 px to the right.
  const hb = await p.evaluate(()=>{ const r = document.getElementById('rail').nextElementSibling.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + 40}; });
  await p.mouse.move(hb.x, hb.y); await p.mouse.down(); await p.mouse.move(hb.x + 40, hb.y, {steps: 4}); await p.mouse.move(hb.x + 80, hb.y, {steps: 4}); await p.mouse.up(); await sleep(300);
  const wide = (await look()).railW;
  ok(wide >= s.railW + 70, 'the column can still be stretched (' + s.railW + ' → ' + wide + ' px)');
  // Dragged from the tab: the width changes, and it isn't taken for a click.
  const tb = await p.evaluate(()=>{ const r = document.getElementById('railTab').getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; });
  await p.mouse.move(tb.x, tb.y); await p.mouse.down(); await p.mouse.move(tb.x + 30, tb.y, {steps: 4}); await p.mouse.move(tb.x + 60, tb.y, {steps: 4}); await p.mouse.up(); await sleep(400);
  s = await look();
  ok(s.rail && Math.abs(s.railW - (wide + 60)) <= 3, 'dragged from the tab, the column widens with it and stays shown (' + wide + ' → ' + s.railW + ' px)');
  const wide2 = s.railW;
  // A slide: part way after 80 ms, hidden after it.
  await p.click('#railTab'); await sleep(80);
  const mid = await p.evaluate(()=>{ const r = document.getElementById('rail'); return {shown: getComputedStyle(r).display !== 'none', ml: parseFloat(getComputedStyle(r).marginLeft)}; });
  ok(mid.shown && mid.ml < -5 && mid.ml > -wide2 + 5, 'it slides closed: part way after 80 ms (margin ' + Math.round(mid.ml) + ' px)');
  await sleep(300);
  s = await look();
  console.log('hidden:', JSON.stringify(s));
  ok(!s.rail && !s.handle, 'the tab hides the column and its line');
  ok(s.tab && s.tabX <= 1 && s.playerX <= 37 && /* the tab's 27 px and the gap (2.9.067) */ s.tabLabel === 'Show the playlists', 'the tab stays, at the window\'s edge, and the player takes the room');
  ok(s.stored === 'true', 'kept for this browser');
  await p.reload({waitUntil:'networkidle0'}); await sleep(1200);
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  s = await look();
  ok(!s.rail && s.tab, 'still hidden after a reload');
  await p.click('#railTab'); await sleep(80);
  const mid2 = await p.evaluate(()=> parseFloat(getComputedStyle(document.getElementById('rail')).marginLeft));
  ok(mid2 < -5, 'and slides open (margin ' + Math.round(mid2) + ' px after 80 ms)');
  await sleep(300);
  s = await look();
  ok(s.rail && s.handle && Math.abs(s.railW - wide2) <= 2 && await p.evaluate(()=> !document.getElementById('rail').style.marginLeft), 'shown again at the width it was given (' + s.railW + ' px), the slide finished');
  // Hidden, a drag on the tab shows it, as a click does.
  await p.click('#railTab'); await sleep(400);
  const tb2 = await p.evaluate(()=>{ const r = document.getElementById('railTab').getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; });
  await p.mouse.move(tb2.x, tb2.y); await p.mouse.down(); await p.mouse.move(tb2.x + 40, tb2.y, {steps: 4}); await p.mouse.up(); await sleep(400);
  s = await look();
  ok(s.rail && Math.abs(s.railW - wide2) <= 2, 'hidden, a drag on the tab shows the column at its width');
  // Less motion asked for: no slide.
  await p.emulateMediaFeatures([{name: 'prefers-reduced-motion', value: 'reduce'}]);
  await p.click('#railTab'); await sleep(40);
  s = await look();
  ok(!s.rail, 'with less motion asked for, it hides at once');
  await p.click('#railTab'); await sleep(40);
  await p.emulateMediaFeatures([{name: 'prefers-reduced-motion', value: 'no-preference'}]);
  // The word follows the language.
  await p.evaluate(()=>{ const sel = document.getElementById('languageSelect'); sel.value = 'es'; sel.dispatchEvent(new Event('change')); }); await sleep(500);
  s = await look();
  ok(s.tabText === 'Listas' && s.tabLabel === 'Ocultar las listas', 'in Spanish the tab says "' + s.tabText + '"');
  await p.evaluate(()=>{ const sel = document.getElementById('languageSelect'); sel.value = 'en'; sel.dispatchEvent(new Event('change')); }); await sleep(500);
  // A narrow window has the ☰ drawer instead (the tab floats at its edge,
  // 2.9.062), and a hidden column still opens there.
  await p.click('#railTab'); await sleep(200);
  await p.setViewport({width:600, height:800}); await sleep(400);
  s = await look();
  ok(s.tab && s.tabX <= 1 && !s.rail, 'in the ☰ drawer layout the tab floats at the edge, the drawer closed (phonetab.js tests it there)');
  await p.click('#railTab'); await sleep(400);
  ok(await p.evaluate(()=>{ const r = document.getElementById('rail'); return r.classList.contains('open') && getComputedStyle(r).display !== 'none'; }), 'and the tab still opens the drawer while the column is hidden');
  await p.click('#railTab'); await sleep(400);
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
  await p.click('#railTab'); await p.click('#player .playing-toolbar-toggle'); await sleep(400);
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
  // A new device starts with Auto-hide on (2.9.062); one updating doesn't.
  const ctx = await b.createBrowserContext();
  const q = await ctx.newPage(); await q.setViewport({width:1200, height:800});
  q.on('pageerror', e=>{ console.log('PAGE ERROR (2):', e.message); fails++; });
  await q.evaluateOnNewDocument(()=>{ window.__p37WantAutoHideDefault = true; });
  await q.goto('http://localhost:8861/37-player.html', {waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(q,'.modal button',x); await sleep(300); }
  await q.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  ok(await q.evaluate(()=> localStorage.getItem('37player.playingAutoHide')) === 'true', 'a new device starts with Auto-hide on');
  await q.evaluate(()=>{ localStorage.removeItem('37player.playingAutoHide'); }); // as a device that had 2.9.058 before
  await q.reload({waitUntil:'networkidle0'}); await sleep(1500);
  ok(await q.evaluate(()=> localStorage.getItem('37player.playingAutoHide')) === null, 'a device already set up, updating, keeps it off');
  // A library just switched into starts with its playlists showing (2.11.042), on a wide screen and a phone.
  const hid = async()=> q.evaluate(()=> ({fold: document.getElementById('rail').getBoundingClientRect().width === 0, stored: localStorage.getItem('37player.playingRailHidden'), drawer: document.getElementById('rail') ? document.getElementById('rail').classList.contains('open') : null}));
  const other = await q.evaluate(async()=>{ const here = window.__lib.id(); const made = window.__lib.list().list.find(l=> l.id !== here); return made ? made.id : null; });
  let otherId = other;
  if(!otherId){ otherId = await q.evaluate(async()=>{ const here = window.__lib.id(); localStorage.setItem('37player.playingRailHidden', 'true'); const reg = window.__lib.list(); const id = 'lib-' + Math.random().toString(36).slice(2, 10); reg.list.push({id, name: 'Second'}); window.__disk.writeLibraryList(reg); return id; }); }
  await q.evaluate(()=>{ localStorage.setItem('37player.playingRailHidden', 'true'); });
  await q.reload({waitUntil:'networkidle0'}); await sleep(1200);
  ok((await hid()).fold, '(the rail folded away, and still so after a reload)');
  await Promise.all([q.waitForNavigation({waitUntil:'networkidle0'}).catch(()=>{}), q.evaluate((id)=>{ window.__lib.switchTo(id); }, otherId)]); await sleep(1500);
  for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(q,'.modal button',x).catch(()=>{}); await sleep(200); }
  let h = await hid();
  ok(await q.evaluate((id)=> window.__lib.id() === id, otherId) && !h.fold && h.stored === 'false', 'switched into another library, the rail is open at first: ' + JSON.stringify(h));
  await q.reload({waitUntil:'networkidle0'}); await sleep(1000);
  await q.evaluate(()=>{ localStorage.setItem('37player.playingRailHidden', 'true'); });
  await q.reload({waitUntil:'networkidle0'}); await sleep(1000);
  ok((await hid()).fold, 'only at that first start: folded again by hand, a reload leaves it folded');
  // On a phone the rail is a drawer: it's open at that first start, and not at the next.
  await q.setViewport({width: 400, height: 800});
  await q.evaluate(()=>{ sessionStorage.setItem('37player.railOpenOnce', '1'); }); // (what switchLibrary leaves)
  await q.reload({waitUntil:'networkidle0'}); await sleep(1200);
  ok((await hid()).drawer === true, 'on a phone, the drawer of playlists is open at that first start');
  await q.reload({waitUntil:'networkidle0'}); await sleep(1200);
  ok((await hid()).drawer === false, 'and closed as ever at the next');
  await ctx.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
