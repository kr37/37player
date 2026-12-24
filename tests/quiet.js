// A navigation that waits for the network to go quiet doesn't wait on a paused
// player's audio (24 Dec 2026; docs/history/2.13.md, 2.13.015). Preloaded
// into the tests run in Chrome:
//   node -r ./quiet.js firstplay.js        (run-all.sh does this itself)
//
// When a paused track is put back at a start, Chrome sometimes leaves one
// request for its blob open for good ("media", pending), though the audio
// element has the whole track (readyState 4, all of it buffered) and nothing
// more will come until Play. Puppeteer's `waitUntil: 'networkidle0'` is
// Chrome's own "no request for half a second", so a goto, reload or
// waitForNavigation after that never returned and stopped the test after its
// 30 s (follow, firstplay and receiveonly in one full run on a MacBook; a
// quarter of an hour later firstplay did so seven times in ten). The page is
// right; the wait is what trips.
//
// So here, for the page's main frame and `networkidle0` only: once the new
// page's load event has come, and for a whole second there has been at least
// one audio or video request open and no other request, the navigation is
// taken as settled. Whichever comes first, that or Puppeteer's own answer,
// which is otherwise untouched: a navigation with no such request open ends
// exactly as before. Not loaded for the other engines (ENGINE set), whose
// adapter waits in Playwright's way.
if(!process.env.ENGINE){
  try{
    const {CdpFrame} = require('puppeteer-core/lib/cjs/puppeteer/cdp/Frame.js');
    const watched = new WeakMap();
    const watch = (page)=>{
      let open = watched.get(page);
      if(open) return open;
      open = new Map(); watched.set(page, open);
      page.on('request', r=> open.set(r, r.resourceType() === 'media'));
      for(const e of ['requestfinished', 'requestfailed']) page.on(e, r=> open.delete(r));
      return open;
    };
    const wantsQuiet = (o)=>{ const w = o && o.waitUntil; return w === 'networkidle0' || (Array.isArray(w) && w.includes('networkidle0')); };
    for(const name of ['goto', 'waitForNavigation']){
      const real = CdpFrame.prototype[name];
      if(typeof real !== 'function') throw new Error('no ' + name);
      CdpFrame.prototype[name] = function(...args){
        const o = name === 'goto' ? args[1] : args[0];
        let page = null; try{ page = this.page(); }catch(e){}
        if(!page || !wantsQuiet(o) || this !== page.mainFrame()) return real.apply(this, args);
        const open = watch(page);
        let done = false, loaded = false, quietSince = 0, timer = null;
        const onLoad = ()=>{ loaded = true; };
        page.on('load', onLoad);
        const end = ()=>{ done = true; clearInterval(timer); page.off('load', onLoad); };
        const own = new Promise(resolve=>{
          timer = setInterval(()=>{
            if(done) return;
            let media = 0, other = 0;
            for(const m of open.values()) m ? media++ : other++;
            if(!loaded || !media || other){ quietSince = 0; return; }
            if(!quietSince) quietSince = Date.now();
            else if(Date.now() - quietSince >= 1000) resolve(null);
          }, 100);
          if(timer.unref) timer.unref();
        });
        const whole = real.apply(this, args);
        // (If the wait above answers first, Puppeteer's own gives up later with its timeout: nobody is waiting for that.)
        return Promise.race([whole, own]).then(v=>{ end(); whole.catch(()=>{}); return v; }, e=>{ end(); throw e; });
      };
    }
  }catch(err){
    console.log('tests/quiet.js: Puppeteer isn\'t as it was written for (' + err.message + '), so navigations wait as Puppeteer has them');
  }
}
