// The notice board, "when it's free" (2.9.055; the timing audit's fix 13,
// home 3: desktop/AUDIT-timing.md, "Fix 13: what moves into each home";
// kr37, 12 Dec 2026: no waiting and checking: a first part ends by telling
// the board which second part to call when a thing happens).
// - with nobody waiting: nothing on the list, no timer of the board's, and a
//   report does nothing;
// - a dialog closing calls whoever waits for it, and not who waits for
//   something else; already true when asked: called at once; taken off the
//   list: not called;
// - two facts: called only once both are true;
// - a sync round ending calls its waiters (a real round, and Review changes'
//   kind of wait with a limit: false when the limit comes first);
// - playing: this window starting calls who waits for "playing" at once;
//   stopping calls who waits for nothing playing 2 s later, not before; the
//   gap between two tracks (under 2 s) calls nobody; the wait between two
//   items off screen counts as playing; another window's playing and
//   stopping the same; a silence counts;
// - the 4 s clock runs only while this window plays;
// - the safety net: a fact that turned true with no report is found within
//   30 s, its waiter called, and the background log says which; the net
//   stops when the list is empty again;
// - a second part that throws is logged and the others still run.
//   node board.js CODE        (servers from serve.sh; about 2 minutes)
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const CODE = process.argv[2], URL_SYNC = 'http://127.0.0.1:8870/sync.php', APP = 'http://localhost:8861/37-player.html';
const TONE = 'data:audio/mpeg;base64,' + fs.readFileSync(path.join(__dirname, 'fixtures', 'tone.mp3')).toString('base64');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  try{
    const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
    p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
    p.on('dialog', d=> d.dismiss());
    await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(800);
    for(const x of ['^English$', '^No, just start$']){ await clickText(p, '.modal button', x); await sleep(300); }
    await p.evaluate((u, c)=> window.__dbg3.join(u, c, 'Gompa iPad', {}), URL_SYNC, CODE); await sleep(500);
    await p.evaluate(()=> window.__dbg3.sync()); await sleep(1500);
    ok(await p.evaluate(()=> !!window.__dbg.getRoot().settings.sharedLibrary), 'joined');
    const B = (fn, ...a)=> p.evaluate(fn, ...a);
    const when = (facts, what)=> B((f, w)=> window.__board.when(f, w), facts, what);
    const rec = i=> B(i=> window.__board.rec(i), i);
    const list = ()=> B(()=> window.__board.list());
    const timers = ()=> B(()=> window.__board.timers());
    const bglog = re=> B(src=> window.__bglog().filter(l=> new RegExp(src).test(l)), re.source);
    const quiet = async ()=>{ for(let i = 0; i < 60; i++){ if(!(await list()).length && !(await B(()=> document.getElementById('modalBackdrop').classList.contains('show')))) return true; await sleep(500); } return false; };

    // 1. Nobody waiting.
    ok(await quiet(), 'nothing on the list once the start has settled (' + JSON.stringify(await list()) + ')');
    let t = await timers();
    ok(!t.net && !t.stop && !t.clock, 'nobody waiting, nothing playing: no safety net, no 2 s timeout, no 4 s clock (' + JSON.stringify(t) + ')');
    ok(JSON.stringify(await B(()=> window.__board.names())) === JSON.stringify(['noDialog', 'noRound', 'noReview', 'noChoose', 'playing', 'nothingPlaying', 'freeOfPlaying', 'noHolds', 'sendingsTurn', 'safeToClose', 'noOperation', 'converterFree', 'online']), 'the board\'s facts, as listed in its comment');
    await B(()=>{ window.__board.say('noDialog'); window.__board.say('nothingPlaying'); window.__board.say('noRound'); }); await sleep(100);
    t = await timers();
    ok(!(await list()).length && !t.net && !t.stop, 'reports with nobody waiting start nothing');

    // 2. A dialog closing.
    let i = await when('noDialog', 'already true');
    ok((await rec(i)).called === 1 && !(await list()).length, 'already true when asked: called at once, never on the list');
    await B(()=> window.__board.open());
    const d1 = await when('noDialog', 'a dialog waiter'), d2 = await when('noDialog', 'another dialog waiter'), dOff = await when('noDialog', 'taken off again');
    const r1 = await when('noRound', 'no round is running');
    await B(i=> window.__board.off(i), dOff);
    t = await timers();
    ok((await list()).length === 2 && t.net, 'a dialog open: two wait, and the safety net is set (' + JSON.stringify(await list()) + ')');
    await sleep(700);
    ok((await rec(d1)).called === 0 && (await rec(d2)).called === 0, 'nothing is called while the dialog is open');
    const tClose = Date.now();
    await B(()=> window.__board.close()); await sleep(60);
    const a1 = await rec(d1), a2 = await rec(d2);
    ok(a1.called === 1 && a2.called === 1, 'the dialog closing calls both');
    ok(a1.at - tClose < 400, 'at once, not at a next look (' + (a1.at - tClose) + ' ms after the test asked for the close)');
    ok((await rec(dOff)).called === 0, 'one taken off the list isn\'t called');
    t = await timers();
    ok(!(await list()).length && !t.net, 'the list is empty and the safety net is off again');
    // A close that opens the next dialog of a flow in the same breath: nobody is called between the two.
    await B(()=> window.__board.open());
    const flow = await when('noDialog', 'a flow');
    await B(()=>{ window.__board.close(); window.__board.open('<h3>The next step</h3>'); }); await sleep(200);
    ok((await rec(flow)).called === 0 && (await list()).length === 1, 'a flow\'s next dialog opened in the same breath: still waiting');
    await B(()=> window.__board.close()); await sleep(60);
    ok((await rec(flow)).called === 1, 'and called when that one closes');

    // 3. Two facts.
    await B(()=>{ window.__board.open(); window.__board.round(true); });
    const both = await when(['noDialog', 'noRound'], 'two facts'), justRound = await when('noRound', 'a round waiter');
    await B(()=> window.__board.close()); await sleep(60);
    ok((await rec(both)).called === 0 && (await rec(justRound)).called === 0, 'the dialog closed, a round still running: neither the two-fact waiter nor the round\'s is called');
    await B(()=>{ window.__board.round(false); window.__board.say('noRound'); }); await sleep(60);
    ok((await rec(both)).called === 1 && (await rec(justRound)).called === 1, 'the round over as well: both called');

    // 4. A real sync round ending; and a wait with a limit.
    const realRound = await B(async ()=>{ const pr = window.__early.full(); const i = window.__board.when('noRound', 'a real round'); const during = window.__board.rec(i).called; await pr; await new Promise(r=> setTimeout(r, 50)); return {during, after: window.__board.rec(i).called}; });
    ok(realRound.during === 0 && realRound.after === 1, 'a real sync round: its waiter is called when it ends (' + JSON.stringify(realRound) + ')');
    await B(()=> window.__board.round(true));
    const lim = await B(()=> window.__board.until('noRound', 'a wait with a limit', 1200)), unl = await B(()=> window.__board.until('noRound', 'a wait that gets its answer', 30000));
    await sleep(1500);
    let rl = await rec(lim);
    ok(rl.called === 1 && rl.answer === false, 'a wait with a limit: answered false when the limit comes first');
    ok((await list()).length === 1, 'and it is off the list');
    await B(()=>{ window.__board.round(false); window.__board.say('noRound'); }); await sleep(60);
    rl = await rec(unl);
    ok(rl.called === 1 && rl.answer === true, 'one whose round ends first: answered true');

    // 5. Playing.
    const play = ()=> B(async (src)=>{ const a = document.getElementById('audioEl'); if(!a.src || a.src !== src){ a.src = src; a.loop = true; a.volume = 0.01; } await a.play(); }, TONE);
    const pause = ()=> B(()=> document.getElementById('audioEl').pause());
    const startW = await when('playing', 'wants to know when playing starts');
    ok((await rec(startW)).called === 0, 'nothing playing: the waiter for "playing" waits');
    const tPlay = Date.now();
    await play(); await sleep(150);
    ok((await rec(startW)).called === 1 && (await rec(startW)).at - tPlay < 600, 'this window starts: called at once');
    t = await timers();
    ok(t.clock, 'the 4 s clock runs while this window plays');
    ok(await B(()=> window.__board.lately() && !window.__board.fact('nothingPlaying')), 'playing: "nothing playing" is false');
    const stopW = await when('nothingPlaying', 'waits for playing to stop');
    // The gap between two tracks: stopped for 0.8 s, then playing again.
    await pause(); await sleep(800);
    ok((await rec(stopW)).called === 0, '0.8 s after a stop: not called yet');
    t = await timers();
    ok(t.stop && !t.clock, 'the 2 s timeout is set, and the 4 s clock has stopped');
    await play(); await sleep(2600);
    ok((await rec(stopW)).called === 0, 'playing again within 2 s (the gap between two tracks): nobody was called');
    const tStop = Date.now();
    await pause(); await sleep(1500);
    ok((await rec(stopW)).called === 0, '1.5 s after the real stop: not yet');
    await sleep(900);
    const sw = await rec(stopW);
    ok(sw.called === 1 && sw.at - tStop >= 1950 && sw.at - tStop < 2700, 'called 2 s after playing stopped (' + (sw.at - tStop) + ' ms)');
    t = await timers();
    ok(!t.stop && !t.net && !t.clock && !(await list()).length, 'and then nothing runs: no timeout, no net, no clock, an empty list');
    // Stopped with nobody waiting: no 2 s timeout; someone who asks within the 2 s is called when they have passed.
    await play(); await sleep(200); await pause(); await sleep(300);
    t = await timers();
    ok(!t.stop, 'a stop with nobody waiting sets no timeout');
    const late = await when('nothingPlaying', 'asked within the 2 s'); const tAsk = Date.now();
    ok((await rec(late)).called === 0 && (await timers()).stop, 'asked 0.3 s after the stop: waits, and the timeout is set now');
    await sleep(2100);
    ok((await rec(late)).called === 1, 'called once the 2 s have passed (' + ((await rec(late)).at - tAsk) + ' ms after asking)');
    // Between two items off screen (the bridge) counts as playing.
    await play(); await sleep(200);
    const br = await when('nothingPlaying', 'waits through a slow next track');
    await B(()=> window.__board.bridge(true)); await pause(); await sleep(2800);
    ok((await rec(br)).called === 0, 'the track ended, the next not started for 2.8 s, "between items": not a stop');
    await B(()=> window.__board.bridge(false)); await sleep(2400);
    ok((await rec(br)).called === 1, 'the wait between items over with nothing playing: called 2 s later');
    // Another window.
    const ow = await when('playing', 'another window starting');
    await B(()=>{ window.__otherWin = new BroadcastChannel('37player-playing'); window.__otherWin.postMessage({id: 'another-window', playing: true}); }); await sleep(300);
    ok((await rec(ow)).called === 1, 'another window starts playing: called');
    const os = await when('nothingPlaying', 'another window stopping');
    await sleep(500);
    ok((await rec(os)).called === 0, 'while the other window plays: waits');
    const tOther = Date.now();
    await B(()=> window.__otherWin.postMessage({id: 'another-window', playing: false})); await sleep(1000);
    ok((await rec(os)).called === 0, '1 s after it stopped: not yet');
    await sleep(1400);
    ok((await rec(os)).called === 1 && (await rec(os)).at - tOther >= 1950, 'called 2 s after the other window stopped (' + ((await rec(os)).at - tOther) + ' ms)');
    // A silence counts, and is said where it starts and ends (no clock finds it).
    const sil = await when('playing', 'a silence starting');
    await B(()=>{ window.__board.silence(true); window.__board.sayPlaying(); }); await sleep(100);
    ok((await rec(sil)).called === 1, 'a silence under way counts as playing');
    await B(()=>{ window.__board.silence(false); window.__board.sayPlaying(); }); await sleep(2300);

    // 6. The safety net.
    const before = (await bglog(/the notice board wasn't told/)).length;
    await B(()=> window.__board.round(true));
    const missed = await when('noRound', 'the test\'s waiter'), tMiss = Date.now();
    await B(()=> window.__board.round(false)); // ended, and nobody says so
    await sleep(3000);
    ok((await rec(missed)).called === 0 && (await timers()).net, 'a fact that turned true with no report: not called yet, the net is set');
    for(let k = 0; k < 70 && !(await rec(missed)).called; k++) await sleep(500);
    const mr = await rec(missed);
    ok(mr.called === 1 && mr.at - tMiss <= 31000, 'the safety net finds it within 30 s and calls it (' + Math.round((mr.at - tMiss) / 1000) + ' s)');
    const lines = await bglog(/the notice board wasn't told/);
    ok(lines.length === before + 1 && /wasn't told: noRound \(the test's waiter waited for it\)/.test(lines[lines.length - 1]), 'and the background log says which report was missing (' + (lines[lines.length - 1] || '').slice(0, 140) + ')');
    await sleep(300);
    t = await timers();
    ok(!t.net && !(await list()).length, 'the net stops once the list is empty');
    // A missed "stopped playing": found, said and logged.
    await play(); await sleep(300);
    const ms = await when('nothingPlaying', 'a stop nobody reported');
    await B(()=>{ window.__board.hush(true); document.getElementById('audioEl').pause(); }); await sleep(600);
    ok(await B(()=> window.__board.said()) === true, '(a pause whose report is held back: the board still thinks this window plays)');
    for(let k = 0; k < 80 && !(await rec(ms)).called; k++) await sleep(500);
    ok((await rec(ms)).called === 1, 'the 4 s clock (or the net) finds the stop, and the waiter is called 2 s later');
    ok((await bglog(/wasn't told: playing stopped \((its own clock|the safety net) found it\)/)).length === 1, 'and the log says playing stopped without a report');
    await B(()=> window.__board.hush(false));

    // 7. A second part that throws.
    await B(()=> window.__board.open());
    const good = await when('noDialog', 'the good one');
    await B(()=> window.__board.whenThrow('noDialog', 'the one that throws'));
    const good2 = await when('noDialog', 'another good one');
    await B(()=> window.__board.close()); await sleep(100);
    ok((await rec(good)).called === 1 && (await rec(good2)).called === 1, 'one second part throws: the others are still called');
    ok((await bglog(/the notice board: the one that throws failed \(a test's error\)/)).length === 1, 'and the background log names it');
    ok(!(await list()).length && !(await timers()).net, 'at the end: an empty list, no net');
  } finally { await b.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
