const E = require('./engine.js');
let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const T=(id)=>({id,name:id,audioRev:'a'}); const PL=(id,order)=>({id,kind:'playlist',name:id,order,items:[]});
const F=(id,order,children)=>({id,kind:'folder',name:id,order,children});
const clone=x=>JSON.parse(JSON.stringify(x));
const shared={format:1,tracks:[],tree:[F('Classes',0,[PL('p1',0),PL('p5',1),PL('p2',2)])]};
const base={format:1,tracks:[],tree:[F('Classes',0,[PL('p1',0),PL('p2',1)])]};
const local=clone(base); local.tree[0].children[0].order=1; local.tree[0].children[1].order=0;
let r=E.syncMergePartial(base,local,shared,{});
const ord=d=>d.tree[0].children.map(n=>n.id).join(',');
console.log('shared', ord(r.doc), 'local', ord(r.local));
ok(ord(r.doc)==='p2,p5,p1' && ord(r.local)==='p2,p1', 'reorder here moves within the positions they hold');
let r2=E.syncMergePartial(r.base,r.local,r.doc,{});
ok(E.syncEq(r2.doc,r.doc) && E.syncEq(r2.local,r.local), 'stable on the next sync');
// unchanged local, shared reorders: local follows
const sh2=clone(r.doc); sh2.tree[0].children.forEach(n=>{ if(n.id==='p1') n.order=-1; });
let r3=E.syncMergePartial(r2.base,r2.local,sh2,{});
console.log('after shared reorder: local', ord(r3.local));
ok(ord(r3.local)==='p1,p2', 'shared reorder reaches this device');
// full merge: delete while sibling order changed elsewhere
const b={format:1,tracks:[],tree:[PL('a',0),PL('b',1),PL('c',2)]};
const l=clone(b); l.tree=l.tree.filter(n=>n.id!=='c');
const rm=clone(b); rm.tree.unshift(PL('new',0)); rm.tree.forEach((n,i)=>n.order=i);
const m=E.syncMerge(b,l,rm,{}).doc;
ok(!m.tree.some(n=>n.id==='c'), 'full sync: a deletion survives siblings moving elsewhere: '+m.tree.map(n=>n.id).join(','));
// Receive updates only with Only what I choose (2.12.021): the round asks
// with the device's base on both sides, so its part comes as the shared
// library has it and nothing of its own goes in.
{
  const IT=(id,ref,order)=>({id,kind:'track',refId:ref,order});
  const P=(id,order,items)=>Object.assign(PL(id,order),{items});
  const sh={format:1,tracks:[T('t1'),T('t2')],tree:[F('Classes',0,[P('p1',0,[IT('i1','t1',1)]),P('p2',1,[IT('i2','t2',1)])])]};
  const none={format:1,tracks:[],tree:[]};
  const m0=E.syncMergePartial(none,none,sh,{});
  ok(!m0.local.tree.length && !m0.local.tracks.length, 'receive only: holding nothing, nothing comes');
  const held={format:1,tracks:[T('t1')],tree:[F('Classes',0,[P('p1',0,[IT('i1','t1',1)])])]};
  const sh2=clone(sh); sh2.tracks.push(T('t3')); sh2.tracks[0].name='T one';
  sh2.tree[0].children[0].name='P one'; sh2.tree[0].children[0].items.push(IT('i3','t3',2)); sh2.tree[0].children.push(P('p3',2,[IT('i4','t2',1)]));
  const m1=E.syncMergePartial(held,held,sh2,{});
  const pls=d=>(d.tree[0]?d.tree[0].children:[]).map(n=>n.name+'['+(n.items||[]).map(it=>it.refId).join(' ')+']').join(','), trs=d=>d.tracks.map(t=>t.id+':'+t.name).sort().join(',');
  console.log('receive only: here', pls(m1.local), '|', trs(m1.local));
  ok(pls(m1.local)==='P one[t1 t3]' && trs(m1.local)==='t1:T one,t3:t3', 'receive only: what it holds follows the shared library (a name, a new track, a track\'s details); what it doesn\'t hold stays away');
  ok(E.syncEq(m1.doc,sh2), 'receive only: the merge leaves the shared library as it is');
  const m1b=E.syncMergePartial(m1.base,m1.base,sh2,{});
  ok(E.syncEq(m1b.local,m1.local), 'receive only: stable on the next round');
  const sh3=clone(sh2); sh3.tree[0].children=sh3.tree[0].children.filter(n=>n.id!=='p1'); sh3.tree[0].children.forEach((n,i)=>n.order=i);
  const m2=E.syncMergePartial(m1.base,m1.base,sh3,{});
  ok(!pls(m2.local).includes('P one') && E.syncEq(m2.doc,sh3), 'receive only: a playlist deleted in the shared library goes from here: '+(pls(m2.local)||'(none)'));
}
console.log(fails? fails+' FAILED':'ALL OK');
