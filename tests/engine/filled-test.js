// A track deleted on one side comes back only if a person changed it on the
// other (TODO Next 2, 13 Dec 2026; kr37's rule of 15 Nov 2026, 2.5.020:
// "only what a person changes counts"). Details a device fills in by itself
// (loudness, a length, the recording's sender and size) are no edit: a
// device that had tried to measure a track still on its way brought it back
// after the device that never sent it had left (leaveunsent.js).
const E = require('./engine.js');
let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clone=x=>JSON.parse(JSON.stringify(x));
const T=(id,name,extra)=>Object.assign({id,name,audioRev:'a1',audioFrom:'Laptop',fileSize:100,duration:60,addedAt:1,changedAt:1},extra||{});
const PL=(items)=>({id:'pl',kind:'playlist',name:'Set',order:0,items:items.map((r,i)=>({id:'i'+r,kind:'track',refId:r,order:i}))});
const doc=(tracks,items)=>({format:1,tracks,tree:[PL(items)]});
const base=doc([T('tx','X'),T('tz','Z')],['tx','tz']);
const gone=doc([T('tx','X')],['tx']);                                // Z taken out (withdrawn, or deleted)
const has=(d,id)=> (d.tracks||[]).some(t=> t.id===id);
const local=(extra, name)=> doc([T('tx','X'),T('tz',name||'Z',extra)],['tx','tz']);

// Deleted there; only filled in here: gone.
let m=E.syncMerge(base, local({loudness:{i:null,failed:1}}), gone, {}).doc;
ok(!has(m,'tz') && has(m,'tx'), 'deleted there, loudness tried here: gone (as in leaveunsent.js)');
m=E.syncMerge(base, local({loudness:{i:-19.2,lra:3}, duration:61.2, fileSize:120, audioFrom:'iPad', fileModified:5, sampleRate:44100, channels:2, changedAt:9}), gone, {}).doc;
ok(!has(m,'tz'), 'deleted there, a measured loudness, length, size and sender here: gone');
// Deleted there; a person changed it here: kept, with the change.
m=E.syncMerge(base, local({}, 'Z (morning)'), gone, {}).doc;
ok(has(m,'tz') && m.tracks.find(t=> t.id==='tz').name==='Z (morning)', 'deleted there, renamed here: kept, renamed');
m=E.syncMerge(base, local({audioRev:'a2', fileSize:300}), gone, {}).doc;
ok(has(m,'tz'), 'deleted there, its recording replaced here: kept');
m=E.syncMerge(base, local({artist:'NKT'}), gone, {}).doc;
ok(has(m,'tz'), 'deleted there, an artist given here: kept');
// The other way round: deleted here; only filled in there: gone.
m=E.syncMerge(base, clone(gone), local({loudness:{i:-20}}), {}).doc;
ok(!has(m,'tz'), 'deleted here, loudness measured there: gone');
m=E.syncMerge(base, clone(gone), local({album:'Prayers'}), {}).doc;
ok(has(m,'tz'), 'deleted here, an album given there: kept');
// Neither side deleted it: filled-in details still travel, as before.
m=E.syncMerge(base, local({loudness:{i:-18}}), clone(base), {}).doc;
ok(has(m,'tz') && m.tracks.find(t=> t.id==='tz').loudness && m.tracks.find(t=> t.id==='tz').loudness.i===-18, 'nobody deleted it: the loudness measured here goes up');
// Holding part ("Only what I choose") merges through syncMerge too.
m=E.syncMergePartial(base, local({loudness:{i:null,failed:1}}), gone, {}).doc;
ok(!has(m,'tz') && has(m,'tx'), 'holding part: deleted there, loudness tried here: gone');
console.log(fails ? fails + ' FAILED' : 'ALL OK');
