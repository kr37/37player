// Serves <folder>/www to this machine and its network (a tablet or a phone
// on the same Wi-Fi opens the page from here) and takes POST /report, one
// line of JSON each, into <folder>/report.log.   node server.js <folder> <port>
const http = require('http'), fs = require('fs'), path = require('path');
const DIR = process.argv[2], PORT = +process.argv[3];
http.createServer((q, s)=>{
  if(q.method === 'GET') fs.appendFile(path.join(DIR, 'asked.log'), (q.socket.remoteAddress === '127.0.0.1' || q.socket.remoteAddress === '::1' || q.socket.remoteAddress === '::ffff:127.0.0.1' ? 'here' : 'another device') + ' ' + q.url.split('#')[0] + '\n', ()=>{});
  if(q.method === 'POST' && q.url === '/report'){ let b = ''; q.on('data', c=> b += c); q.on('end', ()=>{ fs.appendFileSync(path.join(DIR, 'report.log'), b + '\n'); s.writeHead(204); s.end(); }); return; }
  // /t: the short address typed by hand on a tablet; trial.js writes where it leads.
  if(q.url === '/t'){ let to = null; try{ to = fs.readFileSync(path.join(DIR, 't.url'), 'utf8').trim(); }catch(err){} s.writeHead(to ? 302 : 404, to ? {Location: to, 'Cache-Control': 'no-store'} : {}); return s.end(); }
  const f = path.join(DIR, 'www', decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''));
  fs.stat(f, (err, st)=>{
    if(err || !st.isFile()){ s.writeHead(404); return s.end(); }
    s.writeHead(200, {'Content-Type': /\.html$/.test(f) ? 'text/html; charset=utf-8' : 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-store'});
    fs.createReadStream(f).pipe(s);
  });
}).listen(PORT, '0.0.0.0');
