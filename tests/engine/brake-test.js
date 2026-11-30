// The brake on big removals (2.8.005): what a sync would take away from a
// device (syncRemovals), when that's too many to take without asking
// (syncRemovalIsBig), and "Keep them, and put them back in the shared
// library" (syncBaseWithout: the merge then keeps them and sends them up).
const E = require('./engine.js');
let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const T=(id,name,extra)=>Object.assign({id,name,audioRev:'a',fileSize:100,duration:60},extra||{});
const PL=(id,name,order,items)=>({id,kind:'playlist',name,order,items:items.map((r,i)=>({id:id+'i'+i,kind:'track',refId:r,order:i}))});
const F=(id,name,order,children)=>({id,kind:'folder',name,order,children});
const clone=x=>JSON.parse(JSON.stringify(x));
const ids=n=>Array.from({length:n},(_, i)=>'t'+(i+1));
const lib=n=>({format:1,tracks:ids(n).map(id=>T(id,'Track '+id)),tree:[F('f','Classes',0,[PL('p1','Morning',0,['t1','t2','t3']),PL('p2','Evening',1,['t4','t5'])]),PL('p3','Festival',1,['t6','t7']),PL('p4','Misc',2,['t8'])]});
// Takes tracks away as a device deleting them does: from the library and every playlist.
const without=(doc,gone)=>{ const d=clone(doc); d.tracks=d.tracks.filter(t=>!gone.includes(t.id)); (function w(a){ a.forEach(n=>{ if(n.items) n.items=n.items.filter(i=>!gone.includes(i.refId)); if(n.children) w(n.children); }); })(d.tree); return d; };
const big=(base,remote)=>{ const m=E.syncMerge(base,clone(base),remote,{}).doc; const r=E.syncRemovals(base,m,m); return {r, big:E.syncRemovalIsBig(r)}; };

// What counts, and how many.
let base=lib(30), x;
x=big(base, without(base, ids(25)));
ok(x.r.tracks.length===25 && x.r.ofTracks===30 && x.big, '25 of 30 tracks gone: counted, and big');
x=big(base, without(base, ['t1','t2','t3']));
ok(x.r.tracks.length===3 && !x.big, '3 of 30: not big (fewer than 5)');
x=big(base, without(base, ids(5)));
ok(!x.big === false, '5 of 30: big (a tenth or more)');
base=lib(60);
x=big(base, without(base, ids(5)));
ok(!x.big, '5 of 60: not big (less than a tenth)');
base=lib(300);
x=big(base, without(base, ids(21)));
ok(x.big, '21 of 300: big (more than 20)');
x=big(base, without(base, ids(20)));
ok(!x.big, '20 of 300: not big');
// Playlists.
base=lib(30);
let rm=clone(base); rm.tree=rm.tree.filter(n=>n.id!=='p3' && n.id!=='p4'); rm.tree[0].children=rm.tree[0].children.filter(n=>n.id!=='p2');
x=big(base, rm);
ok(x.r.playlists.length===3 && x.r.ofPlaylists===4 && x.big, '3 of 4 playlists gone: big');
rm=clone(base); rm.tree=rm.tree.filter(n=>n.id!=='p4');
x=big(base, rm);
ok(x.r.playlists.length===1 && x.r.tracks.length===0 && !x.big, '1 of 4 playlists, its track still in the library: not big');
// A track a playlist here still uses stays (the merge keeps it): not counted.
let loc=clone(base); loc.tree.push(PL('p9','Mine',3,['t20']));
let mg=E.syncMerge(base,loc,without(base, ids(25)),{}).doc;
x=E.syncRemovals(loc,mg,mg);
ok(!x.tracks.includes('t20') && x.tracks.length===24, 'a track a new playlist here uses is kept, so not counted ('+x.tracks.length+')');
// A device holding part: what it stops holding but the shared library keeps doesn't count.
x=E.syncRemovals(base,{format:1,tracks:base.tracks.slice(0,5),tree:[]},base);
ok(x.tracks.length===0 && x.playlists.length===0, 'leaving this device but still in the shared library: not counted');

// "Keep them, and put them back in the shared library".
base=lib(30); const remote=without(base, ids(25));
remote.tracks.find(t=>t.id==='t28').name='Renamed there';  // an edit there, kept
remote.tracks.push(T('t31','New there'));                    // an addition there, kept
remote.tree.find(n=>n.id==='p4').name='Misc (renamed)';
const removed=E.syncRemovals(base,remote,remote);
const r=E.syncMerge(E.syncBaseWithout(base,new Set(removed.tracks),new Set(removed.nodes)),clone(base),remote,{});
const has=new Set(r.doc.tracks.map(t=>t.id));
ok(ids(30).every(id=>has.has(id)), 'kept: all 30 tracks go back up');
ok(has.has('t31') && r.doc.tracks.find(t=>t.id==='t28').name==='Renamed there', 'what else changed there stays (a rename, a new track)');
const pl=id=>{ let f=null; (function w(a){ a.forEach(n=>{ if(n.id===id) f=n; if(n.children) w(n.children); }); })(r.doc.tree); return f; };
ok(pl('p1').items.map(i=>i.refId).join()==='t1,t2,t3' && pl('p2').items.length===2 && pl('p3').items.length===2, 'with their places in playlists');
ok(pl('p4').name==='Misc (renamed)' && !r.conflicts.length, 'a playlist renamed there keeps its new name, no copies ('+r.conflicts.join()+')');
const again=E.syncMerge(r.doc,clone(r.doc),r.doc,{});
ok(E.syncEq(again.doc,r.doc), 'and the next sync has nothing to do');
// Playlists and a folder taken away, put back. (A playlist moved out of the
// folder there, before the folder went, goes back into it: put back as this
// device has it.)
const rm2=clone(base); const p1=rm2.tree[0].children.find(n=>n.id==='p1'); rm2.tree=rm2.tree.filter(n=>n.id!=='f' && n.id!=='p3'); p1.order=5; rm2.tree.push(p1);
const rem2=E.syncRemovals(base,rm2,rm2);
ok(rem2.nodes.sort().join()==='f,p2,p3' && rem2.playlists.sort().join()==='p2,p3', 'the folder and two playlists counted, not the one moved ('+rem2.nodes.join()+')');
const r2=E.syncMerge(E.syncBaseWithout(base,new Set(rem2.tracks),new Set(rem2.nodes)),clone(base),rm2,{});
const top=r2.doc.tree.map(n=>n.id).sort().join();
ok(top.includes('f') && top.includes('p3') && pl.call(null,'p2')!==undefined, 'kept: the folder and playlists come back ('+top+')');
const fNode=r2.doc.tree.find(n=>n.id==='f');
ok(fNode && fNode.children.some(n=>n.id==='p2') && fNode.children.some(n=>n.id==='p1') && !r2.conflicts.length, 'the folder with its playlists, as here, no copies');
console.log(fails? fails+' FAILED':'ALL OK');
