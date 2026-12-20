// One PIN per library, in Settings → Library (2.11.022; TODO #14, step 1's
// third part). The PIN was already each library's own; what changes another
// library from the open one now asks for that library's PIN.
// - Settings has no PIN page; Library has the PIN, set there and kept;
// - a second library, "Two", gets a PIN of its own; the first has none;
// - switching between them asks nothing; nor does playing Two's playlist from
//   the first library's rail;
// - from the first library, Delete… of Two asks for Two's PIN: a wrong one is
//   refused, Cancel changes nothing, the right one goes on to the question;
// - Rename the same; "please" works;
// - Copy to another library into Two asks for it before copying; cancelled,
//   nothing is copied; given, it copies;
// - a library with no PIN ("Three") is deleted with no PIN asked;
// - a library whose storage isn't there has no PIN to ask for, and none is made.
//   node libpin.js        (needs only the http server of serve.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), os = require('os'), {execFileSync} = require('child_process');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p37-libpin-'));
const tone = (f, d)=>{ const out = path.join(tmp, f + '-' + d + '.mp3'); execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=' + f + ':d=' + d, '-c:a', 'libmp3lame', '-b:a', '64k', out]); return fs.readFileSync(out).toString('base64'); };
const TONE = tone(300, 20);
const settle = async p=>{ for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(250); } await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); };
async function reloading(p, fn, arg){
  const nav = p.waitForNavigation({waitUntil: 'networkidle0', timeout: 20000});
  p.evaluate(fn, arg).catch(()=>{});
  await nav; await sleep(900);
}
const until = async (p, fn, arg, tries = 60)=>{ for(let i = 0; i < tries; i++){ if(await p.evaluate(fn, arg)) return true; await sleep(250); } return false; };
const modal = p=> p.evaluate(()=>{ const m = document.querySelector('.modal-backdrop.show .modal') || [...document.querySelectorAll('.modal')].find(x=> x.offsetParent !== null); return m ? {title: (m.querySelector('h3') || {}).textContent || '', text: m.innerText, pin: !!m.querySelector('#otherPinInput')} : null; });
const libsSection = async p=>{ await p.evaluate(()=>{ window.__dbg.setMode('library'); window.__dbg4.settings(); window.__dbg4.section('info'); }); await sleep(600); await p.evaluate(()=>{ const d = document.getElementById('libsMore'); if(d) d.open = true; }); await sleep(300); };
const rowAct = (p, name, act)=> p.evaluate((name, act)=>{ const row = [...document.querySelectorAll('.library-row')].find(r=> r.querySelector('.library-row-name').textContent === name); const b = row && row.querySelector('[data-act="' + act + '"]'); if(b) b.click(); return !!b; }, name, act);
const typePin = async (p, v)=>{ await p.evaluate((v)=>{ const i = document.getElementById('otherPinInput'); i.value = v; document.getElementById('otherPinGo').click(); }, v); await sleep(500); };
const errors = [];
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', ...(process.env.CHROME_ARGS || '').split(' ').filter(Boolean)]});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); errors.push(e.message); });
  const alerts = []; p.on('dialog', d=>{ alerts.push(d.message()); d.dismiss(); });
  await p.evaluateOnNewDocument(()=>{ window.__playableCheckMs = 600000; window.__noAutoConverter = true; });
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800); await settle(p);
  await p.evaluate(async(b64)=>{
    const R = window.__dbg.getRoot();
    R.tree = [{id: 'plA', kind: 'playlist', name: 'Morning', order: 0, items: [{id: 'a1', kind: 'track', refId: 'm0', order: 1}]}]; delete R.settings.starterPlaylistId;
    R.library = [{id: 'm0', name: 'Main tone', album: 'Alb', artist: 'Art', filename: 'm0.mp3', duration: 20, peaks: new Array(100).fill(0.4), addedAt: Date.now()}];
    await window.__dbg3.put('audio', {id: 'm0', blob: new File([Uint8Array.from(atob(b64), c=> c.charCodeAt(0))], 'm0.mp3', {type: 'audio/mpeg'})});
    await window.__dbg.saveState();
  }, TONE);

  // Settings: no PIN page; the PIN is in Library.
  await libsSection(p);
  const s0 = await p.evaluate(()=>({nav: [...document.querySelectorAll('#settingsNav .settings-nav-item')].map(x=> x.textContent), box: !!document.getElementById('pinBox'), input: !!document.getElementById('pinSetting'), status: (document.getElementById('pinStatus') || {}).textContent || '', note: [...document.querySelectorAll('#settingsBody .settings-note')].map(x=> x.textContent).find(x=> /belongs to this library/.test(x)) || ''}));
  console.log(JSON.stringify(s0));
  ok(!s0.nav.includes('PIN') && s0.nav.includes('Library') && s0.box && s0.input, 'Settings has no PIN page; the PIN is in Library');
  ok(/^No PIN/.test(s0.status) && /on this device only/.test(s0.note), 'it says there\'s no PIN, and that the PIN is this library\'s on this device');
  await p.screenshot({path: 'shots/libpin-1.png'});

  // A second library with a PIN of its own, set in its Settings → Library.
  await p.evaluate(()=> document.getElementById('settingsClose') && document.getElementById('settingsClose').click());
  await reloading(p, ()=> window.__lib.create('Two')); await settle(p);
  const two = await p.evaluate(()=> window.__lib.id());
  await p.evaluate(async(b64)=>{
    const R = window.__dbg.getRoot();
    R.tree = [{id: 'plT', kind: 'playlist', name: 'Session', order: 0, items: [{id: 'i1', kind: 'track', refId: 't0', order: 1}]}]; delete R.settings.starterPlaylistId;
    R.library = [{id: 't0', name: 'Two tone', filename: 't0.mp3', duration: 20, peaks: new Array(100).fill(0.4), addedAt: Date.now()}];
    await window.__dbg3.put('audio', {id: 't0', blob: new File([Uint8Array.from(atob(b64), c=> c.charCodeAt(0))], 't0.mp3', {type: 'audio/mpeg'})});
    await window.__dbg.saveState();
  }, TONE);
  await libsSection(p);
  await p.evaluate(()=>{ const i = document.getElementById('pinSetting'); i.value = '2468'; i.dispatchEvent(new Event('input', {bubbles: true})); document.getElementById('pinSet').click(); }); await sleep(600);
  const s1 = await p.evaluate(()=>({pin: window.__dbg.getRoot().settings.pin, status: document.getElementById('pinStatus').textContent, saved: document.getElementById('pinSaved').textContent}));
  ok(s1.pin === '2468' && /^A PIN is set/.test(s1.status) && /Saved/.test(s1.saved), 'Set PIN in Library sets this library\'s PIN');
  await sleep(500);
  // A third, with none.
  await reloading(p, ()=> window.__lib.create('Three')); await settle(p);
  const three = await p.evaluate(()=> window.__lib.id());
  // Back to the first: switching asks nothing.
  await reloading(p, ()=> window.__lib.switchTo('main')); await settle(p);
  const s2 = await p.evaluate(async(two, three)=>({lib: window.__lib.id(), own: window.__dbg.getRoot().settings.pin || '', two: await window.__libPin.of(two), three: await window.__libPin.of(three), modal: !!document.getElementById('pinInput') || !!document.getElementById('otherPinInput')}), two, three);
  console.log(JSON.stringify(s2));
  ok(s2.lib === 'main' && !s2.modal, 'switching libraries asks for no PIN');
  ok(s2.own === '' && s2.two === '2468' && s2.three === '', 'each library has its own: the first none, Two its own, Three none');

  // Playing Two's playlist from here asks nothing.
  await p.evaluate(()=> window.__dbg.setMode('playing')); await sleep(400);
  await p.evaluate(()=>{ const h = [...document.querySelectorAll('#rail .rail-lib-head')].find(h=> h.querySelector('.rail-lib-name').textContent === 'Two'); h.click(); });
  await until(p, ()=> !!document.querySelector('#rail .playlist-row'));
  await p.evaluate(()=>{ const el = [...document.querySelectorAll('#rail .playlist-row .pname')].find(e=> e.textContent === 'Session'); el.parentElement.dispatchEvent(new MouseEvent('click', {bubbles: true})); }); await sleep(600);
  await p.evaluate(()=> document.getElementById('btnStartPlaylist').click());
  const played = await until(p, ()=> !window.__st().paused && window.__st().t > 0.15);
  ok(played && !(await modal(p)), 'playing a locked library\'s playlist from the rail asks for nothing');
  await p.evaluate(()=> document.getElementById('audioEl').pause());

  // Delete… of Two, from the first library.
  await libsSection(p);
  await rowAct(p, 'Two', 'delete'); await sleep(600);
  let m = await modal(p);
  console.log(JSON.stringify(m));
  ok(m && m.pin && /Enter the PIN of “Two”/.test(m.title) && /PIN of its own on this device/.test(m.text), 'Delete… of a library with a PIN asks for that library\'s PIN first');
  await p.screenshot({path: 'shots/libpin-2.png'});
  await typePin(p, '1111');
  m = await modal(p);
  ok(m && m.pin, 'a wrong PIN is refused: still asked');
  await clickText(p, '.modal button', '^Cancel$'); await sleep(400);
  ok(!(await modal(p)) && (await p.evaluate(()=> window.__lib.list().list.map(l=> l.name))).includes('Two'), 'Cancel changes nothing');
  await rowAct(p, 'Two', 'delete'); await sleep(600);
  await typePin(p, '2468');
  m = await modal(p);
  ok(m && !m.pin && /(Delete|Remove) “Two”/.test(m.title), 'the right PIN goes on to the question: ' + (m && m.title));
  await clickText(p, '.modal button', '^Cancel$'); await sleep(400);
  // Rename: the same, and "please" works.
  await rowAct(p, 'Two', 'rename'); await sleep(600);
  m = await modal(p);
  ok(m && m.pin, 'Rename of a library with a PIN asks for it too');
  await typePin(p, 'Please');
  m = await modal(p);
  ok(m && !m.pin && !!(await p.evaluate(()=> document.getElementById('libNameInput'))), '"please" is accepted, and the name is asked');
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await sleep(300);
  // The open library's own rows ask for nothing (Settings is already past its PIN).
  await rowAct(p, 'My library', 'rename'); await sleep(500);
  m = await modal(p);
  ok(m && !m.pin, 'renaming the open library asks for no other PIN');
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await sleep(300);
  // A library with no PIN: straight to the question.
  await rowAct(p, 'Three', 'delete'); await sleep(600);
  m = await modal(p);
  ok(m && !m.pin && /(Delete|Remove) “Three”/.test(m.title), 'a library with no PIN: no PIN asked, the question at once');
  await clickText(p, '.modal button', '^Cancel$'); await sleep(400);
  await p.evaluate(()=> document.getElementById('settingsClose') && document.getElementById('settingsClose').click()); await sleep(300);

  // Copy to another library, into Two.
  const copyInto = async (name)=>{
    await p.evaluate(()=> window.__copyLib.open()); await sleep(400);
    await p.evaluate((name)=>{ const w = document.getElementById('copyWhat'), to = document.getElementById('copyTo'); const wi = [...w.options].findIndex(o=> /Entire library/.test(o.textContent)); if(wi >= 0) w.selectedIndex = wi; to.selectedIndex = [...to.options].findIndex(o=> o.textContent === name); to.dispatchEvent(new Event('change')); document.getElementById('copyGo').click(); }, name);
    await sleep(700);
  };
  await copyInto('Two');
  m = await modal(p);
  ok(m && m.pin && /“Two”/.test(m.title), 'Copy to another library into a library with a PIN asks for it first');
  await clickText(p, '.modal button', '^Cancel$'); await sleep(800);
  const none = await p.evaluate(async(two)=> !!(await window.__copyLib.audioIn(two, 'm0')), two);
  ok(!none && !(await modal(p)), 'cancelled: nothing is copied');
  await copyInto('Two');
  await typePin(p, '2468');
  let body = '';
  for(let i = 0; i < 50 && !/Copied to/.test(body); i++){ await sleep(200); body = await p.evaluate(()=> document.querySelector('.modal')?.innerText || ''); }
  ok(/Copied to/.test(body) && await p.evaluate(async(two)=> !!(await window.__copyLib.audioIn(two, 'm0')), two), 'with the PIN, it copies: ' + body.replace(/\n/g, ' / ').slice(0, 90));
  await clickText(p, '.modal button', '^OK$'); await sleep(300);
  await copyInto('Three');
  body = '';
  for(let i = 0; i < 50 && !/Copied to/.test(body); i++){ await sleep(200); body = await p.evaluate(()=> document.querySelector('.modal')?.innerText || ''); }
  ok(/Copied to/.test(body), 'into a library with no PIN, it copies with nothing asked');
  await clickText(p, '.modal button', '^OK$'); await sleep(300);

  // Removing a library while a track of the open library plays leaves it
  // playing (only the removed library's addresses are let go; 2.11.022).
  await p.evaluate(()=> window.__dbg.setMode('playing')); await sleep(400);
  await p.evaluate(()=>{ window.__playLib.press('main'); window.__playLib.view('plA'); return window.__playLib.play('a1'); });
  await until(p, ()=> !window.__st().paused && window.__st().t > 0.15);
  await p.evaluate(()=>{ const h = [...document.querySelectorAll('#rail .rail-lib-head')].find(h=> h.querySelector('.rail-lib-name').textContent === 'Three'); h.click(); });
  await until(p, (three)=> window.__playLib.loaded().includes(three), three);
  const src0 = await p.evaluate(()=> window.__st().src);
  await libsSection(p);
  await rowAct(p, 'Three', 'delete'); await sleep(600);
  await clickText(p, '.modal button', '^(Delete|Remove from the list)'); await sleep(1500);
  const after = await p.evaluate(()=>({paused: window.__st().paused, t: window.__st().t, same: null, list: window.__lib.list().list.map(l=> l.name), loaded: window.__playLib.loaded(), cur: window.__playLib.cur(), err: window.__st().err}));
  const t1 = after.t; await sleep(700);
  const t2 = await p.evaluate(()=> window.__st().t);
  ok(!after.list.includes('Three') && !after.loaded.length, 'a library with no PIN is deleted with nothing asked, and its copy is let go');
  ok(!after.paused && !after.err && after.cur === 'a1' && t2 > t1 && await p.evaluate((s)=> window.__st().src === s, src0), 'the open library\'s track that was playing plays on through it (' + t1.toFixed(1) + ' → ' + t2.toFixed(1) + ' s)');
  await p.evaluate(()=>{ document.getElementById('audioEl').pause(); document.getElementById('settingsClose') && document.getElementById('settingsClose').click(); }); await sleep(300);

  // A library on the list with no storage: no PIN to ask for, and none made.
  const g = await p.evaluate(async()=>{ const reg = window.__lib.list(); reg.list.push({id: 'ghost1', name: 'Ghost'}); localStorage.setItem('37player.libraries', JSON.stringify(reg)); const pin = await window.__libPin.of('ghost1'), there = await window.__libPin.there('ghost1'); const dbs = indexedDB.databases ? (await indexedDB.databases()).map(d=> d.name) : []; return {pin, there, made: dbs.some(n=> /ghost1/.test(n)) || (window.__disk && window.__disk.roots ? Object.keys(await window.__disk.roots()).some(k=> /ghost1/.test(k)) : false)}; });
  ok(g.pin === '' && g.there === false && !g.made, 'a library whose storage isn\'t there has no PIN to ask for, and asking makes no storage for it');
  ok(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
