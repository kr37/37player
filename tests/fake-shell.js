// A stand-in for the desktop app's shell (desktop/src-tauri), for running the
// page as the desktop app with bridge 2 in Chrome: STORE=desktop python3
// make-debug-copy.py puts this at the top of the test copy's <head>.
// Folders live in the browser's private file system (OPFS) under
// "fake-shell/", each root a folder there; roots.json is a file beside them.
// device.json is kept in localStorage under "__fakeDevice" (a test that
// empties storage the way CCleaner would keeps the keys starting "__").
// Commands: fs_* (files.rs), p37_shell_info, p37_device_get/put, the page
// update commands (no updates), p37_quit, p37_opened_take, p37_offering_read,
// p37_links_take (links that opened the app: window.__fakeLink(url)).
// Files opened with 37 Player (shell 2.6.0; openshell.js): with
// __fakeShellOpened set, a test calls window.__fakeOpen('Downloads/Talk.mp3')
// for a file on the stand-in disk: it gets a root "open-<n>" through which
// only that file can be read (as files::Roots::get_read), waits for
// p37_opened_take, and "p37-files-opened" is sent.
(function(){
  if(window.__TAURI_INTERNALS__) return; // put in twice (a test that brings its own, run with STORE=desktop)
  window.__p37Bridge = 2;
  // Every file read where it lies (a DiskBlob), however small, so the tests
  // find each place that needs a real Blob (DISK_BLOB_MIN; FILES-DESIGN).
  if(window.__diskBlobMin == null) window.__diskBlobMin = 0;
  try{ window.__p37Device = JSON.parse(localStorage.getItem('__fakeDevice') || 'null'); }catch(e){ window.__p37Device = null; }
  const top = async ()=> (await navigator.storage.getDirectory()).getDirectoryHandle('fake-shell', {create: true});
  // A new stand-in starts with the libraries' place chosen (the tests that
  // ask it set __fakeShellNoPlace first).
  const readRoots = async ()=>{ try{ return JSON.parse(await (await (await (await top()).getFileHandle('roots.json')).getFile()).text()); }catch(e){ return window.__fakeShellNoPlace ? {} : {place: 'Music/37 Player Libraries'}; } };
  const writeRoots = async (r)=>{ const w = await (await (await top()).getFileHandle('roots.json', {create: true})).createWritable(); await w.write(JSON.stringify(r)); await w.close(); };
  const parts = (p)=> (p || '').split('/').filter(Boolean);
  const checkRel = (p)=>{ for(const x of parts(p)) if(x === '..' || x === '.') throw new Error('outside the folder: ' + p); };
  const opened = {}; let openedWaiting = [], linksWaiting = [];
  const baseOf = async (root)=>{ if(opened[root] != null){ let d = await top(); const segs = parts(opened[root]); segs.pop(); for(const x of segs) d = await d.getDirectoryHandle(x); return d; } const r = await readRoots(); if(!(root in r)) throw new Error('not a folder on the list: ' + root); let d = await top(); for(const x of parts(r[root])){ try{ d = await d.getDirectoryHandle(x); }catch(e){ throw new Error('the folder of ' + root + ' is gone'); } } return d; }; // (as files.rs: a root that's gone isn't made again)
  const dirOf = async (root, path, create)=>{ checkRel(path); let d = await baseOf(root); for(const x of parts(path)) d = await d.getDirectoryHandle(x, {create}); return d; };
  const split = (path)=>{ const p = parts(path); return {dir: p.slice(0, -1).join('/'), name: p[p.length - 1]}; };
  const statOf = async (root, path)=>{
    if(!parts(path).length) return {name: root, kind: 'directory', size: 0, modified: 0};
    const {dir, name} = split(path); let d; try{ d = await dirOf(root, dir, false); }catch(e){ return null; }
    try{ const f = await (await d.getFileHandle(name)).getFile(); return {name, kind: 'file', size: f.size, modified: f.lastModified}; }catch(e){}
    try{ await d.getDirectoryHandle(name); return {name, kind: 'directory', size: 0, modified: 0}; }catch(e){}
    return null;
  };
  const fileOf = async (root, path)=>{ const {dir, name} = split(path); return (await (await dirOf(root, dir, false)).getFileHandle(name)).getFile(); };
  const writeFile = async (root, path, data, adding)=>{ const {dir, name} = split(path); const d = await dirOf(root, dir, true); const fh = await d.getFileHandle(name, {create: true}); const w = await fh.createWritable({keepExistingData: !!adding}); if(adding) await w.seek((await fh.getFile()).size); await w.write(data); await w.close(); };
  const DEFAULT_PLACE = 'Music/37 Player Libraries';
  const pathDir = async (p, create)=>{ try{ let d = await top(); for(const x of parts(p)) d = await d.getDirectoryHandle(x, {create: !!create}); return d; }catch(e){ return null; } };
  const markerOf = async (d)=>{ try{ const m = JSON.parse(await (await (await d.getFileHandle('37 Player library.json')).getFile()).text()); return m && m.format === '37player-library' && /^[A-Za-z0-9_-]{1,40}$/.test(m.id) ? {id: m.id, name: m.name || ''} : null; }catch(e){ return null; } };
  const folderName = (n)=> (n || '').replace(/[\/\\:*?"<>|]/g, '-').trim() || 'My library';
  window.__fakeShellCalls = []; window.__fakeShellPaths = [];
  const invoke = async (cmd, args, opts)=>{
    if((cmd === 'fs_write' && !(opts && opts.__fakeFromServer)) || (cmd === 'fs_read' && !(args && args.__fakeFromServer))) window.__fakeDirectBytes = (window.__fakeDirectBytes || 0) + 1;
    window.__fakeShellCalls.push(cmd);
    // startwatch.js: a command that doesn't answer until window.__fakeHang no longer names it.
    while(window.__fakeHang && window.__fakeHang.includes(cmd)) await new Promise(r=> setTimeout(r, 100));
    window.__fakeShellPaths.push(cmd + ' ' + ((args && (args.path || args.from)) || '')); // which file, for tests that count reads of one file
    args = args || {};
    // An opened file's root: that one file read, nothing else (files::Roots::get_read; get doesn't know it).
    if(args.root != null && opened[args.root] != null){
      const only = parts(opened[args.root]).pop(), rel = cmd === 'fs_copy' || cmd === 'fs_append_range' ? args.from : args.path;
      if(!['fs_stat', 'fs_read', 'fs_copy', 'fs_append_range'].includes(cmd) || rel !== only) throw new Error('only the opened file can be read through ' + args.root);
    }
    for(const k of ['toRoot', 'to_root']) if(args[k] != null && opened[args[k]] != null) throw new Error('no folder called ' + args[k] + ' on the list');
    // Android's Save to… (saveout.js; shell's p37_save_out): the file the
    // page put in the outbox is taken as __fakeSaveOut says ('save', 'cancel'
    // or 'fail') and kept in __fakeSavedOut ({name, mime, size, bytes}).
    if(cmd === 'p37_save_out'){
      if(!window.__fakeSaveOut) throw new Error('unknown command');
      const box = window.__fakeOutbox || {}, u8 = box[args.path];
      if(!u8) throw new Error('no file called ' + args.path + ' in the outbox');
      delete box[args.path];
      if(window.__fakeSaveOut === 'cancel') return {saved: false};
      if(window.__fakeSaveOut === 'fail') throw new Error('the place picked can\'t be written to');
      (window.__fakeSavedOut = window.__fakeSavedOut || []).push({name: args.name, mime: args.mime, size: u8.length, bytes: u8});
      return {saved: true, name: args.name};
    }
    // The Android app's busy notification (busy.js; shell's p37_busy): each
    // thing said kept in __fakeBusySaid (a text, or null for nothing under way).
    if(cmd === 'p37_busy'){
      if(!window.__fakeBusy) throw new Error('unknown command');
      (window.__fakeBusySaid = window.__fakeBusySaid || []).push(args.text);
      return null;
    }
    // An offering read by the shell (offering.js; shell 2.12.0's
    // p37_offering_read): with __fakeShellOffering = {api, key}, each read is
    // asked of the fake Google with the stand-in's own key (the page's is of
    // no use to it), and a read with a root and a path goes onto the end of
    // that file, which must be `at` bytes long. What was asked is kept in
    // __fakeOfferingReads. __fakeOfferingHeld: Google's hold on downloads,
    // as the shell sees it (HTTP 403 and a web page).
    if(cmd === 'p37_offering_read'){
      const o = window.__fakeShellOffering; if(!o) throw new Error('unknown command');
      if(!/^[\w-]{5,200}$/.test(args.file || '')) throw "not a Drive file's ID";
      const note = {file: args.file, details: !!args.details, start: args.start, end: args.end, root: args.root || null, path: args.path || null, at: args.at, bytes: 0};
      (window.__fakeOfferingReads = window.__fakeOfferingReads || []).push(note);
      if((args.root == null) !== (args.path == null)) throw 'a root and a path, or neither';
      if(args.root != null){ checkRel(args.path); const st = await statOf(args.root, args.path), n = st ? st.size : 0; if(args.at != null && n !== +args.at) throw 'the file is ' + n + ' bytes, not ' + args.at + ': a piece is missing or came twice'; }
      if(window.__fakeOfferingHeld && !args.details) return {status: 403, held: true, total: null, bytes: 0, body: btoa('<html>Sorry...</html>'), kind: 'text/html'};
      const headers = {};
      if(!args.details && (args.start != null || args.end != null)) headers.Range = 'bytes=' + (args.start || 0) + '-' + (args.end != null ? args.end - 1 : '');
      let res;
      try{ res = await fetch(o.api + '/drive/v3/files/' + args.file + '?' + (args.details ? 'fields=id' : 'alt=media') + '&key=' + encodeURIComponent(o.key), {headers}); }catch(e){ throw 'io: nothing answered'; }
      const u8 = new Uint8Array(await res.arrayBuffer()), kind = res.headers.get('Content-Type');
      note.bytes = u8.length; note.status = res.status;
      if(res.ok && args.root != null){ await writeFile(args.root, args.path, u8, true); return {status: res.status, held: false, total: null, bytes: u8.length, body: null, kind}; }
      let bin = ''; for(let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
      return {status: res.status, held: false, total: null, bytes: u8.length, body: btoa(bin), kind};
    }
    if(cmd === 'fs_remove' && args.root === 'outbox' && window.__fakeSaveOut){ delete (window.__fakeOutbox || {})[args.path]; return null; }
    switch(cmd){
      case 'p37_shell_info': return {version: '2.0.000', bridge: 2, links: !!window.__fakeShellLinks, pages: !!window.__fakeShellPages, device: true, updates: !!window.__fakeShellUpdates, zoom: !!window.__fakeShellZoom, zoom_min: window.__fakeShellZoomMin || undefined, disk_free: window.__fakeDiskFree != null, trash: window.__fakeShellTrash !== false, trash_files: window.__fakeShellTrashFiles !== false, files_choose: window.__fakeShellFilesChoose !== false, watch: true, append_range: !window.__fakeNoAppendRange, typed_path: !!window.__fakeShellTypedPath, opened: !!window.__fakeShellOpened, slow_route: !!window.__fakeShellSlowRoute, bytes_http: window.__fakeBytesHttp ? 'http://127.0.0.1:1/f4ke' : null, save_out: !!window.__fakeSaveOut, busy: !!window.__fakeBusy, close_seen: !!window.__fakeShellCloseSeen, silence: !!window.__fakeShellSilence, append_at: !!window.__fakeShellAppendAt, page_progress: !!window.__fakeShellPageProgress, update_progress: !!window.__fakeShellUpdateProgress, system: window.__fakeShellSystem || undefined, mp3_gain: !!window.__fakeShellMp3Gain, files_http: window.__fakeFilesHttp || null, offering: !!window.__fakeShellOffering};
      case 'p37_links_take': { if(!window.__fakeShellLinks) throw new Error('unknown command'); const w = linksWaiting; linksWaiting = []; return w; }
      case 'p37_opened_take': { if(!window.__fakeShellOpened) throw new Error('unknown command'); await openedAtStart; const w = openedWaiting; openedWaiting = []; return w; }
      // The Size setting, by the shell (2.4.000): what it was asked for is kept for the test.
      case 'p37_zoom': if(!window.__fakeShellZoom) throw new Error('unknown command'); (window.__fakeZooms = window.__fakeZooms || []).push(args.scale); return null;
      // The shell updating itself (shellupd.js): window.__fakeShellUpdates = {version, current} or null (none).
      case 'p37_shell_update_check': return window.__fakeShellUpdates ? (window.__fakeShellUpdates.version ? window.__fakeShellUpdates : null) : Promise.reject('not this shell');
      case 'p37_shell_update_install':
        // shellupdprog.js: a download in pieces with progress (shell 2.7.7), cancelled by p37_shell_update_cancel, or stalling (__fakeUpdateStalls).
        if(window.__fakeShellUpdateProgress){
          const total = 6 * 1048576; window.__fakeUpdateCancel = false;
          for(let got = 0; got < total; ){
            await new Promise(r=> setTimeout(r, 300));
            if(window.__fakeUpdateCancel) throw 'cancelled';
            if(window.__fakeUpdateStalls){ if(got >= 2 * 1048576){ await new Promise(r=> setTimeout(r, 1500)); throw 'the download stopped: nothing arrived for 60 s'; } }
            got += 1048576; for(const fn of listeners['p37-shell-update-progress'] || []) fn({payload: {got, total}});
          }
        }
        window.__fakeShellInstalled = (window.__fakeShellInstalled || 0) + 1; return null;
      case 'p37_shell_update_cancel': if(!window.__fakeShellUpdateProgress) throw new Error('unknown command'); window.__fakeUpdateCancel = true; return true;
      case 'p37_device_get': return JSON.parse(localStorage.getItem('__fakeDevice') || '{}');
      case 'p37_device_put': localStorage.setItem('__fakeDevice', JSON.stringify(args.values || {})); return null;
      case 'p37_page_info': return {running: '', bundled: '', ready: null, reverted: null, channel: 'test', enabled: false};
      case 'p37_page_ok': (window.__fakePageOk = window.__fakePageOk || []).push(Date.now()); return null;
      // pageprogress.js: the page's start getting on (shell 2.7.6).
      case 'p37_page_progress': if(!window.__fakeShellPageProgress) throw new Error('unknown command'); (window.__fakeProgress = window.__fakeProgress || []).push(Date.now()); return null;
      case 'p37_quit': window.__fakeQuits = (window.__fakeQuits || 0) + 1; return null;
      // closeseen.js: the page answering a close (shell 2.7.1), with the dialog's words.
      case 'p37_close_seen': if(!window.__fakeShellCloseSeen) throw new Error('unknown command'); (window.__fakeCloseSeen = window.__fakeCloseSeen || []).push(args && args.texts); return null;
      case 'fs_roots': return readRoots();
      case 'fs_root_default': {
        const r = await readRoots(), base = (r.place || DEFAULT_PLACE) + '/' + folderName(args.name);
        let p = base, n = 2; const taken = new Set(Object.values(r));
        while(taken.has(p) || await pathDir(p)) p = base + ' (' + (n++) + ')';
        await pathDir(p, true); r[args.id] = p; await writeRoots(r); return p;
      }
      // The libraries' place (files.rs, step 4); the system's dialog is
      // window.__fakeShellPick: a path under fake-shell/, or null (cancelled).
      case 'fs_place': { const r = await readRoots(); return {path: r.place || DEFAULT_PLACE, chosen: 'place' in r}; }
      case 'fs_place_default': { const r = await readRoots(); r.place = DEFAULT_PLACE; await writeRoots(r); await pathDir(DEFAULT_PLACE, true); return DEFAULT_PLACE; }
      case 'fs_root_choose': {
        const pick = window.__fakeShellPick; window.__fakeShellPicked = (window.__fakeShellPicked || 0) + 1;
        if(pick == null) return null;
        const r = await readRoots(); r[args.id] = pick; await writeRoots(r); await pathDir(pick, true); return pick;
      }
      // Shell 2.11.0: Choose files… (files.rs fs_files_choose): window.__fakeShellPickFiles, paths on the stand-in disk; their nearest common folder goes on the list as args.id, each file by its path inside it.
      case 'fs_files_choose': {
        if(window.__fakeShellFilesChoose === false) throw new Error('unknown command');
        window.__fakeFilesChooseArgs = args;
        const pick = window.__fakeShellPickFiles; if(!pick || !pick.length) return null;
        let base = null;
        for(const f of pick){ const dir = parts(f).slice(0, -1); if(!base){ base = dir; continue; } let i = 0; while(i < base.length && i < dir.length && base[i] === dir[i]) i++; base = base.slice(0, i); }
        const r = await readRoots(); r[args.id] = base.join('/'); await writeRoots(r);
        const files = [];
        for(const f of pick){ const at = parts(f).slice(base.length).join('/'); const st = await statOf(args.id, at); if(st && st.kind === 'file') files.push({at, size: st.size, modified: st.modified}); }
        return {path: base.join('/'), files};
      }
      // A folder used in place: where, there now, on another drive (Volumes/…).
      case 'fs_root_info': { const r = await readRoots(); if(!(args.id in r)) throw new Error('no folder called ' + args.id + ' on the list'); return {path: r[args.id], present: !!(await pathDir(r[args.id])), other_drive: /^Volumes\//.test(r[args.id])}; }
      // A library's folder follows its name (files.rs renamed_path).
      case 'fs_root_rename': {
        if(!/^lib-/.test(args.id)) throw new Error("only a library's folder");
        const r = await readRoots(), cur = r[args.id];
        if(cur == null) throw new Error('no folder called ' + args.id + ' on the list');
        const segs = parts(cur), base = segs.pop(), parentPath = segs.join('/'), want = folderName(args.name);
        const bare = base.replace(/ \(\d+\)$/, '');
        if(bare === want) return cur;
        // Not beside a copy of the same library that has the name (2.2.041).
        { const other = await pathDir((parentPath ? parentPath + '/' : '') + want), om = other && await markerOf(other); if(om && om.id === args.id.slice(4) && (parentPath ? parentPath + '/' : '') + want !== cur) return cur; }
        let to = (parentPath ? parentPath + '/' : '') + want, n = 2;
        if(base.toLowerCase() !== want.toLowerCase()) while(await pathDir(to)) to = (parentPath ? parentPath + '/' : '') + want + ' (' + (n++) + ')';
        const copy = async (from, into)=>{ for await (const [nm, h] of from.entries()){ if(h.kind === 'directory') await copy(h, await into.getDirectoryHandle(nm, {create: true})); else { const w = await (await into.getFileHandle(nm, {create: true})).createWritable(); await w.write(await h.getFile()); await w.close(); } } };
        const src = await pathDir(cur), parent = await pathDir(parentPath);
        const tmp = await parent.getDirectoryHandle('.renaming', {create: true});
        await copy(src, tmp); await parent.removeEntry(base, {recursive: true});
        await copy(tmp, await pathDir(to, true)); await parent.removeEntry('.renaming', {recursive: true});
        r[args.id] = to; await writeRoots(r); return to;
      }
      case 'fs_root_show': { const r = await readRoots(); if(!(args.id in r)) throw new Error('no folder called ' + args.id + ' on the list'); if(window.__fakeShellShowFails) throw new Error('no app here can show a folder'); window.__fakeShellShown = r[args.id]; return null; }
      // files.rs places_to_restore: the library's own record names its folders.
      case 'fs_places_restore': {
        const r = await readRoots(), libId = args.id.replace(/^lib-/, ''), lib = r[args.id];
        let rec = null;
        for(const at of [lib + "/37 Player's own files/state/places.json", lib + '/state/places.json']){ const segs = parts(at), nm = segs.pop(); const d = await pathDir(segs.join('/')); if(d){ try{ rec = JSON.parse(await (await (await d.getFileHandle(nm)).getFile()).text()); break; }catch(e){} } }
        let n = 0;
        for(const e of (rec && rec.value) || []){ if(!String(e.root).startsWith('in-' + libId + '-') || (r[e.root] && await pathDir(r[e.root])) || !(await pathDir(e.label))) continue; r[e.root] = e.label; n++; }
        await writeRoots(r); return n;
      }
      // A library's folder to the Trash (shell 2.5.2): here it's removed, and
      // its path noted in __fakeTrash.
      // The shell's watch (2.5.3): what a test put in __fakeWatch, once.
      case 'p37_watch': { (window.__fakeWatchAsks = window.__fakeWatchAsks || []).push(args ? args.maySleep : undefined); const r = window.__fakeWatch || {stalls: [], last_session: null}; window.__fakeWatch = null; return r; }
      case 'fs_root_trash': {
        if(!String(args.id).startsWith('lib-')) throw new Error("only a library's own folder");
        const r = await readRoots(); if(!(args.id in r)) throw new Error('no folder called ' + args.id + ' on the list');
        const d = await pathDir(r[args.id]); if(!d) return {present: false, bytes: 0, files: 0};
        if(!(await markerOf(d))) throw new Error("not a library's folder");
        let bytes = 0, files = 0;
        const walk = async dd=>{ for await (const [nm, h] of dd.entries()){ if(h.kind === 'directory') await walk(h); else { bytes += (await h.getFile()).size; files++; } } };
        await walk(d);
        if(!args.dry){ const segs = parts(r[args.id]), nm = segs.pop(); await (await pathDir(segs.join('/'))).removeEntry(nm, {recursive: true}); (window.__fakeTrash = window.__fakeTrash || []).push(r[args.id]); delete r[args.id]; await writeRoots(r); }
        return {present: true, bytes, files};
      }
      // A file or emptied folder of a folder used in place to the Trash (shell
      // 2.10.0). Gone from the stand-in disk and noted in __fakeTrashed (its full
      // path); __fakeNoTrash (a list of full paths' starts): "no Trash there".
      case 'fs_trash': {
        if(!String(args.root).startsWith('in-')) throw new Error('only in a folder used in place');
        const r = await readRoots(); if(!(args.root in r)) throw new Error('no folder called ' + args.root + ' on the list');
        const full = args.path ? r[args.root] + '/' + args.path : r[args.root];
        if((window.__fakeNoTrash || []).some(x=> full.startsWith(x))) throw new Error('no Trash on this drive');
        const segs = parts(full), nm = segs.pop(), parent = await pathDir(segs.join('/'));
        if(!parent) return false;
        let h = null; try{ h = await parent.getDirectoryHandle(nm); }catch(e){ try{ h = await parent.getFileHandle(nm); }catch(e2){ return false; } }
        if(h.kind === 'directory'){
          const empty = async d=>{ for await (const [n2, x] of d.entries()){ if(x.kind === 'directory'){ if(!(await empty(x))) return false; } else if(!/^(\.ds_store|thumbs\.db|desktop\.ini|\._.*)$/i.test(n2)) return false; } return true; };
          if(!(await empty(h))) throw new Error('something is still in it');
        }
        await parent.removeEntry(nm, {recursive: true});
        (window.__fakeTrashed = window.__fakeTrashed || []).push(full);
        if(!args.path){ delete r[args.root]; await writeRoots(r); }
        return true;
      }
      case 'fs_remove_if_empty': {
        const r = await readRoots(); if(!(args.id in r)) throw new Error('no folder called ' + args.id + ' on the list');
        const empty = async d=>{ for await (const [nm, h] of d.entries()){ if(h.kind === 'directory'){ if(!(await empty(h))) return false; } else if(!/^(\.ds_store|thumbs\.db|desktop\.ini|\._.*)$/i.test(nm)) return false; } return true; };
        const d = await pathDir(r[args.id]); if(!d || !(await empty(d))) return false;
        if(!args.dry){ const segs = parts(r[args.id]), nm = segs.pop(); await (await pathDir(segs.join('/'))).removeEntry(nm, {recursive: true}); delete r[args.id]; await writeRoots(r); }
        return true;
      }
      case 'fs_find_libraries': {
        const r = await readRoots(), base = r.place || DEFAULT_PLACE, d = await pathDir(base), out = [];
        if(d) for await (const [n, h] of d.entries()){
          if(h.kind !== 'directory') continue;
          const pth = base + '/' + n, m = await markerOf(h);
          // __fakeReadOnly: folders that can't be saved in; __fakeChanged: when each library record last changed.
          if(m) out.push({id: m.id, name: m.name, path: pth, writable: !(window.__fakeReadOnly || []).includes(pth), changed: (window.__fakeChanged || {})[pth] || 1});
        }
        out.sort((a, b)=> a.path < b.path ? -1 : 1);
        for(const f of out){
          const rid = 'lib-' + f.id; if(rid in r && await pathDir(r[rid])) continue;
          // Of copies: one that can be saved in, then the newest (as files.rs best_copy).
          const best = out.filter(g=> g.id === f.id).reduce((a, g)=> (g.writable - a.writable || g.changed - a.changed) > 0 ? g : a);
          r[rid] = best.path;
        }
        await writeRoots(r); return out;
      }
      case 'fs_root_use_found': {
        const r = await readRoots(), base = r.place || DEFAULT_PLACE;
        if(!String(args.path).startsWith(base + '/') || String(args.path).slice(base.length + 1).includes('/')) throw new Error("not a folder in the libraries' place");
        const d = await pathDir(args.path), m = d && await markerOf(d);
        if(!m || m.id !== args.id) throw new Error("not that library's folder");
        r['lib-' + args.id] = args.path; await writeRoots(r); return null;
      }
      case 'fs_root_choose_library': {
        if(window.__fakeShellNoChooser) throw new Error('no folder chooser here'); // (the phone and tablet apps)
        const pick = window.__fakeShellPick; window.__fakeShellPicked = (window.__fakeShellPicked || 0) + 1;
        if(pick == null) return null;
        const d = await pathDir(pick), m = d && await markerOf(d);
        if(!m) throw new Error('not a library folder');
        const r = await readRoots(); r['lib-' + m.id] = pick; await writeRoots(r); return {id: m.id, name: m.name, path: pick};
      }
      case 'fs_root_forget': { const r = await readRoots(); delete r[args.id]; await writeRoots(r); return null; }
      // Tauri's slower route (slowroute.js): window.__fakeSlowRoute set, the
      // bytes come as a list of numbers; a shell with slow_route answers
      // "slow", an older one refuses. Reads answer a plain list of numbers.
      // closeseen.js: writes held until window.__fakeWriteHold is cleared.
      case 'fs_write': while(window.__fakeWriteHold) await new Promise(r=> setTimeout(r, 100));
        if(window.__fakeSlowRoute){ if(!window.__fakeShellSlowRoute) throw "the file's bytes must be the body"; args = new Uint8Array(Array.from(args)); }
      { const root = decodeURIComponent(opts.headers['p37-root']), path = decodeURIComponent(opts.headers['p37-path']); checkRel(path);
        const adding = opts.headers['p37-append'] === '1', at = opts.headers['p37-at'];
        // appendtwice.js: shell 2.7.5's "p37-at" (refused when the file isn't that size); a piece that lands and then comes again
        // (__fakeLandTwice: landed, then the repeat refused), or an older shell that takes it twice (__fakeDoubleAppend).
        const sizeNow = async ()=>{ const st = await statOf(root, path); return st ? st.size : 0; };
        const refuse = async ()=>{ const n = await sizeNow(); throw 'the file is ' + n + ' bytes, not ' + at + ': a piece is missing or came twice'; };
        if(adding && at != null && window.__fakeShellAppendAt && (await sizeNow()) !== +at) await refuse();
        if(adding && window.__fakeDoubleAppend > 0){ window.__fakeDoubleAppend--; await writeFile(root, path, args, true); }
        if(adding && at != null && window.__fakeShellAppendAt && window.__fakeLandTwice > 0){ window.__fakeLandTwice--; await writeFile(root, path, args, true); await refuse(); }
        await writeFile(root, path, args, adding); window.__fakeShellWrites = (window.__fakeShellWrites || 0) + 1; window.__fakeShellWriteBytes = (window.__fakeShellWriteBytes || 0) + (args.byteLength || args.length || 0); window.__fakeShellBiggestWrite = Math.max(window.__fakeShellBiggestWrite || 0, args.byteLength || args.length || 0); return window.__fakeSlowRoute ? 'slow' : null; }
      case 'fs_stat': return statOf(args.root, args.path);
      // Shell 2.13.0: the room on the disk a library's folder is on (diskfree.js). "slow" never answers.
      case 'fs_disk_free': { if(window.__fakeDiskFree == null) throw new Error('unknown command'); window.__fakeDiskFreeAsked = args.root; if(window.__fakeDiskFree === 'slow') return new Promise(()=>{}); return {free: window.__fakeDiskFree, total: 500e9}; }
      // Shell 2.8.0 (mp3gain.rs): whether an MP3's frames can be turned as it's served; here, whether the page's own code finds frames at its start (mp3turnshell.js).
      case 'fs_mp3_turnable': { if(!window.__fakeShellMp3Gain) throw new Error('unknown command'); window.__fakeTurnableAsked = (window.__fakeTurnableAsked || 0) + 1; const f = await fileOf(args.root, args.path); return window.__mp3g.patch(new Uint8Array(await f.slice(0, 65536).arrayBuffer()), 0) > 0; }
      case 'fs_mkdir': await dirOf(args.root, args.path, true); return null;
      case 'fs_list': { if(window.__fakeListDelay) await new Promise(r=> setTimeout(r, window.__fakeListDelay)); // (a slow disk: placelook.js)
        if(window.__fakeListFail) throw new Error(window.__fakeListFail); // (a disk that can't be listed)
        const d = await dirOf(args.root, args.path, false), out = []; for await (const [n] of d.entries()){ const st = await statOf(args.root, args.path ? args.path + '/' + n : n); if(st) out.push(st); } return out.sort((a, b)=> a.name < b.name ? -1 : 1); }
      case 'fs_read': { if(window.__fakeReadFail && window.__fakeReadFail.test(args.path)) throw new Error('unreadable'); // (a file that can't be read: placelook.js)
        const f = await fileOf(args.root, args.path); const s = args.start || 0, e = args.end == null ? f.size : Math.min(args.end, f.size); window.__fakeShellReadBytes = (window.__fakeShellReadBytes || 0) + Math.max(0, e - s); const buf = await f.slice(s, e).arrayBuffer(); return window.__fakeSlowRoute ? Array.from(new Uint8Array(buf)) : buf; }
      case 'fs_tidy_leftovers': if(!window.__fakeShellAppendAt) throw new Error('unknown command'); window.__fakeTidied = (window.__fakeTidied || 0) + 1; return {files: 0, bytes: 0};
      case 'fs_remove': { if(!(await statOf(args.root, args.path))) return false; const {dir, name} = split(args.path); await (await dirOf(args.root, dir, false)).removeEntry(name, {recursive: !!args.recursive}); return true; }
      // A stretch of one file on the end of another (shell 2.5.3), counted in __fakeRangeCopies.
      case 'fs_append_range': {
        const toRoot = args.toRoot || args.to_root || args.root; checkRel(args.to);
        if(toRoot === args.root && args.to === args.from) throw new Error("a file can't be added to itself");
        const f = await fileOf(args.root, args.from);
        if(args.end < args.start || args.end > f.size) throw new Error('bytes ' + args.start + '..' + args.end + ' of a file of ' + f.size + ': the file changed');
        if(args.at != null && window.__fakeShellAppendAt){ const st = await statOf(toRoot, args.to), n = st ? st.size : 0; if(n !== args.at) throw 'the file is ' + n + ' bytes, not ' + args.at + ': a piece is missing or came twice'; }
        await writeFile(toRoot, args.to, f.slice(args.start, args.end), true);
        window.__fakeRangeCopies = (window.__fakeRangeCopies || 0) + 1; return null;
      }
      case 'fs_rename': case 'fs_copy': {
        const toRoot = args.toRoot || args.to_root || args.root;
        if(cmd === 'fs_copy' && !args.replace && await statOf(toRoot, args.to)) throw new Error('already there: ' + args.to);
        await writeFile(toRoot, args.to, await fileOf(args.root, args.from));
        if(cmd === 'fs_rename'){ const a = split(args.from); await (await dirOf(args.root, a.dir, false)).removeEntry(a.name); }
        return null;
      }
    }
    throw new Error('no such command in the stand-in shell: ' + cmd);
  };
  window.__TAURI_INTERNALS__ = {invoke};
  // Android's file server for the page's bytes (byteshttp.js; shell's
  // fileserver.rs on Android): with __fakeBytesHttp set, a PUT or GET to
  // bytes_http is done by fs_write or fs_read here, as the shell does them,
  // and counted (__fakeBytesPuts, __fakeBytesGets).
  if(window.__fakeBytesHttp){
    const base = 'http://127.0.0.1:1/f4ke/', realFetch = window.fetch.bind(window);
    window.fetch = async (url, init)=>{
      if(typeof url !== 'string' || !url.startsWith(base)) return realFetch(url, init);
      const rest = url.slice(base.length), cut = rest.indexOf('/');
      const root = decodeURIComponent(rest.slice(0, cut)), path = decodeURIComponent(rest.slice(cut + 1));
      const h = (init && init.headers) || {};
      try{
        if(init && init.method === 'PUT'){
          window.__fakeBytesPuts = (window.__fakeBytesPuts || 0) + 1;
          let body = init.body; if(body instanceof Blob) body = await body.arrayBuffer();
          const u8 = body instanceof Uint8Array ? body : new Uint8Array(body);
          if(root === 'outbox' && window.__fakeSaveOut){ // the shell's outbox (Android's Save to…), kept here in memory
            const box = window.__fakeOutbox = window.__fakeOutbox || {}, at = h['p37-append'] ? +h['p37-at'] : 0, old = h['p37-append'] ? (box[path] || new Uint8Array(0)) : new Uint8Array(0);
            if(at !== old.length) return new Response('the file is ' + old.length + ' bytes, not ' + at, {status: 500});
            const n = new Uint8Array(old.length + u8.length); n.set(old); n.set(u8, old.length); box[path] = n;
            return new Response(null, {status: 204});
          }
          const headers = {'p37-root': encodeURIComponent(root), 'p37-path': encodeURIComponent(path)};
          if(h['p37-append']) headers['p37-append'] = h['p37-append'];
          if(h['p37-at'] != null) headers['p37-at'] = h['p37-at'];
          await invoke('fs_write', u8, {headers, __fakeFromServer: true});
          return new Response(null, {status: 204});
        }
        window.__fakeBytesGets = (window.__fakeBytesGets || 0) + 1;
        const m = /^bytes=(\d+)-(\d*)$/.exec(h.Range || '');
        const args = {root, path, __fakeFromServer: true}; if(m){ args.start = +m[1]; if(m[2] !== '') args.end = +m[2] + 1; }
        const b = await invoke('fs_read', args);
        return new Response(b, {status: m ? 206 : 200});
      }catch(err){ return new Response(String(err && err.message || err), {status: init && init.method === 'PUT' ? 500 : 404}); }
    };
  }
  const listeners = {};
  window.__fakeEmit = (name, payload)=>{ for(const fn of listeners[name] || []) fn({payload}); };
  window.__TAURI__ = {core: {invoke, convertFileSrc: (path, scheme)=> scheme + '://localhost/' + path}, event: {listen: async (name, fn)=>{ (listeners[name] = listeners[name] || []).push(fn); return ()=>{}; }}};
  // A link that opened the app (shell 2.12.1): kept until the page asks, "p37-link-opened" sent.
  // One the app was "started by": sessionStorage __fakeLinkAtStart, taken once.
  window.__fakeLink = (url)=>{ window.__fakeShellLinks = true; linksWaiting.push(String(url)); for(const fn of listeners['p37-link-opened'] || []) fn({payload: null}); };
  try{ const at = sessionStorage.getItem('__fakeLinkAtStart'); if(at){ sessionStorage.removeItem('__fakeLinkAtStart'); window.__fakeShellLinks = true; linksWaiting.push(at); } }catch(e){}
  window.__fakeOpen = async (...paths)=>{
    for(const at of paths){
      const segs = parts(at), name = segs.pop(); let d = await top(); for(const x of segs) d = await d.getDirectoryHandle(x);
      const f = await (await d.getFileHandle(name)).getFile();
      let root = Object.keys(opened).find(k=> opened[k] === at); if(!root){ root = 'open-' + (Object.keys(opened).length + 1); opened[root] = at; }
      openedWaiting.push({root, path: name, size: f.size, modified: f.lastModified});
    }
    for(const fn of listeners['p37-files-opened'] || []) fn({payload: null});
  };
  // Files the app was "started with": localStorage __fakeOpenAtStart (a JSON list of paths), taken once.
  let openedAtStart = Promise.resolve();
  try{ const at = JSON.parse(localStorage.getItem('__fakeOpenAtStart') || 'null'); if(at){ localStorage.removeItem('__fakeOpenAtStart'); window.__fakeShellOpened = true; openedAtStart = window.__fakeOpen(...at).catch(e=> console.warn('fake open:', e)); } }catch(e){}
  // Reading a file by address (p37lib://localhost/<root>/<path>), as the
  // shell serves it: the stand-in hands the page the file itself.
  // An address's "/.p37type.<ext>" tail comes off, as shell 2.5.6 does (files::strip_type_suffix), and "/.p37gain.<n>.mp3" before it (shell 2.8.0); the paths asked for are kept for typedpath.js and mp3turnshell.js.
  window.__fileUrlPaths = [];
  window.__p37FileUrl = async (root, path)=>{ window.__fileUrlPaths.push(path);
    // A file that can't be read (`__fakeReadFail`) can't be read by address either: an address nothing answers (unreadimport.js).
    if(window.__fakeReadFail && window.__fakeReadFail.test(path)){ const u = URL.createObjectURL(new Blob([])); URL.revokeObjectURL(u); return u; }
    // Silence made to length (shell 2.7.4): 8 kHz 8-bit mono, as the shell makes it (silenceshell.js).
    if(root === '_silence'){ (window.__fakeSilences = window.__fakeSilences || []).push(+path); const n = Math.max(1, +path * 8), b = new ArrayBuffer(44 + n), v = new DataView(b), w = (o, t)=> [...t].forEach((c, i)=> v.setUint8(o + i, c.charCodeAt(0)));
      w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); new Uint8Array(b, 44).fill(128);
      if(window.__fakeSilenceBroken) return 'data:audio/wav;base64,AAAA'; window.__inFakeShell = true; try{ return URL.createObjectURL(new Blob([b], {type: 'audio/wav'})); } finally { window.__inFakeShell = false; } } const g = /\/\.p37gain\.(-?\d+)\.mp3$/.exec(path); if(g) path = path.slice(0, g.index); const m = /\/\.p37type\.[A-Za-z0-9]{1,5}$/.exec(path); const file = await fileOf(root, m ? path.slice(0, m.index) : path);
    // "/.p37gain.<n>.mp3" (shell 2.8.0): the MP3 turned as the shell turns it, with the page's own code (the same changes).
    if(g){ const b = new Uint8Array(await file.arrayBuffer()); window.__mp3g.patch(b, +g[1]); return URL.createObjectURL(new Blob([b], {type: 'audio/mpeg'})); }
    return URL.createObjectURL(file); };
  window.__fakeShell = {readRoots, fileOf, statOf};
})();
