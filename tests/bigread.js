// A read WebKit refuses for its size alone (2.13.005; the Wi-Fi share's
// audit, F1). WebKit on macOS 27.3 refuses one read of a stored file past
// about 100 MB ("NotReadableError"), though every byte is there and reads
// 32 MB at a time; a 131 MB recording never arrived in Safari (report
// 2026-12-23-225828-55ae6a). So blobReadThrough, under blobReadableBytes
// and webkitOwnBytes, carries on in slices from the byte a refused read had
// reached. Here Blob.prototype.stream is made to refuse as WebKit does (any
// Blob over window.__refuseOver bytes, after window.__refuseAfter of them),
// window.__p37WebKit pretends to be Safari, and __wkReadPart makes a slice
// 1,000 bytes:
// - a read refused at once is read in slices: every byte counted, and the
//   copy WebKit stores holds the same bytes;
// - a read refused part-way carries on from there, nothing twice;
// - a recording stored and read back through the store is whole;
// - a file that ends early with no error is still found short;
// - slices refused too: the error comes out, as before;
// - not WebKit: a refused read is an error, as before, and nothing is sliced.
// The real thing, in a Mac's own WebKit: tests/timing/wkbig/run.sh.
//   node bigread.js     (needs only the page server)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  for(const wk of [true, false]){
    const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
    await p.evaluateOnNewDocument((wk)=>{
      window.__noAutoConverter = true; window.__p37WebKit = wk; window.__wkReadPart = 1000;
      window.__refuseOver = Infinity; window.__refuseAfter = 0; window.__endAfter = 0; window.__streams = []; // (the sizes read as a stream, in turn)
      const real = Blob.prototype.stream;
      Blob.prototype.stream = function(){
        window.__streams.push(this.size);
        const refuse = this.size > window.__refuseOver, after = window.__refuseAfter, end = window.__endAfter;
        if(!refuse && !end) return real.call(this);
        const src = real.call(this.slice(0, refuse ? after : end)).getReader();
        return new ReadableStream({async pull(c){ const {done, value} = await src.read(); if(!done) return c.enqueue(value); if(refuse) c.error(new DOMException('The I/O read operation failed.', 'NotReadableError')); else c.close(); }});
      };
    }, wk);
    p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; }); p.on('dialog', d=> d.dismiss());
    await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(800);
    for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
    await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
    const tag = wk ? '(as WebKit) ' : '(not WebKit) ';
    const r = await p.evaluate(async()=>{
      const out = {}, bytes = new Uint8Array(10500); for(let i = 0; i < bytes.length; i++) bytes[i] = (i * 7 + (i >> 8)) & 255;
      const same = async (blob)=>{ window.__refuseOver = Infinity; const a = new Uint8Array(await blob.arrayBuffer()); return a.length === bytes.length && a.every((x, i)=> x === bytes[i]); };
      const tried = async (fn)=>{ window.__streams.length = 0; try{ return {got: await fn(), streams: window.__streams.slice()}; }catch(err){ return {error: err && err.name, streams: window.__streams.slice()}; } };
      const big = ()=> new Blob([bytes.slice(0, 4000), bytes.slice(4000)], {type: 'audio/mpeg'});
      // Refused at once
      window.__refuseOver = 3000; window.__refuseAfter = 0;
      out.count = await tried(()=> window.__bigread.readable(big()));
      window.__refuseOver = 3000; const own = await tried(()=> window.__bigread.own(big()));
      out.own = {error: own.error, size: own.got && own.got.size, type: own.got && own.got.type, same: own.got ? await same(own.got) : false, streams: own.streams};
      // Refused part-way
      window.__refuseOver = 3000; window.__refuseAfter = 2500;
      out.partCount = await tried(()=> window.__bigread.readable(big()));
      window.__refuseOver = 3000; const own2 = await tried(()=> window.__bigread.own(big()));
      out.partOwn = {error: own2.error, same: own2.got ? await same(own2.got) : false, streams: own2.streams};
      // Through the store: stored (WebKit copies it first) and read back
      window.__refuseOver = 3000; window.__refuseAfter = 0;
      const root = window.__dbg.getRoot(); root.tree = []; delete root.settings.starterPlaylistId;
      root.library = [{id: 't1', name: 'Long', duration: 60, filename: 'long.mp3', fileSize: bytes.length}]; await window.__dbg.saveState();
      const put = await tried(()=> window.__undo.put('audio', {id: 't1', blob: big()}));
      window.__refuseOver = 3000; const back = (await window.__undo.get('audio', 't1').catch(()=> null) || {}).blob;
      out.stored = {error: put.error, back: back ? await tried(()=> window.__bigread.readable(back)) : null, same: back ? await same(back) : false};
      // A file that ends early, with no error
      window.__refuseOver = Infinity; window.__endAfter = 4200;
      out.short = await tried(()=> window.__bigread.readable(big())); window.__endAfter = 0;
      // Slices refused too
      window.__refuseOver = 500; window.__refuseAfter = 0;
      out.none = await tried(()=> window.__bigread.readable(big()));
      window.__refuseOver = Infinity;
      return out;
    });
    console.log(tag + JSON.stringify(r));
    const whole = 10500, sliced = s=> s.length > 1 && s[0] === whole && s.slice(1).every(n=> n <= 1000);
    if(wk){
      ok(r.count.got === whole && sliced(r.count.streams) && r.count.streams.length === 12, tag + 'a read refused at once is read in slices of the size asked: every byte counted (' + r.count.streams.length + ' reads)');
      ok(!r.own.error && r.own.size === whole && r.own.same && r.own.type === 'audio/mpeg' && sliced(r.own.streams), tag + 'the copy WebKit stores holds the same bytes, and keeps its type');
      ok(r.partCount.got === whole && r.partCount.streams[1] === 1000 && r.partCount.streams.length === 9, tag + 'a read refused part-way carries on from the byte it had reached (' + r.partCount.streams.length + ' reads)');
      ok(!r.partOwn.error && r.partOwn.same, tag + 'and its copy holds each byte once, in order');
      ok(!r.stored.error && r.stored.back && r.stored.back.got === whole && r.stored.same, tag + 'a recording stored and read back is whole');
      ok(r.short.got === 4200 && r.short.streams.length === 1, tag + 'a file that ends early with no error is found short, and nothing is sliced');
      ok(r.none.error === 'NotReadableError', tag + 'slices refused too: the error comes out');
    } else {
      ok(r.count.error === 'NotReadableError' && r.count.streams.length === 1, tag + 'a refused read is an error, and nothing is sliced');
      ok(r.partCount.error === 'NotReadableError' && r.partCount.streams.length === 1, tag + 'refused part-way: the same');
      ok(r.short.got === 4200, tag + 'a file that ends early is found short');
    }
    await p.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
