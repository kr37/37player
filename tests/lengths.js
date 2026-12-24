// A track's length against its recording's own (2.12.019; report
// 2026-12-22-064552-e7941f: a friend's album of .m4a files had every length
// stored at exactly double, so the waveform ran at half the sound's pace).
// - the recording's own length (recordingOwnLength): an .m4a's sound track,
//   an MP3's Info header when its byte count is the file's, otherwise its
//   frames counted; an MP3 cut short keeping its old header is never taken
//   at the header's word (20 s) but at its frames' (about 10 s);
// - the measuring guard (analyzeAudio): a decoder made to give double the
//   length (window.__doubleDecode) is overruled by the file, for an .m4a and
//   for an MP3 with no header; without it nothing changes;
// - Check library's tenth step, recommended until it has run: only the
//   tracks whose stored length disagrees are read again (two of four), they
//   come out right, and the summary names them with their lengths before
//   and after; the next run finds nothing.
// - the player's length (2.13.002; report 2026-12-23-200808-6db984: Safari's
//   player on an iPhone says double for some .m4a files): with a player made
//   to say double (window.__doubleElement), a reading in pieces keeps its
//   own count; Playing's time, its waveform press, its lock screen use the
//   track's length (lengthFor: the shorter of the two, either alone);
// - Playing's time column (report 2026-12-22-062700-bceeff): one width, so
//   the albums beside "1:59" and "11:44" end at the same place; the column
//   as wide as the longest time, so wider with "115:24" in the list.
//   node lengths.js     (needs only the page server of serve.sh, and
//   tests/www/len from make-fixtures.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const near = (a, b, d)=> Math.abs(a - b) <= (d || 0.3);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
  await p.evaluateOnNewDocument(()=>{
    window.__noAutoConverter = true; window.__noScans = true;
    // A player that says every recording lasts twice as long, when asked
    // (as Safari's on an iPhone does for some .m4a files); and the lock
    // screen's last length, kept.
    const dur = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'duration');
    Object.defineProperty(HTMLMediaElement.prototype, 'duration', {configurable: true, get(){ const d = dur.get.call(this); return window.__doubleElement && isFinite(d) ? d * 2 : d; }});
    if(navigator.mediaSession && navigator.mediaSession.setPositionState){ const sp = navigator.mediaSession.setPositionState.bind(navigator.mediaSession); navigator.mediaSession.setPositionState = (st)=>{ window.__lockLen = st && st.duration; return sp(st); }; }
    // A decoder that gives every recording twice its length, its sound
    // stretched (as the waveforms in the report were), when asked.
    const real = BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData = function(data, ok, no){
      const pr = real.call(this, data).then(buf=>{
        if(!window.__doubleDecode) return buf;
        const out = new AudioBuffer({length: buf.length * 2, numberOfChannels: buf.numberOfChannels, sampleRate: buf.sampleRate});
        for(let c = 0; c < buf.numberOfChannels; c++){ const s = buf.getChannelData(c), d = out.getChannelData(c); for(let i = 0; i < d.length; i++) d[i] = s[i >> 1]; }
        return out;
      });
      if(ok) pr.then(ok, no || (()=>{}));
      return pr;
    };
  });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'domcontentloaded'}); await sleep(1500);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());

  // The recordings' own lengths.
  const own = await p.evaluate(async()=>{
    const o = {};
    for(const f of ['it.m4a', 'whole.mp3', 'cut.mp3', 'plain.mp3']){
      const blob = await (await fetch('/len/' + f)).blob();
      o[f] = {head: await window.__len.own(blob, {walk: false}), walk: await window.__len.own(blob, {walk: true})};
    }
    return o;
  });
  console.log(JSON.stringify(own));
  ok(near(own['it.m4a'].head, 20, 0.05), "an .m4a's own length from its sound track: " + own['it.m4a'].head);
  ok(near(own['whole.mp3'].head, 20, 0.1), "an MP3's from its Info header, without reading the file: " + own['whole.mp3'].head);
  ok(own['cut.mp3'].head === 0 && near(own['cut.mp3'].walk, 10, 0.2), "an MP3 cut short with its old header: not the header's 20 s, but its frames' (" + own['cut.mp3'].walk.toFixed(2) + " s)");
  ok(own['plain.mp3'].head === 0 && near(own['plain.mp3'].walk, 12.04, 0.1), "an MP3 with no header: its frames, only when asked to read them (" + own['plain.mp3'].walk.toFixed(2) + " s)");

  // The measuring guard.
  const g = await p.evaluate(async()=>{
    const o = {};
    for(const dbl of [false, true]){
      window.__doubleDecode = dbl;
      for(const f of ['it.m4a', 'plain.mp3', 'cut.mp3']){
        const blob = await (await fetch('/len/' + f)).blob();
        const a = await window.__aa.analyze(blob);
        o[(dbl ? 'dbl ' : '') + f] = {d: a.duration, m: a.measuredDuration || null, peaks: (a.peaks || []).length, how: a.how};
      }
    }
    window.__doubleDecode = false;
    return o;
  });
  console.log(JSON.stringify(g));
  ok(near(g['it.m4a'].d, 20, 0.2) && !g['it.m4a'].m && near(g['plain.mp3'].d, 12.04, 0.1) && near(g['cut.mp3'].d, 10, 0.2) && !g['cut.mp3'].m, 'with a sound decoder nothing is changed (the cut MP3 stays at its real 10 s)');
  ok(near(g['dbl it.m4a'].d, 20, 0.2) && near(g['dbl it.m4a'].m, 40, 0.5) && g['dbl it.m4a'].peaks === 720, 'a decoder that doubles an .m4a: the file\'s 20 s kept, the waveform kept (' + g['dbl it.m4a'].d + ' for ' + g['dbl it.m4a'].m + ')');
  ok(near(g['dbl plain.mp3'].d, 12.04, 0.1), 'and for an MP3 with no header, its frames counted (' + g['dbl plain.mp3'].d.toFixed(2) + ')');

  // Check library's tenth step.
  await p.evaluate(async()=>{
    const R = window.__dbg.getRoot(); R.tree = []; R.library = []; delete R.settings.starterPlaylistId;
    const tracks = [['dbl', 'it.m4a', 40], ['ok', 'whole.mp3', 20.03], ['cut', 'cut.mp3', 9.95], ['nohead', 'plain.mp3', 24.08]];
    for(const [id, f, dur] of tracks){
      const blob = await (await fetch('/len/' + f)).blob();
      const file = new File([blob], id + f.slice(f.lastIndexOf('.')), {type: blob.type});
      await window.__dbg3.put('audio', {id, blob: file});
      R.library.push({id, name: 'Track ' + id, filename: file.name, fileType: f.endsWith('m4a') ? 'm4a' : 'mp3', fileSize: file.size, duration: dur, peaks: new Array(720).fill(0.5), sampleRate: 44100, loudness: {i: -20}, addedAt: Date.now()});
    }
    await window.__dbg.saveState();
  });
  const rec1 = await p.evaluate(()=> window.__check.recommended());
  ok(rec1.includes('lengths'), 'the step is recommended until it has run on this device (' + rec1.join(', ') + ')');
  const run = async()=>{
    await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await sleep(300);
    await p.evaluate(()=>{ window.__aaCalls = 0; window.__chkDone = false; window.__check.runSteps(['lengths']).then(()=> window.__chkDone = true, ()=> window.__chkDone = true); });
    for(let k = 0; k < 240; k++){ if(await p.evaluate(()=> window.__chkDone && !!document.querySelector('.modal h3'))) break; await sleep(250); }
    return p.evaluate(()=> ({dur: Object.fromEntries(window.__dbg.getRoot().library.map(t=> [t.id, Math.round(t.duration * 100) / 100])), calls: window.__aaCalls, text: (document.querySelector('.modal') || {}).innerText || ''}));
  };
  let r = await run();
  console.log(JSON.stringify(r.dur), r.calls, r.text.replace(/\s+/g, ' ').slice(0, 300));
  ok(near(r.dur.dbl, 20, 0.2) && near(r.dur.nohead, 12.04, 0.1), 'the doubled lengths are corrected: the .m4a to 0:20, the MP3 with no header to its frames\' 0:12');
  ok(r.dur.ok === 20.03 && r.dur.cut === 9.95, 'the right ones are left as they were, the cut MP3 among them');
  ok(r.calls === 2, 'only the two that disagreed were read again (' + r.calls + ')');
  ok(/read again and corrected: 2\b/.test(r.text) && /Track dbl[^\n]*0:40[^\n]*0:20/.test(r.text) && /Track nohead/.test(r.text) && !/Track ok/.test(r.text), 'the summary counts them and names each, with its length before and after');
  const rec2 = await p.evaluate(()=> window.__check.recommended());
  ok(!rec2.includes('lengths'), 'once it has run, it is no longer recommended');
  r = await run();
  ok(r.calls === 0 && !/corrected/.test(r.text), 'the next run reads nothing again, and has nothing to say about lengths (' + r.text.replace(/\s+/g, ' ').slice(0, 120) + ')');

  // Playing's time column.
  const col = async(withHour)=>{
    await p.evaluate(async(withHour)=>{
      document.querySelectorAll('.modal [data-close]').forEach(x=> x.click());
      const R = window.__dbg.getRoot(); R.settings.showAlbumColumn = true;
      R.library = R.library.filter(t=> !/^tc/.test(t.id));
      const lens = [119, 704, 178, 640].concat(withHour ? [6924] : []);
      lens.forEach((d, i)=> R.library.push({id: 'tc' + i, name: 'Row ' + i, album: 'A long album name', duration: d, peaks: [0.2, 0.4]}));
      R.tree = R.tree.filter(n=> n.id !== 'pltc');
      R.tree.push({id: 'pltc', kind: 'playlist', name: 'Times', items: lens.map((d, i)=> ({id: 'tci' + i, kind: 'track', refId: 'tc' + i, order: i}))});
      await window.__dbg.saveState(); window.__dbg.setMode('playing');
    }, withHour);
    await p.reload({waitUntil: 'domcontentloaded'}); await sleep(1500);
    await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
    await p.evaluate(()=>{ window.__dbg.setMode('playing'); [...document.querySelectorAll('.playlist-row')].find(r=> /Times/.test(r.textContent))?.click(); }); await sleep(800);
    return p.evaluate(()=>{
      const rows = [...document.querySelectorAll('#playingTrackList .item-row')];
      return {n: rows.length, hours: document.getElementById('playingTrackList')?.style.getPropertyValue('--tdur-w'),
        albumRight: rows.map(r=> Math.round(r.querySelector('.talbum').getBoundingClientRect().right)),
        durWidth: rows.map(r=> Math.round(r.querySelector('.tdur').getBoundingClientRect().width)),
        durRight: rows.map(r=> Math.round(r.querySelector('.tdur').getBoundingClientRect().right)),
        texts: rows.map(r=> r.querySelector('.tdur').textContent)};
    });
  };
  const c1 = await col(false);
  console.log(JSON.stringify(c1));
  ok(c1.n === 4 && new Set(c1.albumRight).size === 1 && c1.durWidth[0] < 70 && new Set(c1.durWidth).size === 1 && new Set(c1.durRight).size === 1, 'beside 1:59 and 11:44 alike, the albums end at one place and the times take one width');
  ok(c1.hours === '5ch', 'as wide as its longest time, "11:44": ' + c1.hours);
  const c2 = await col(true);
  console.log(JSON.stringify(c2));
  ok(c2.hours === '6ch' && new Set(c2.albumRight).size === 1 && c2.durWidth[0] > c1.durWidth[0], 'with 100 minutes or more in the list (' + c2.texts[4] + '), a wider column, still one place for the albums');
  // The player's length (2.13.002), last: it leaves a playlist queued.
  const pm = await p.evaluate(async()=>{
    window.__doubleElement = true; window.__forcePieces = true;
    const blob = await (await fetch('/len/it.m4a')).blob();
    const a = await window.__len.measure(blob);
    window.__forcePieces = false;
    return {d: a.duration, how: a.how};
  });
  ok(pm.how === 'pieces' && near(pm.d, 20, 0.2), 'read in pieces with a player saying double: its own count kept, before any guard (' + pm.d + ', ' + pm.how + ')');
  const lf = await p.evaluate(()=>{
    const R = window.__dbg.getRoot();
    R.library.push({id: 'lf', name: 'Lf', duration: 20, peaks: [0.2]});
    const f = (d, id)=> window.__len.lengthFor({duration: d}, id);
    const out = [f(40, 'lf'), f(10, 'lf'), f(NaN, 'lf'), f(40, 'none'), f(Infinity, 'lf')];
    R.library = R.library.filter(t=> t.id !== 'lf');
    return out;
  });
  ok(JSON.stringify(lf) === '[20,10,20,40,20]', 'lengthFor: the shorter of the player\'s and the track\'s, either alone (' + JSON.stringify(lf) + ')');
  await p.evaluate(async()=>{
    document.querySelectorAll('.modal [data-close]').forEach(x=> x.click());
    const R = window.__dbg.getRoot();
    const blob = await (await fetch('/len/it.m4a')).blob();
    await window.__dbg3.put('audio', {id: 'pl', blob: new File([blob], 'pl.m4a', {type: 'audio/mp4'})});
    R.library.push({id: 'pl', name: 'Played', filename: 'pl.m4a', fileType: 'm4a', fileSize: blob.size, duration: 20, peaks: new Array(720).fill(0.4), sampleRate: 44100, loudness: {i: -20}, addedAt: Date.now()});
    R.tree.push({id: 'plA', kind: 'playlist', name: 'Played list', items: [{id: 'ipl', kind: 'track', refId: 'pl', order: 0}]});
    await window.__dbg.saveState(); window.__dbg.setMode('playing');
    window.__doubleElement = true;
    window.__play('ipl');
  });
  for(let k = 0; k < 40; k++){ if(await p.evaluate(()=> { const el = window.__len.el(); return !el.paused && el.currentTime > 0.5; })) break; await sleep(250); }
  const pl = await p.evaluate(async()=>{
    const el = window.__len.el(); el.pause();
    await new Promise(r=> setTimeout(r, 300));
    const said = el.duration, time = document.getElementById('timeDur').textContent, lock = window.__lockLen;
    const c = document.getElementById('waveform'), r = c.getBoundingClientRect();
    c.dispatchEvent(new MouseEvent('click', {bubbles: true, clientX: r.left + r.width * 0.75, clientY: r.top + r.height / 2}));
    await new Promise(res=> setTimeout(res, 300));
    return {said, time, lock, at: el.currentTime, len: window.__len.playing()};
  });
  console.log(JSON.stringify(pl));
  ok(near(pl.said, 40, 0.3) && pl.time === '0:20' && near(pl.len, 20, 0.2), 'Playing\'s time says the track\'s 0:20, though its player says ' + pl.said.toFixed(1) + ' s');
  ok(near(pl.at, 15, 0.4), 'a press at three quarters of the waveform goes to 0:15, not 0:30 past the end (' + pl.at.toFixed(2) + ')');
  ok(pl.lock == null || near(pl.lock, 20, 0.2), 'the lock screen is told 20 s (' + pl.lock + ')');
  await p.evaluate(()=>{ window.__doubleElement = false; const el = window.__len.el(); el.pause(); });

  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
