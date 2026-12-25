// A string's own words for where 37 Player runs (2.11.008): t() takes
// "<key>Android" on any Android and "<key>Mobile" in the phone or tablet app
// (window.__tDevice stands in for both here). Checks:
//  - nowhere special: the desktop's words, as before;
//  - the phone or tablet app: "this device", "the PujaPlayer app";
//  - Android: its own Settings in the storage hints, not an iPad's;
//  - both: each string's own variant;
//  - the app's own name as the system lists it, from the app (2.14.000);
//  - every variant in all nine languages, with the same {placeholders}.
//   node devicewords.js
const puppeteer = require('puppeteer-core');
const APP = process.env.APP || 'http://localhost:8861/37-player.html';
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
async function open(b, device){
  const p = await (await b.createBrowserContext()).newPage();
  p.on('pageerror', e=> console.log('PAGE ERROR:', e.message));
  await p.evaluateOnNewDocument((d)=>{ window.__noAutoConverter = true; if(d) window.__tDevice = d; }, device);
  await p.goto(APP, {waitUntil: 'domcontentloaded'});
  for(let i = 0; i < 50 && !(await p.evaluate(()=> !!window.__dbgT)); i++) await new Promise(r=> setTimeout(r, 200));
  return p;
}
const say = (p, key, vars)=> p.evaluate((k, v)=> window.__dbgT.t(k, v), key, vars || {});
(async()=>{
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  let p = await open(b, null);
  ok(/desktop app/.test(await say(p, 'aboutRunningDesktop', {version: '9'})), 'nowhere special: "Running in the desktop app"');
  ok(/this computer/.test(await say(p, 'libTrashWhat', {playlists: 'a', tracks: 'b', size: 'c'})), 'nowhere special: "on this computer"');
  ok(/iPad Storage/.test(await say(p, 'notLoadedFree')), 'nowhere special: the iPad\'s storage hint');
  // The app's own name, where a sentence names it as the system lists it (2.14.000):
  // apps up to shell 2.13.2 say nothing and were 37 Player; later ones say.
  const names = await p.evaluate(()=>{ const a = window.__appName, before = [a.own(), a.denied()]; a.shellSays('PujaPlayer'); return before.concat([a.own(), a.denied()]); });
  ok(names[0] === '37 Player' && /Local Network → 37 Player\.$/.test(names[1]) && names[2] === 'PujaPlayer' && /letting PujaPlayer use the local network.* Local Network → PujaPlayer\.$/.test(names[3]), 'the app as the system lists it: 37 Player in an app that doesn\'t say, the name a later app gives (' + names[0] + ', ' + names[2] + ')');
  p = await open(b, ['Mobile']);
  ok(/the PujaPlayer app \(version 9\)/.test(await say(p, 'aboutRunningDesktop', {version: '9'})), 'the phone or tablet app: "Running in the PujaPlayer app (version 9)"');
  ok(/this device/.test(await say(p, 'libTrashWhat', {playlists: 'a', tracks: 'b', size: 'c'})) && !/computer/.test(await say(p, 'infoBackupsDesktop')), 'the app: "this device", no "computer"');
  ok(/iPad Storage/.test(await say(p, 'notLoadedFree')), 'the iPad app keeps the iPad\'s storage hint');
  p = await open(b, ['Android']);
  ok(/Android: Settings → Storage/.test(await say(p, 'notLoadedFree')) && !/iPad/.test(await say(p, 'storageStuckBody')), 'Android: its own Settings → Storage, no iPad');
  ok(/desktop app/.test(await say(p, 'aboutRunningDesktop', {version: '9'})), 'Android in a browser: no app words');
  p = await open(b, ['Android', 'Mobile']);
  ok(/Android: Settings → Storage/.test(await say(p, 'exportWhileFullBody')) && /PujaPlayer app/.test(await say(p, 'aboutRunningDesktop', {version: '9'})), 'the Android app: both');
  await p.evaluate(()=>{ window.__dbg.getRoot().settings.language = 'de'; });
  ok(/PujaPlayer-App/.test(await say(p, 'aboutRunningDesktop', {version: '9'})) && /Gerät/.test(await say(p, 'libTrashWhat', {playlists: 'a', tracks: 'b', size: 'c'})), 'in German too');
  const gaps = await p.evaluate(()=>{
    const S = window.__dbgT.strings(), out = [];
    const ph = (x)=> (x.match(/\{[a-z]+\}/gi) || []).sort().join();
    for(const k of Object.keys(S.en)){
      const base = k.replace(/(Mobile|Android)$/, '');
      if(base === k || S.en[base] === undefined) continue;
      for(const lang of Object.keys(S)){
        if(typeof S[lang][k] !== 'string') out.push(lang + ' lacks ' + k);
        else if(ph(S[lang][k]) !== ph(S.en[base])) out.push(lang + ' ' + k + ' placeholders differ');
      }
    }
    return out;
  });
  ok(gaps.length === 0, 'every variant in every language, placeholders as in English (' + (gaps.slice(0, 4).join('; ') || 'none missing') + ')');
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
