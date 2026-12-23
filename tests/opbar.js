// The status bar's Stop in the same place (2.8.018; kr37, 3 Dec 2026: during
// Check library Stop came after each track's name, so it moved all the
// time): each job on a line of its own, its words cut short with "…" (all
// of them on hover), its Stop at the bar's right edge, wherever the words
// end; two jobs, two lines, each Stop at the right, the bar keeping its
// height as names change (it flickered between one line and two); a job with links
// (Settings, Help) keeps them after Stop; Stop still stops, and a press
// lands while the words change every 20 ms (2.8.019).
//   node opbar.js     (needs only the page server)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message)); p.on('dialog', d=> d.dismiss());
  await p.evaluateOnNewDocument(()=>{ window.__noAutoConverter = true; window.__playableCheckMs = 600000; });
  await p.goto('http://localhost:8861/37-player.html', {waitUntil: 'networkidle0'}); await sleep(800);
  for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  const look = ()=> p.evaluate(()=>{
    const bar = document.getElementById('globalOperationBar'), br = bar.getBoundingClientRect();
    return [...bar.querySelectorAll('.op-part')].map(part=>{
      const t = part.querySelector('.op-text'), btns = [...part.querySelectorAll('button')];
      return {text: t.textContent, title: t.title, cut: t.scrollWidth > t.clientWidth, lines: Math.round(t.getBoundingClientRect().height / parseFloat(getComputedStyle(t).lineHeight || 16)),
        top: Math.round(part.getBoundingClientRect().top), btns: btns.map(x=> ({label: x.textContent, right: Math.round(br.right - x.getBoundingClientRect().right)}))};
    });
  });
  const name = n=> 'Checking the library: waveforms, ' + n + ' of 2799: ' + 'A very long track name that goes on and on '.repeat(n % 2 ? 4 : 1);
  await p.evaluate((t)=> window.__opStop(t, 'chk'), name(1)); await sleep(200);
  const a = await look();
  await p.evaluate((t)=> window.__opStop(t, 'chk'), name(2)); await sleep(200);
  const c = await look();
  ok(a.length === 1 && a[0].cut && a[0].title === a[0].text, 'a long line is cut short, all of it on hover');
  ok(a[0].btns[0].label === 'Stop' && a[0].btns[0].right === c[0].btns[0].right && a[0].btns[0].right < 40, 'Stop stays at the right edge, wherever the words end (' + a[0].btns[0].right + ' and ' + c[0].btns[0].right + ' px from the edge)');
  await p.evaluate(()=> window.__opStop('Converting 2 of 5: something', 'conv', ['Settings', 'Help'])); await sleep(200);
  const d = await look();
  ok(d.length === 2 && d[0].top !== d[1].top, 'two jobs: a line each');
  ok(d[1].btns.map(x=> x.label).join(',') === 'Stop,Settings,Help' && d[1].btns[2].right < 40 && d[0].btns[0].right < 40, 'each job\'s buttons at the right edge, links after Stop');
  // kr37, 3 Dec: syncing and Check library together, a long name wrapping now and then, the bar flickering between one line and two
  const heights = new Set();
  for(let n = 1; n <= 8; n++){ await p.evaluate((t)=> window.__opStop(t, 'chk'), name(n)); await p.evaluate((t)=> window.__opStop(t, 'conv', ['Settings', 'Help']), 'Shared library: downloading ' + n + ' of 1083: ' + (n % 3 ? 'short' : 'A long recording name, '.repeat(6))); heights.add(await p.evaluate(()=> Math.round(document.getElementById('globalOperationBar').getBoundingClientRect().height))); }
  ok(heights.size === 1, 'two jobs, names long and short: the bar keeps its height (' + [...heights].join(', ') + ' px)');
  // Pressed while the job counts fast (2.8.019; report 2026-12-04-000724-632f46: "Couldn't click stop"): the mouse goes down on Stop, the words change, the mouse comes up
  const box = await p.evaluate(()=>{ const r = [...document.querySelectorAll('#globalOperationBar .op-part')][0].querySelector('button').getBoundingClientRect(); return {x: r.x + r.width / 2, y: r.y + r.height / 2}; });
  await p.mouse.move(box.x, box.y); await p.mouse.down();
  for(let n = 20; n < 25; n++){ await p.evaluate((t)=> window.__opStop(t, 'chk'), name(n)); await sleep(20); }
  await p.mouse.up(); await sleep(200);
  ok(await p.evaluate(()=> window.__opStopped) === 'chk', 'Stop pressed while the words change every 20 ms: the click lands');
  await p.evaluate(()=>{ window.__opStopped = null; });
  await p.evaluate(()=> window.__op(null, 'chk')); await p.evaluate((t)=> window.__opStop(t, 'chk'), name(30)); await sleep(100); // a new run of the job
  await p.evaluate(()=> [...document.querySelectorAll('#globalOperationBar .op-part')].find(x=> /Checking/.test(x.textContent)).querySelector('button').click()); await sleep(200);
  ok(await p.evaluate(()=> window.__opStopped) === 'chk' && (await look()).some(x=> /^Stopping.*Checking/.test(x.text)), 'Stop still stops, and says so');
  // ---- A line brings back its own job's dialog (2.12.026)
  await p.evaluate(()=>{ window.__op(null, 'chk'); window.__op(null, 'sync'); window.__op(null, 'conv'); }); await sleep(100);
  const closeDlg = async ()=>{ await p.evaluate(()=> document.querySelector('.modal [data-close]')?.click()); await sleep(200); };
  await p.evaluate(()=> window.__opDialog('Importing 3 of 40', 'imp1', 'First import')); await closeDlg();
  await p.evaluate(()=> window.__opStop('Shared library: sending 2 files', 'sync')); await sleep(50);
  await p.evaluate(()=> window.__opDialog('Importing 7 of 12', 'imp2', 'Second import')); await closeDlg();
  const lines = ()=> p.evaluate(()=> [...document.querySelectorAll('#globalOperationBar .op-part')].map(x=> ({text: x.querySelector('.op-text').textContent, hand: x.classList.contains('reopens'), cursor: getComputedStyle(x).cursor, title: x.title})));
  let ln = await lines();
  ok(ln.length === 3 && ln[0].hand && ln[0].cursor === 'pointer' && !ln[1].hand && ln[1].cursor !== 'pointer' && ln[2].hand && /Show the progress/.test(ln[0].title) && ln[1].title === '', 'the lines whose jobs have a dialog show it, the one without doesn\'t: ' + JSON.stringify(ln.map(x=> x.text + (x.hand ? ' (hand)' : ''))));
  const shown = ()=> p.evaluate(()=> document.getElementById('modalBackdrop').classList.contains('show') ? (document.querySelector('.modal h3') || {}).textContent : null);
  const clickLine = (re)=> p.evaluate((src)=>{ const x = [...document.querySelectorAll('#globalOperationBar .op-part')].find(x=> new RegExp(src).test(x.textContent)); x.querySelector('.op-text').click(); }, re);
  await clickLine('3 of 40'); await sleep(200);
  ok(await shown() === 'First import', 'clicking the first import\'s line brings back its dialog, not the newest one\'s (' + await shown() + ')');
  await closeDlg();
  await clickLine('7 of 12'); await sleep(200);
  ok(await shown() === 'Second import', 'the second import\'s line brings back its own (' + await shown() + ')');
  await closeDlg();
  await clickLine('sending 2 files'); await sleep(200);
  ok(await shown() === null, 'a line whose job has no dialog brings back nothing');
  await p.evaluate(()=> window.__opStop('Importing 4 of 40', 'imp1')); await sleep(50); // the job counts on: its dialog is still its own
  await clickLine('4 of 40'); await sleep(200);
  ok(await shown() === 'First import', 'and still its own after the line\'s words change');
  await closeDlg();
  await p.evaluate(()=> [...document.querySelectorAll('#globalOperationBar .op-part')].find(x=> /7 of 12/.test(x.textContent)).querySelector('button').click()); await sleep(200);
  ok(await shown() === null && await p.evaluate(()=> window.__opStopped) === 'imp2', 'Stop on a line stops that job and opens nothing');
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.error('ERR', e); process.exit(1); });
