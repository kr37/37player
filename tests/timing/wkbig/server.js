// Serves <folder>/www on this machine only (with Range, as sync.php answers
// for a piece) and takes POST /report, one line of JSON each, into
// <folder>/report.log.   node server.js <folder> <port>
const http = require('http'), fs = require('fs'), path = require('path');
const DIR = process.argv[2], PORT = +process.argv[3];
const serve = (q, s)=>{
  if(q.method === 'POST' && q.url === '/report'){ let b = ''; q.on('data', c=> b += c); q.on('end', ()=>{ fs.appendFileSync(path.join(DIR, 'report.log'), b + '\n'); s.writeHead(204); s.end(); }); return; }
  const f = path.join(DIR, 'www', decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''));
  fs.stat(f, (err, st)=>{
    if(err || !st.isFile()){ s.writeHead(404); return s.end(); }
    const m = /bytes=(\d+)-(\d+)/.exec(q.headers.range || '');
    if(m){ const a = +m[1], b = Math.min(+m[2], st.size - 1); s.writeHead(206, {'Content-Type': 'application/octet-stream', 'Content-Length': b - a + 1, 'Content-Range': 'bytes ' + a + '-' + b + '/' + st.size, 'Cache-Control': 'no-store'}); return fs.createReadStream(f, {start: a, end: b}).pipe(s); }
    s.writeHead(200, {'Content-Type': /\.html$/.test(f) ? 'text/html; charset=utf-8' : 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-store'});
    fs.createReadStream(f).pipe(s);
  });
};
for(const host of ['127.0.0.1', '::1']) http.createServer(serve).listen(PORT, host);
