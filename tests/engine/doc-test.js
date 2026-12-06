// The sync document's tracks (2.8.014; desktop/AUDIT-timing.md, 2.4):
// syncTrackForDoc leaves the device's own fields (the waveform among them)
// out before it copies, not after. The result must be what the old way
// gave: the same fields, the same values, in the same order, and a copy
// (nothing shared with the library's track).
const E = require('./engine.js');
let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const old = t=>{ const c = JSON.parse(JSON.stringify(t)); E.SYNC_LOCAL_TRACK_FIELDS.forEach(k=> delete c[k]); return c; };
const peaks = Array.from({length: 720}, (_, i)=> Math.round(Math.abs(Math.sin(i)) * 1000) / 1000);
const tracks = [
  {id: 't1', name: 'Liberating Prayer', artist: 'NKT', album: 'Prayers', audioRev: 'r1', fileSize: 12345, duration: 225.4, peaks, peaksTried: true, loudness: {i: -19.2, lra: 3, tp: -1}, fileTags: {name: 'Liberating Prayer', art: null}, addedAt: 1764000000000},
  {id: 't2', name: 'Odd', when: undefined, nested: {a: [1, {b: undefined}], d: new Date(0)}, original: {filename: 'x.wav'}, standardizeAttempts: 2, standardizeLastError: 'e', nativeRateChecked: true, analysisCrashed: '2.8.0', nan: NaN, n: null},
  {id: 't3'},
];
for(const t of tracks){
  const a = E.syncTrackForDoc(t), b = old(t);
  ok(JSON.stringify(a) === JSON.stringify(b), t.id + ': the same as copying whole and deleting (' + Object.keys(a).join(',') + ')');
  ok(!E.SYNC_LOCAL_TRACK_FIELDS.some(k=> k in a), t.id + ': none of the device\'s own fields');
}
const c = E.syncTrackForDoc(tracks[0]);
c.loudness.i = 0; c.fileTags.name = 'changed';
ok(tracks[0].loudness.i === -19.2 && tracks[0].fileTags.name === 'Liberating Prayer', 'a copy: changing it leaves the library\'s track alone');
ok(tracks[0].peaks.length === 720, 'the library\'s track keeps its waveform');
// Timing, for interest (not a pass or fail): 2,800 tracks.
const lib = Array.from({length: 2800}, (_, i)=> Object.assign({}, tracks[0], {id: 'x' + i}));
let t0 = Date.now(); lib.map(old); const tOld = Date.now() - t0;
t0 = Date.now(); lib.map(E.syncTrackForDoc); const tNew = Date.now() - t0;
console.log('2,800 tracks: ' + tOld + ' ms the old way, ' + tNew + ' ms now');
console.log(fails ? fails + ' FAILED' : 'ALL OK');
