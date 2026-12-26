// Settings → All settings: every setting in a table, grouped by whose it is
// (this device, this library, the shared library), simple ones changeable
// right there with the same effect as in the Display menu, the others with
// a link to their own page.
//   node allsettings.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const APP = 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const row = (p, name)=> p.evaluate((name)=>{ const tr = [...document.querySelectorAll('.all-settings tbody tr')].find(r=> r.querySelector('.all-name')?.textContent === name); const sl = tr && tr.children[1].querySelector('select'); return tr ? {value: sl ? [...sl.options].map(o=> o.textContent).join(' ') : tr.children[1].innerText.trim(), /* a select's text: Firefox's innerText leaves its options out */ about: tr.children[2].innerText.trim(), sel: !!tr.querySelector('select'), sw: !!tr.querySelector('input[type=checkbox]')} : null; }, name);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await b.newPage(); await p.setViewport({width: 1300, height: 900});
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; });
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.dismiss());
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(600);
  for(const x of ['^English$', '^Start a library on this device$','^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> window.__dbg4.settings()); await sleep(400);
  await clickText(p, '#settingsNav .settings-nav-item', '^All settings$'); await sleep(500);
  const groups = await p.evaluate(()=> [...document.querySelectorAll('.all-settings tr.all-group')].map(r=> r.textContent));
  ok(groups.join('|') === 'This device|This library', 'grouped by whose setting it is: ' + groups.join(' | '));
  const n = await p.evaluate(()=> document.querySelectorAll('.all-settings tbody tr:not(.all-group)').length);
  ok(n >= 18, 'every setting has a row (' + n + ')');
  await p.screenshot({path: 'shots/allsettings.png', fullPage: false});
  // theme, changed here, as from the Display menu
  let r = await row(p, 'Theme');
  ok(r && r.sel && /Dark|Light|Auto/.test(r.value), 'Theme can be changed here: ' + (r && r.value));
  await p.evaluate(()=>{ const tr = [...document.querySelectorAll('.all-settings tbody tr')].find(r=> r.querySelector('.all-name')?.textContent === 'Theme'); const s = tr.querySelector('select'); s.value = [...s.options].find(o=> o.textContent === 'Light').value; s.dispatchEvent(new Event('change')); }); await sleep(300);
  ok(await p.evaluate(()=> window.__dbg.getRoot().settings.theme) === 'light', 'and the theme is now light');
  // a switch
  await p.evaluate(()=>{ const tr = [...document.querySelectorAll('.all-settings tbody tr')].find(r=> r.querySelector('.all-name')?.textContent === 'Wrap long titles'); const c = tr.querySelector('input[type=checkbox]'); c.checked = true; c.dispatchEvent(new Event('change')); }); await sleep(300);
  ok(await p.evaluate(()=> !!window.__dbg.getRoot().settings.wrapNames && document.body.classList.contains('wrap-names')), 'Wrap long titles, switched on here, takes effect');
  // a library setting with a choice
  await p.evaluate(()=>{ const tr = [...document.querySelectorAll('.all-settings tbody tr')].find(r=> r.querySelector('.all-name')?.textContent === 'Even out loudness'); const s = tr.querySelector('select'); s.value = [...s.options].find(o=> o.textContent === 'Album by album').value; s.dispatchEvent(new Event('change')); }); await sleep(300);
  ok(await p.evaluate(()=> window.__dbg.getRoot().settings.levelMode) === 'album', 'Even out loudness: Album by album');
  // the language: everything follows
  await p.evaluate(()=>{ const tr = [...document.querySelectorAll('.all-settings tbody tr')].find(r=> r.querySelector('.all-name')?.textContent === 'Language'); const s = tr.querySelector('select'); s.value = 'es'; s.dispatchEvent(new Event('change')); }); await sleep(600);
  ok(await p.evaluate(()=> document.querySelector('.settings-h2')?.textContent) === 'Todos los ajustes', 'Language changed here: the page itself is in Spanish now');
  await p.evaluate(()=>{ const tr = [...document.querySelectorAll('.all-settings tbody tr')].find(r=> r.querySelector('.all-name')?.textContent === 'Idioma'); const s = tr.querySelector('select'); s.value = 'en'; s.dispatchEvent(new Event('change')); }); await sleep(600);
  // the server address: a box (2.13.019, for whoever runs their own sync.php); empty is pujaplayer.com's
  const server = ()=> p.evaluate(()=>{ const tr = [...document.querySelectorAll('.all-settings tbody tr')].find(r=> r.querySelector('.all-name')?.textContent === 'Server address'); const i = tr && tr.querySelector('input[type=text]'); return i ? {value: i.value, placeholder: i.placeholder, bad: tr.children[1].querySelector('.settings-note').offsetParent ? tr.children[1].querySelector('.settings-note').textContent : '', about: tr.children[2].innerText, set: window.__dbg.getRoot().settings.serverUrl || '', uses: window.__nearby2.server().def} : null; });
  const typeServer = async v=>{ await p.evaluate((v)=>{ const tr = [...document.querySelectorAll('.all-settings tbody tr')].find(r=> r.querySelector('.all-name')?.textContent === 'Server address'); const i = tr.querySelector('input[type=text]'); i.value = v; i.dispatchEvent(new Event('change')); }, v); await sleep(250); return server(); };
  let sv = await server();
  ok(sv && sv.value === '' && sv.placeholder === 'https://pujaplayer.com/sync.php' && sv.uses === 'https://pujaplayer.com/sync.php' && /offered when joining a shared library, and where devices find each other for an offering given over local Wi-Fi\. Empty means pujaplayer\.com's/.test(sv.about), 'Server address is a box, empty, showing pujaplayer.com\'s, which is what is used: ' + JSON.stringify(sv && {placeholder: sv.placeholder, uses: sv.uses}));
  sv = await typeServer('my server');
  ok(/That isn't an address: one begins with https:\/\/ or http:\/\/\./.test(sv.bad) && sv.set === '' && sv.value === 'my server', 'something that isn\'t an address: said under the box, what was typed left there, and nothing changed');
  sv = await typeServer(' http://192.168.0.37/my-sync.php ');
  const kept = await p.evaluate(()=> Object.keys(localStorage).some(k=>{ try{ return JSON.parse(localStorage.getItem(k)).serverUrl === 'http://192.168.0.37/my-sync.php'; }catch(e){ return false; } }));
  ok(!sv.bad && sv.set === 'http://192.168.0.37/my-sync.php' && sv.value === sv.set && sv.uses === sv.set, 'another server\'s address: taken, and used from now on (' + sv.uses + ')');
  await sleep(1200);
  ok(kept || await p.evaluate(()=> Object.keys(localStorage).some(k=>{ try{ return JSON.parse(localStorage.getItem(k)).serverUrl === 'http://192.168.0.37/my-sync.php'; }catch(e){ return false; } })), 'and it is one of the device\'s settings, for every library on it');
  sv = await typeServer('https://pujaplayer.com/sync.php');
  ok(sv.set === '' && sv.value === '' && sv.uses === 'https://pujaplayer.com/sync.php', 'pujaplayer.com\'s own address typed, or the box emptied, is the setting left empty');
  sv = await typeServer('https://37player.com/sync.php');
  ok(sv.set === '' && sv.value === '' && sv.uses === 'https://pujaplayer.com/sync.php', 'and so is its former address, 37player.com\'s');
  // the PIN: a link to Library, where it is since 2.11.022 (it had a page of its own)
  r = await row(p, 'PIN');
  ok(r && !r.sel && !r.sw && r.value === 'Not set' && /Change in Library/.test(r.about), 'PIN: shown, changed in Library: ' + JSON.stringify(r));
  await p.evaluate(()=>{ const tr = [...document.querySelectorAll('.all-settings tbody tr')].find(r=> r.querySelector('.all-name')?.textContent === 'PIN'); tr.querySelector('a').click(); }); await sleep(500);
  ok(await p.evaluate(()=> document.querySelector('#settingsNav .active')?.textContent === 'Library' && !!document.getElementById('pinSetting') && ![...document.querySelectorAll('#settingsNav .settings-nav-item')].some(x=> x.textContent === 'PIN')), 'and the link opens Library, with the PIN in it and no PIN page');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
