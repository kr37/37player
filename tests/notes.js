// The project's notes stay readable (30 Nov 2026, desktop/PLAN-notes.md).
// NOTES.md grew to 582 KB because every release entry went into it; the
// record now lives in docs/history/, and this fails when a file that is
// meant to be read whole has grown past what a session can read, or when
// NOTES.md or CLAUDE.md names a notes file that isn't there. Over a limit
// means something belongs in docs/history/.
//   node notes.js
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const KB = 1024, bad = [];
const size = f => fs.statSync(path.join(root, f)).size;
const limit = (f, kb) => { const s = size(f); if(s > kb * KB) bad.push(f + ' is ' + Math.round(s / KB) + ' KB (limit ' + kb + ')'); };
limit('CLAUDE.md', 10);
limit('NOTES.md', 40);
limit('TODO.md', 20);
const notes = fs.readdirSync(path.join(root, 'docs', 'notes')).filter(f => f.endsWith('.md'));
notes.forEach(f => limit('docs/notes/' + f, 60));
// every topic file that NOTES.md or CLAUDE.md names exists, unless NOTES.md says it isn't written yet
const notesMd = fs.readFileSync(path.join(root, 'NOTES.md'), 'utf8');
const unwritten = new Set([...notesMd.matchAll(/`([a-z-]+\.md)` \(not written yet\)/g)].map(m => m[1]));
for(const f of ['NOTES.md', 'CLAUDE.md']){
  const text = fs.readFileSync(path.join(root, f), 'utf8');
  for(const m of text.matchAll(/`([a-z-]+\.md)`/g)){
    if(unwritten.has(m[1]) || notes.includes(m[1])) continue;
    bad.push(f + ' names docs/notes/' + m[1] + ', which is not there');
  }
}
// every history entry has its Topics line
for(const f of fs.readdirSync(path.join(root, 'docs', 'history')).filter(f => f.endsWith('.md'))){
  const lines = fs.readFileSync(path.join(root, 'docs', 'history', f), 'utf8').split('\n');
  lines.forEach((l, i) => { if(l.startsWith('### ') && !(lines[i + 1] || '').startsWith('Topics: ')) bad.push('docs/history/' + f + ' line ' + (i + 1) + ': an entry without its Topics line'); });
}
console.log((bad.length ? 'FAIL ' : 'ok   ') + 'the notes: sizes, files named, Topics lines' + (bad.length ? ': ' + bad.join('; ') : ' (' + notes.length + ' topic files)'));
console.log(bad.length ? '1 FAILED' : 'ALL OK');
