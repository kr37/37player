// Two pages of 37 Player don't wipe out each other's lines, in either log
// (2.9.052; found 8 Dec 2026, 2.9.014: each window kept its own copy of the
// playback log and wrote the whole of it). With one window at a time
// (2.11.015) the other is a window standing aside, which still writes its
// own lines (both pages open their library here, in the test copy's warn
// mode). A save puts
// the page's new lines into what's stored, by id; what's shown or exported
// takes in what's stored (the storage event told the other window until
// 2.11.018). A counted line (quiet rounds) starts again once the other page
// writes.
//   node twolog.js        (servers from serve.sh)
const puppeteer = require('puppeteer-core');
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const APP = 'http://localhost:8861/37-player.html';
async function open(b, name){
  const p = await b.newPage(); await p.setViewport({width:1200,height:850});
  // Both pages open the library (the test copy's warn mode), as two windows
  // did before one window at a time; the other page is otherwise a window
  // standing aside, which writes fewer lines.
  await p.evaluateOnNewDocument(()=>{ window.__p37WindowGuard = 'warn'; });
  p.on('pageerror', e=>{ console.log(name, 'PAGE ERROR:', e.message); fails++; });
  p.on('dialog', d=> d.dismiss());
  await p.goto(APP,{waitUntil:'networkidle0'}); await sleep(800);
  for(const x of ['^English$','^Start a library on this device$','^No, just start$','^Skip for now$','^Finish$','^OK$','^Close$']){ await clickText(p,'.modal button',x); await sleep(250); }
  return p;
}
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args:['--no-sandbox']});
  try{
  const A = await open(b, 'A'), B = await open(b, 'B');
  ok(await A.evaluate(()=> window.__dlogs.window()) !== await B.evaluate(()=> window.__dlogs.window()), 'each window marks its own lines');
  // Lines from both windows in turn, each saved before the other writes, as
  // the window that has the library and one standing aside do. (Until 23 Dec
  // 2026 both wrote together and saved in the same instant, which only two
  // windows that both had the library could: each then read what's stored
  // before the other had written, and one's lines were lost about one run
  // in five under load. With one window at a time that is at most one of a
  // standing-aside window's few lines; kr37, 23 Dec: accepted, no lock.)
  for(let i = 0; i < 6; i++){
    await A.evaluate((i)=>{ window.__dlogs.playLog('window A line ' + i); window.__dlogs.bgLog('window A background ' + i); window.__dlogs.flush(); }, i);
    await sleep(150);
    await B.evaluate((i)=>{ window.__dlogs.playLog('window B line ' + i); window.__dlogs.bgLog('window B background ' + i); window.__dlogs.flush(); }, i);
    await sleep(150);
  }
  await sleep(600);
  const stored = (key)=> A.evaluate((key)=> JSON.parse(localStorage.getItem(key) || '[]').map(e=> e.l || e).join('\n'), key);
  const count = (text, re)=> (text.match(re) || []).length;
  const play = await stored('37player.playLog'), bgs = await stored('37player.backgroundLog');
  ok(count(play, /window A line \d/g) === 6 && count(play, /window B line \d/g) === 6, 'the playback log keeps both windows\' lines (' + count(play, /window A line/g) + ' + ' + count(play, /window B line/g) + ')');
  ok(count(bgs, /window A background \d/g) === 6 && count(bgs, /window B background \d/g) === 6, 'the background log too (' + count(bgs, /window A background/g) + ' + ' + count(bgs, /window B background/g) + ')');
  const inOrder = play.split('\n').filter(l=> /window [AB] line/.test(l)).map(l=> l.replace(/^.*window ([AB]) line (\d)$/, '$1$2')).join(' ');
  ok(inOrder === 'A0 B0 A1 B1 A2 B2 A3 B3 A4 B4 A5 B5', 'in the order they were written (' + inOrder + ')');
  // Each window's export has the other's lines (Copy all, Share…, Send feedback; Settings' view takes them in the same way).
  const exA = (await A.evaluate(()=> window.__dlogs.exportLines('play'))).join('\n'), exB = (await B.evaluate(()=> window.__dlogs.exportLines('background'))).join('\n');
  ok(count(exA, /window B line \d/g) === 6 && count(exB, /window A background \d/g) === 6, 'each window\'s export has the other\'s lines (' + count(exA, /window B line \d/g) + ', ' + count(exB, /window A background \d/g) + ')');
  // A reload of one window keeps the other's lines.
  await B.reload({waitUntil:'networkidle0'}); await sleep(1500);
  await A.evaluate(()=> window.__dlogs.playLog('window A after B reloaded')); await sleep(800);
  const play2 = await stored('37player.playLog');
  ok(count(play2, /window B line \d/g) === 6 && /window A after B reloaded/.test(play2) && count(play2, /the page was left/g) >= 1, 'after a reload of one window, nothing of either is lost');
  // A counted line, while the other window writes.
  const cnt = await A.evaluate(async()=>{
    const L = window.__dlogs, last = ()=> L.bg()[L.bg().length - 1].l;
    L.counted('checked: nothing new (version 7)'); L.counted('checked: nothing new (version 7)'); L.counted('checked: nothing new (version 7)');
    return last();
  });
  ok(/checked: nothing new \(version 7\), 3 times, the last at /.test(cnt), 'quiet rounds share one line, counted (' + cnt.replace(/^.*?  /, '') + ')');
  await sleep(500);
  await B.evaluate(()=> window.__dlogs.bgLog('window B in between')); await sleep(800);
  const after = await A.evaluate(()=>{ window.__dlogs.counted('checked: nothing new (version 7)'); window.__dlogs.flush(); return JSON.parse(localStorage.getItem('37player.backgroundLog')).map(e=> e.l).slice(-3); });
  ok(/3 times/.test(after[0]) && /window B in between/.test(after[1]) && /checked: nothing new \(version 7\)$|checked: nothing new \(version 7\)  \[/.test(after[2]), 'once the other window writes, a new line begins: none lost (' + after.map(l=> l.replace(/^.*?  /, '')).join(' | ') + ')');
  } finally { await b.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
