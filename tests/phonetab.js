// On a phone (the ☰ drawer layout), Playing's Playlists tab floats over the
// list's left edge: a tap opens the drawer, sliding, the tab riding on its
// edge; dragging the tab pulls the drawer out with the finger (a third or
// more: open); pushing the open drawer left, or tapping the dimmed layer,
// closes it (kr37, 13 Dec 2026, 2.9.062). ☰ is the menu (2.9.063). Not on Edit Playlists; widening
// the window brings back the wide layout's tab.
//   node phonetab.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const p = await b.newPage(); await p.setViewport({width:390, height:800});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await p.evaluate(async()=>{
    const r = window.__dbg.getRoot();
    r.library.push({id:'rh', name:'Liberating Prayer', album:'Prayers', duration:60, peaks:[0.2,0.4]});
    r.tree.push({id:'plr', kind:'playlist', name:'Morning', items:[{id:'r1', kind:'track', refId:'rh', order:0}]},
                {id:'ple', kind:'playlist', name:'Evening', items:[{id:'r2', kind:'track', refId:'rh', order:0}]});
    r.session = {viewedPlaylistId: 'plr'};
    await window.__dbg.saveState();
  });
  await p.reload({waitUntil:'networkidle0'}); await sleep(1200);
  await p.evaluate(()=>{ document.querySelector('.modal [data-close]')?.click(); window.__dbg.setMode('playing'); });
  await sleep(500);
  // (2.11.008) The tab covers nothing of Playing: everything in it, a row's
  // play button included, starts where the tab ends (kr37's Pixel 6a: the
  // tab covered the row's little play button).
  const room = await p.evaluate(()=>{
    const tab = document.getElementById('railTab').getBoundingClientRect();
    const vis = el=>{ const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const els = [...document.querySelectorAll('#player *')].filter(vis);
    const under = els.filter(el=>{ const r = el.getBoundingClientRect(); return r.left < tab.right - 0.5 && r.bottom > tab.top && r.top < tab.bottom; });
    return {tabRight: Math.round(tab.right), n: els.length, under: under.slice(0, 3).map(el=> el.tagName + '.' + el.className + ' @' + Math.round(el.getBoundingClientRect().left))};
  });
  ok(room.n > 5 && room.under.length === 0, 'nothing on Playing lies under the tab (its right edge at ' + room.tabRight + ' px; under it: ' + (room.under.join(', ') || 'nothing') + ')');
  const look = ()=> p.evaluate(()=>{
    const vis = el=> !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
    const rail = document.getElementById('rail'), tab = document.getElementById('railTab'), tr = tab.getBoundingClientRect(), rr = rail.getBoundingClientRect();
    return {open: rail.classList.contains('open') && vis(rail), railRight: Math.round(rr.right), railW: Math.round(rr.width), tab: vis(tab), tabX: Math.round(tr.left), tabMidY: Math.round(tr.top + tr.height / 2),
      tabLabel: tab.getAttribute('aria-label'), scrim: vis(document.getElementById('railScrim')), viewed: (document.querySelector('.now-playing-title, .pl-heading-name, h2')||{}).textContent || '',
      tf: rail.style.transform, ctf: getComputedStyle(rail).transform};
  });
  let s = await look();
  console.log('start:', JSON.stringify(s));
  await p.screenshot({path: 'shots/phonetab-start.png'});
  const place = await p.evaluate(()=>{ const q = x=>{ const r = document.querySelector(x).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; }; return {tab: q('#railTab'), shell: q('#player .playing-toolbar-shell'), fixed: q('#player .now-playing-fixed')}; });
  console.log('place:', JSON.stringify(place));
  ok(s.tab && s.tabX <= 1 && s.railW === 0 && Math.abs(s.tabMidY - (place.shell[1] + place.fixed[1]) / 2) <= 3 && !s.open && s.tabLabel === 'Show the playlists', 'the tab floats at the left edge, beside the player: halfway between Playing\'s toolbar and the line under it (2.12.012; it was halfway down the screen); the drawer is closed');
  // A tap opens it, sliding.
  await p.click('#railTab'); await sleep(80);
  const mid = await look();
  ok(/matrix\(1, 0, 0, 1, -[1-9]/.test(mid.ctf), 'a tap opens the drawer, sliding (' + mid.ctf + ' after 80 ms)');
  await sleep(300);
  s = await look();
  ok(s.open && Math.abs(s.tabX - s.railRight) <= 2 && s.scrim && s.tabLabel === 'Hide the playlists', 'open, with the tab on its edge and the dimmed layer behind');
  // The dimmed layer closes it.
  await p.mouse.click(370, 600); await sleep(400);
  s = await look();
  ok(!s.open && s.tabX <= 1 && !s.scrim, 'a tap on the dimmed layer closes it, the tab back at the edge');
  // Pulling the tab: a little, back; a third or more, open.
  const pull = async dx=>{ const t = await p.evaluate(()=>{ const r = document.getElementById('railTab').getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; });
    await p.mouse.move(t.x, t.y); await p.mouse.down(); await p.mouse.move(t.x + dx / 2, t.y, {steps: 4});
    const half = await p.evaluate(()=> document.getElementById('rail').style.transform);
    await p.mouse.move(t.x + dx, t.y, {steps: 4}); await p.mouse.up(); await sleep(400); return half; };
  let half = await pull(60);
  s = await look();
  ok(/translateX\(-/.test(half) && !s.open, 'pulled 60 px, the drawer follows the finger (' + half + '), then goes back');
  await pull(150);
  s = await look();
  ok(s.open, 'pulled 150 px of a ' + s.railW + ' px drawer, it opens');
  // Pushing it back: a little, stays; more, closes; neither picks a playlist.
  const push = async dx=>{ await p.mouse.move(200, 250); await p.mouse.down(); await p.mouse.move(200 + dx / 2, 252, {steps: 4}); await p.mouse.move(200 + dx, 254, {steps: 4}); await p.mouse.up(); await sleep(500); };
  const before = await p.evaluate(()=> window.__dbg.getRoot().session.viewedPlaylistId);
  await push(-40);
  s = await look();
  ok(s.open, 'pushed back 40 px, it stays open');
  await push(-160);
  s = await look();
  ok(!s.open, 'pushed back 160 px, it closes');
  ok(await p.evaluate(()=> window.__dbg.getRoot().session.viewedPlaylistId) === before, 'and a push picks no playlist');
  // Picking a playlist closes it; ☰ is the menu now (2.9.063), not the drawer.
  await p.click('#railToggle'); await sleep(300);
  s = await look();
  ok(!s.open && await p.evaluate(()=> !!document.getElementById('mainMenu')), '☰ opens the menu, not the drawer');
  await p.keyboard.press('Escape'); await sleep(200);
  await p.click('#railTab'); await sleep(400);
  await p.evaluate(()=> [...document.querySelectorAll('#rail .playlist-row')].find(r=> /Evening/.test(r.textContent)).click()); await sleep(800);
  s = await look();
  ok(!s.open && await p.evaluate(()=> window.__dbg.getRoot().session.viewedPlaylistId) === 'ple', 'picking a playlist shows it and closes the drawer');
  // Not on Edit Playlists.
  await p.evaluate(()=> window.__dbg.setMode('editing')); await sleep(400);
  s = await look();
  ok(!s.tab, 'no tab on Edit Playlists');
  await p.evaluate(()=> window.__dbg.setMode('playing')); await sleep(300);
  // Widening the window: the wide layout's tab, beside the column, no drawer.
  await p.click('#railTab'); await sleep(400);
  await p.setViewport({width:1200, height:800}); await sleep(500);
  s = await look();
  ok(s.tab && !s.scrim && !s.tf && Math.abs(s.tabX - s.railRight) <= 8, 'widened: the tab beside the column, no dimmed layer');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
