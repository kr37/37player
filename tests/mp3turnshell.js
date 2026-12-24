// MP3s turned up by the desktop app as it serves them (page 2.8.000, shell
// 2.8.0; NOTES.md, "Loudness without Web Audio"). Through the stand-in
// shell, with evening out track by track and a quiet MP3 (−30 LUFS: +12 dB,
// 8 steps of 1.5 dB):
// - with a shell that can (mp3_gain), the player gets the track's own
//   address with "/.p37gain.8.mp3" on the end; the page makes no copy (no
//   blob of it, none kept); no Web Audio; the shell is asked once
//   whether it can (fs_mp3_turnable), though the track was made ready ahead;
//   the player's volume trims the rest; the log says so;
// - when the shell says it can't, the page's own copy, as before;
// - with an older shell (no mp3_gain), the page's own copy, as before.
//   node mp3turnshell.js     (needs www/ten.mp3)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
const SHELL = fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const modalText = (p)=> p.evaluate(()=> [...document.querySelectorAll('.modal')].filter(m=> m.offsetParent !== null).map(m=> m.innerText).join(' | '));
const waitModal = async (p, re, ms)=>{ for(let i = 0; i < (ms || 15000) / 200; i++){ const tx = await modalText(p).catch(()=> ''); if(re.test(tx)) return tx; await sleep(200); } return ''; };
const waitFor = async(p, fn, ms)=>{ for(let t=0; t<ms; t+=250){ if(await p.evaluate(fn).catch(()=>false)) return true; await sleep(250); } return false; };
async function start(b, how){
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.accept());
  await p.evaluateOnNewDocument((shell, how)=>{
    window.__noAutoConverter = true; window.__fakeShellNoPlace = true; window.__diskBlobMin = 32 * 1048576; window.__nextReadyMs = 500;
    window.__fakeShellMp3Gain = how !== 'old';
    window.__audioBlobUrls = 0; const cu = URL.createObjectURL; URL.createObjectURL = function(o){ if(o && /^audio\/(mpeg|mp3)/.test(o.type || '') && !window.__inFakeShell) window.__audioBlobUrls++; return cu.call(URL, o); };
    (0, eval)(shell);
    // The stand-in's own answer to an address is a blob of the file: not counted.
    const f = window.__p37FileUrl; window.__p37FileUrl = async (...a)=>{ window.__inFakeShell = true; try{ return await f(...a); } finally{ window.__inFakeShell = false; } };
    if(how === 'cannot'){ const inv = window.__TAURI_INTERNALS__.invoke; window.__TAURI_INTERNALS__.invoke = (cmd, args, o)=> cmd === 'fs_mp3_turnable' ? (window.__fakeTurnableAsked = (window.__fakeTurnableAsked || 0) + 1, Promise.resolve(false)) : inv(cmd, args, o); }
  }, SHELL, how);
  await p.goto(APP, {waitUntil: 'domcontentloaded'});
  await waitModal(p, /Where should your libraries live/);
  await clickText(p, '.modal button', '^Use this place$'); await sleep(1500);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await sleep(1000);
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.library = []; r.tree = [{id:'pl1', kind:'playlist', name:'P', items:[]}]; delete r.settings.starterPlaylistId; r.settings.levelMode = 'track'; await window.__dbg.saveState(); });
  await p.evaluate(async()=>{ const blob = await (await fetch('/ten.mp3')).blob(); window.__impDone = false; window.__conv.importFiles([new File([blob], 'ten.mp3'), new File([blob], 'ten again.mp3')], window.__dbg.getRoot().tree[0], null, true).then(()=> window.__impDone = true); });
  await waitFor(p, ()=> window.__impDone === true, 90000);
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  // Both quiet: −30 LUFS.
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); for(const t of r.library) t.loudness = {i: -30, peak: 0.3}; await window.__dbg.saveState(); });
  await sleep(500);
  return p;
}
async function play(p){
  await p.evaluate(()=>{ window.__fileUrlPaths.length = 0; window.__fakeShellReadBytes = 0; window.__audioBlobUrls = 0; window.__fakeTurnableAsked = 0; const r = window.__dbg.getRoot(); window.__dbg.setMode('playing'); window.__play(r.tree[0].items[0].id); });
  const playing = await waitFor(p, ()=> window.__st().t > 1 && !window.__st().paused, 15000);
  await sleep(1500); // the next track made ready meanwhile
  return Object.assign({playing}, await p.evaluate(()=>{ const a = document.getElementById('audioEl'); return {paths: window.__fileUrlPaths.slice(), read: window.__fakeShellReadBytes, blobs: window.__audioBlobUrls, asked: window.__fakeTurnableAsked, gain: window.__mp3g.of(a), vol: a.volume, routed: window.__lvl().routed, copies: window.__mp3g.copies().length, log: window.__log().join('\n')}; }));
}
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  let p = await start(b, 'new');
  let r = await play(p);
  ok(r.playing, 'the quiet MP3 plays');
  const gained = r.paths.filter(x=> /\.mp3\/\.p37gain\.8\.mp3$/.test(x));
  ok(gained.length === 2 && gained.every(x=> r.paths.includes(x.replace(/\/\.p37gain\.8\.mp3$/, ''))), 'from its own address with "/.p37gain.8.mp3" on the end, and the next track too, made ready ahead (' + JSON.stringify(r.paths) + ')');
  ok(r.blobs === 0 && r.copies === 0, 'no copy in the page: ' + r.blobs + ' blobs, ' + r.copies + ' copies kept');
  ok(!r.routed, 'no Web Audio');
  ok(r.gain && r.gain.steps === 8, 'the player holds it turned up 8 steps (' + JSON.stringify(r.gain) + ')');
  const want = Math.pow(10, 12 / 20) / Math.pow(2, 8 / 4);
  ok(Math.abs(r.vol - want) < 0.02, 'the player\'s volume trims the rest: ' + r.vol.toFixed(3) + ' (about ' + want.toFixed(3) + ')');
  ok(r.asked === 2, 'the shell asked once for each track (' + r.asked + ')');
  ok(/“ten” turned up 12\.0 dB as the app serves it/.test(r.log) && !/turned up [\d.]+ dB in a copy/.test(r.log), 'the log says the app turned it, and no copy was made');
  // The Library's player, the same way.
  await p.evaluate(()=>{ const a = document.getElementById('audioEl'); a.pause(); window.__dbg.setMode('library'); });
  await sleep(2000);
  const id = await p.evaluate(()=> window.__dbg.getRoot().library[0].id);
  await p.evaluate((id)=>{ window.__fileUrlPaths.length = 0; window.__audioBlobUrls = 0; window.__conv.libPreview(id); }, id);
  // (30 s: in WebKit on GitHub the preview now and then took over 10 s to get going through the stand-in shell, on main and dev alike, 24 Dec 2026)
  const prev = await waitFor(p, ()=>{ const a = document.getElementById('libPreviewAudio'); return a && a.currentTime > 0.5; }, 30000);
  const pr = await p.evaluate((id)=> ({paths: window.__fileUrlPaths.slice(), blobs: window.__audioBlobUrls, gain: window.__mp3g.of(document.getElementById('libPreviewAudio'))}), id);
  ok(prev && pr.blobs === 0 && pr.gain && pr.gain.steps === 8, 'the Library\'s player too (' + JSON.stringify(pr) + (prev ? '' : '; it never got past 0.5 s: ' + await p.evaluate(()=>{ const a = document.getElementById('libPreviewAudio'); return a ? JSON.stringify({t: a.currentTime, paused: a.paused, rs: a.readyState, err: a.error && a.error.code}) : 'no player'; })) + ')');
  // The shell can't read its frames: the page's copy.
  p = await start(b, 'cannot');
  r = await play(p);
  ok(r.playing && r.blobs >= 1 && r.gain && r.gain.steps === 8 && !r.paths.some(x=> /p37gain/.test(x)), 'when the shell says it can\'t: the page\'s own copy (' + r.blobs + ' blobs, ' + JSON.stringify(r.paths) + ')');
  ok(/can't find the frames of “ten”/.test(r.log) && /“ten” turned up 12\.0 dB in a copy/.test(r.log), 'and the log says so');
  // An older shell: the page's copy.
  p = await start(b, 'old');
  r = await play(p);
  ok(r.playing && r.blobs >= 1 && r.gain && r.gain.steps === 8 && !r.paths.some(x=> /p37gain/.test(x)) && !r.asked, 'with a shell before 2.8.0: the page\'s own copy, the shell not asked (' + r.blobs + ' blobs)');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
