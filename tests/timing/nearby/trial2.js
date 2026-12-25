// Nearby, step 2, tried across real devices (desktop/PLAN-nearby.md): an
// offering given from one device and taken by others at once, through the
// page's own giving and taking (probe2.js says what each page is told to do).
//   node trial2.js [pixel] [ipad]
// Always two Chromes on this Mac; with `pixel`, Chrome on the Android phone
// on USB (ADB=<adb>; unlocked, on the same Wi-Fi), opened by adb; with
// `ipad`, any browser on the same Wi-Fi opened by hand: it prints one short
// address to type there, once, and waits for it (WAIT seconds) before the
// phone's page is opened.
// Round 1: this Mac's Chrome imports the recordings (FILES, from tests/www)
// and offers them from this device; every other device takes at once;
// part-way the giver's connections are closed once (CUT=0 leaves that out)
// and the takers carry on by themselves. Then each phone or tablet in turn
// gives what it took, to a fresh Chrome here and to the other one, cut once
// the same way. Each recording is compared with the first giver's by size
// and a sum of its bytes. The page and sync.php are served to the local
// network from a folder of their own while it runs; nothing is written in
// the repo. At the end each device's library there is emptied again.
const puppeteer = require('puppeteer-core'), {execFileSync, spawn} = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const sleep = ms=> new Promise(r=> setTimeout(r, ms));
const OTHERS = process.argv.slice(2).filter(x=> x === 'pixel' || x === 'ipad'), HERE = __dirname, WWW = path.join(HERE, '..', '..', 'www');
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), 'p37nearby2-')), PAGE_PORT = 8864, SYNC_PORT = 8874;
const lan = ()=>{ for(const l of Object.values(os.networkInterfaces())) for(const a of l) if(a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) return a.address; return null; };
const HOST = lan(), SYNC = 'http://' + HOST + ':' + SYNC_PORT + '/sync.php';
const FILES = (process.env.FILES || 'ten.mp3 long2h.mp3').split(/\s+/).filter(Boolean);
const SECS = +process.env.SECS || 900, WAIT = +process.env.WAIT || 1500, CUT = process.env.CUT !== '0';
const kids = [], ADB = process.env.ADB || 'adb';
const end = ()=>{ kids.forEach(k=>{ try{ k.kill(); }catch(err){} }); if(OTHERS.includes('pixel')){ try{ execFileSync(ADB, ['reverse', '--remove', 'tcp:' + PAGE_PORT]); }catch(err){} try{ execFileSync(ADB, ['forward', '--remove', 'tcp:9334']); }catch(err){} } fs.rmSync(WORK, {recursive: true, force: true}); };
const rows = ()=>{ try{ return fs.readFileSync(path.join(WORK, 'report.log'), 'utf8').trim().split('\n').filter(Boolean).map(l=> JSON.parse(l)); }catch(err){ return []; } };
const wait = async (test, secs)=>{ const until = Date.now() + secs * 1000; for(;;){ const r = rows().find(test); if(r || Date.now() > until) return r || null; await sleep(1000); } };
const count = {};
// One order to one device; its answer, or null when none came in time.
const order = (dev, o, secs)=>{ const n = count[dev] = (count[dev] || 0) + 1; fs.writeFileSync(path.join(WORK, 'www', 'order-' + dev + '.json'), JSON.stringify(Object.assign({n}, o))); return wait(r=> r.dev === dev && r.n === n, secs || 120); };
const hash = dev=> '#nearby2=' + dev + '&sync=' + encodeURIComponent(SYNC);
const MB = 1048576, mb = n=> (n / MB).toFixed(1) + ' MB';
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
  const said = new Set(), about = (r)=>{ if(!r || said.has(r.dev)) return; said.add(r.dev); console.log(r.dev + ': ' + r.engine.replace(/^Mozilla\/5.0 /, '').slice(0, 100) + '; page ' + r.page + ', storage ' + r.store + (r.webkit ? ', WebKit' : '') + (r.secure ? '' : ', not a secure context') + (r.coarse ? ', a touch screen' : '') + (r.hidden ? ', HIDDEN' : '')); };
  await here('mac'); about(await engine('mac'));
  if(OTHERS.includes('ipad')){
    fs.writeFileSync(path.join(WORK, 't.url'), 'http://' + HOST + ':' + PAGE_PORT + '/37-player.html' + hash('ipad'));
    console.log('OPEN ON THE OTHER DEVICE: http://' + HOST + ':' + PAGE_PORT + '/t   (waiting up to ' + Math.round(WAIT / 60) + ' minutes for it)');
    const e = await wait(r=> r.dev === 'ipad' && r.engine, WAIT); if(!e){ console.log('nobody opened the address in ' + Math.round(WAIT / 60) + ' minutes'); OTHERS.splice(OTHERS.indexOf('ipad'), 1); } else about(e);
  }
  if(OTHERS.includes('pixel')){
    execFileSync(ADB, ['reverse', 'tcp:' + PAGE_PORT, 'tcp:' + PAGE_PORT]); // (the page from localhost, a secure context as the app's is; sync.php by the Wi-Fi, as every device here)
    execFileSync(ADB, ['forward', 'tcp:9334', 'localabstract:chrome_devtools_remote']);
    const wake = setInterval(()=>{ try{ execFileSync(ADB, ['shell', 'input', 'keyevent', 'KEYCODE_WAKEUP']); }catch(err){} }, 15000); wake.unref(); // (a phone asleep runs nothing)
    let e = null; // (behind its lock screen Chrome is frozen: opened again each minute, three times)
    for(let i = 0; i < 3 && !e; i++){ execFileSync(ADB, ['shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', "'http://localhost:" + PAGE_PORT + '/37-player.html?d=' + Date.now().toString(36) + hash('pixel') + "'", 'com.android.chrome']); e = await engine('pixel'); }
    if(!e){ console.log('the phone\'s page never started (is it unlocked?)'); OTHERS.splice(OTHERS.indexOf('pixel'), 1); } else about(e);
  }
  const stocked = await order('mac', {do: 'stock', files: FILES, name: 'Trial'}, 600);
  if(!stocked || !stocked.stocked || !stocked.all){ console.log('the giver\'s recordings were not imported: ' + JSON.stringify(stocked)); await b.close(); end(); process.exit(1); }
  const first = stocked.stocked.map(x=> x.size + ':' + x.sum).sort().join(' ');
  console.log('the recordings: ' + stocked.stocked.map(x=> x.name + ' (' + mb(x.size) + ')').join(', '));
  let fresh = 1;
  // One round: `giver` offers its playlist "Trial", `takers` take at once, the giver's connections cut once part-way.
  const round = async (giver, takers)=>{
    console.log('\n#### ' + giver + ' gives; ' + takers.join(' and ') + ' take' + (takers.length > 1 ? ' at once' : ''));
    const t0 = Date.now(), made = await order(giver, {do: 'make', name: 'Trial'}, 90);
    if(!made || !made.made){ console.log('  no offering was made: ' + JSON.stringify(made)); return; }
    console.log('  made: ' + made.link.slice(0, 64) + '…' + (/phone or tablet/i.test(made.note) ? '\n  its dialog adds, on this device: ' + made.note.replace(/^.*?(On a phone or tablet)/, '$1') : ''));
    for(const d of takers) if(/^mac\d/.test(d)){ await here(d); about(await engine(d)); }
    const takes = takers.map(d=> order(d, {do: 'take', token: made.made, secs: SECS}, SECS + 480));
    let cut = null;
    if(CUT){
      const going = await wait(r=> r.dev === giver && r.at > t0 && r.giving && r.giving.some(x=> / taking, /.test(x)), 480);
      if(going){ await sleep(+process.env.CUT_AFTER || 6000); cut = await order(giver, {do: 'cut'}, 30); console.log('  ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s in, the giver\'s connections were closed (' + (cut ? cut.cut : 'no answer') + ')'); }
      else console.log('  (nobody was seen taking within 8 minutes, so nothing was cut)');
    }
    const got = await Promise.all(takes);
    takers.forEach((d, i)=>{
      const r = got[i];
      if(!r){ console.log('  ' + d + ': no answer; the last it said: ' + JSON.stringify(rows().filter(x=> x.dev === d).pop() || null).slice(0, 300)); return; }
      if(r.threw && !r.took){ console.log('  ' + d + ' stopped: ' + r.threw + (r.card ? '; the card: ' + r.card.map(c=> c[0] + ' s ' + c[1].slice(0, 150)).join(' // ') : '')); return; }
      const same = r.took.map(x=> x.size + ':' + x.sum).sort().join(' ') === first;
      console.log('  ' + d + ': Import offered ' + r.offered.toFixed(1) + ' s after the link was opened; ' + (r.whole ? 'all of it in ' : 'NOT ALL of it after ') + r.secs.toFixed(0) + ' s (' + r.rate + '); ' + (same ? 'every recording whole, the same bytes' : 'NOT THE SAME: ' + JSON.stringify(r.took)));
      for(const c of r.card) if(/isn't on|Looking|is there|playing|can't|couldn't|no path/i.test(c[1])) console.log('      card, ' + c[0] + ' s: ' + c[1].replace(/^.*?(Its recordings come|Looking)/, '$1').slice(0, 200));
      for(const s of r.seen) console.log('      ' + String(s[0]).padStart(4) + ' s, ' + s[1] + ' to come: ' + s[2]);
      if(r.toast) console.log('      its last toast: ' + r.toast.slice(0, 160));
      if(process.env.ALL) for(const l of r.log || []) console.log('      logged: ' + l.slice(0, 200));
    });
    const gave = rows().filter(r=> r.dev === giver && r.at > t0 && r.giving);
    let was = '';
    for(const g of gave){ const line = g.giving.join('; ') + ' | status bar: ' + (g.bar.join(' / ') || '(nothing)'); if(line !== was){ was = line; console.log('  giver, ' + ((g.at - t0) / 1000).toFixed(0) + ' s: ' + line + (g.hidden ? ' (page hidden)' : '')); } }
  };
  await round('mac', ['mac' + (++fresh), ...OTHERS]);
  for(const g of OTHERS.slice()){
    const other = OTHERS.find(x=> x !== g);
    if(other) await order(other, {do: 'clear'}, 60);
    await round(g, ['mac' + (++fresh), ...(other ? [other] : [])]);
  }
  for(const d of ['mac', ...OTHERS]) await order(d, {do: 'done'}, 60);
  if(OTHERS.includes('pixel')) try{ for(const t of (await (await fetch('http://127.0.0.1:9334/json/list')).json()).filter(x=> x.url.includes(':' + PAGE_PORT + '/37-player.html'))) await fetch('http://127.0.0.1:9334/json/close/' + t.id); }catch(err){ console.log('(the phone\'s tab was not closed: ' + err.message + ')'); }
  await b.close(); end(); process.exit(0);
})().catch(e=>{ console.log('stopped: ' + (e && e.stack || e)); end(); process.exit(1); });
