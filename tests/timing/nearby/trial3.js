// Nearby, step 3, tried across real devices (desktop/PLAN-nearby.md): an
// offering given from one device and followed on others, through the page's
// own giving and following (probe3.js says what each page is told to do).
//   node trial3.js [pixel] [ipad]
// Always two Chromes on this Mac; with `pixel`, Chrome on the Android phone
// on USB (ADB=<adb>; unlocked, on the same Wi-Fi), opened by adb; with
// `ipad`, any browser on the same Wi-Fi opened by hand: it prints one short
// address to type there, once, and waits for it (WAIT seconds), and as
// long for a phone not yet on USB.
// A round: the giver imports the recordings (FILES, from tests/www), puts
// the first in a playlist and offers it from this device; each follower
// presses "Follow it" and is watched until edition 1 is whole. The giver
// leaves its room (as 37 Player closed): each follower's "Look for a new
// edition now" says whose device it waits for. The giver puts the second
// recording in the playlist, comes back and publishes edition 2; each
// follower is told the two may have met (the phone on USB really is sent
// behind another app and brought back) and is watched until edition 2 is
// whole, every recording compared with the giver's by size and a sum of
// its bytes. The giver turns the offering off, and each follower's look
// says so. Round 1: this Mac gives. Then each phone or tablet gives in
// turn, to a fresh Chrome here and to the other one (ROUNDS=1 stops after
// the first). The page and sync.php are served to the local network from a
// folder of their own while it runs; nothing is written in the repo. At
// the end each device's followed library is removed and its own emptied.
const puppeteer = require('puppeteer-core'), {execFileSync, spawn} = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const sleep = ms=> new Promise(r=> setTimeout(r, ms));
const OTHERS = process.argv.slice(2).filter(x=> x === 'pixel' || x === 'ipad'), HERE = __dirname, WWW = path.join(HERE, '..', '..', 'www');
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), 'p37nearby3-')), PAGE_PORT = 8864, SYNC_PORT = 8874, TRIAL = Date.now().toString(36);
const lan = ()=>{ for(const l of Object.values(os.networkInterfaces())) for(const a of l) if(a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) return a.address; return null; };
const HOST = lan(), SYNC = 'http://' + HOST + ':' + SYNC_PORT + '/sync.php';
const FILES = (process.env.FILES || 'ten.mp3 long2h.mp3').split(/\s+/).filter(Boolean);
const SECS = +process.env.SECS || 900, WAIT = +process.env.WAIT || 1500, ROUNDS = +process.env.ROUNDS || 3;
const kids = [], ADB = process.env.ADB || 'adb';
const end = ()=>{ kids.forEach(k=>{ try{ k.kill(); }catch(err){} }); if(OTHERS.includes('pixel')){ try{ execFileSync(ADB, ['reverse', '--remove', 'tcp:' + PAGE_PORT]); }catch(err){} try{ execFileSync(ADB, ['forward', '--remove', 'tcp:9334']); }catch(err){} } fs.rmSync(WORK, {recursive: true, force: true}); };
const rows = ()=>{ try{ return fs.readFileSync(path.join(WORK, 'report.log'), 'utf8').trim().split('\n').filter(Boolean).map(l=> JSON.parse(l)); }catch(err){ return []; } };
const wait = async (test, secs)=>{ const until = Date.now() + secs * 1000; for(;;){ const r = rows().find(test); if(r || Date.now() > until) return r || null; await sleep(1000); } };
const count = {};
// One order to one device; its answer, or null when none came in time.
const order = (dev, o, secs)=>{ const n = count[dev] = (count[dev] || 0) + 1; fs.writeFileSync(path.join(WORK, 'www', 'order-' + dev + '.json'), JSON.stringify(Object.assign({n, trial: TRIAL}, o))); return wait(r=> r.dev === dev && r.n === n, secs || 120); };
const hash = dev=> '#nearby3=' + dev + '&sync=' + encodeURIComponent(SYNC) + '&trial=' + TRIAL;
const MB = 1048576, mb = n=> (n / MB).toFixed(1) + ' MB', sums = list=> list.map(x=> x.size + ':' + x.sum).sort().join(' ');
const adb = (...a)=>{ try{ return execFileSync(ADB, a, {stdio: ['ignore', 'pipe', 'ignore']}).toString(); }catch(err){ return ''; } };
(async()=>{
  if(!HOST){ console.log('this Mac has no address on a local network'); process.exit(1); }
  execFileSync('python3', [path.join(HERE, 'build.py'), WORK]);
  for(const f of FILES) fs.symlinkSync(path.join(WWW, f), path.join(WORK, 'www', f));
  fs.mkdirSync(path.join(WORK, 'php')); fs.mkdirSync(path.join(WORK, 'syncdata')); fs.copyFileSync(path.join(HERE, '..', '..', '..', 'sync.php'), path.join(WORK, 'php', 'sync.php'));
  kids.push(spawn('php', ['-S', '0.0.0.0:' + SYNC_PORT, '-t', path.join(WORK, 'php')], {env: Object.assign({}, process.env, {SYNC37_DATA_DIR: path.join(WORK, 'syncdata')}), stdio: 'ignore'}));
  kids.push(spawn('node', [path.join(HERE, 'server.js'), WORK, String(PAGE_PORT)], {stdio: 'ignore'}));
  await sleep(1000);
  const b = await puppeteer.launch({executablePath: process.env.CHROME, args: ['--no-sandbox'], protocolTimeout: 1800000});
  const here = async (dev)=>{ const p = await (await b.createBrowserContext()).newPage(); p.on('pageerror', e=> console.log('PAGE ERROR on ' + dev + ':', e.message)); await p.goto('http://localhost:' + PAGE_PORT + '/37-player.html' + hash(dev)); return p; };
  const engine = dev=> wait(r=> r.dev === dev && r.engine, 60);
  const said = new Set(), about = (r)=>{ if(!r || said.has(r.dev)) return; said.add(r.dev); console.log(r.dev + ': ' + r.engine.replace(/^Mozilla\/5.0 /, '').slice(0, 100) + '; page ' + r.page + ', storage ' + r.store + (r.webkit ? ', WebKit' : '') + (r.secure ? '' : ', not a secure context') + (r.coarse ? ', a touch screen' : '') + (r.hidden ? ', HIDDEN' : '') + (r.following ? ', in a followed library left from before' : '')); };
  await here('mac'); about(await engine('mac'));
  if(OTHERS.includes('ipad')){
    fs.writeFileSync(path.join(WORK, 't.url'), 'http://' + HOST + ':' + PAGE_PORT + '/37-player.html' + hash('ipad'));
    console.log('OPEN ON THE OTHER DEVICE: http://' + HOST + ':' + PAGE_PORT + '/t   (waiting up to ' + Math.round(WAIT / 60) + ' minutes for it)');
    if(OTHERS.includes('pixel') && !/device/.test(adb('get-state'))) console.log('AND THE PHONE: on USB and unlocked (it is waited for as long)');
    const e = await wait(r=> r.dev === 'ipad' && r.engine, WAIT); if(!e){ console.log('nobody opened the address in ' + Math.round(WAIT / 60) + ' minutes'); OTHERS.splice(OTHERS.indexOf('ipad'), 1); } else about(e);
  }
  if(OTHERS.includes('pixel')){ // (not on USB yet: waited for)
    for(const until = Date.now() + WAIT * 1000; !/device/.test(adb('get-state')) && Date.now() < until;) await sleep(3000);
    if(!/device/.test(adb('get-state'))){ console.log('the phone never came on USB'); OTHERS.splice(OTHERS.indexOf('pixel'), 1); }
  }
  if(OTHERS.includes('pixel')){
    execFileSync(ADB, ['reverse', 'tcp:' + PAGE_PORT, 'tcp:' + PAGE_PORT]); // (the page from localhost, a secure context as the app's is; sync.php by the Wi-Fi, as every device here)
    execFileSync(ADB, ['forward', 'tcp:9334', 'localabstract:chrome_devtools_remote']);
    const wake = setInterval(()=>{ adb('shell', 'input', 'keyevent', 'KEYCODE_WAKEUP'); }, 15000); wake.unref(); // (a phone asleep runs nothing)
    let e = null; // (behind its lock screen Chrome is frozen: opened again each minute, three times)
    for(let i = 0; i < 3 && !e; i++){ execFileSync(ADB, ['shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', "'http://localhost:" + PAGE_PORT + '/37-player.html?d=' + Date.now().toString(36) + hash('pixel') + "'", 'com.android.chrome']); e = await engine('pixel'); }
    if(!e){ console.log('the phone\'s page never started (is it unlocked?)'); OTHERS.splice(OTHERS.indexOf('pixel'), 1); } else about(e);
  }
  let fresh = 1;
  const told = (d, r, what)=>{ if(!r){ console.log('  ' + d + ': no answer to ' + what + '; the last it said: ' + JSON.stringify(rows().filter(x=> x.dev === d).pop() || null).slice(0, 300)); return false; } if(r.threw){ console.log('  ' + d + ' stopped at ' + what + ': ' + r.threw + (r.card ? '; the card: ' + r.card.map(c=> c[0] + ' s ' + c[1].slice(0, 120)).join(' // ') : '')); return false; } return true; };
  const round = async (giver, followers)=>{
    console.log('\n#### ' + giver + ' gives; ' + followers.join(' and ') + ' follow');
    for(const d of followers) if(/^mac\d/.test(d)){ await here(d); about(await engine(d)); } else await order(d, {do: 'clear'}, 120);
    const stocked = await order(giver, {do: 'stock', files: FILES, name: 'Trial', first: 1}, 900);
    if(!stocked || !stocked.stocked || !stocked.all){ console.log('  the giver\'s recordings were not imported: ' + JSON.stringify(stocked).slice(0, 300)); return; }
    const one = sums(stocked.stocked.slice(0, 1)), both = sums(stocked.stocked);
    console.log('  the recordings: ' + stocked.stocked.map(x=> x.name + ' (' + mb(x.size) + ')').join(', ') + '; the playlist begins with the first');
    const made = await order(giver, {do: 'make', name: 'Trial'}, 90);
    if(!made || !made.made){ console.log('  no offering was made: ' + JSON.stringify(made)); return; }
    console.log('  offered from ' + made.name + ': ' + made.link.slice(0, 64) + '…');
    // ---- Follow it: edition 1
    let got = await Promise.all(followers.map(d=> order(d, {do: 'follow', token: made.made, secs: SECS}, SECS + 480)));
    const on = [];
    followers.forEach((d, i)=>{
      const r = got[i]; if(!told(d, r, 'Follow it')) return;
      on.push(d);
      console.log('  ' + d + ': "Follow it" offered ' + r.offered.toFixed(1) + ' s after the link was opened; edition ' + r.edition + (r.whole ? ' whole ' : ' NOT WHOLE ') + r.secs.toFixed(0) + ' s after; ' + (sums(r.took) === one ? 'its recording the same bytes' : 'NOT THE SAME: ' + JSON.stringify(r.took)) + '; gives it: ' + r.device);
      if(i === 0) console.log('      the card\'s line: …' + r.line.slice(-150));
      for(const s of r.seen) console.log('      ' + String(s[0]).padStart(4) + ' s: ' + s[1]);
    });
    if(!on.length) return;
    // ---- The giver away: a look says whose device is waited for
    await order(giver, {do: 'leave'}, 30); await sleep(1500);
    got = await Promise.all(on.map(d=> order(d, {do: 'look'}, 120)));
    on.forEach((d, i)=>{ const r = got[i]; if(told(d, r, 'the look with the giver away')) console.log('  ' + d + ', the giver away: "' + (r.away || '(no line: ' + r.looked + ' ' + r.how + ')') + '" Next look in ' + r.dueIn + ' s; still edition ' + r.edition); });
    // ---- Edition 2, and the two meet again
    await order(giver, {do: 'grow', name: 'Trial'}, 30);
    const back = await order(giver, {do: 'back'}, 60), pub = await order(giver, {do: 'publish'}, 60);
    console.log('  the giver is back in its room (' + (back && back.back ? 'yes' : 'NO: ' + JSON.stringify(back)) + ') and published edition ' + (pub && pub.published ? pub.published : 'NOTHING: ' + JSON.stringify(pub)));
    const t2 = Date.now();
    got = await Promise.all(on.map(async d=>{
      if(d !== 'pixel' || process.env.FRONT === '0') return order(d, {do: 'met', edition: 2, secs: SECS}, SECS + 60);
      // The phone on USB: behind its home screen, then Chrome in front again, as a phone taken out of a pocket.
      adb('shell', 'input', 'keyevent', 'KEYCODE_HOME'); await sleep(8000);
      adb('shell', 'monkey', '-p', 'com.android.chrome', '-c', 'android.intent.category.LAUNCHER', '1');
      const seen = await wait(r=> r.dev === 'pixel' && r.at > t2 && r.seen && r.hidden === false, 60);
      console.log('  pixel: sent behind its home screen and brought back' + (seen ? '' : ' (its page did not say it was seen again)'));
      return order(d, {do: 'watch', edition: 2, secs: SECS}, SECS + 60);
    }));
    on.forEach((d, i)=>{
      const r = got[i]; if(!told(d, r, 'edition 2')) return;
      console.log('  ' + d + ': edition ' + r.edition + (r.toEdition != null ? ' in ' + r.toEdition.toFixed(0) + ' s' : ' NEVER CAME') + (r.whole ? ', whole ' : ', NOT WHOLE ') + r.secs.toFixed(0) + ' s in; ' + (sums(r.took) === both ? 'both recordings the same bytes as the giver\'s' : 'NOT THE SAME: ' + JSON.stringify(r.took)));
      for(const s of r.seen) console.log('      ' + String(s[0]).padStart(4) + ' s: ' + s[1]);
      for(const l of (r.log || []).filter(l=> /back in front|back on line|may have met|edition 2/.test(l)).slice(-3)) console.log('      logged: ' + l.slice(0, 210));
    });
    // ---- Turned off
    await order(giver, {do: 'end'}, 30); await sleep(1000);
    got = await Promise.all(on.map(d=> order(d, {do: 'look'}, 420)));
    on.forEach((d, i)=>{ const r = got[i]; if(told(d, r, 'the look once it was turned off')) console.log('  ' + d + ', the offering turned off: ' + (r.ended ? '"' + r.ended + '"' : 'NOTHING SAID (' + r.looked + ' ' + r.how + ' ' + r.away + ')')); });
    await order(giver, {do: 'clear'}, 60);
  };
  await round('mac', ['mac' + (++fresh), ...OTHERS]);
  if(ROUNDS > 1) for(const g of OTHERS.slice(0, ROUNDS - 1)){
    const other = OTHERS.find(x=> x !== g);
    await round(g, ['mac' + (++fresh), ...(other ? [other] : [])]);
  }
  for(const d of ['mac', ...OTHERS]) await order(d, {do: 'done'}, 120);
  if(OTHERS.includes('pixel')) try{ for(const t of (await (await fetch('http://127.0.0.1:9334/json/list')).json()).filter(x=> x.url.includes(':' + PAGE_PORT + '/37-player.html'))) await fetch('http://127.0.0.1:9334/json/close/' + t.id); }catch(err){ console.log('(the phone\'s tab was not closed: ' + err.message + ')'); }
  await b.close(); end(); process.exit(0);
})().catch(e=>{ console.log('stopped: ' + (e && e.stack || e)); end(); process.exit(1); });
