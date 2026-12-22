// A fake Google, for tests only: just enough of Drive API v3, the OAuth
// sign-in page and the token endpoint for 37 Player's Google Drive libraries.
//   const g = require('./fake-google'); const srv = g.start(8872);
//   srv.files (Map), srv.expireAccess(), srv.revokeRefresh(), srv.grant(token)
//   Accounts: sign-in picks login_hint, else srv.account; srv.forceAccount
//   overrides both (someone picking another account). srv.lastAuth: the
//   sign-in page's query.
//   Sharing by link (offerings, 2.11.037): permissions.create {type: anyone}
//   on a file and permissions.delete anyoneWithLink, with a token; and reads
//   with the API key and no token (`key=` on the address, srv.key): a
//   file's details and contents, only while it is shared by link, without
//   its parents or appProperties, and without Content-Range for the page to
//   read, as Google answers Safari. srv.slowDown = n: the next n sharing
//   calls are answered "slow down" (403 userRateLimitExceeded);
//   srv.shareFailAfter = n: after n more sharing calls, each one fails (500).
//   srv.keyReads: the key's reads, as "GET <path>"; srv.keyDownNext, with srv.keyDownParent: the next that many files of that folder fail with 503; srv.keyUnreadableNext, with srv.keyUnreadableParent: the next that many files of that folder get such an answer; srv.keyUnreadable: a file's contents get an answer no page may read (srv.keyUnread counts them); srv.keyDown: they fail
//   (503); srv.keyHoldParent = <folder id>: reads of its files wait for
//   srv.keyHoldRelease().
const http = require('http'), url = require('url'), crypto = require('crypto');
function start(port){
  const files = new Map(); let seq = 0;
  const access = new Set(), refresh = new Set(); let tokSeq = 0;
  const sessions = new Map();
  const who = new Map(); // code, access or refresh token → account
  const newId = ()=> 'f' + (++seq).toString(36) + crypto.randomBytes(3).toString('hex');
  const now = ()=> new Date(Date.now() + seq).toISOString(); // distinct, increasing
  // A folder shared by link (set in a test: files.get(id).anyone = true) opens all inside it: openAbove(f) is that folder, or null.
  const openAbove = (f)=>{ let p = f; for(let i = 0; i < 10; i++){ const par = (p.parents || []).map(id=> files.get(id)).find(Boolean); if(!par) return null; if(par.anyone) return par; p = par; } return null; };
  const meta = (f, fields)=>{ const o = {id: f.id, name: f.name, mimeType: f.mimeType, parents: f.parents, appProperties: f.appProperties, createdTime: f.createdTime, modifiedTime: f.modifiedTime, size: f.data ? String(f.data.length) : undefined, trashed: f.trashed, permissions: (f.anyone || openAbove(f) ? [{id: 'anyoneWithLink', type: 'anyone', role: 'reader'}] : []).concat([{id: 'owner1', type: 'user', role: 'owner'}])}; return o; };
  function matches(f, q){
    if(!q) return true;
    const ok = [];
    q.replace(/'((?:[^'\\]|\\.)*)' in parents/g, (_, id)=>{ ok.push((f.parents || []).includes(id)); return ''; });
    if(/trashed=false/.test(q)) ok.push(!f.trashed);
    const nm = q.match(/name='((?:[^'\\]|\\.)*)'/); if(nm) ok.push(f.name === nm[1].replace(/\\(.)/g, '$1'));
    const nc = q.match(/name contains '((?:[^'\\]|\\.)*)'/); if(nc) ok.push(f.name.startsWith(nc[1]));
    const mt = q.match(/mimeType='([^']*)'/); if(mt) ok.push(f.mimeType === mt[1]);
    const ap = q.match(/appProperties has \{ key='([^']*)' and value='([^']*)' \}/); if(ap) ok.push(!!f.appProperties && f.appProperties[ap[1]] === ap[2]);
    return ok.every(Boolean);
  }
  const body = req=> new Promise(r=>{ const c = []; req.on('data', d=> c.push(d)); req.on('end', ()=> r(Buffer.concat(c))); });
  const send = (res, code, obj, headers)=>{ res.writeHead(code, Object.assign({'Content-Type': 'application/json'}, headers || {})); res.end(obj === undefined ? '' : typeof obj === 'string' || Buffer.isBuffer(obj) ? obj : JSON.stringify(obj)); };
  const create = (m, data)=>{ const f = {id: newId(), name: m.name, mimeType: m.mimeType || 'application/octet-stream', parents: m.parents || [], appProperties: m.appProperties, createdTime: now(), modifiedTime: now(), data: data || null, trashed: false}; files.set(f.id, f); return f; };
  const srv = http.createServer(async (req, res)=>{
    const u = url.parse(req.url, true), p = u.pathname, q = u.query;
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Content-Range, X-Upload-Content-Type, X-Upload-Content-Length, Range');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Expose-Headers', 'Location, Range, Content-Range');
    if(req.method === 'OPTIONS'){ res.writeHead(204); return res.end(); }
    // ---- OAuth (no Authorization)
    if(p === '/o/oauth2/v2/auth'){ srv.lastAuth = q; const code = 'CODE' + (tokSeq + 1); who.set(code, srv.forceAccount || q.login_hint || srv.account); res.writeHead(302, {Location: q.redirect_uri + '?code=CODE' + (++tokSeq) + '&state=' + encodeURIComponent(q.state)}); return res.end(); }
    if(p === '/token' && req.method === 'POST'){
      const form = new URLSearchParams((await body(req)).toString());
      if(form.get('client_secret') !== 'test-secret') return send(res, 401, {error: 'invalid_client'});
      if(form.get('grant_type') === 'authorization_code'){ const acct = who.get(form.get('code')) || srv.account; const a = 'acc' + (++tokSeq), r = 'ref' + tokSeq; access.add(a); refresh.add(r); who.set(a, acct); who.set(r, acct); return send(res, 200, {access_token: a, refresh_token: r, expires_in: 3600}); }
      if(form.get('grant_type') === 'refresh_token'){ if(!refresh.has(form.get('refresh_token'))) return send(res, 400, {error: 'invalid_grant'}); const a = 'acc' + (++tokSeq); access.add(a); who.set(a, who.get(form.get('refresh_token'))); return send(res, 200, {access_token: a, expires_in: 3600}); }
      return send(res, 400, {error: 'unsupported_grant_type'});
    }
    // ---- Drive with the API key and nobody signed in: only what is shared by link
    if(!req.headers.authorization && q.key !== undefined){
      if(q.key !== srv.key) return send(res, 400, {error: {code: 400, message: 'API key not valid. Please pass a valid API key.', errors: [{reason: 'badRequest'}]}});
      if(srv.keyDown) return send(res, 503, {error: {code: 503, message: 'Backend Error'}});
      // srv.keyUnreadable: a file's contents are answered with a page no other site may read (no CORS headers), its details as ever
      { const uf = srv.keyUnreadableNext > 0 && q.alt === 'media' && files.get(decodeURIComponent((p.match(/^\/drive\/v3\/files\/([^/]+)$/) || [])[1] || ''));
        const df = srv.keyDownNext > 0 && q.alt === 'media' && files.get(decodeURIComponent((p.match(/^\/drive\/v3\/files\/([^/]+)$/) || [])[1] || ''));
        if(df && df.parents.includes(srv.keyDownParent)){ srv.keyDownNext--; return send(res, 503, {error: {code: 503, message: 'Backend Error'}}); }
        if(uf && uf.parents.includes(srv.keyUnreadableParent) && req.headers['sec-fetch-mode'] !== 'no-cors'){ srv.keyUnreadableNext--; res.removeHeader('Access-Control-Allow-Origin'); return send(res, 403, '<html><body>Sorry...</body></html>', {'Content-Type': 'text/html'}); } }
      if(srv.keyUnreadable && q.alt === 'media'){ srv.keyUnread = (srv.keyUnread || 0) + 1; res.removeHeader('Access-Control-Allow-Origin'); return send(res, 403, '<html><body>Sorry...</body></html>', {'Content-Type': 'text/html'}); }
      const km = p.match(/^\/drive\/v3\/files\/([^/]+)$/), kf = km && files.get(decodeURIComponent(km[1]));
      if(req.method !== 'GET' || !km) return send(res, 403, {error: {code: 403, message: 'The request is missing a valid API key or sign-in for this.'}});
      srv.keyReads.push('GET ' + p + (q.alt === 'media' ? '?alt=media' : ''));
      if(kf && q.alt === 'media' && srv.keyHoldParent && kf.parents.includes(srv.keyHoldParent)) await new Promise(r=> srv.keyHeld.push(r)); // (held until keyHoldRelease; what it then finds is answered)
      if(!kf || kf.trashed || !(kf.anyone || openAbove(kf))) return send(res, 404, {error: {code: 404, message: 'File not found: ' + km[1] + '.', errors: [{reason: 'notFound'}]}});
      res.setHeader('Access-Control-Expose-Headers', 'Location, Range'); // (no Content-Range)
      if(q.alt === 'media'){
        const data = kf.data || Buffer.alloc(0), r = (req.headers.range || '').match(/bytes=(\d*)-(\d*)/);
        if(r){ const s = r[1] === '' ? data.length - parseInt(r[2], 10) : parseInt(r[1], 10), e = r[2] === '' || r[1] === '' ? data.length - 1 : Math.min(parseInt(r[2], 10), data.length - 1);
          if(s >= data.length) return send(res, 416, {error: {code: 416, message: 'Requested range not satisfiable'}});
          return send(res, 206, data.slice(s, e + 1), {'Content-Type': 'application/octet-stream', 'Content-Range': `bytes ${s}-${e}/${data.length}`}); }
        return send(res, 200, data, {'Content-Type': 'application/octet-stream'});
      }
      return send(res, 200, {id: kf.id, name: kf.name, mimeType: kf.mimeType, size: kf.data ? String(kf.data.length) : undefined});
    }
    // ---- Drive (Bearer token)
    const tok = (req.headers.authorization || '').replace(/^Bearer /, '');
    if(!access.has(tok)) return send(res, 401, {error: {code: 401, message: 'Invalid Credentials'}});
    srv.calls.push(req.method + ' ' + p);
    if(p === '/drive/v3/about' && req.method === 'GET') return send(res, 200, {user: {emailAddress: who.get(tok) || srv.account}, storageQuota: {limit: String(srv.limit || 15e9), usage: String(srv.full ? (srv.limit || 15e9) : 5e9)}});
    // A full Drive (srv.full): anything that would add or grow a file is refused, as Google does.
    if(srv.full && !/\/permissions/.test(p) && (req.method === 'POST' || req.method === 'PUT' || (req.method === 'PATCH' && /^\/upload\//.test(p)))) return send(res, 403, {error: {code: 403, message: "The user's Drive storage quota has been exceeded.", errors: [{reason: 'storageQuotaExceeded', domain: 'usageLimits'}]}});
    if(p === '/drive/v3/files' && req.method === 'GET'){
      let list = [...files.values()].filter(f=> matches(f, q.q));
      if(/name desc/.test(q.orderBy || '')) list.sort((a, b)=> a.name < b.name ? 1 : a.name > b.name ? -1 : 0);
      const start = parseInt(q.pageToken || '0', 10), size = Math.min(parseInt(q.pageSize || '100', 10), 1000);
      const page = list.slice(start, start + size);
      return send(res, 200, Object.assign({files: page.map(f=> meta(f))}, start + size < list.length ? {nextPageToken: String(start + size)} : {}));
    }
    if(p === '/drive/v3/files' && req.method === 'POST'){ const m = JSON.parse((await body(req)).toString() || '{}'); return send(res, 200, meta(create(m))); }
    // Sharing by link: on, and off again.
    let m = p.match(/^\/drive\/v3\/files\/([^/]+)\/permissions(?:\/([^/]+))?$/);
    if(m){
      const f = files.get(decodeURIComponent(m[1]));
      if(srv.slowDown > 0){ srv.slowDown--; return send(res, 403, {error: {code: 403, message: 'User rate limit exceeded.', errors: [{reason: 'userRateLimitExceeded', domain: 'usageLimits'}]}}); }
      if(!f) return send(res, 404, {error: {code: 404, message: 'File not found'}});
      if(srv.shareFailAfter != null){ if(srv.shareFailAfter <= 0) return send(res, 500, {error: {code: 500, message: 'Internal Error'}}); srv.shareFailAfter--; }
      if(req.method === 'POST' && !m[2]){
        const b = JSON.parse((await body(req)).toString() || '{}');
        if(b.type !== 'anyone' || b.role !== 'reader') return send(res, 400, {error: {code: 400, message: 'fake-google: only {type: anyone, role: reader}'}});
        // Under a folder shared by link, Drive gives the file nothing of its own (seen 21 Dec 2026: such files closed with their folder). srv.shareLies: answered as done, and nothing opened.
        if(!openAbove(f) && !(srv.shareLies > 0 && srv.shareLies--)) f.anyone = true;
        srv.shares.push('on ' + f.name);
        return send(res, 200, {id: 'anyoneWithLink'});
      }
      if(req.method === 'DELETE' && m[2] === 'anyoneWithLink'){
        if(openAbove(f)){ srv.shares.push('refused ' + f.name); return send(res, 403, {error: {code: 403, message: 'The authenticated user cannot delete the permission. If the permission is inherited, limited access must be leveraged (https://developers.google.com/workspace/drive/api/guides/limited-expansive-access).', errors: [{reason: 'cannotDeletePermission', domain: 'global'}]}}); }
        if(!f.anyone) return send(res, 404, {error: {code: 404, message: 'Permission not found: anyoneWithLink.'}});
        f.anyone = false; srv.shares.push('off ' + f.name);
        return send(res, 204);
      }
      return send(res, 400, {error: 'fake-google: unknown ' + req.method + ' ' + p});
    }
    m = p.match(/^\/drive\/v3\/files\/([^/]+)$/);
    if(m){
      const f = files.get(decodeURIComponent(m[1]));
      if(!f) return send(res, 404, {error: {code: 404, message: 'File not found'}});
      if(req.method === 'DELETE'){ files.delete(f.id); return send(res, 204); }
      if(req.method === 'PATCH'){ const b = JSON.parse((await body(req)).toString() || '{}'); if(b.appProperties){ f.appProperties = Object.assign({}, f.appProperties, b.appProperties); Object.keys(b.appProperties).forEach(k=>{ if(b.appProperties[k] === null) delete f.appProperties[k]; }); } /* (null takes one away, as Drive does) */ if(b.name) f.name = b.name; if('trashed' in b) f.trashed = !!b.trashed; f.modifiedTime = now(); return send(res, 200, meta(f)); }
      if(q.alt === 'media'){
        const data = f.data || Buffer.alloc(0), r = (req.headers.range || '').match(/bytes=(\d*)-(\d*)/);
        if(r){ const s = r[1] === '' ? data.length - parseInt(r[2], 10) : parseInt(r[1], 10), e = r[2] === '' || r[1] === '' ? data.length - 1 : Math.min(parseInt(r[2], 10), data.length - 1);
          return send(res, 206, data.slice(s, e + 1), {'Content-Type': 'application/octet-stream', 'Content-Range': `bytes ${s}-${e}/${data.length}`}); }
        return send(res, 200, data, {'Content-Type': 'application/octet-stream'});
      }
      return send(res, 200, meta(f));
    }
    if(p === '/upload/drive/v3/files' && req.method === 'POST' && q.uploadType === 'multipart'){
      const b = await body(req), boundary = (req.headers['content-type'] || '').match(/boundary=(.+)$/)[1];
      const parts = []; let i = 0; const sep = Buffer.from('--' + boundary);
      while((i = b.indexOf(sep, i)) >= 0){ const j = b.indexOf(sep, i + sep.length); if(j < 0) break; parts.push(b.slice(i + sep.length, j)); i = j; }
      const body2 = x=>{ const k = x.indexOf('\r\n\r\n'); return x.slice(k + 4, x.length - 2); };
      const md = JSON.parse(body2(parts[0]).toString()), data = body2(parts[1]);
      srv.uploads.push({kind: 'multipart', name: md.name, size: data.length});
      return send(res, 200, meta(create(md, data)));
    }
    if(p === '/upload/drive/v3/files' && req.method === 'POST' && q.uploadType === 'resumable'){
      const md = JSON.parse((await body(req)).toString()), id = 'up' + (++seq);
      sessions.set(id, {md, total: parseInt(req.headers['x-upload-content-length'], 10), chunks: [], got: 0});
      res.writeHead(200, {Location: `http://127.0.0.1:${port}/upload/drive/v3/files?uploadType=resumable&upload_id=${id}`}); return res.end();
    }
    if(p === '/upload/drive/v3/files' && req.method === 'PUT' && q.upload_id){
      const s = sessions.get(q.upload_id), b = await body(req);
      if(!s) return send(res, 404, {error: 'no session'});
      const cr = (req.headers['content-range'] || '').match(/bytes (\d+)-(\d+)\/(\d+)|bytes \*\/(\d+)/);
      if(cr && cr[1] !== undefined){ if(parseInt(cr[1], 10) !== s.got) return send(res, 400, {error: 'bad offset'}); s.chunks.push(b); s.got += b.length; srv.uploads.push({kind: 'chunk', name: s.md.name, size: b.length}); }
      if(s.got >= s.total){ const f = create(s.md, Buffer.concat(s.chunks)); sessions.delete(q.upload_id); return send(res, 200, meta(f)); }
      res.writeHead(308, s.got ? {Range: `bytes=0-${s.got - 1}`} : {}); return res.end();
    }
    m = p.match(/^\/upload\/drive\/v3\/files\/([^/]+)$/);
    if(m && req.method === 'PATCH'){ const f = files.get(decodeURIComponent(m[1])); if(!f) return send(res, 404, {}); f.data = await body(req); f.modifiedTime = now(); return send(res, 200, meta(f)); }
    send(res, 400, {error: 'fake-google: unknown ' + req.method + ' ' + p});
  });
  srv.account = 'center@example.org'; srv.forceAccount = null; srv.lastAuth = null;
  srv.files = files; srv.calls = []; srv.uploads = [];
  srv.key = 'test-key'; srv.keyReads = []; srv.shares = []; srv.slowDown = 0; srv.keyDown = false; srv.shareFailAfter = null; srv.shareLies = 0;
  srv.keyHoldParent = null; srv.keyHeld = []; srv.keyHoldRelease = ()=>{ srv.keyHeld.splice(0).forEach(r=> r()); }; // the key's reads of files in this folder wait
  // Everything made so far, made `ms` earlier (the tidy-up's cutoffs, drive.js).
  srv.ageAll = (ms)=>{ for(const f of files.values()) f.createdTime = new Date(Date.parse(f.createdTime) - ms).toISOString(); };
  srv.grant = (token)=> access.add(token); // a test's own access token (bigfile.js)
  srv.expireAccess = ()=> access.clear();
  srv.revokeRefresh = ()=>{ refresh.clear(); access.clear(); };
  srv.listen(port, '127.0.0.1');
  return srv;
}
module.exports = {start};
