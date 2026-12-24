// Nearby, step 1, tried across real devices (desktop/PLAN-nearby.md): this
// Mac's Chrome and another browser hold a room on a sync.php started here,
// and recordings go from one to the other over the connection, each way.
//   node trial.js wk       the other is this Mac's own WebKit, in a plain window (../wkbig/window.swift)
//   node trial.js chrome   the other is a second Chrome on this Mac
//   node trial.js ipad     the other is any browser on the same Wi-Fi, opened by hand: it prints one short
//                          address to type there (devicectl can't make the iPad's Safari open one), and
//                          the page there takes and then gives by itself
//   node trial.js pixel    the other is Chrome on the Android phone on USB, opened by adb (ADB=<adb>; the
//                          phone unlocked and on the same Wi-Fi; its tab is closed again at the end)
// FILES="ten.mp3 long2h.mp3" (from tests/www) are the recordings; ONLY=1 or ONLY=2 runs one direction. Nothing is
// written in the repo; the page and sync.php are served to the local network
// from a folder of their own while it runs. On the tablet or the phone a tab
// is left open, saying it can be closed; what it stored is removed.
const puppeteer = require('puppeteer-core'), {execFileSync, spawn} = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const sleep = ms=> new Promise(r=> setTimeout(r, ms));
const OTHER = process.argv[2] || 'wk', HERE = __dirname, WWW = path.join(HERE, '..', '..', 'www');
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), 'p37nearby-')), PAGE_PORT = 8864, SYNC_PORT = 8874;
const lan = ()=>{ for(const l of Object.values(os.networkInterfaces())) for(const a of l) if(a.family === 'IPv4' && !a.internal) return a.address; return null; };
const HOST = OTHER === 'ipad' ? lan() : 'localhost', SYNC = 'http://' + (OTHER === 'ipad' ? HOST : '127.0.0.1') + ':' + SYNC_PORT + '/sync.php';
const FILES = (process.env.FILES || 'ten.mp3 long2h.mp3').split(/\s+/).filter(Boolean).map(n=> n + ':' + fs.statSync(path.join(WWW, n)).size);
const kids = [], ADB = process.env.ADB || 'adb';
const end = ()=>{ kids.forEach(k=>{ try{ k.kill(); }catch(err){} }); if(OTHER === 'pixel'){ for(const p of [PAGE_PORT, SYNC_PORT]) try{ execFileSync(ADB, ['reverse', '--remove', 'tcp:' + p]); }catch(err){} try{ execFileSync(ADB, ['forward', '--remove', 'tcp:9334']); }catch(err){} } fs.rmSync(WORK, {recursive: true, force: true}); for(const d of ['WebKit', 'Caches']) fs.rmSync(path.join(os.homedir(), 'Library', d, 'p37nearby'), {recursive: true, force: true}); };
const rows = ()=>{ try{ return fs.readFileSync(path.join(WORK, 'report.log'), 'utf8').trim().split('\n').filter(Boolean).map(l=> JSON.parse(l)); }catch(err){ return []; } };
const wait = async (test, secs)=>{ const until = Date.now() + secs * 1000; for(;;){ const r = rows().find(test); if(r || Date.now() > until) return r || null; await sleep(1000); } };
const open = (url, secs)=>{
  if(OTHER === 'wk'){ const k = spawn(path.join(WORK, 'p37nearby'), [url, String(secs)], {stdio: 'ignore'}); kids.push(k); return k; }
  if(OTHER === 'pixel') return execFileSync(ADB, ['shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', "'" + url + "'", 'com.android.chrome']);
};
(async()=>{
  execFileSync('python3', [path.join(HERE, 'build.py'), WORK]);
  for(const f of FILES) fs.symlinkSync(path.join(WWW, f.split(':')[0]), path.join(WORK, 'www', f.split(':')[0]));
  fs.mkdirSync(path.join(WORK, 'php')); fs.mkdirSync(path.join(WORK, 'syncdata')); fs.copyFileSync(path.join(HERE, '..', '..', '..', 'sync.php'), path.join(WORK, 'php', 'sync.php'));
  kids.push(spawn('php', ['-S', '0.0.0.0:' + SYNC_PORT, '-t', path.join(WORK, 'php')], {env: Object.assign({}, process.env, {SYNC37_DATA_DIR: path.join(WORK, 'syncdata')}), stdio: 'ignore'}));
  kids.push(spawn('node', [path.join(HERE, 'server.js'), WORK, String(PAGE_PORT)], {stdio: 'ignore'}));
  if(OTHER === 'wk') execFileSync('swiftc', ['-O', '-o', path.join(WORK, 'p37nearby'), path.join(HERE, '..', 'wkbig', 'window.swift')]);
  if(OTHER === 'pixel'){
    for(const p of [PAGE_PORT, SYNC_PORT]) execFileSync(ADB, ['reverse', 'tcp:' + p, 'tcp:' + p]);
    execFileSync(ADB, ['forward', 'tcp:9334', 'localabstract:chrome_devtools_remote']);
    const wake = setInterval(()=>{ try{ execFileSync(ADB, ['shell', 'input', 'keyevent', 'KEYCODE_WAKEUP']); }catch(err){} }, 15000); wake.unref(); // (a phone asleep runs nothing)
  }
  await sleep(1000);
  const b = await puppeteer.launch({executablePath: process.env.CHROME, args: ['--no-sandbox'], protocolTimeout: 900000});
  const here = async (hash)=>{ const p = await (await b.createBrowserContext()).newPage(); p.on('pageerror', e=> console.log('PAGE ERROR here:', e.message)); await p.goto('http://localhost:' + PAGE_PORT + '/37-player.html#' + hash); return p; };
  const there = (hash, secs, n)=> OTHER === 'chrome' ? here(hash) : open('http://' + HOST + ':' + PAGE_PORT + '/37-player.html?d=' + n + '#' + hash, secs);
  const SECS = +process.env.SECS || 240, BY_HAND = OTHER === 'ipad', WAIT = +process.env.WAIT || 1500;
  const plans = [1, 2].map(n=>{ const own = crypto.randomBytes(18).toString('hex'); return {n, run: 'd' + n + '-' + Date.now().toString(36), own, room: crypto.createHash('sha256').update('room|' + own).digest('hex').slice(0, 32)}; });
  const filesArg = '&sync=' + encodeURIComponent(SYNC) + '&files=' + encodeURIComponent(FILES.join(','));
  for(const {n, run, own, room} of plans.filter(x=> BY_HAND || (process.env.ONLY || '12').includes(String(x.n)))){
    const common = '&run=' + run + filesArg;
    const give = 'nearby=give&own=' + own + '&for=' + (n === 1 ? 3600 : SECS) + common, take = 'nearby=take&room=' + room + common;
    console.log('\n#### ' + (n === 1 ? 'This Mac\'s Chrome gives, the other takes' : 'The other gives, this Mac\'s Chrome takes'));
    // Opened by hand: one short address, typed once, and the page there takes and then gives by itself.
    const byHand = ()=>{ if(n !== 1) return; fs.writeFileSync(path.join(WORK, 't.url'), 'http://' + HOST + ':' + PAGE_PORT + '/37-player.html#nearby=both&room=' + room + '&run=' + run + '&own=' + plans[1].own + '&run2=' + plans[1].run + '&for=1800' + filesArg); console.log('OPEN ON THE OTHER DEVICE: http://' + HOST + ':' + PAGE_PORT + '/t   (waiting up to ' + Math.round(WAIT / 60) + ' minutes for it)'); };
    const G = n === 1 ? await here(give) : (BY_HAND ? null : await there(give, SECS + 120, n));
    const giving = await wait(r=> r.run === run && r.who === 'give' && (r.giving != null || r.threw), BY_HAND ? 600 : 180);
    const asked = ()=>{ try{ return fs.readFileSync(path.join(WORK, 'asked.log'), 'utf8').split('\n').filter(l=> /^another device .*37-player\.html/.test(l)).length; }catch(err){ return 0; } };
    if(!giving || !giving.giving){ console.log('the giver never held its room: ' + JSON.stringify(giving || rows().filter(r=> r.run === run)) + (OTHER === 'ipad' ? '; requests for the page from another device so far: ' + asked() : '')); continue; }
    const T = n === 1 ? (BY_HAND ? byHand() : await there(take, SECS + 120, n)) : await here(take);
    if(BY_HAND && n === 1 && !(await wait(r=> r.run === run && r.who === 'take' && r.engine, WAIT))){ console.log('nobody opened the address in ' + Math.round(WAIT / 60) + ' minutes'); break; }
    const done = await wait(r=> r.run === run && r.who === 'take' && r.done, SECS);
    fs.writeFileSync(path.join(WORK, 'www', 'stop-' + run), 'stop');
    if(n === 1) await G.evaluate(()=>{ window.__nearbyStop = true; }); else if(OTHER === 'chrome') await G.evaluate(()=>{ window.__nearbyStop = true; });
    await wait(r=> r.run === run && r.who === 'give' && r.done, n === 1 || OTHER === 'chrome' ? 20 : (OTHER === 'wk' ? 5 : SECS));
    const mine = rows().filter(r=> r.run === run), has = {};
    for(const r of mine){
      if(r.engine) console.log((r.who === 'give' ? 'gives: ' : 'takes: ') + r.engine.replace(/^Mozilla\/5.0 /, '').slice(0, 110) + '; page ' + r.page + ', storage ' + r.store + (r.webkit ? ', WebKit' : '') + (r.secure ? '' : ', not a secure context') + (r.hidden ? ', HIDDEN' : ''));
      if(r.has) has[r.has] = r;
      if(r.connected != null) console.log('  ' + (r.connected ? 'connected in ' + r.secs.toFixed(1) + ' s (the giver looks every 2 s here)' : 'NOT CONNECTED after ' + r.secs.toFixed(1) + ' s: ' + r.threw));
      if(r.took) console.log('  ' + r.took + ': ' + (r.size === (has[r.took] || {}).size && r.sum === has[r.took].sum ? 'arrived whole, the same bytes (' + (r.size / 1048576).toFixed(1) + ' MB)' : 'NOT THE SAME (' + r.size + ' bytes, sum ' + r.sum + '; the giver has ' + JSON.stringify(has[r.took]) + ')') + ' in ' + r.secs.toFixed(1) + ' s' + (r.rate ? ', ' + r.rate : '') + (r.left ? '; ' + r.left + ' still waiting' : '') + (r.threw ? '; ' + r.threw : '') + (r.hidden ? ' (page hidden)' : ''));
      if(r.threw && !r.took) console.log('  ' + r.who + ' threw: ' + r.threw);
      if(r.said && r.done && process.env.ALL) for(const l of r.said) console.log('    ' + r.who + ' said (all): ' + l);
      else if(r.said && (r.done || r.who === 'take')) for(const l of r.said) if(/connected to|the path|didn't|not |no connection|refused|closed|isn't|answering|couldn't/.test(l)) console.log('    ' + r.who + ' said: ' + l);
      if(r.log) for(const l of r.log) console.log('    take logged: ' + l);
      if(r.serving) console.log('    the giver, ' + (r.forMs / 1000).toFixed(0) + ' s into bytes ' + r.serving.join(' to ') + ': read to ' + r.readTo + ', ' + r.buffered + ' bytes waiting to go, the channel ' + r.channel + (r.hidden ? ', page hidden' : ''));
      if(r.requests) console.log('    the giver answered: ' + r.requests.map(q=> q[0] + ' to ' + q[1] + ' in ' + (typeof q[2] === 'number' ? (q[2] / 1000).toFixed(1) + ' s' : q[2])).join('; '));
    }
    if(!done) console.log('  (the taker had not finished after ' + SECS + ' s; the last it said: ' + JSON.stringify(mine.filter(r=> r.who === 'take').pop() || null).slice(0, 300) + (OTHER === 'ipad' ? '; requests for the page from another device so far: ' + asked() : '') + ')');
    // The phone's tab is closed again (its storage was removed by the page itself).
    if(OTHER === 'pixel') try{ for(const t of (await (await fetch('http://127.0.0.1:9334/json/list')).json()).filter(x=> x.url.includes(':' + PAGE_PORT + '/37-player.html'))) await fetch('http://127.0.0.1:9334/json/close/' + t.id); }catch(err){ console.log('  (the phone\'s tab was not closed: ' + err.message + ')'); }
    if(OTHER === 'wk'){ kids.filter(k=> k.spawnfile && /p37nearby$/.test(k.spawnfile)).forEach(k=> k.kill()); await sleep(500); }
  }
  await b.close(); end(); process.exit(0);
})().catch(e=>{ console.log('stopped: ' + (e && e.stack || e)); end(); process.exit(1); });
