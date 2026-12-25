// Print in the desktop app (2.9.000, shell 2.9.0; report
// 2026-12-05-172317-aa5b39: Print on Edit Playlists did nothing in the Mac
// app, while Safari printed). Through the stand-in shell (fake-shell.js),
// with the window's print() replaced by the test's: Print puts the sheet in
// the window as a print-only view (a host whose shadow root holds it), hidden
// on screen, the only thing shown when printing, with the sheet's @page rule
// in the window's own style; a second Print replaces the view rather than
// adding one; an older shell's refusal says to update the app; another
// failure says so with its words; a Mac before macOS 11 is told before
// anything is tried. In a browser, Print still uses the hidden frame.
// 2.9.027: the window's title is the playlist's by the time print() is
// called (a PDF's name). 2.9.028: on a Mac the print view is zoomed by 1
// over the scale WebKit prints at (measured on kr37's Mac: 1.08 + 0.192 ×
// (the window's zoom − 1)), elsewhere 1, and the playback log says which.
//   node printapp.js
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
const SHELL = fs.readFileSync(path.join(__dirname, 'fake-shell.js'), 'utf8');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
// A playlist of a track, a stop and a silence, kept in memory only.
const addPlaylist = (p)=> p.evaluate(()=>{
  const r = window.__dbg.getRoot();
  r.library.push({id: 'tPrint1', name: 'Liberating Prayer', artist: '', album: 'Prayers', trackNo: 1, duration: 125, peaks: null, hasArtwork: false, filename: 'lp.mp3', fileSize: 1000});
  r.tree.push({kind: 'playlist', id: 'plPrint', name: 'Morning Puja', order: 9999, items: [
    {id: 'i1', kind: 'track', refId: 'tPrint1', order: 1},
    {id: 'i2', kind: 'stop', name: 'Talk', order: 2},
    {id: 'i3', kind: 'silence', name: '', seconds: 30, order: 3}]});
});
async function launch(withShell, system, zoom){
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const p = await (await b.createBrowserContext()).newPage(); await p.setViewport({width: 1300, height: 900});
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
  const alerts = []; p.on('dialog', async d=>{ alerts.push(d.message()); await d.accept(); });
  await p.evaluateOnNewDocument((shell, withShell, system, zoom)=>{
    window.__noAutoConverter = true;
    if(system) window.__fakeShellSystem = system;
    if(zoom) window.__fakeShellZoom = true;
    if(withShell) (0, eval)(shell);
    // The window's print(): Tauri's on the Mac answers with a promise.
    window.__printCalls = []; window.__printMode = 'ok';
    window.print = function(){
      const host = document.getElementById('p37PrintHost');
      window.__printCalls.push({title: document.title, host: !!host, hosts: document.querySelectorAll('#p37PrintHost').length,
        shadow: host && host.shadowRoot ? host.shadowRoot.innerHTML : '', screenDisplay: host ? getComputedStyle(host).display : ''});
      if(window.__printMode === 'refuse') return Promise.reject(new Error('webview.print not allowed. Permissions associated with this command: core:webview:allow-print'));
      if(window.__printMode === 'fail') return Promise.reject(new Error('the panel would not open'));
      return Promise.resolve();
    };
  }, SHELL, withShell, system || null, !!zoom);
  await p.goto(APP, {waitUntil: 'networkidle0'}); await sleep(700);
  if(withShell) for(const x of ['^English$', '^Start a library on this device$', '^No, just start$', '^Skip for now$', '^Finish$']){ await clickText(p, '.modal button', x); await sleep(300); }
  await p.evaluate(()=> document.querySelectorAll('.modal [data-close]').forEach(x=> x.click()));
  await addPlaylist(p);
  return {b, p, alerts};
}
(async()=>{
  // The desktop app.
  let {b, p, alerts} = await launch(true);
  await p.evaluate(()=> window.__print.pl("plPrint")); await sleep(600);
  let calls = await p.evaluate(()=> window.__printCalls);
  ok(calls.length === 1, 'Print asks the window to print, once');
  const c = calls[0] || {};
  ok(c.title === 'Morning Puja', 'the window\'s title is the playlist\'s when it prints: "' + c.title + '"');
  ok(/#p37PrintHost \{ all: initial; display: block !important; zoom: 1; \}/.test(await p.evaluate(()=> document.getElementById('p37PrintStyle').textContent)), 'not a Mac: the print view isn\'t zoomed');
  ok(c.host && /Morning Puja/.test(c.shadow) && /Liberating Prayer/.test(c.shadow) && /Talk/.test(c.shadow), 'the sheet is in the window when it prints (playlist, track, stop)');
  ok(c.screenDisplay === 'none', 'on screen the print view is hidden');
  ok(!(await p.evaluate(()=> !!document.querySelector('iframe[srcdoc]'))), 'no hidden frame in the app');
  const styles = await p.evaluate(()=> ({top: (document.getElementById('p37PrintStyle') || {}).textContent || '', inner: document.getElementById('p37PrintHost').shadowRoot.querySelector('style').textContent}));
  ok(/@page\s*\{[^]*@bottom-center/.test(styles.top) && !/@page/.test(styles.inner), "the sheet's @page rule is in the window's own style, not the view's");
  ok(/\.p37-sheet\s*\{/.test(styles.inner) && !/(^|[\s}])body\s*\{/.test(styles.inner), "the sheet's body rule is the view's own top element's");
  await p.emulateMediaType('print'); await sleep(100);
  const printed = await p.evaluate(()=>{
    const host = document.getElementById('p37PrintHost'), h1 = host.shadowRoot.querySelector('h1'), top = host.shadowRoot.querySelector('.p37-sheet');
    const others = [...document.body.children].filter(e=> e !== host && !['SCRIPT', 'STYLE', 'TEMPLATE'].includes(e.tagName));
    return {host: getComputedStyle(host).display, othersShown: others.filter(e=> getComputedStyle(e).display !== 'none').map(e=> e.id || e.className || e.tagName),
      bg: getComputedStyle(document.body).backgroundColor, h1: getComputedStyle(h1).fontSize, color: getComputedStyle(h1).color, font: getComputedStyle(h1).fontFamily, margin: getComputedStyle(top).marginLeft};
  });
  ok(printed.host === 'block' && printed.othersShown.length === 0, 'when printing: the view shown, everything else hidden (' + printed.othersShown.join(', ') + ')');
  ok(printed.bg === 'rgb(255, 255, 255)' && printed.color === 'rgb(0, 0, 0)', 'when printing: black on white, whatever the theme (' + printed.bg + ', ' + printed.color + ')');
  ok(Math.abs(parseFloat(printed.h1) - 26.6667) < 0.01 && /* WebKit writes 26.666666px */ /system-ui/.test(printed.font) && printed.margin === '0px', "the sheet's own styles apply in the view (" + printed.h1 + ', ' + printed.font.slice(0, 20) + ')');
  await p.emulateMediaType('screen');
  await p.evaluate(()=> window.__print.pl("plPrint")); await sleep(600);
  calls = await p.evaluate(()=> window.__printCalls);
  ok(calls.length === 2 && calls[1].hosts === 1, 'a second Print replaces the view rather than adding one');
  // An older shell refuses (Tauri's permission).
  await p.evaluate(()=>{ window.__printMode = 'refuse'; });
  await p.evaluate(()=> window.__print.pl("plPrint")); await sleep(700);
  ok(alerts.some(a=> /newer version of the desktop app/.test(a)), 'an older shell: "Printing needs a newer version of the desktop app"');
  await p.evaluate(()=>{ window.__printMode = 'fail'; });
  await p.evaluate(()=> window.__print.pl("plPrint")); await sleep(700);
  ok(alerts.some(a=> /Printing didn't start: the panel would not open/.test(a)), 'another failure is shown with its words');
  await b.close();
  // A Mac before macOS 11.
  ({b, p, alerts} = await launch(true, 'macOS 10.15.7'));
  await p.evaluate(()=> window.__print.pl("plPrint")); await sleep(600);
  ok(alerts.some(a=> /only on macOS 11 or later/.test(a)) && (await p.evaluate(()=> window.__printCalls.length)) === 0, 'macOS 10.15: told before trying, nothing printed');
  await b.close();
  // A Mac, the app at 130%: the print view zoomed by 1 / (1.08 + 0.192 × 0.3).
  ({b, p, alerts} = await launch(true, 'macOS 14.5', true));
  await p.evaluate(()=>{ window.__dbg.getRoot().settings.uiScale = 1.3; window.__size.apply(); }); await sleep(300); // (a new device is at 100% since 2.14.004)
  await p.evaluate(()=> window.__print.pl('plPrint')); await sleep(600);
  const macZoom = await p.evaluate(()=> (/#p37PrintHost \{[^}]*zoom: ([\d.]+)/.exec(document.getElementById('p37PrintStyle').textContent) || [])[1]);
  ok(macZoom === '0.879' && (await p.evaluate(()=> window.__printCalls.length)) === 1, 'a Mac at 130%: the print view zoomed by ' + macZoom);
  ok(await p.evaluate(()=> window.__log().some(l=> /print: in the app \(a Mac\), the window's zoom 1\.3, the sheet's 0\.879/.test(l))), 'and the playback log says so');
  await b.close();
  // A browser: the hidden frame, as before.
  ({b, p, alerts} = await launch(false));
  await p.evaluate(()=> window.__print.pl('plPrint')); await sleep(500);
  const frame = await p.evaluate(()=> { const f = document.querySelector('iframe[srcdoc]'); return f ? /Morning Puja/.test(f.srcdoc) : null; });
  ok(frame === true && !(await p.evaluate(()=> !!document.getElementById('p37PrintHost'))), 'a browser prints from the hidden frame, no view in the window');
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})().catch(e=>{ console.log('ERROR', e); process.exit(1); });
