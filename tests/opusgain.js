// The test page's Opus way (mp3gain-test.html, 2.7.043): an Opus file's
// header gain changed by +6.02 dB, in each browser's own decoder (Chrome,
// and WebKit and Firefox through the engines workflow): decoded, the copy is
// 6 dB louder than the original, and an ordinary <audio> plays it. Ogg
// (stereo, its page checksum made again) and WebM (mono). WebKit's run is
// Linux's (GStreamer), not Apple's: Safari is kr37's to try with the page.
//   node opusgain.js     (needs www/longfmt/x.opus and x.webm, make-fixtures.sh)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const html = fs.readFileSync(path.join(__dirname, '..', 'mp3gain-test.html'), 'utf8');
const code = html.slice(html.indexOf('/* MP3GAIN:BEGIN */'), html.indexOf('/* MP3GAIN:END */'));
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  const p = await b.newPage(); p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
  // A page of the server's (Firefox downloads the manifest instead of opening
  // it); an app page: on blank.html (2.11.018) WebKit's Ogg copy never got
  // going, every run, though the same copy plays from old.html.
  await p.goto('http://localhost:8861/old.html', {waitUntil: 'domcontentloaded'});
  await p.evaluate((code)=>{ window.MP3Gain = new Function(code + '\nreturn MP3Gain;')(); }, code);
  for(const [f, type] of [['longfmt/x.opus', 'audio/ogg'], ['longfmt/x.webm', 'audio/webm']]){
    const r = await p.evaluate(async(f, type)=>{
      const orig = await (await fetch('/' + f)).blob();
      const up = await window.MP3Gain.opusCopyBlob(orig, 6.0206, type);
      if(!up) return {err: 'no OpusHead'};
      const rms = async(blob)=>{ const a = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await blob.arrayBuffer()); let s = 0, n = 0; for(let c = 0; c < a.numberOfChannels; c++){ const d = a.getChannelData(c); for(let i = 0; i < d.length; i += 9){ s += d[i]*d[i]; n++; } } return 10 * Math.log10(s / n); };
      let db = null, derr = null; try{ db = (await rms(up.blob)) - (await rms(orig)); }catch(e){ derr = String(e && e.message || e); }
      const playsOf = (blob)=> new Promise(res=>{ const a = new Audio(URL.createObjectURL(blob)); a.muted = true; const t = setTimeout(()=> res('no start'), 8000); a.onplaying = ()=>{ setTimeout(()=>{ clearTimeout(t); res(a.currentTime > 0.3 ? 'plays' : 'stuck'); a.pause(); }, 800); }; a.onerror = ()=>{ clearTimeout(t); res('error ' + (a.error && a.error.code)); }; a.play().catch(e=>{ clearTimeout(t); res('refused ' + e.name); }); });
      const plays = await playsOf(up.blob), origPlays = plays === 'plays' ? 'plays' : await playsOf(orig);
      return {container: up.container, size: up.blob.size === orig.size, db, derr, plays, origPlays};
    }, f, type);
      // A player that doesn't play the original from a blob either (WebKitGTK's Ogg) says nothing about the copy.
    ok(r.size && r.db != null && Math.abs(r.db - 6.02) < 0.15 && (r.plays === 'plays' || r.origPlays !== 'plays'), f + ' (' + r.container + '): decoded ' + (r.db != null ? r.db.toFixed(2) + ' dB louder' : 'not: ' + r.derr) + ', the same size ' + r.size + ', ' + r.plays + (r.plays !== 'plays' ? ' (the original: ' + r.origPlays + ')' : '') + (r.err ? ', ' + r.err : ''));
  }
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
