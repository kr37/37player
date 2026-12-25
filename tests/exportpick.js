// Export → "Playlists from different folders…" for a Native and a Portable
// file (2.13.028): picked from two folders, both with a playlist called
// Chant; Cancel comes back to Export as it was; the files, downloaded and
// read, hold just those playlists and their tracks. (The link: pick.js.)
//   node exportpick.js     (needs only the page server, ./serve.sh; python3 to read the zips)
const puppeteer = require('puppeteer-core'), fs = require('fs'), path = require('path'), {execFileSync} = require('child_process'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const zip = (file, name)=> execFileSync('python3', ['-c', 'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); sys.stdout.buffer.write(z.read(sys.argv[2]) if len(sys.argv)>2 else "\\n".join(z.namelist()).encode())', file].concat(name ? [name] : [])).toString('utf8');
(async()=>{
  const dl = path.join(__dirname, 'shots', 'exportpick'); fs.rmSync(dl, {recursive: true, force: true}); fs.mkdirSync(dl, {recursive: true});
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await b.newPage(); await p.setViewport({width: 1200, height: 900});
  const cdp = await p.createCDPSession(); await cdp.send('Browser.setDownloadBehavior', {behavior: 'allow', downloadPath: dl});
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; window.__playableCheckMs = 600000; });
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; }); p.on('dialog', d=>{ console.log('ALERT:', d.message()); d.dismiss(); });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  // Morning/ (Chant, Breath), Evening/ (Chant, Late/ (Night)), Loose
  await p.evaluate(async()=>{
    const R = window.__dbg.getRoot(), tr = (id, name)=> ({id, name, album: 'Alb', artist: 'Art', filename: id + '.mp3', duration: 5, fileSize: 2000, peaks: [0.4, 0.4]});
    const pl = (id, name, refs, order)=> ({id, kind: 'playlist', name, order, items: refs.map((r, i)=> ({id: id + i, kind: 'track', refId: r, order: i}))});
    R.library = ['k0', 'k1', 'k2', 'k3', 'k4'].map((id, i)=> tr(id, 'Track ' + i));
    R.tree = [{id: 'fM', kind: 'folder', name: 'Morning', order: 0, children: [pl('m1', 'Chant', ['k0'], 0), pl('m2', 'Breath', ['k1'], 1)]},
              {id: 'fE', kind: 'folder', name: 'Evening', order: 1, children: [pl('e1', 'Chant', ['k2'], 0), {id: 'fL', kind: 'folder', name: 'Late', order: 1, children: [pl('n1', 'Night', ['k3', 'k0'], 0)]}]}, pl('l1', 'Loose', ['k4'], 2)];
    delete R.settings.starterPlaylistId;
    const blob = await (await fetch('/conv/ok.mp3')).blob();
    for(const t of R.library) await window.__dbg3.put('audio', {id: t.id, blob: new Blob([blob], {type: 'audio/mpeg'})});
    await window.__dbg.saveState(); window.__dbg.setMode('editing'); window.__dbg.editPl('m1');
  }); await sleep(500);
  const until = async(f, ms)=>{ for(let k = 0; k < ms / 100; k++){ if(await f()) return true; await sleep(100); } return false; };
  const has = id=> until(()=> p.evaluate(id=> !!document.getElementById(id), id), 5000);
  const state = ()=> p.evaluate(()=>{ const s = document.getElementById('exportWhat'); return s ? s.options[s.selectedIndex].textContent.trim() + ' / ' + document.querySelector('input[name="exportFmt"]:checked').value : 'no Export'; });
  const tick = (id)=> p.evaluate(id=> document.querySelector('#offerPickList .ch-box[data-node="' + id + '"]').click(), id);
  const twist = (id)=> p.evaluate(id=> document.querySelector('#offerPickList .ch-twist[data-twist="' + id + '"]').click(), id);
  const newest = async(re)=>{ let f; await until(()=> !!(f = fs.readdirSync(dl).find(n=> re.test(n))), 20000); await sleep(300); return f; };
  await p.evaluate(()=> window.__exp.dialog()); await sleep(300);
  await p.evaluate(()=> document.querySelector('input[name="exportFmt"][value="portable"]').click());
  const lay = await p.evaluate(()=>{ const a = document.querySelector('label[for="exportWhat"]').getBoundingClientRect(), c = document.getElementById('exportPick').getBoundingClientRect(); return {beside: Math.abs(a.top + a.height / 2 - c.top - c.height / 2) < 4 && c.left > a.right, w: Math.round(document.getElementById('exportWhat').getBoundingClientRect().width)}; });
  ok(lay.beside && lay.w > 450, 'the button is on the line of What to export, its list the whole width below: ' + JSON.stringify(lay));
  await p.screenshot({path: 'shots/exportpick-dialog.png'});
  await p.click('#exportPick'); await has('offerPickGo');
  await clickText(p, '.modal button', '^Cancel$'); await has('exportWhat'); await sleep(200);
  ok(await state() === 'Playlist: Chant · 1 track / portable', 'Cancel in the picker: Export again, as it was: ' + await state());
  // Morning's Chant (already ticked) and Evening's
  await p.click('#exportPick'); await has('offerPickGo');
  await twist('fE'); await tick('e1'); await sleep(100);
  await p.click('#offerPickName', {count: 3}); await p.keyboard.type('My Choice');
  await p.click('#offerPickGo'); await has('exportWhat'); await sleep(200);
  ok(await state() === 'Chosen playlists: My Choice · 2 tracks / portable', 'back in Export with the two chosen, still Portable: ' + await state());
  await p.click('#exportGo');
  let f = await newest(/portable.*\.zip$/), names = f ? zip(path.join(dl, f)).split('\n') : [];
  ok(/^lib-portable-playlists-my-choice-\d{4}-\d\d-\d\d\.zip$/.test(f || ''), 'the Portable file, by the name given: ' + f);
  const m3u = names.filter(n=> /m3u8$/.test(n)).sort().join('|');
  ok(m3u === 'playlists/Evening/Chant.m3u8|playlists/Morning/Chant.m3u8', 'the two playlists called Chant, each under its folder: ' + m3u);
  ok(names.filter(n=> /\.mp3$/.test(n)).length === 2, 'and their two tracks only');
  await until(()=> p.evaluate(()=> !document.querySelector('.modal-backdrop.show')), 10000);
  // Native: a whole folder with a playlist of another
  await p.evaluate(()=> window.__exp.dialog()); await sleep(300);
  await p.evaluate(()=> document.querySelector('input[name="exportFmt"][value="native"]').click());
  await p.click('#exportPick'); await has('offerPickGo');
  await twist('fE'); await tick('fL'); await sleep(100);
  await p.click('#offerPickName', {count: 3}); await p.keyboard.type('Two');
  await p.click('#offerPickGo'); await has('exportWhat'); await sleep(200);
  // pressed again, it opens at what was picked, with its name
  await p.click('#exportPick'); await has('offerPickGo');
  ok(await p.evaluate(()=> document.getElementById('offerPickName').value + ':' + [...document.querySelectorAll('#offerPickList .ch-box.all')].map(x=> x.dataset.node).join(',')) === 'Two:m1,fL', 'pressed again: what was picked, and its name');
  await p.click('#offerPickGo'); await has('exportWhat'); await sleep(200);
  await p.click('#exportGo');
  f = await newest(/\.37p$/);
  const list = f ? zip(path.join(dl, f)).split('\n') : [], metaName = list.find(n=> /meta\.json$/.test(n)), meta = metaName ? JSON.parse(zip(path.join(dl, f), metaName)) : {tree: [], library: []};
  ok(/^lib-native-playlists-two-/.test(f || ''), 'the Native file: ' + f);
  ok(meta.tree.map(n=> n.id + '@' + n.order).join(',') === 'm1@0,fL@1' && meta.library.map(x=> x.id).sort().join(',') === 'k0,k3', 'it holds the playlist and the folder, and their tracks: ' + JSON.stringify(meta.tree.map(n=> n.name)) + ' ' + meta.library.length);
  ok(list.filter(n=> /^audio\//.test(n)).length === 2, 'with their recordings');
  await until(()=> p.evaluate(()=> !document.querySelector('.modal-backdrop.show')), 10000);
  // One thing picked is itself
  await p.evaluate(()=> window.__exp.dialog()); await sleep(300);
  await p.click('#exportPick'); await has('offerPickGo'); await tick('m1'); await tick('l1'); await sleep(100);
  await p.click('#offerPickGo'); await has('exportWhat'); await sleep(200);
  ok(await state() === 'Playlist: Loose · 1 track / native', 'one playlist picked: chosen by its own name: ' + await state());
  await p.evaluate(()=> document.querySelector('.modal [data-close]').click()); await sleep(200);
  await p.setViewport({width: 390, height: 800}); await p.evaluate(()=> window.__exp.dialog()); await sleep(400);
  await p.screenshot({path: 'shots/exportpick-phone.png'});
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
