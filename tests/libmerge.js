// Library → Browse, the Artists' and Albums' bar (2.7.043, kr37: "change
// the name from Edit to Merge, but let's put Delete to the left of
// Edit/Merge so it doesn't bounce around"): Delete first; Edit with one
// chosen, Merge with two or more, and Merge opens the dialog that gives
// them one name (there since 1.4.112).
//   node libmerge.js     (needs only the page server)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; window.__playableCheckMs = 600000; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await p.evaluate(()=>{
    const r = window.__dbg.getRoot();
    r.library = ['Ana', 'Ana B.', 'Bo'].flatMap((a, k)=> [0, 1].map(i=> ({id: 't' + k + i, name: 'Track ' + k + i, artist: a, album: 'Album ' + k, trackNo: i + 1, duration: 100, peaks: [0.15, 0.15, 0.15], filename: 't' + k + i + '.mp3'})));
    r.tree = []; delete r.settings.starterPlaylistId;
    window.__dbg.setMode('library');
  });
  await sleep(600);
  // The bar's buttons, in order, for the artists' column (found by Edit/Merge's tooltip).
  const bar = ()=> p.evaluate(()=>{
    const btn = [...document.querySelectorAll('.tb-btn')].find(x=> /Rename the selected artist/.test(x.title));
    return btn ? [...btn.parentElement.querySelectorAll('.tb-btn')].map(x=> x.querySelector('.tb-label').textContent + (x.disabled ? ' (off)' : '')) : null;
  });
  const artist = (name, ctrl)=> p.evaluate((name, ctrl)=>{ const r = [...document.querySelectorAll('#libColArtists [data-id]')].find(x=> x.querySelector('.lname') && x.querySelector('.lname').textContent.trim() === name); r.dispatchEvent(new MouseEvent('click', {bubbles: true, ctrlKey: !!ctrl, metaKey: false})); }, name, ctrl);
  let s = await bar();
  ok(s && s[0].startsWith('Delete') && s[1].startsWith('Edit'), 'nothing chosen: Delete first, then Edit (' + JSON.stringify(s) + ')');
  await artist('Ana'); await sleep(300);
  s = await bar();
  ok(s && s[0] === 'Delete' && s[1] === 'Edit', 'one artist chosen: Delete, Edit (' + JSON.stringify(s) + ')');
  await artist('Ana B.', true); await sleep(300);
  s = await bar();
  ok(s && s[0] === 'Delete' && s[1] === 'Merge', 'two chosen: Delete, Merge (' + JSON.stringify(s) + ')');
  await p.evaluate(()=>{ const btn = [...document.querySelectorAll('.tb-btn')].find(x=> /Rename the selected artist/.test(x.title)); btn.click(); }); await sleep(400);
  const dlg = await p.evaluate(()=> [...document.querySelectorAll('.modal')].filter(m=> m.offsetParent).map(m=> m.innerText).join(' | '));
  ok(/Ana/.test(dlg) && /Ana B\./.test(dlg), 'Merge opens the dialog giving them one name: ' + JSON.stringify(dlg.slice(0, 120)));
  await p.keyboard.press('Escape'); await sleep(300);
  await artist('Ana B.', true); await sleep(300);
  s = await bar();
  ok(s && s[1] === 'Edit', 'back to one chosen: Edit again (' + JSON.stringify(s) + ')');
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
