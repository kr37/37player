// Watches count only time awake, and locks waited on are logged (2.9.022;
// the timing audit's fix 11, the first report's 2.11 and 2.12). The
// page's clock is moved on by a test switch to stand for a computer
// asleep (an hour between two checks). The save watch: a save pending
// across an hour asleep isn't "30 s" or "2 minutes" on waking, and is
// after 30 s awake. The converter: a question pending across an hour
// asleep isn't given up as stopped answering; after 2 minutes awake
// without a word it is. Locks: a wait past the limit (2 s here) writes its
// line, naming the lock and who holds it (this window, and what for, or
// another window), then a line when it comes; a short wait writes nothing.
//   node sleptwatch.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__lockSlowMs = 2000; const real = Date.now.bind(Date); window.__off = 0; Date.now = ()=> real() + window.__off; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(500);
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  const log = ()=> p.evaluate(()=> window.__slept.log().join('\n'));
  // The clock moved on: an hour asleep, or a few seconds awake (one check each 5 s).
  const asleep = ()=> p.evaluate(()=>{ window.__off += 3600e3; });
  const awake = (ms, check)=> p.evaluate((ms, check)=>{ let out; for(let t = 0; t < ms; t += 5000){ window.__off += 5000; out = window.__slept[check](); } return out; }, ms, check);

  // The save watch
  await p.evaluate(()=>{ window.__slept.fakeSave(); window.__slept.saveCheck(); });
  await asleep();
  await p.evaluate(()=> window.__slept.saveCheck());
  ok(!(await p.evaluate(()=> window.__slept.saveSlow())) && !/saving has taken/.test(await log()), 'a save pending across an hour asleep: not slow on waking');
  await awake(35000, 'saveCheck');
  ok((await p.evaluate(()=> window.__slept.saveSlow())) === 1 && /saving has taken 30 s so far/.test(await log()), 'after 30 s awake: "saving has taken 30 s"');
  ok(!/saving has taken 2 minutes/.test(await log()), 'not "2 minutes"');
  await p.evaluate(()=> window.__slept.endFakeSave());
  ok(/saving caught up/.test(await log()), 'and caught up when it ends');

  // The converter
  await p.evaluate(()=> window.__slept.fakeConvert());
  await asleep();
  let out = await p.evaluate(()=> window.__slept.convCheck());
  ok(out === null, 'a conversion pending across an hour asleep: not given up on waking (' + out + ')');
  out = await awake(100000, 'convCheck');
  ok(out === null, 'nor after 100 s awake (' + out + ')');
  out = await awake(25000, 'convCheck');
  ok(out === 'stalled', 'after 2 minutes awake without a word: given up as stopped answering (' + out + ')');

  // Locks
  await p.evaluate(()=>{ window.__slept.hold('37player-test-quick', 300, 'a short job'); });
  await p.evaluate(()=> window.__slept.wait('37player-test-quick', 'waiting a little'));
  ok(!/37player-test-quick/.test(await log()), 'a lock waited on briefly: nothing written');
  await p.evaluate(()=>{ window.__slept.hold('37player-test', 3500, 'a long job'); window.__w = window.__slept.wait('37player-test', 'the test'); });
  await sleep(2600);
  let l = await log();
  ok(/waiting 2 s so far for the lock “37player-test” \(held in this window for 2 s, a long job\), for the test/.test(l), 'a wait past the limit: its line, naming the lock and this window\'s job (' + (l.match(/waiting \d[^\n]*/) || [''])[0] + ')');
  ok(await p.evaluate(()=> window.__w) === 'got', 'and the wait ends when the lock comes');
  l = await log();
  ok(/the lock “37player-test” came after [34] s, for the test/.test(l), 'with a line saying when (' + (l.match(/the lock “37player-test” came[^\n]*/) || [''])[0] + ')');
  // Held by another window
  const q = await ctx.newPage();
  await q.goto('http://localhost:8861/37-player.html', {waitUntil: 'domcontentloaded'});
  await q.evaluate(()=>{ navigator.locks.request('37player-test-other', ()=> new Promise(r=> setTimeout(r, 3500))); });
  await sleep(200);
  await p.evaluate(()=>{ window.__w2 = window.__slept.wait('37player-test-other', 'the other'); });
  await sleep(2600);
  l = await log();
  ok(/waiting 2 s so far for the lock “37player-test-other” \(held by another window or tab\), for the other/.test(l), 'held by another window: says so');
  await sleep(1500);
  ok(await p.evaluate(()=> window.__w2) === 'got', 'and it comes');

  console.log(fails ? fails + ' FAILED' : 'ALL OK'); await b.close();
})().catch(e=>{ console.error(e); process.exit(1); });
