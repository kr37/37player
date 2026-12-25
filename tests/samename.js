// Files named like tracks already here (2.9.045, report 2026-12-10-231334).
// The looking-through reads their tags and their length from the header,
// and decodes nothing: the waveform and loudness are made after Import, only
// for the files that come in. Uses tests/www/samename (make-fixtures.sh):
// First/{Session 5:00, Talk 5:00}, then Second/{Session 6:00, Talk 0:30}.
// Then tracks of those names whose recording isn't on this device (2.13.035).
const puppeteer = require('puppeteer-core'); const path = require('path'); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const DIR = n=> path.join(__dirname, 'www', 'samename', n);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  const p = await b.newPage(); p.on('pageerror', e=>console.log('PAGE ERROR:', e.message));
  await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(300);

  const pick = async (dir)=>{
    const cdp = await p.target().createCDPSession();
    const {root} = await cdp.send('DOM.getDocument');
    const {nodeId} = await cdp.send('DOM.querySelector', {nodeId: root.nodeId, selector: '#bulkFolderInput'});
    await cdp.send('DOM.setFileInputFiles', {nodeId, files: [dir]});
    for(let i=0; i<120; i++){ await sleep(250); if(await p.$('#folderImportGo')) return true; }
    return false;
  };
  const go = async ()=>{
    await p.click('#folderImportGo');
    for(let i=0; i<240; i++){ await sleep(250); const done = await p.evaluate(()=> [...document.querySelectorAll('.modal h3')].some(h=> /import/i.test(h.textContent) && !document.getElementById('bulkImportStatus'))); if(done) break; }
    await sleep(800);
    await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(300);
  };
  const lib = ()=> p.evaluate(()=> window.__dbg.getRoot().library.map(t=> ({id: t.id, file: t.filename, d: Math.round(t.duration || 0), peaks: (t.peaks || []).length, flat: (t.peaks || []).every(x=> x === (t.peaks || [])[0]), lufs: t.loudness && t.loudness.i})));

  // First: two new files. Nothing to ask; each measured once, after Import.
  await p.evaluate(()=>{ window.__aaCalls = 0; });
  ok(await pick(DIR('First')), 'first folder: review appears');
  ok(await p.evaluate(()=> window.__aaCalls) === 0, 'nothing decoded before the review (new files)');
  await go();
  let L = await lib();
  ok(L.length === 2 && L.every(t=> t.d === 300 && t.peaks > 0 && !t.flat), 'two tracks of 5:00 with waveforms: ' + JSON.stringify(L.map(t=> [t.file, t.d, t.peaks, t.flat])));
  ok(L.every(t=> t.lufs != null), 'loudness measured for both');
  const firstSession = L.find(t=> t.file === 'Session.mp3').id;

  // Second: the same two names. Session (6:00 against 5:00) is asked about;
  // Talk (0:30 against 5:00) is another track, imported as new unasked.
  await p.evaluate(()=>{ window.__aaCalls = 0; });
  const began = Date.now();
  ok(await pick(DIR('Second')), 'second folder: review appears');
  console.log('      looking-through took ' + ((Date.now() - began) / 1000).toFixed(1) + ' s');
  ok(await p.evaluate(()=> window.__aaCalls) === 0, 'nothing decoded before the review (files named like tracks here)');
  const rows = await p.evaluate(()=> [...document.querySelectorAll('#folderImportCollisionsList > div')].map(r=> ({name: r.querySelector('.collision-name') && r.querySelector('.collision-name').textContent, old: (r.querySelector('.cmp-len-old') || {}).textContent, nu: (r.querySelector('.cmp-len-new') || {}).textContent})));
  console.log('      ' + JSON.stringify(rows));
  ok(rows.length === 1 && rows[0].name === 'Session.mp3', 'one same-name question, for Session.mp3');
  ok(rows.length && /5:00/.test(rows[0].old) && /6:00/.test(rows[0].nu), 'its lengths, library 5:00 and new 6:00, from the header');
  // Replace the library's Session with the new file.
  ok(await p.evaluate(()=>{ const b = document.querySelector('#folderImportCollisionsList .replace-choice-btn[data-choice="overwrite"]'); if(!b) return false; b.click(); return b.classList.contains('active'); }), 'Replace chosen');
  await go();
  L = await lib();
  const sess = L.find(t=> t.id === firstSession);
  const talks = L.filter(t=> t.file === 'Talk.mp3');
  ok(L.length === 3, 'three tracks: Session replaced, a second Talk added (' + L.length + ')');
  ok(sess && sess.d === 360 && sess.peaks > 0 && !sess.flat && sess.lufs != null, 'Session keeps its ID, now 6:00 with a new waveform and loudness: ' + JSON.stringify(sess));
  ok(talks.length === 2 && talks.some(t=> t.d === 30 && t.peaks > 0 && !t.flat), 'the 0:30 Talk came in as its own track, measured: ' + JSON.stringify(talks));
  const calls = await p.evaluate(()=> window.__aaCalls);
  ok(calls === 2, 'each file measured once, after Import (' + calls + ')');

  // Tracks whose recording isn't here (2.13.035, report 2026-12-10-234248):
  // said in the review, which starts at Replace for one of the file's album
  // and of its size or length, and only for that (kr37, 25 Dec 2026: a
  // "Dedication" is often as long as another sadhana's).
  const FILES = require('fs').mkdtempSync(path.join(require('os').tmpdir(), 'p37-samename-'));
  for(const n of ['Session', 'Talk']) require('child_process').execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', path.join(DIR('Second'), n + '.mp3'), '-c', 'copy', '-metadata', 'title=' + n, '-metadata', 'album=The Kept', path.join(FILES, n + '.mp3')]);
  const setUp = (list)=> p.evaluate(async (list)=>{
    const r = window.__dbg.getRoot(); r.tree = [];
    r.library = list.map(t=> Object.assign({artist: 'Mine', album: 'the  kept ', peaks: [0.2, 0.4], hasArtwork: false, addedAt: Date.now()}, t));
    await window.__dbg.saveState();
  }, list);
  const review = ()=> p.evaluate(()=> [...document.querySelectorAll('#folderImportCollisionsList > div')].map(r=> ({file: r.querySelector('.collision-name').textContent, old: r.querySelector('.cmp-name-old').textContent, said: (r.querySelector('.cmp-noaudio') || {}).textContent || '', on: [...r.querySelectorAll('.replace-choice-btn.active')].map(b=> b.dataset.choice).join()})));
  const size = require('fs').statSync(path.join(FILES, 'Session.mp3')).size;
  await setUp([{id: 'far', name: 'Other sadhana', filename: 'Session.mp3', album: 'Another', duration: 360, fileSize: size}, {id: 'gone', name: 'My title', filename: 'Session.mp3', duration: 361, fileSize: size, audioRev: 'rev1'}, {id: 'talk', name: 'Talk mine', filename: 'Talk.mp3', duration: 45, fileSize: 7}]);
  await p.evaluate(()=>{ window.__aaCalls = 0; });
  ok(await pick(FILES), 'tracks with no recording here: review appears');
  let R = await review(); console.log('      ' + JSON.stringify(R));
  const s1 = R.find(x=> x.file === 'Session.mp3'), t1 = R.find(x=> x.file === 'Talk.mp3');
  ok(s1 && s1.old === 'My title' && s1.on === 'overwrite' && s1.said === "Its recording isn't on this device", 'of two tracks of that name, size and length, the one of its album; said, and Replace chosen');
  ok(t1 && t1.on === 'import-new' && t1.said === "Its recording isn't on this device", 'its album, but another length: said, and still a separate track');
  await (await p.$('#folderImportCollisionsList')).screenshot({path: 'shots/samename-noaudio.png'});
  ok(await p.evaluate(()=> document.querySelectorAll('.cmp-play-new button').length === 2 && !document.querySelector('.cmp-play-old')), 'only the new files can be listened to there (2.13.036)');
  await go();
  const got = await p.evaluate(async ()=> ({n: window.__dbg.getRoot().library.length, t: window.__dbg.getRoot().library.find(t=> t.id === 'gone'), calls: window.__aaCalls}));
  ok(got.n === 4, 'the other files came in as tracks of their own (' + got.n + ')');
  ok(got.t && got.t.name === 'My title' && got.t.artist === 'Mine' && got.t.audioRev === 'rev1', 'the same size to the byte: its details stay and it is no new version ' + JSON.stringify(got.t && [got.t.name, got.t.artist, got.t.audioRev]));
  ok(got.calls === 1, 'only the separate Talk was measured (' + got.calls + ')');
  await p.evaluate(()=>{ window.__aaCalls = 0; });
  ok(await pick(FILES) && (await review()).length === 0, 'chosen again: both are here now, nothing asked');
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(300);
  // The right length, another size: an ordinary Replace.
  await setUp([{id: 'gone2', name: 'Old title', filename: 'Session.mp3', duration: 360, fileSize: 999, audioRev: 'rev2'}]);
  ok(await pick(FILES), 'the right length, another size: review appears');
  R = await review(); ok(R.length === 1 && R[0].on === 'overwrite', 'Replace chosen: ' + JSON.stringify(R));
  await go();
  const g2 = await p.evaluate(()=> window.__dbg.getRoot().library.find(t=> t.id === 'gone2'));
  ok(g2 && g2.name !== 'Old title' && g2.audioRev !== 'rev2' && g2.fileSize > 999, 'replaced as before: the file\'s details, a new version ' + JSON.stringify(g2 && [g2.name, g2.audioRev, g2.fileSize, size]));

  // The same name and length, but another album, or none: only said.
  await p.evaluate(()=>{ const r = window.__dbg.getRoot(); window.__keepLib = r.library; });
  for(const album of ['Another', '']){
    await setUp([{id: 'x' + album, name: 'Session', filename: 'Session.mp3', album, duration: 360, fileSize: size}]);
    ok(await pick(FILES), 'album “' + album + '”: review appears');
    R = await review(); ok(R.length === 1 && R[0].on === 'import-new' && !!R[0].said, 'its recording isn\'t here, but a separate track to begin with: ' + JSON.stringify(R));
    await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(300);
  }
  await p.evaluate(async ()=>{ window.__dbg.getRoot().library = window.__keepLib; await window.__dbg.saveState(); });
  // In a real shared library (sync.php): the missing recording, from a file,
  // is neither fetched nor sent again.
  if(process.argv[2]){
    const files = []; let held = true;
    await p.setRequestInterception(true);
    p.on('request', r=>{ const u = r.url(), au = /op=file/.test(u) && /audio/.test(u); if(/sync\.php/.test(u)) files.push(r.method() + ' ' + u.split('?')[1]); if(held && au && r.method() === 'GET') r.abort(); else r.continue(); });
    const idle = async ()=>{ for(let k=0; k<200; k++){ const st = await p.evaluate(()=> ({s: window.__dbg3.status().state, t: window.__dbg3.status().transfer})); if(st.s !== 'syncing' && !st.t) return; await sleep(200); } };
    await p.evaluate((c)=> window.__dbg3.join('http://127.0.0.1:8870/sync.php', c, 'Laptop'), process.argv[2]); await sleep(1500); await idle(); await sleep(1500); await idle();
    const sent = files.filter(x=> /^(PUT|POST)/.test(x) && /audio/.test(x)).length;
    ok(sent > 0, 'the recording went to the shared library (' + sent + ')');
    const rev = await p.evaluate(()=> window.__dbg.getRoot().library.find(t=> t.id === 'gone2').audioRev);
    // The file as the shared library has it: its tags were written when it was replaced.
    const b64 = await p.evaluate(async ()=>{ const r = await window.__disk.idbGet('audio', 'gone2'); const u = new Uint8Array(await r.blob.arrayBuffer()); let o = ''; for(let i = 0; i < u.length; i += 32768) o += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(o); });
    const dir = require('fs').mkdtempSync(path.join(require('os').tmpdir(), 'p37-samename-')); require('fs').writeFileSync(path.join(dir, 'Session.mp3'), Buffer.from(b64, 'base64'));
    await p.evaluate(()=> window.__press.coming('gone2')); // gone from here, and on the list to fetch
    ok(await p.evaluate(()=> window.__press.listed('gone2')), 'taken away here: on the list to fetch');
    files.length = 0;
    ok(await pick(dir), 'its file chosen: review appears');
    R = await review(); ok(R.length === 1 && R[0].on === 'overwrite' && !!R[0].said, 'Replace chosen: ' + JSON.stringify(R));
    await go();
    ok(!(await p.evaluate(()=> window.__press.listed('gone2'))), 'off the list to fetch');
    held = false; files.length = 0;
    await p.evaluate(()=> window.__dbg3.sync()); await sleep(1500); await idle(); await sleep(1500); await idle();
    const after = await p.evaluate(async ()=> ({rev: window.__dbg.getRoot().library.find(t=> t.id === 'gone2').audioRev, here: !!(await window.__disk.idbGet('audio', 'gone2'))}));
    ok(after.here && after.rev === rev, 'here, and the same version as the shared library has');
    ok(!files.some(x=> /audio/.test(x)), 'after a sync, no recording sent or fetched: ' + JSON.stringify(files.map(x=> x.slice(0, 60))));
    require('fs').rmSync(dir, {recursive: true, force: true});
  }

  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.log('ERROR', e); console.log('1 FAILED'); process.exit(1); });
