// Housekeeping: one call on one timer, and its table of ten lines (2.9.051;
// the sixth, an offering's recordings still to come, since 2.11.038; the
// seventh, offerings that ran out, closed, since 2.12.006: keeping its own
// time, and on a library where no offering can be made only noting that it
// looked;
// the timing audit's fix 13, home 2: desktop/AUDIT-timing.md, "Fix 13: what
// moves into each home").
// - started once the library is read: every 5 minutes, five lines with their
//   names, how often (hourly, 6 hours, half-hourly, 10 minutes, hourly), the
//   first two heavy;
// - a line runs when it's due and not before, and isn't run again until
//   it's due again;
// - a heavy line waits while this window plays and while something is
//   pressed, and runs at the next turn after; a light line due at the same
//   turn runs meanwhile (another window playing counted too until 2.11.018:
//   one window at a time);
// - "still running" goes into the background log (on every device, joined
//   or not, since 2.9.052; bglog.js has the device with no shared library);
// - a line's error is logged with its name and the rest go on; one that runs
//   past its wait is logged as still going, the next runs meanwhile, it
//   isn't started again while it runs, and its end is logged;
// - the logs sent to the shared library: not at the end of a sync round any
//   more; when they last went survives a reload, so the next turn after it
//   doesn't send them again; once due (and 2 minutes after opening), a
//   turn sends them.
//   node housekeeping.js CODE        (servers from serve.sh; about 3 minutes)
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php', APP = 'http://localhost:8861/37-player.html';
const TONE = 'data:audio/mpeg;base64,' + fs.readFileSync(path.join(__dirname, 'fixtures', 'tone.mp3')).toString('base64');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
const RANOUT = "offerings that ran out, closed", UNDO = "Undo's old steps and kept files", TIDY = "the library's files tidied", LOGS = "the logs sent to the shared library", STILL = "\"still running\" in the background log", LABEL = "the backup button's label";
const MIN = 60000, HOUR = 60 * MIN;
const table = p=> p.evaluate(()=> window.__housekeeping.table());
const ranSince = async (p, n)=> (await p.evaluate(()=> window.__housekeeping.ran())).slice(n);
const ranCount = p=> p.evaluate(()=> window.__housekeeping.ran().length);
const turn = p=> p.evaluate(()=> window.__housekeeping.turn());
const allJustRan = p=> p.evaluate((names)=>{ const now = Date.now(); names.forEach(n=> window.__housekeeping.setLast(n, now)); }, [UNDO, TIDY, STILL, LABEL]);
const due = (p, name)=> p.evaluate((name)=>{ const l = window.__housekeeping.table().find(x=> x.name === name); window.__housekeeping.setLast(name, Date.now() - l.every - 1000); }, name);
const plog = (p, re)=> p.evaluate((src)=> window.__bglog().filter(l=> new RegExp(src).test(l)), re.source);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  try{
    const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
    p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
    p.on('dialog', d=> d.dismiss());
    let logPuts = 0; p.on('request', r=>{ if(/[?&]op=log(&|$)/.test(r.url()) && r.method() === 'PUT') logPuts++; });
    await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800);
    for(const x of ['^English$', '^No, just start$']){ await clickText(p, '.modal button', x); await sleep(300); }
    await p.evaluate((u, c)=> window.__dbg3.join(u, c, 'Gompa iPad', {}), URL_SYNC, CODE); await sleep(500);
    await p.evaluate(()=> window.__dbg3.sync()); await sleep(1500);
    ok(await p.evaluate(()=> !!window.__dbg.getRoot().settings.sharedLibrary), 'joined');
    // Opened joined, as a device is after its first day (the hook's join doesn't start the sync chain).
    await p.reload({waitUntil: 'networkidle0'}); await sleep(5000);

    // 1. The table.
    ok(await p.evaluate(()=> window.__housekeeping.started() && window.__housekeeping.every() === 300000), 'started, on one timer every 5 minutes');
    const t = await table(p);
    ok(JSON.stringify(t.map(l=> [l.name, l.every, l.heavy])) === JSON.stringify([["the rooms this device gives in, looked at", 5 * MIN, false], [UNDO, HOUR, true], [TIDY, 6 * HOUR, true], [LOGS, 30 * MIN, false], [STILL, 10 * MIN, false], [LABEL, HOUR, false], ["an offering's recordings still to come", 5 * MIN, false], [RANOUT, 6 * HOUR, true], ["a followed offering's new edition looked for", 6 * HOUR, true], ["the other libraries peeked at", 5 * MIN, true]]), 'ten lines: names, how often, which are heavy (' + JSON.stringify(t.map(l=> [l.name, l.every / MIN, l.heavy])) + ')');
    ok(t.filter(l=> l.name !== LOGS && l.name !== RANOUT).every(l=> Date.now() - l.last < 2 * MIN), 'each line\'s time begins when housekeeping did');
    // Offerings that ran out keep their own time; never looked here, its first turn looks. Not a Drive library: it notes that it looked, nothing more.
    const roKey = await p.evaluate(()=> window.__offer.ranOutKey());
    ok(await p.evaluate((k)=> !localStorage.getItem(k), roKey), 'offerings that ran out: never looked on this device');
    let n0 = await ranCount(p); await turn(p);
    const r0 = (await ranSince(p, n0)).filter(x=> x[0] === RANOUT);
    const lookedAt = await p.evaluate((k)=> +localStorage.getItem(k), roKey);
    ok(r0.length === 1 && r0[0][2] === 'done' && Date.now() - lookedAt < 60000, 'its first turn looks, and notes when, though no offering can be made here (' + JSON.stringify(r0) + ')');
    n0 = await ranCount(p); await turn(p);
    ok(!(await ranSince(p, n0)).some(x=> x[0] === RANOUT), 'and the next turn doesn\'t look again');

    // 2. Not before it's due; when it's due, once.
    await p.evaluate(()=> window.__logs.send(true)); // the logs just went
    await allJustRan(p);
    let n = await ranCount(p);
    await turn(p);
    ok((await ranSince(p, n)).length === 0, 'a turn with nothing due runs nothing');
    await p.evaluate((name, every)=> window.__housekeeping.setLast(name, Date.now() - every + 60000), STILL, 10 * MIN);
    n = await ranCount(p); await turn(p);
    ok((await ranSince(p, n)).length === 0, 'a line due in a minute doesn\'t run yet');
    const stillBefore = (await p.evaluate(()=> window.__sharedLog())).filter(l=> /still running/.test(l)).length;
    await due(p, STILL);
    n = await ranCount(p); await turn(p);
    let r = await ranSince(p, n);
    ok(r.length === 1 && r[0][0] === STILL && r[0][2] === 'done', 'a line that\'s due runs, alone (' + JSON.stringify(r.map(x=> x[0])) + ')');
    ok((await p.evaluate(()=> window.__sharedLog())).filter(l=> /still running/.test(l)).length === stillBefore + (r.length && !(await p.evaluate(()=> window.__early.counting())) ? 1 : 0), '"still running" in the background log, unless quiet rounds are being counted');
    ok(Date.now() - (await table(p)).find(l=> l.name === STILL).last < 5000, 'its time is now');
    // While quiet rounds are counted on one line, that line says it; once the count is over, a line of its own.
    await p.evaluate(()=> window.__early.round()); await sleep(1000);
    const logCount = ()=> p.evaluate(()=> window.__sharedLog().filter(l=> /still running/.test(l)).length);
    let c0 = await logCount();
    const counting = await p.evaluate(()=> window.__early.counting());
    await due(p, STILL); await turn(p);
    ok(counting && (await logCount()) === c0, 'after a round with nothing new: not written, the counted line says it');
    await p.evaluate(()=> window.__early.quietAgo(11 * 60000));
    await due(p, STILL); await turn(p);
    ok((await logCount()) === c0 + 1, 'the count over: written');
    n = await ranCount(p); await turn(p);
    ok((await ranSince(p, n)).length === 0, 'and the next turn doesn\'t run it again');
    await due(p, UNDO); await due(p, TIDY); await due(p, LABEL);
    n = await ranCount(p); await turn(p);
    r = await ranSince(p, n);
    ok(JSON.stringify(r.map(x=> x[0])) === JSON.stringify([UNDO, TIDY, LABEL]) && r.every(x=> x[2] === 'done'), 'three due, nothing playing: each runs, one after another, in the table\'s order (' + JSON.stringify(r.map(x=> x[0] + ':' + x[2])) + ')');

    // 3. A heavy line waits while something plays or is pressed.
    const heldTurn = async (why)=>{
      await due(p, UNDO); await due(p, LABEL);
      const n = await ranCount(p); await turn(p);
      const r = await ranSince(p, n);
      ok(r.length === 1 && r[0][0] === LABEL, why + ': Undo\'s line waits, the light line runs (' + JSON.stringify(r.map(x=> x[0])) + ')');
      ok(Date.now() - (await table(p)).find(l=> l.name === UNDO).last > HOUR, why + ': Undo\'s line still due');
    };
    const afterTurn = async (why)=>{
      const n = await ranCount(p); await turn(p);
      const r = await ranSince(p, n);
      ok(r.length === 1 && r[0][0] === UNDO, why + ': the next turn runs it (' + JSON.stringify(r.map(x=> x[0])) + ')');
    };
    // This window plays.
    await p.evaluate(async (src)=>{ const a = document.getElementById('audioEl'); a.src = src; a.loop = true; a.volume = 0.01; await a.play(); }, TONE);
    await sleep(300);
    ok(await p.evaluate(()=> !document.getElementById('audioEl').paused), 'this window playing');
    await heldTurn('this window playing');
    await p.evaluate(()=> document.getElementById('audioEl').pause()); await sleep(200);
    await afterTurn('stopped');
    // A press held down.
    await p.mouse.move(650, 860); await p.mouse.down();
    await heldTurn('a press held');
    await p.mouse.up(); await sleep(600);
    await afterTurn('let go');

    // 4. An error, by name; a line past its wait.
    await p.evaluate((name)=> window.__housekeeping.setRun(name, ()=>{ throw new Error('a test failure'); }), LABEL);
    await due(p, LABEL); await due(p, STILL);
    n = await ranCount(p); await turn(p);
    r = await ranSince(p, n);
    ok(JSON.stringify(r.map(x=> x[0] + ':' + x[2])) === JSON.stringify([STILL + ':done', LABEL + ':failed']), 'a line that fails is marked so, and the others run (' + JSON.stringify(r.map(x=> x[0] + ':' + x[2])) + ')');
    ok((await plog(p, /housekeeping: the backup button's label failed: .*a test failure/)).length === 1, 'its error is in the playback log with its name');
    await p.evaluate((name)=>{ window.__housekeepingWaitMs = 1000; window.__housekeeping.setRun(name, ()=> new Promise(r=> setTimeout(r, 3000))); }, UNDO);
    await due(p, UNDO); await due(p, STILL);
    n = await ranCount(p); await turn(p);
    r = await ranSince(p, n);
    ok(JSON.stringify(r.map(x=> x[0] + ':' + x[2])) === JSON.stringify([UNDO + ':long', STILL + ':done']), 'a line past its wait: the turn goes on after it (' + JSON.stringify(r.map(x=> x[0] + ':' + x[2])) + ')');
    ok((await plog(p, /housekeeping: Undo's old steps and kept files still going after 1 s; the rest go on/)).length === 1, 'logged as still going');
    await due(p, UNDO);
    n = await ranCount(p); await turn(p);
    ok(!(await ranSince(p, n)).some(x=> x[0] === UNDO), 'not started again while it runs');
    await sleep(3000);
    ok((await plog(p, /housekeeping: Undo's old steps and kept files done, after 3 s/)).length === 1, 'its end logged');
    await p.evaluate(()=>{ delete window.__housekeepingWaitMs; });

    // 5. The logs: not after a round; the time they went survives a reload.
    const sentAt = (await table(p)).find(l=> l.name === LOGS).last;
    ok(sentAt > 0 && Date.now() - sentAt < 5 * MIN, 'the logs line\'s time is when they last went');
    await p.reload({waitUntil: 'networkidle0'}); await sleep(1500);
    const loadedAt = Date.now();
    ok((await table(p)).find(l=> l.name === LOGS).last === sentAt, 'after a reload, the logs line keeps that time (' + sentAt + ')');
    let puts = logPuts;
    n = await ranCount(p); await turn(p);
    ok(!(await ranSince(p, n)).some(x=> x[0] === LOGS) && logPuts === puts, 'so a turn after the reload doesn\'t send them again');
    // Due: half an hour ago, by the stored time.
    await p.evaluate(()=>{ const k = Object.keys(localStorage).find(k=> /logsSentAt/.test(k)); localStorage.setItem(k, String(Date.now() - 31 * 60000)); });
    await p.evaluate(()=> window.__dbg3.sync()); await sleep(3000);
    ok(logPuts === puts, 'a sync round no longer sends them');
    const wait = 125000 - (Date.now() - loadedAt);
    if(wait > 0) await sleep(wait); // not in the first two minutes after opening (sharedSendLogs)
    n = await ranCount(p); await turn(p); await sleep(1500);
    r = await ranSince(p, n);
    ok(r.some(x=> x[0] === LOGS) && logPuts >= puts + 1, 'due, a turn sends them (' + (logPuts - puts) + ' requests)');
    ok(Date.now() - (await table(p)).find(l=> l.name === LOGS).last < 10000, 'and the time is now');
  } finally { await b.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
