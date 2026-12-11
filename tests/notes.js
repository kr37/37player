// The project's notes stay readable (30 Nov 2026, docs/PLAN-notes.md).
// NOTES.md grew to 582 KB because every release entry went into it; the
// record now lives in docs/history/, and this fails when a file that is
// meant to be read whole has grown past what a session can read, when
// NOTES.md or CLAUDE.md names a notes file that isn't there, or when a
// topic file names a function the code no longer has. Over a limit
// means something belongs in docs/history/.
//   node notes.js
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const KB = 1024, bad = [];
const size = f => fs.statSync(path.join(root, f)).size;
const limit = (f, kb) => { const s = size(f); if(s > kb * KB) bad.push(f + ' is ' + Math.round(s / KB) + ' KB (limit ' + kb + ')'); };
limit('CLAUDE.md', 10);
limit('NOTES.md', 40);
limit('TODO.md', 30); // 20 until 10 Dec 2026 (kr37: "Let's bump TODO.md's limit up to 30kb")
const notes = fs.readdirSync(path.join(root, 'docs', 'notes')).filter(f => f.endsWith('.md'));
notes.forEach(f => limit('docs/notes/' + f, 60));
// every topic file that NOTES.md or CLAUDE.md names exists, unless NOTES.md says it isn't written yet
const notesMd = fs.readFileSync(path.join(root, 'NOTES.md'), 'utf8');
const unwritten = new Set([...notesMd.matchAll(/`([a-z-]+\.md)` \(not written yet\)/g)].map(m => m[1]));
for(const f of ['NOTES.md', 'CLAUDE.md']){
  const text = fs.readFileSync(path.join(root, f), 'utf8');
  for(const m of text.matchAll(/`([a-z-]+\.md)`/g)){
    if(unwritten.has(m[1]) || notes.includes(m[1]) || m[1] === 'shell.md') continue;   // shell.md: docs/history/, on desktop only
    bad.push(f + ' names docs/notes/' + m[1] + ', which is not there');
  }
}
// every function or constant a rewritten topic file names is still in the
// code (a file not yet rewritten says "Moved word for word" and is skipped).
// A name that lives only in the shell goes on a line in that file:
// <!-- names not in the page: a, b -->
const code = ['37-player.html', 'sync.php', 'token.php', 'restore.php', 'feedback.php', 'manifest.php', 'sw.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
for(const f of notes){
  const text = fs.readFileSync(path.join(root, 'docs', 'notes', f), 'utf8');
  if(text.includes('Moved word for word from NOTES.md')) continue;
  const allowed = new Set([...text.matchAll(/<!-- names not in the page: ([^>]*?) -->/g)].flatMap(m => m[1].split(',').map(s => s.trim())));
  const gone = new Set();
  for(const m of text.matchAll(/`([A-Za-z_$][A-Za-z0-9_$]*)(?:\(\))?`/g)){
    const n = m[1];
    if(n.length < 6 || !(/[a-z][A-Z]/.test(n) || n.includes('_'))) continue;
    if(!code.includes(n) && !allowed.has(n)) gone.add(n);
  }
  if(gone.size) bad.push('docs/notes/' + f + ' names what the code no longer has: ' + [...gone].join(', '));
}
// every history entry has its Topics line
for(const f of fs.readdirSync(path.join(root, 'docs', 'history')).filter(f => f.endsWith('.md'))){
  const lines = fs.readFileSync(path.join(root, 'docs', 'history', f), 'utf8').split('\n');
  lines.forEach((l, i) => { if(l.startsWith('### ') && !(lines[i + 1] || '').startsWith('Topics: ')) bad.push('docs/history/' + f + ' line ' + (i + 1) + ': an entry without its Topics line'); });
}
console.log((bad.length ? 'FAIL ' : 'ok   ') + 'the notes: sizes, files named, names still in the code, Topics lines' + (bad.length ? ': ' + bad.join('; ') : ' (' + notes.length + ' topic files)'));
console.log(bad.length ? '1 FAILED' : 'ALL OK');
