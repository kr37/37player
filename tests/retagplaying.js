// Editing the track in the player (2.9.004; kr37, 6 Dec 2026, report
// 2026-12-07-035308: a new picture for the playing track on an iPad, and it
// ended at 0:42). The details are saved at once; writing them into the
// recording waits while the track is in the main player (playing, paused
// partway, or made ready ahead), and happens a moment after it has left:
// another item starting, or the track ending. Chrome keeps the old file for
// its player either way, so this checks 37 Player's side: the stored file
// isn't touched while the track is in the player, playing carries on, and
// the file gets the new details afterwards.
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const b64 = f=> fs.readFileSync(path.join(__dirname, 'fixtures', f)).toString('base64');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const settle = async p=>{ for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); } await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(200); };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  const p = await b.newPage(); await p.setViewport({width:1300,height:900});
  p.on('pageerror', e=>console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__nextReadyMs = 1000; window.__retagLaterMs = 500; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil:'networkidle0'}); await sleep(800); await settle(p);
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  await p.evaluate((a, c)=>{
    const mk = (b64, name)=>{ const f = new File([Uint8Array.from(atob(b64), x=>x.charCodeAt(0))], name, {type:'audio/mpeg'}); Object.defineProperty(f, 'webkitRelativePath', {value: 'Set/' + name}); return f; };
    window.__dbg.bulkImportFolder([mk(a, 'tone.mp3'), mk(c, 'starter.mp3')]);
  }, b64('tone.mp3'), b64('starter.mp3'));
  for(let i=0; i<60; i++){ await sleep(250); if(await p.$('#folderImportGo')) break; }
  await p.click('#folderImportGo').catch(()=>{});
  for(let i=0; i<120; i++){ await sleep(250); if(await p.evaluate(()=> window.__dbg.getRoot().library.length === 2 && !document.getElementById('bulkImportStatus'))) break; }
  await sleep(1200); await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click())); await sleep(300);

  // A playlist: the 12 s tone, then the 108 s starter track.
  const ids = await p.evaluate(async()=>{
    const r = window.__dbg.getRoot(), byFile = f=> r.library.find(t=> /^tone/.test(f) ? /tone/i.test(t.filename || '') : /starter/i.test(t.filename || ''));
    const a = byFile('tone'), c = byFile('starter');
    r.tree.push({id: 'plR', kind: 'playlist', name: 'Retag test', order: 50, items: [{id: 'eA', kind: 'track', refId: a.id, order: 0}, {id: 'eB', kind: 'track', refId: c.id, order: 1}]});
    await window.__dbg.saveState(); window.__dbg.setMode('playing'); window.__play('eA');
    return {a: a.id, c: c.id};
  });
  // The stored file's own title (its ID3 TIT2), read from its first 64 KB.
  const title = async id=>{
    const b = Buffer.from(await p.evaluate(async id=>{ const r = await window.__disk.idbGet('audio', id); const u = new Uint8Array(await r.blob.slice(0, 65536).arrayBuffer()); let s = ''; for(const x of u) s += String.fromCharCode(x); return btoa(s); }, id), 'base64');
    if(b.slice(0, 3).toString('latin1') !== 'ID3') return null;
    const v = b[3], at = b.indexOf('TIT2', 10, 'latin1'); if(at < 0) return null;
    const n = v === 4 ? ((b[at+4] << 21) | (b[at+5] << 14) | (b[at+6] << 7) | b[at+7]) : b.readUInt32BE(at + 4);
    const enc = b[at+10], t = b.slice(at + 11, at + 10 + n);
    return (enc === 1 ? t.toString('utf16le').replace(/^﻿/, '') : enc === 2 ? t.swap16().toString('utf16le') : enc === 3 ? t.toString('utf8') : t.toString('latin1')).replace(/\0+$/, '');
  };
  const size = id=> p.evaluate(async id=> (await window.__wk.stored(id)).size, id);
  const rename = (id, name)=> p.evaluate(async (id, name)=>{ window.__dbg.getRoot().library.find(t=> t.id === id).name = name; await window.__dbg.saveState(); return window.__retag(id); }, id, name);
  for(let i=0; i<40; i++){ await sleep(250); if(await p.evaluate(()=> !window.__aud().paused && window.__aud().t > 0.3)) break; }
  ok(await p.evaluate(()=> !window.__aud().paused), 'the tone is playing');
  await sleep(1500); // the starter track made ready ahead
  ok(await p.evaluate(()=> window.__nextReady()) === ids.c, 'the starter track is made ready ahead');

  // The playing track edited: its details saved, its file left alone, playing on.
  const titleA0 = await title(ids.a), sizeA0 = await size(ids.a);
  ok(await rename(ids.a, 'Tone renamed') === false, 'the playing track renamed: its file isn\'t written now');
  ok(await title(ids.a) === titleA0 && await size(ids.a) === sizeA0, 'its stored file is as it was (' + titleA0 + ')');
  ok(await p.evaluate(id=> window.__dbg.getRoot().library.find(t=> t.id === id).name, ids.a) === 'Tone renamed', 'the library has the new name at once');
  ok((await p.evaluate(()=> window.__bglog())).some(l=> /“Tone renamed”: its new details go into its file once it has left the player/.test(l)), 'the playback log says so');
  // Paused partway: still the player's.
  await p.evaluate(()=> document.getElementById('audioEl').pause()); await sleep(300);
  ok(await rename(ids.a, 'Tone paused') === false && await title(ids.a) === titleA0, 'paused partway: still not written');
  await p.evaluate(()=> document.getElementById('audioEl').play()); await sleep(400);
  ok(await p.evaluate(()=> !window.__aud().paused && !window.__aud().err), 'playing on after the pause');
  // The track made ready ahead: also the player's.
  const titleC0 = await title(ids.c);
  ok(await rename(ids.c, 'Starter renamed') === false && await title(ids.c) === titleC0, 'the track made ready ahead renamed: not written either');
  ok((await p.evaluate(()=> window.__bglog())).filter(l=> /once it has left the player/.test(l)).length === 2, 'said once for each track, not for each edit');

  // The tone ends; the starter track starts: the tone's file is written, the starter's still waits.
  for(let i=0; i<80; i++){ await sleep(250); if(await p.evaluate(()=>{ const s = window.__st(); return s.cur === 'eB' && !s.paused && s.t > 0.3; })) break; }
  ok(await p.evaluate(()=> window.__st().cur) === 'eB', 'the tone ended and the starter track started');
  await sleep(1500);
  ok(await title(ids.a) === 'Tone paused', 'after the tone ended and the next track started, its file has the new name (' + await title(ids.a) + ')');
  ok((await p.evaluate(()=> window.__bglog())).some(l=> /“Tone paused”: its new details were written into its file, now it has left the player/.test(l)), 'and the log says it was written');
  ok(await title(ids.c) === titleC0, 'the starter track, now playing, still has its old details in its file');
  ok(await p.evaluate(()=> !window.__aud().paused && !window.__aud().err), 'and plays on');

  // The tone played again: the starter track is next, so it's made ready ahead again, and still waits.
  await p.evaluate(()=> window.__play('eA'));
  await sleep(2500);
  ok(await p.evaluate(()=> window.__nextReady()) === ids.c && await title(ids.c) === titleC0, 'the tone played again: the starter track, ready ahead again, still waits');
  ok(await p.evaluate(()=> !window.__aud().paused && !window.__aud().err && window.__aud().t > 0), 'the tone plays from its new file');

  // Taken out of the playlist and another item started: the starter track has left the player, and is written.
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); const pl = r.tree.find(n=> n.id === 'plR'); pl.items = pl.items.filter(it=> it.id === 'eA'); await window.__dbg.saveState(); });
  await p.evaluate(()=> window.__play('eA'));
  for(let i=0; i<40; i++){ await sleep(250); if(await title(ids.c) === 'Starter renamed') break; }
  ok(await title(ids.c) === 'Starter renamed', 'the starter track no longer next, another item started: its file is written');

  // A track not in the player is written at once, as before.
  ok(await rename(ids.c, 'Starter again') === true && await title(ids.c) === 'Starter again', 'a track not in the player: written at once');

  // The last track ending: written after it ends, though it's still the current item.
  await p.evaluate(()=> window.__play('eA'));
  for(let i=0; i<40; i++){ await sleep(250); if(await p.evaluate(()=> !window.__aud().paused && window.__aud().t > 0.3)) break; }
  ok(await rename(ids.a, 'Tone last') === false, 'the last track renamed while playing: waits');
  for(let i=0; i<80; i++){ await sleep(250); if(await p.evaluate(()=> document.getElementById('audioEl').ended)) break; }
  await sleep(1500);
  ok(await title(ids.a) === 'Tone last', 'written once it ended (' + await title(ids.a) + ')');
  await p.evaluate(()=> window.__play('eA'));
  for(let i=0; i<40; i++){ await sleep(250); if(await p.evaluate(()=> !window.__aud().paused && window.__aud().t > 0.3)) break; }
  ok(await p.evaluate(()=> !window.__aud().paused && !window.__aud().err), 'and plays again from its new file');
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})();
