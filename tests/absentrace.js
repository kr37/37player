// The absent-recordings repair doesn't list again a recording that arrived
// during the round (2.9.007): the round's absent list is made as it starts;
// meanwhile the receiving pass stores the recording and takes it off the
// list to fetch; at the round's end it looked absent and unlisted, and was
// downloaded a second time (reports of 16 Nov to 6 Dec). A recording that
// really is gone is still listed. One browser, through the repair's own
// functions (sharedFindAbsentAudio, sharedQueueAbsentAudio).
//   node absentrace.js
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const b64 = f=> fs.readFileSync(path.join(__dirname, 'fixtures', f)).toString('base64');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width:1300,height:900});
  p.on('pageerror', e=>console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.dismiss());
  await p.goto('http://localhost:8861/37-player.html',{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^No, just start$','^Skip for now$','^Finish$']){ await clickText(p,'.modal button',x); await sleep(300); }
  await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click());
  await p.evaluate(async()=>{ const r = window.__dbg.getRoot(); r.tree = []; r.library = []; delete r.settings.starterPlaylistId; await window.__dbg.saveState(); });
  await p.evaluate((a)=>{ const f = new File([Uint8Array.from(atob(a), x=>x.charCodeAt(0))], 'tone.mp3', {type:'audio/mpeg'}); Object.defineProperty(f, 'webkitRelativePath', {value: 'Set/tone.mp3'}); window.__dbg.bulkImportFolder([f]); }, b64('tone.mp3'));
  for(let i=0; i<60; i++){ await sleep(250); if(await p.$('#folderImportGo')) break; }
  await p.click('#folderImportGo').catch(()=>{});
  for(let i=0; i<160; i++){ await sleep(250); if(await p.evaluate(()=> window.__dbg.getRoot().library.length === 1 && !document.getElementById('bulkImportStatus'))) break; }
  await sleep(800);
  const r = await p.evaluate(async()=>{
    const tr = window.__dbg.getRoot().library[0], id = tr.id, rev = '1abc';
    tr.audioRev = rev;
    const doc = {tracks: [JSON.parse(JSON.stringify(tr))]};
    // The recording's bytes taken first: in WebKit a Blob read from a record
    // can't be read once that record is deleted (2.11.012), and the page's
    // receiving pass stores a file it downloaded, never one read back.
    const got = await window.__early.get('audio', id), rec = Object.assign({}, got, {blob: new File([await got.blob.arrayBuffer()], got.blob.name || 'tone.mp3', {type: got.blob.type})});
    const pend = await window.__early.pend();
    const lines = ()=> window.__sharedLog().filter(l=> /have no audio/.test(l)).length;
    const out = {};
    // Waiting to be received: no recording here, on the list to fetch, for two rounds' starts.
    await window.__dropAudio(id);
    pend.audio[id] = rev; await window.__early.savePend();
    await window.__early.findAbsent(); await window.__early.findAbsent();
    // The receiving pass, during the round: stored, then taken off the list.
    await window.__dbg3.put('audio', rec);
    delete pend.audio[id]; await window.__early.savePend();
    doc.tracks[0].audioRev = tr.audioRev; // (a write here gives the track a new revision; a received one keeps the shared library's)
    const n0 = lines();
    await window.__early.queueAbsent(doc, false);
    out.raceListed = pend.audio[id] !== undefined; out.raceSaid = lines() - n0;
    // Really gone: absent at two rounds' starts and not on the list.
    await window.__dropAudio(id);
    await window.__early.findAbsent(); await window.__early.findAbsent();
    const n1 = lines(), now = tr.audioRev;
    await window.__early.queueAbsent(()=> doc, false);
    out.goneListed = pend.audio[id] === now; out.goneSaid = lines() - n1;
    return out;
  });
  ok(!r.raceListed && r.raceSaid === 0, 'a recording that arrived during the round isn\'t listed again (listed ' + r.raceListed + ', lines ' + r.raceSaid + ')');
  ok(r.goneListed && r.goneSaid === 1, 'one that really is gone is listed, and said once (listed ' + r.goneListed + ', lines ' + r.goneSaid + ')');
  console.log(fails ? fails+' FAILED' : 'ALL OK'); await b.close();
})().catch(e=>{ console.error(e); process.exit(1); });
