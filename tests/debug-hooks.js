// Test hooks, put into a TEST COPY of 37-player.html by make-debug-copy.py
// (never into the real file). Top-level functions in the app aren't on
// `window`, so tests reach them through these.
window.__dbg = {getRoot:()=>root, saveState, bulkImportFolder, setMode:(m)=>{appMode=m; applyAppMode();}, editPl:(id)=>{editingPlaylistId=id; renderEditorScreen();}, render:()=>renderPlayer(), disp:(th,mc)=>{ root.settings.theme=th; root.settings.moreContrast=mc; applyDisplaySettings(); }};
window.__dbg3 = {put: (s,v)=>idbPut(s,v),
  // joins, pressing the last step's "Do it now" itself (the size to confirm,
  // or Everything / Only what I choose), but never answering Use the shared
  // library / Combine / Only what I choose: tests choose that with __radio
  join: async (u,c,n,o)=>{ const pr = joinSharedLibrary(u,c,n,o); const iv = setInterval(()=>{ const b=[...document.querySelectorAll('.modal button')].find(b=>(b.textContent.trim()==='Do it now' || b.textContent.trim()==='Join') && !/Combine them/.test(b.closest('.modal').innerText)); if(b){ window.__joinDialog = b.closest('.modal').innerText; b.click(); } }, 150); try{ return await pr; } finally { clearInterval(iv); } },
  fetchNow: sharedFetchTracksNow, missing: sharedTrackMissing, review: openSharedReview, rvState: ()=>sharedReviewState,
  sync: (o)=>runSharedSync(Object.assign({force:true},o||{})), status: ()=>sharedStatus, pending: ()=>sharedPending,
  leave: leaveSharedLibrary, render: renderSharedSection, awake: sharedAwakeStart, awakeOn: ()=>!!sharedAwake,
  cfg: ()=> sharedConfig(), delTracks: ids=> confirmDeleteTracksFromLibrary(ids, ()=> deleteLibraryTracks(ids))}; // missdel.js
window.__dbg4 = {settings: openSettingsPage, help: openHelpPage, section: goToSettingsSection};
window.__rv = {rows: syncReviewRows, classify: (r,m)=>syncClassifyPartial(r,m,new Set()), def: syncDefaultChoice, set: (st)=>{ const page=document.createElement("div"); page.id="reviewPage"; page.className="settings-page rv-page"; placeOverlayPage(page, closeSharedReview); page.innerHTML='<div class="rv-scroll" id="rvScroll"></div><div class="rv-foot" id="rvFoot"></div>'; document.body.appendChild(page); sharedReviewState=st; renderSharedReview(); }};
window.__aa = {analyze: analyzeAudio};
// every waveform and loudness made, counted (samename.js: none while a folder is looked through)
// window.__noScans, when set, keeps the background scans (measureMissingLoudness)
// from measuring anything (chkincomplete.js: they measured its "no loudness"
// track through their own decoding, between its two runs of Check library).
{ const _mml = measureMissingLoudness; measureMissingLoudness = function(){ return window.__noScans ? Promise.resolve(false) : _mml.apply(this, arguments); }; }
// window.__aaAfter, when set, may change what a reading found (chkincomplete.js: a file whose header gives no rate)
{ const _aa = analyzeAudio; analyzeAudio = function(){ window.__aaCalls = (window.__aaCalls || 0) + 1; const r = _aa.apply(this, arguments); return window.__aaAfter ? Promise.resolve(r).then(a=> window.__aaAfter(a, arguments[0])) : r; }; }
// album loudness (playloud.js, 2.9.011)
window.__albumLvl = {album: albumLoudness, key: albumLevelKey, track: trackLevel};
// files this browser can't play (conv.js)
// a conversion under way, and its result stored; what the converter is given, and whether a folder was still known (placeconv.js)
window.__placeConv = {reading: (id)=>{ convertReadingId = id; if(!id) boardSay("converterFree"); }, apply: applyConvertedAudio, origKey: (id)=> ORIGINAL_KEY_PREFIX + id, mp3: ()=> FORMAT_KINDS.mp3, inputs: []};
{ const _cc = converterConvert; converterConvert = function(blob){ const e = {inPlace: !!(blob && blob.inPlace), places: null}; window.__placeConv.inputs.push(e); placeFolders().then(l=>{ e.places = l.length; }); return _cc.apply(this, arguments); }; }
window.__conv = {importFiles, recheck: recheckStoredAudio, cantPlay: trackCantPlay, describe: describeFormatProblem, isAlac: isAppleLosslessFile,
  convert: (ids)=>convertTracks(ids), state: ()=>({queue: convertQueue.slice(), running: convertRunning, worker: !!converterWorker, bar: activeOperation && activeOperation.text}), stored: ()=>converterStored().then(r=>!!r), libPreview: (id)=>playLibraryPreview(id), overlay: (id)=>openPlaylistOverlay(id), put: (js, wasm, version)=> mainStatePut({key: "converter", version, js, wasm, size: js.size + wasm.size, at: Date.now()}).then(()=>{ converterRecCache = undefined; converterRefetched = false; }), version: ()=> converterStored().then(r=> r && r.version), stop: ()=> converterStop(), garbleProbes: (n)=>{ const real = window.__realConverterAsk || (window.__realConverterAsk = converterAsk); let left = n; converterAsk = (msg)=>{ if(left > 0 && msg && msg.file && !msg.outName){ left--; msg = Object.assign({}, msg, {file: new File([new Uint8Array(msg.file.size).fill(0x5a)], msg.file.name)}); } return real(msg); }; },
  musicEntries: (ids, convert)=>buildMusicEntries(new Set(ids), null, {convert: !!convert}), dropOriginal: (id)=>dropKeptOriginal(findLibraryTrack(id)), policy: ()=>formatPolicy(), matches: (id)=>trackMatchesPolicy(findLibraryTrack(id)), queueRecord: ()=>idbGet("state", "convertQueue").then(r=> r && r.value || null)};
window.__conv.unreadLine = (n, where)=> typeof importUnreadLine === "function" ? importUnreadLine(n, where) : "(not in this page)"; // (unreadimport.js)
// No quiet converter download 20 s after opening, unless a test asks for it.
window.__noAutoConverter = true;
// The Heads-up at the first import and the once-a-day backup prompt (1.4.092)
// would interrupt tests that aren't about them; welcome.js turns them on.
if(window.__headsUpOn !== true){ window.__noHeadsUp = true; window.__noDailyPrompt = true; }
// The welcome's Try it out / Install (2.2.023) answers itself as "No, just
// start" did, unless a test asks for it (welcome.js, setup.js).
if(window.__welcomeOn !== true) window.__autoTry = true;
// The join dialog as the old welcome's "Yes, join or create one" opened it
// (now in Install's steps): share.js, drive.js.
window.__joinFromWelcome = ()=>{ setupJoinStep(setupEnvironment()); };
window.openSetupGuideForTest = ()=>{ openSetupGuide(); };
// A track's recording taken away, as if it never arrived (leave.js).
window.__dropAudio = (id)=> libStore.del("audio", [id]);
// playback
window.__play = (id)=>playItem(id);
window.__nextReady = ()=> nextReadyId; // nextready.js
window.__pause = ()=> togglePlay();
window.__aud = ()=>({src: audioEl.src, paused: audioEl.paused, t: audioEl.currentTime, rs: audioEl.readyState, ns: audioEl.networkState, err: audioEl.error ? audioEl.error.code + " " + (audioEl.error.message || "") : null});
window.__st = ()=>({src: audioEl.src, paused: audioEl.paused, t: audioEl.currentTime, d: audioEl.duration, rs: audioEl.readyState, ns: audioEl.networkState, err: audioEl.error ? audioEl.error.code + " " + (audioEl.error.message || "") : null,
  bridge: playBridge, ka: silentKeepAliveEl ? !silentKeepAliveEl.paused : null, sil: silenceState.active, cur: currentItemId,
  ms: navigator.mediaSession && navigator.mediaSession.playbackState, hold: loopHold, stopHold, pauseHold,
  title: navigator.mediaSession && navigator.mediaSession.metadata && navigator.mediaSession.metadata.title,
  artist: navigator.mediaSession && navigator.mediaSession.metadata && navigator.mediaSession.metadata.artist});
window.__log = ()=>logLines(PLAY_LOG).slice();
window.__bglog = ()=> logLines(BG_LOG).slice(); // the background log (2.9.052)
// 2.12.018: joining with the dialogs left to the test, a log sent now, a request as sharedFetch sends it (readcode.js)
window.__dbg3.joinAsk = (u, c, n, o)=>{ window.__joinResult = null; joinSharedLibrary(u, c, n, o).then(r=>{ window.__joinResult = r; }); };
window.__dbg3.fetchShared = (params, init)=> sharedFetch(sharedConfig(), params, init);
window.__dbg3.justStarter = ()=> libraryIsJustStarter();
window.__logsSend = ()=> sharedSendLogs(true);
window.__chk = ()=> checkLibrary(); // playablehere.js
window.__playable = {check: (f)=> checkPlayableHere(f), here: ()=> playableHere(), cantPlay: (id)=> trackCantPlay(id), canConvert: (id)=> trackCanBeConverted(findLibraryTrack(id)), forget: ()=>{ playableCache = undefined; }};
{ const _sop = setActiveOperationProgress; setActiveOperationProgress = function(text){ (window.__opTexts = window.__opTexts || []).push(text); return _sop.apply(this, arguments); }; }
window.__levelCtx = ()=> levelCtx; // soundinterrupt.js
{ const _rcb = refreshCtxBars; refreshCtxBars = function(){ window.__ctxRefreshes = (window.__ctxRefreshes || 0) + 1; return _rcb.apply(this, arguments); }; } // libpreviewcalm.js
window.__levelRouteMain = ()=> levelGains.set(audioEl, levelGains.get(audioEl) || {}); // soundinterrupt.js: stands in for a track turned up through the engine
window.__userSkip = (d)=> userSkip(d); // lockguard.js
window.__op = (text, key)=> text ? setActiveOperationProgress(text, null, key || 'endwatch') : clearActiveOperation(key || 'endwatch'); // endwatch.js
window.__net = {fetchWithLimits}; // netlimits.js
window.__dbgSaveAged = (ms)=>{ if(saveAsked.length){ saveAsked[0] -= ms; saveAskedAwake[0] -= ms; if(saveSlow) saveSlow.since -= ms; } saveSlowCheck(); }; // saveslow.js: the oldest save made older
window.__dbgIpcAskSoon = ()=> desktopIpcOfferSoon(); // slowroute.js: the 10 minutes over (one timeout since 2.9.055) before asking again, cut short
window.__editStop = (it)=> openEditStopItem(it);
// screen-off syncing
window.__aw = ()=> !!sharedAwake;
// The phone taking the sound (2.11.036): its own pause of a player, not one
// 37 Player made (through the prototype, past the page's wrapper).
window.__phoneTakes = (which)=>{ const el = which === 'loop' ? silentKeepAliveEl : which === 'awake' ? (sharedAwake && sharedAwake.el) : audioEl; if(el) HTMLMediaElement.prototype.pause.call(el); return !!el; };
// WebKit setting its media session "playing" as the silent loop really starts (2.11.013).
window.__loopReallyStarts = ()=>{ navigator.mediaSession.playbackState = 'playing'; silentKeepAliveEl.dispatchEvent(new Event('playing')); return navigator.mediaSession.playbackState; };
window.__awk = ()=>{ sharedAwakeStart(); renderSharedAwakeRow(); };
window.__awkState = ()=> !!sharedAwake;
window.__srv = ()=> sharedServerVersion;
// analysis, waveforms, versions
window.__an = analyzeAudio;
window.__wav = analyzeWavInPieces;
window.__pieces = async (u)=> analyzeMp3InPieces(typeof u === "string" ? await (await fetch(u)).blob() : u);
window.__start = async (u)=> mp3AudioStart(await (await fetch(u)).blob());
window.__lob = async (b)=>{ const c=new OfflineAudioContext(1,1,44100); const buf=await c.decodeAudioData(await b.arrayBuffer()); return {l: await loudnessOfBuffer(buf), p: await computePeaksAsync(buf.getChannelData(0), PEAK_BUCKETS), d: buf.duration}; };
window.__repair = (id)=> repairStandInPeaks(findLibraryTrack(id));
window.__flat = (id)=> isStandInPeaks(findLibraryTrack(id).peaks);
window.__setPeaks = (id)=>{ findLibraryTrack(id).peaks = Array.from({length:720}, (_, i)=> (i%7)/7); };
window.__slog = ()=> logLines(BG_LOG).slice(-3);
window.__ver = versionFromHtml;
// libraries on one device (libs.js)
window.__lib = {id: ()=> LIBRARY_ID, list: readLibraryList, create: createLibrary, switchTo: switchLibrary, del: deleteLibrary, rename: renameLibrary,
  converter: ()=> converterStored().then(r=> !!r), putConverter: ()=> mainStatePut({key: "converter", version: "t", js: new Blob(["x"]), wasm: new Blob(["y"]), size: 2, at: Date.now()}),
  name: currentLibraryName, popover: openLibraryPopover};
// the welcome (welcome.js)
window.IMPORT_ACCEPT_FOR_TEST = IMPORT_ACCEPT;
window.backupInfoForTest = ()=> backupInfo;
window.saveBackupInfoForTest = ()=> saveBackupInfo();
// shared library as the backup (share.js)
window.__share = {offer: (meta)=> offerNativeImport(meta, {}, {}, null, {backupRestore: true}), meta: ()=> buildNativeMeta({type: "library"}).meta,
  prompt: ()=> libraryNeedsBackup() && !libraryProtected() && !sharedAboutToCover(), covered: sharedCoversLibrary, keepers: ()=> root.backupKeepers, keeperLines,
  noteKept: ()=>{ root.backupKeepers = Object.assign({}, root.backupKeepers, {[sharedConfig().deviceName]: Date.now()}); return saveState(); },
  label: ()=> document.getElementById("btnBackup").textContent, setup: ()=> backupInfo.setupDone};
window.__share.manualBackup = downloadManualBackup; window.__share.judge = judgeBackupFiles; window.__share.manualPlan = manualBackupPlan;
window.__hist = {open: openSharedHistory, busy: ()=> !!(histState && histState.restoring), // bringback.js (2.9.073): a Bring back still under way
  // History drawn from two documents handed in, with no shared library (rollback.js).
  fake: (now, then, list, sel, cfg)=>{
    closeSharedHistory();
    const page = document.createElement("div"); page.id = "historyPage"; page.className = "settings-page rv-page hist-page";
    placeOverlayPage(page, closeSharedHistory);
    page.innerHTML = `<div class="hist-top"><h2 class="hist-h">${escapeHtmlText(t("histTitle"))}</h2><span class="hist-sub"></span><button class="btn" type="button" id="histClose">${escapeHtmlText(t("closeBtn"))}</button></div><div class="hist-body"></div>`;
    document.body.appendChild(page);
    histState = {cfg: cfg || {kind: "server"}, docs: new Map([[list[0].version, now]]), choices: new Set(), open: new Set(), mode: "restore", notice: "", tab: "roll", rbOpen: new Set(), rbMode: "all", rbWrap: true, rbInit: null, rbSeen: {nodes: new Set(), tracks: new Set()},
      list, sel, nowVersion: list[0].version, nowDoc: now, thenDoc: then, beforeDoc: null, libName: "Test"};
    histComputeRows(); renderSharedHistory();
  },
  keepInView: histKeepInView, index: opts=> histChangeIndex(sharedConfig(), opts), putIndex: idx=> idbPut('state', idx), versionsOf: (idx, kind, id)=> histVersionsOf(idx, kind, id), allNames: (idx, doc)=> histAllNames(idx, doc), changed: (a, b)=> syncChangedIds(a, b), // changes.js, drive.js
  point: async (then, sel)=>{ histState.sel = sel; histState.thenDoc = then; histComputeRows(); renderSharedHistory(); },
  state: ()=> histState};
window.__desk = {invoke: desktopInvoke};
window.__undo = {undo: doUndo, redo: doRedo, del: deleteLibraryTracks, stacks: ()=> ({undo: undoStack.length, redo: redoStack.length, labels: undoStack.map(undoLabel)}), rebase: undoRebase,
  age: ms=>{ undoStack.forEach(x=>{ x.at -= ms; }); },
  keepFile: (id, kind)=> undoKeepFile(findLibraryTrack(id), kind), put: (store, rec)=> idbPut(store, rec), get: (store, id)=> idbGet(store, id), delRec: (store, id)=> idbDelete(store, id), trash: ()=> undoTrashKeys(),
  flags: ()=> undoStack.map(x=> !!x.synced)}; // undohist.js, hist.js
window.__split = performTrackSplit; window.__queueSplit = queueTrackSplit; window.__audioUrl = getAudioUrl; window.__retag = rewriteFileTagsIfPossible;
window.__share.missingNote = ()=> sharedMissingNote({waiting: false, from: "Laptop"});
window.openImportExportForTest = openImportExportDialog;
window.__choose = {open: openSharedChoose, markAllSeen: sharedMarkAllSeen, cfg: ()=> sharedConfig()};
window.__drive = {fetch: (params, init)=> driveFetch(sharedConfig(), params, init || {}), doc: ()=> sharedDocFromLibrary(), forget: ()=> driveFolders.clear()};
// the move to pujaplayer.com (moved.js)
window.__moved = {to: ()=> MOVED_TO, newAddress: newAddressFor, open: openMovedDialog, isDefault: isDefaultServer, settings: moveOldAddresses,
  setShared: (cfg)=>{ root.settings.sharedLibrary = cfg; },
  setFolder: (name)=>{ const reg = readLibraryList(), e = reg.list.find(l=> l.id === LIBRARY_ID); if(name) e.folder = name; else delete e.folder; writeLibraryList(reg); }};
// the page's name (pagename.js)
window.__pageName = {here: PAGE_HERE, carryOn: ()=> setupAddress("#try"), update: DEFAULT_UPDATE_URL};
// the room on the library's disk (diskfree.js)
window.__diskFree = {get: libraryDiskFree, html: partialOffHtml, root: ()=> desktopRootOf(LIBRARY_ID)};
// what WebKit stores as bytes of its own (webkitkeep.js)
window.__wkKeep = {engine: ()=> WEBKIT_ENGINE};
// A read WebKit refuses for its size alone (bigread.js; 2.13.005).
window.__bigread = {readable: (b)=> blobReadableBytes(b), own: (b)=> webkitOwnBytes(b)};
// re-tagging on Safari (webkitstore.js)
window.__wk = {rewrite: rewriteFileTagsIfPossible, stored: async (id)=>{ const r = await idbGet("audio", id); return r ? {size: r.blob.size, read: (await r.blob.arrayBuffer()).byteLength, type: r.blob.type} : null; }, tags: async (id)=>{ const r = await idbGet("audio", id); return parseAudioTags(r.blob); }};
// damaged stored files (damaged.js)
window.__dmg = {ids: ()=> [...damagedAudio.ids], get: async (id)=> (await idbGet("audio", id)).blob, salvage: salvageOldFile, skipped: ()=> zipSkipped.slice(),
  zip: (entries)=> buildZipBlob(entries), put: (id, blob)=> idbPut("audio", {id, blob, rev: uid()}), check: ()=> checkStoredFiles(), countCopies: ()=>{ window.__wkCopies = 0; const real = webkitOwnBytes; webkitOwnBytes = async (b)=>{ window.__wkCopies++; return real(b); }; },
  // This browser stores files properly, so "damaged" is pretended: a stored
  // WAV whose second RIFF header starts at byte 12 (the Safari pattern).
  pretend: ()=>{ storedAudioDamaged = async (id)=>{ const r = await idbGet("audio", id); if(!r || !r.blob) return false; const h = new Uint8Array(await r.blob.slice(0, 16).arrayBuffer()); return String.fromCharCode(...h.subarray(12, 16)) === "RIFF"; }; }};
window.__starter = {just: ()=> libraryIsJustStarter(), check: (meta)=> checkRestoreAgainstLibrary(meta), replaceOk: (meta)=> restoreReplaceOk(meta), /* the older-backup question, at Restore exactly since 2.11.007 */ label: ()=> { const b = document.getElementById("btnBackup"); return b.style.display === "none" ? "" : b.textContent; }, update: ()=> updateBackupIndicator()};
// files opened with 37 Player (openwith.js)
window.__open = {take: (files)=> takeOpenedFiles(files), lastImport: ()=> [...(lastImportIds() || [])], preview: ()=> libPreviewTrackId};
// the converter crashing once (conv5.js): the next conversion throws as ffmpeg.wasm did
window.__crashNext = ()=>{ const real = converterConvert; let once = true; converterConvert = async (...a)=>{ if(once){ once = false; throw new Error("memory access out of bounds"); } return real(...a); }; };
window.__hold = ()=> sharedTransferHold(); window.__opbar = (on)=>{ if(on) setActiveOperationProgress("Sending 3 of 9", null); else clearActiveOperation(); };
window.__lib.newDialog = ()=> openNewLibraryDialog();
// exporting files unzipped (exportfile.js)
window.__exp = {select: (ids)=>{ appMode = "library"; applyAppMode(); libSelectedTracks.clear(); ids.forEach(i=> libSelectedTracks.add(i)); }, dialog: ()=> openExportDialog()};
// the radio-button decision dialogs (askRadio): pick by label, press its button
window.__radio = (labelRe)=>{ const re = new RegExp(labelRe); const l = [...document.querySelectorAll('#askRadios label')].find(x=> re.test(x.querySelector('strong').textContent)); if(!l) return false; l.querySelector('input').checked = true; document.getElementById('askGo').click(); return true; };
window.__radioChecked = ()=> document.querySelector('#askRadios input:checked')?.closest('label').querySelector('strong').textContent || '';
// the splitter (splitter.js)
window.__splitter = {open: openSplitter, state: ()=> spl, close: closeSplitter, into: splitTrackInto, job: queueSplitJob, busy: ()=> splitWorking || splitQueue.length > 0,
  fineOf: async (id)=>{ const tr = findLibraryTrack(id); return splitFineAnalysis(tr, (await idbGet("audio", id)).blob, null, ()=> false); },
  quiet: splitFindQuiet, offset: async (id)=> mp3PlaybackOffset((await idbGet("audio", id)).blob), ensure: ensureConverter,
  cursor: (s)=> splitSetCursor(s), editItem: openEditItem, find: findNode};
// still sending audio (switchsend.js)
window.__fakeSending = ()=>{ sharedUploading = true; sharedStatus.transfer = {kind: "up", done: 0, total: 1}; };
window.__openWith = (files)=> openWithFiles(files);
// automatic restore (restore.js)
window.__ar = {send: ()=> autoRestoreSend(), on: ()=> autoRestoreOn(), entry: ()=> autoRestoreEntry(), backupInfo: ()=> backupInfo};
window.__ops = {set: (text, key)=> setActiveOperationProgress(text, null, key), stop: (text, fn)=> setActiveOperationProgress(text, fn), clear: (key)=> clearActiveOperation(key)};
window.__check = {run: ()=> checkLibrary(), runSteps: (ks)=> checkLibrary(new Set(ks)), recommended: async()=> [...(await checkLibraryRecommended())], standIn: (p)=> isStandInPeaks(p)};
// A recording's own length (2.12.019, lengths.js)
window.__len = {own: (b, o)=> recordingOwnLength(b, o), disagree: (a, b)=> lengthsDisagree(a, b), measure: (b)=> measureAudio(b), lengthFor: (el, id)=> lengthFor(el, id), playing: ()=> playingLength(), el: ()=> audioEl};
// added to the MP3 one above (pk2.js calls __pieces itself; replacing it broke pk2 from 1.4.108)
Object.assign(window.__pieces, {m4a: (b)=> analyzeM4aInPieces(b), whole: (b)=> analyzeAudio(b), any: (b, k)=> analyzeInPieces(b, k),
  // the whole file decoded at once, through the same measuring as the pieces
  sameWay: async (b)=>{ const C = window.OfflineAudioContext; const buf = await new C(1, 1, 44100).decodeAudioData(await b.arrayBuffer()); const an = makePieceAnalyzer(buf.sampleRate, Math.min(2, buf.numberOfChannels)); const ch = [buf.getChannelData(0)]; if(buf.numberOfChannels > 1) ch.push(buf.getChannelData(1)); await an.push(ch); return an.finish(); }});
window.__pieces.more = (b, k)=> analyzeInPieces(b, k);
window.__idbDel = (store, id)=> idbDelete(store, id);
window.__idbPut = (store, rec)=> idbPut(store, rec); window.__idbGet = (store, key)=> idbGet(store, key); // chkart.js
window.__pieces.conv = (b)=> analyzeWithConverter(b); window.__pieces.getConverter = ()=> downloadConverter();
// copying between libraries (copylib.js)
window.__copyLib = {ie: openImportExportDialog, open: openCopyToLibraryDialog, apply: applyIncomingCopies,
  audioIn: async (libId, id)=>{ const d = storageOpen(libId); try{ return !!(await d.get("audio", id)); } finally { d.close(); } }};
window.__copyLib.fakeDeadCopy = async (libId, id)=>{ const d = storageOpen(libId); try{ await d.put("audio", {id, blob: new Blob(["x"])}); await d.put("state", {key: COPY_PARTIAL_KEY, value: {ids: [id], at: Date.now()}}); } finally { d.close(); } };
window.__copyLib.partialMark = async (libId)=>{ const d = storageOpen(libId); try{ return !!(await d.get("state", COPY_PARTIAL_KEY)); } finally { d.close(); } };
// A track there whose recording hasn't come yet (its details have): its files
// taken out, waiting in that library's list to fetch, at the revision given.
window.__copyLib.awaiting = async (libId, id, rev, size)=>{ const d = storageOpen(libId); try{
  await d.del("audio", id); try{ await d.del("artwork", id); }catch(e){}
  await d.put("state", {key: "sharedPending", value: {audio: {[id]: rev || "0", other: "0"}, art: {}}});
  const r = await d.get("state", "root"); r.value.library.forEach(t=>{ if(t.id === id){ if(rev) t.audioRev = rev; else delete t.audioRev; if(size) t.fileSize = size; } }); await d.put("state", r);
} finally { d.close(); } };
window.__copyLib.forCopy = (tr)=> trackForCopy(tr);
window.__copyLib.waitingIn = async (libId)=>{ const d = storageOpen(libId); try{ const r = await d.get("state", INCOMING_KEY); return r && Array.isArray(r.value) ? r.value.length : 0; } finally { d.close(); } };
window.__copyLib.pendingIn = async (libId)=>{ const d = storageOpen(libId); try{ const r = await d.get("state", "sharedPending"); return r && r.value || null; } finally { d.close(); } };
window.__splitter.mark = (t)=> splitAddMark(t); window.__splitter.playPiece = (k)=> splitPlayPiece(k);
// devices' logs in the shared library (sharedlogs.js)
window.__logs = {send: (force)=> sharedSendLogs(force), others: sharedOtherLogs, stem: logFileStem, feedback: openFeedbackDialog};
// the backup folder keeping files whose audio isn't here (bkkeep.js)
window.__bk = {run: ()=> runFolderBackupHere(), fullScan: ()=>{ backupFullScanNeeded = true; }, info: ()=> backupInfo, del: (ids)=> deleteLibraryTracks(ids), perm: ()=> refreshBackupPermission().then(()=> backupPermission), busyWhat: ()=> pageBusyWhat()}; // perm: stopbk.js; busyWhat: bklog.js
// the files store itself (filestore.js): a store in OPFS folder `name`, whatever this device uses
window.__fs = {make: (name)=> new FolderLibraryStore(async (create)=>{ const top = await navigator.storage.getDirectory(); return folderChild(top, name, create); }, "37player-files-test~" + name, {}), makeNamed: (name, paths, canMove)=> new FolderLibraryStore(async (create)=>{ const top = await navigator.storage.getDirectory(); return folderChild(top, name, create); }, "37player-files-test~" + name, {recordingPath: (id)=> paths[id] || null, canMove: (id)=> !canMove || canMove(id)}), pathFor: (t)=> recordingPathFor(t), makeNamedDesktop: (name, paths, canMove)=> new FolderLibraryStore(async ()=> desktopRootDir(name), "37player-files-test~d~" + name, {recordingPath: (id)=> paths[id] || null, canMove: (id)=> !canMove || canMove(id)}), makeDesktop: (name)=> new FolderLibraryStore(async ()=> desktopRootDir(name), "37player-files-test~d~" + name, {}),
  keyOf: fileKeyOf, unkey: keyOfFile};
// libraries kept in a folder (folderlib.js)
window.__fl = {move: moveLibraryToFolder, name: ()=> libraryFolderName(LIBRARY_ID), forget: ()=> folderHandleDelete(LIBRARY_ID), kind: ()=> libStore.constructor.name, store: FolderLibraryStore, folderNameFor: ()=> folderNameFor(currentLibraryName()), rekey: (st, a, b)=> libStore.rekey(st, a, b)};
// a restore or re-join cut off (interrupted.js)
window.__int = {clear: (what)=> idbClearAll(what)};
// dropped folders (dropfolder.js)
window.__drop = {take: (dt)=> takeDrop(dt)};
// the desktop app's bridge (desktop.js)
window.__driveStart = (el)=> driveStartFrom(el, {what: "connect"}); window.__inDesktop = ()=> IN_DESKTOP_APP;
// deleting a track that's playing (delplaying.js)
window.__delAsk = (ids)=> confirmDeleteTracksFromLibrary(ids, ()=> deleteLibraryTracks(ids));
window.__edPrev = (id)=>{ loadEditorPreview(id); document.getElementById('edPreviewPlay').click(); };
window.__edPrevPaused = ()=> document.getElementById('edPreviewAudio').paused;
window.__edPrevLoad = (id)=> loadEditorPreview(id);
window.__lvl = ()=> ({ctx: levelCtx, routed: levelGains.has(audioEl), libRouted: levelGains.has(document.getElementById('libPreviewAudio')), heardUnboosted: !!audioEl._heardUnboosted}); // levelwatch.js, hookin.js
window.__share.note = (m)=> sharedMissingNote(m); // miss.js
window.__dbg3.trashKeys = ()=> undoTrashKeys(); // reconcile.js
window.__dbg3.downloadPass = ()=> sharedDownloadPending(sharedConfig()); // reconcile.js
window.__disk = {kind: ()=> STORAGE_KIND, idbPut, idbGet, DiskBlob, JoinedBlob, audioObjectUrl, writeFileTo, storageOpen, readLibraryList, writeLibraryList, libraryDbName, renameLibrary, id: ()=> LIBRARY_ID, openImportChoice, desktopImportFolder, placeFolders, placeIntoLibrary, placeLookForNew, placePathFrom, libStore: ()=> libStore, rewriteFileTagsIfPossible, tracksWithMissingAudio, showAudioMissing, confirmDeleteTracksFromLibrary, syncPlaylistFiles, placeOffline, switchLibrary, togglePlay, shell: ()=> desktopShell, idbDeleteMany, stateKeys: prefix=> libStore.keys("state", prefix), analyzeAudio, desktopCanChooseFiles}; // diskblob.js, desktoplibs.js, inplace.js, switchplaying.js, choosefiles.js
window.__sil = {mp3: buildSilentMp3Bytes, entries: buildPlaceholderEntries, recognize: recognizePlaceholder, tags: parseAudioTags}; // silencemp3.js
window.__big = {realBlob, sharedFetch, blobWithCurrentTags, convertTracks, trackIsBigFile, scheduleConvertResume: convertResumeAtStart, bigBytes: ()=> BIG_FILE_BYTES, bigConvertSeconds: ()=> BIG_CONVERT_SECONDS, byLength: ()=> convertByLength(), fromDisk: ()=> bigFilesConvertFromDisk(), queue: ()=> convertQueue.slice()}; // bigfile.js
window.__rejoin = {idbDelete, storedAudioIds, absent: ()=> [...sharedAudioAbsent], revs: ()=> root.library.map(t=> [t.id.slice(0,6), t.audioRev, t.fileSize])}; // rejoin.js
// the Playing volume (volume.js)
window.__vol = {set: (v)=> setMainVolume(v), get: ()=> mainVolume, gain: ()=> mainVolumeGain()};
// the converter reading a file by its address (lazyconv.js)
window.__lazy = {start: ()=> converterStart(), convert: (b, n, f, t)=> converterConvert(b, n, f, t), input: (b, n)=> converterInput(b, n), off: ()=> converterLazyOff, setOff: (v)=>{ converterLazyOff = v; }, stop: ()=> converterStop(), log: ()=> (typeof PLAY_LOG !== "undefined" ? logLines(PLAY_LOG) : null)};
// Settings → About → Check for updates (shellupd.js)
window.__updates = {check: ()=> checkForUpdatesNow()};
// A dialog closes first, then does its work (2.5.031; dlgfast.js). slowSaves
// holds the save queue back for a while, as sync or another save would.
window.__ad = {pending: ()=> afterDialogPending, idle: ()=> afterDialogIdle(), bar: ()=> [...activeOps.values()].map(o=> o.text).join(' | '),
  closing: ()=> closingWouldStop(), ownBlob: bringInBlob, settled: ()=> bringInChain.then(()=> true), otherTrack: (q)=>{ const t = findLibraryTrack(q); return t ? {artRev: t.artRev || null, audioRev: t.audioRev || null, fileSize: t.fileSize || 0} : null; }, slowSaves: (ms)=>{ const hold = new Promise(r=> setTimeout(r, ms)); saveChain = saveChain.then(()=> hold); },
  edit: (id)=> openEditLibraryTrack(findLibraryTrack(id)), bulk: (ids)=> openBulkEditLibraryTracks(ids), run: (k, f, fn)=> afterDialog(k, f, fn), undo: ()=> doUndo(),
  art: (id)=> artworkUrlCache[id], copyPic: (blob)=>{ copiedArtworkBlob = blob; }};
// Removing a library can move its folder to the Trash (2.5.032; libtrash.js).
window.__trash = {fp: (r)=> libraryFingerprint(r), facts: (id)=> libraryTrashFacts(id), shell: ()=> desktopShell, noTrash: ()=>{ desktopShell = Object.assign({}, desktopShell, {trash: false}); }, roots: ()=> desktopRoots(true)};
// The Size setting put through again (2.14.003; shellzoom.js).
window.__size = {apply: ()=> applyDisplaySettings()};
// "Your library is ordinary files": whether it would be said (2.14.002; desktoplibs.js, folderlib.js).
window.__filesNotice = {wanted: ()=> filesNoticeWanted()};
// What the app is called on this device (2.14.000; devicewords.js).
window.__appName = {own: ()=> appOwnName(), shellSays: (n)=>{ desktopShell = Object.assign({}, desktopShell, {app_name: n}); }, denied: ()=> t("peerAppleDenied", {app: appOwnName()})};
// A full device with files still to come (fullowned.js, 2.5.044).
window.__shf = {text: (e)=> sharedFailText(e), st: ()=> sharedStatus, toCome: ()=> sharedStillToComeHere(), pending: (p)=>{ sharedPending = p; },
  dialog: (e)=>{ saveFailing = {since: Date.now(), full: isQuotaError(e), denied: false, text: errText(e)}; openNotSavingDialog(); }, unfail: ()=>{ saveFailing = null; }, render: ()=> renderSharedStatusInto()};
window.__ext = {typedAudioBlob, fileNameForContent}; // extfix.js (2.5.052)
window.__kind = {check: checkLibrary, ext: (id)=> trackExt(findLibraryTrack(id)), asked: ()=> [...convertAsked], missing: showAudioMissing, helpId: ()=> selectedHelpTopicId, sniff: async (id)=> (await sniffAudioFormat((await idbGet("audio", id)).blob)).kind, select: (ids)=>{ libSelectedTracks.clear(); ids.forEach(id=> libSelectedTracks.add(id)); refreshCtxBars(); }}; // convask.js (2.5.059)
window.__keep = {policy: formatPolicy, kept: ()=> keptKinds(formatPolicy()), setJoining: (v)=>{ joiningShared = v; }, shareCheck: (doc)=> shareCheckConvert(doc), lossless: (info)=> losslessTarget(preferredFormat(), info), recPath: (id)=> recordingNameOpts().recordingPath(id), target: ()=> preferredFormat(), afterImport: (ids)=> convertAfterImport([], ids)}; // convkeep.js (2.5.060)
window.__redraw = {soon: (s)=> redrawSoon(s), held: ()=> pressHeld(), down: ()=> pressDownNow()}; // redrawgate.js (2.7.036)
window.__mp3g = {of: (el)=> el && el._mp3Gain, copies: ()=> [...mp3GainCopies.keys()], steps: (id)=> mp3GainSteps(id), max: ()=> MP3_GAIN_MAX_BYTES, forget: ()=>{ for(const c of mp3GainCopies.values()) URL.revokeObjectURL(c.url); mp3GainCopies.clear(); }, patch: (b, n)=> mp3GainPatch(b, n), shellFiles: ()=> [...shellUrlFile.values()]}; // mp3turnup.js (2.7.040); patch: the stand-in shell's turning (2.8.000, mp3turnshell.js)
window.__sharedLog = ()=> logLines(BG_LOG).slice(); window.__sharedBaseKnown = ()=> sharedBaseVersionKnown; // latestgone.js (2.8.002)
window.__shr = {apply: (doc)=> sharedApplyDoc(doc, sharedConfig()), saveBase: (v)=> sharedSaveBase(v), loadBase: ()=> sharedLoadBase(), doc: ()=> sharedDocFromLibrary(), ledger: ()=> libStore.readLedger ? libStore.open().then(()=> libStore.readLedger()) : null, audio: (id)=> idbGet("audio", id), art: (id)=> idbGet("artwork", id), raw: (id)=> libStore.readRaw ? libStore.readRaw("audio", id) : null, tidy: ()=> libStore.tidy ? libStore.tidy() : null, kept: ()=> undoKeptIds().then(x=> [...x]), mark: (id)=> undoTrashMark(id), purge: ()=> undoTrashPurge(), prune: ()=>{ const r = undoPrune(); undoPersist(); updateUndoButtons(); return r; }, orphans: ()=> orphanAudioIds(), dropKept: async (ids)=>{ for(const k of await undoTrashKeys()){ if(ids.includes(String(k).split(":")[2])) await idbDelete("state", k); } for(const id of ids){ await idbDelete("audio", id).catch(()=>{}); await idbDelete("artwork", id).catch(()=>{}); } }}; // relink.js (2.8.003), undosync.js (2.8.004)
window.__brake = {held: ()=> sharedBrake ? {version: sharedBrake.version, in: sharedBrake.in, by: sharedBrake.by, tracks: sharedBrake.tracks.length, playlists: sharedBrake.playlists.length, canKeep: sharedBrake.canKeep} : null, keep: ()=> !!sharedBrakeKeep, ok: ()=> sharedBrakeOk.size}; // brake.js (2.8.005)
// file pickers and the "picker" hold (pickerhold.js, 2.8.015)
window.__pick = {replace: (id)=> replaceLibraryTrackFile(findLibraryTrack(id)), holds: ()=> [...sharedHolds.keys()], open: ()=> pickersOpen.size,
  set: (n, ms, why)=> sharedHoldSet(n, ms, why), held: (ms)=> pickerHeld("a test chooser", ()=> new Promise(r=> setTimeout(()=> r("chosen"), ms))),
  wait: ()=> sharedWaitForTransfers(), status: ()=> sharedStatus.paused};
// a source that won't load (readagain.js, 2.8.016): a track's next sources
// are broken bytes, as many times as asked
window.__badSource = new Map();
{ const realSource = playerSourceFor; playerSourceFor = async function(id, url){ const r = await realSource(id, url); const n = window.__badSource.get(id) || 0;
  if(!n) return r; window.__badSource.set(id, n - 1); return {url: URL.createObjectURL(new Blob([new Uint8Array(4000).fill(7)], {type: 'audio/mpeg'})), steps: r.steps, mp3: r.mp3}; }; }
window.__queueItem = (id)=> activateItem(id, false);
window.__opStop = (text, key, links)=> setActiveOperationProgress(text, ()=>{ window.__opStopped = key; }, key, links ? {links: links.map(l=> ({label: l, fn: ()=>{}}))} : undefined); // opbar.js
// a track made to be on its way again, and the pressed fetches (presscoming.js, 2.8.019)
window.__press = {coming: async (id)=>{ const tr = findLibraryTrack(id); delete objectUrlCache[id]; await idbDelete("audio", id); const p = await sharedLoadPending(); p.audio[id] = sharedRev(tr.audioRev); await sharedSavePending(); sharedNotOnServer.delete(id); sharedRefreshSoon(); },
  urgent: ()=> [...sharedFetchUrgent], waiting: ()=> sessionAudioWaiting, current: ()=> currentItemId,
  // its recording gone, its details kept, not on the list to fetch (2.8.020)
  drop: async (id)=>{ delete objectUrlCache[id]; await idbDelete("audio", id); const p = await sharedLoadPending(); delete p.audio[id]; await sharedSavePending(); sharedAudioAbsent.delete(id); },
  listed: async (id)=> (await sharedLoadPending()).audio[id] !== undefined,
  // Another version listed to fetch, this one's recording kept (a Copy from another library, say).
  newer: async (id)=>{ const p = await sharedLoadPending(); p.audio[id] = 'another-rev'; await sharedSavePending(); sharedNotOnServer.delete(id); },
  here: ()=> [...sharedPendingHere],
  // Choose's Apply, unchanged (the button waits for a change); the page
  // closed after, as the button's Apply closes it (since 2.9.056 the open
  // page holds sending and receiving)
  applyChoose: ()=> sharedApplySelection(chooseState.ticked).then(ok=>{ if(ok === true) closeSharedChoose(); return ok; }),
  stored: ()=> storedAudioIds(),
  stale: (id)=> sharedAudioAbsent.add(id), // the last round's list, made before it arrived (2.8.021)
  applyHere: ()=> sharedApplyDoc(sharedDocFromLibrary(), sharedConfig())};
// The receiving pass's pace and its look on disk (receivepace.js, relink.js; 2.8.028)
window.__rcv = {delay: ()=> sharedReceiveDelay(), brisk: ()=> sharedReceiveBrisk(), quietSince: (msAgo)=>{ sharedReceiveLivelyAt = Date.now() - msAgo; }, lively: ()=> sharedReceiveLivelyAt,
  pass: ()=> sharedDownloadPendingHere(sharedConfig()), misses: ()=> sharedDiskMisses.size, lookAgain: (say)=> sharedDiskLookAgain(say),
  round: ()=> runSharedSync({}), del: (s, id)=> idbDelete(s, id), timer: ()=> !!sharedRetryTimer, savePending: ()=> sharedSavePending(), loadPending: ()=> sharedLoadPending()};
// A file's own sample rate from its header (nativerate.js; 2.9.041)
window.__nativeRate = (blob)=> readNativeAudioParams(blob);
// The background scans run by events, not on a clock (scanevents.js; 2.9.038)
window.__scans = ()=> ({wanted: scans.wanted, running: scans.running, timer: !!scans.timer, free: scansFree(), onBoard: scans.onBoard});
// The level watch runs only while a routed track plays (levelwatch.js; 2.9.037)
window.__levelWatchOn = ()=> !!levelWatchTimer;
// The not-loaded look runs only once its flag is set (notloaded.js; 2.9.036)
window.__notLoadedLook = ()=> !!libraryNotLoadedWatch;
// The record of slow presses (presslog.js; 2.8.029; the busy watch went in 2.9.035)
window.__presslog = {timed: (ago, what, until, fn)=> pressTimed({timeStamp: performance.now() - ago}, what, until, fn), toggle: ()=> togglePlay(), skip: (d)=> userSkip(d),
  pending: ()=> pressTiming && pressTiming.what, busyWhat: ()=> pageBusyWhat()};
// The library's fingerprint kept between changes (fpkept.js; 2.8.031)
window.__fp = {now: ()=> libraryFingerprint(), made: ()=> libFpKept.made, indicator: ()=> updateBackupIndicator(), needs: ()=> libraryNeedsBackup(), of: ()=> libraryFingerprintOf(root)};
// Review changes and What's on this device open at once (rvopen.js; 2.8.032)
window.__rvwait = {running: (v)=>{ sharedSyncRunning = v; if(!v) boardSay("noRound"); /* as the end of a real round says it (2.9.055) */ }, choose: ()=> openSharedChoose(), review: ()=> openSharedReview(), close: ()=> closeSharedChoose(), chooseState: ()=> !!chooseState, rvState: ()=> !!sharedReviewState};
// Printing a playlist (printapp.js; 2.9.000): Print as its button does it.
window.__print = {pl: (id)=> printPlaylistSheets(findNode(id).node),
  // The Print dialog and the sheet it makes (printopts.js; 2.9.025).
  dlg: (id)=> openPrintDialog(findNode(id).node), opts: ()=> printOptions(),
  html: (id, opts, sizes)=> printSheetHtml(playlistsUnder(findNode(id).node, [], []), opts, sizes),
  measure: (id, opts)=> printMeasure(playlistsUnder(findNode(id).node, [], []), opts), box: (paper)=> printBox(paper),
  libSwitch: ()=> updateLibrarySwitch(), guessPaper: ()=> printGuessPaper()};
// A sync round that finds nothing new ends early (earlyend.js; 2.9.005)
window.__early = {round: ()=> runSharedSync({}), full: ()=> runSharedSync({force: true}), ended: ()=> sharedEndedEarly, left: ()=> sharedRoundLeft,
  quietAgo: (ms)=>{ if(sharedQuiet) sharedQuiet.at -= ms; }, logLen: ()=> logLines(BG_LOG).length, counting: ()=> sharedQuietCounting(), // (failline.js; 2.9.020)
  // Drive's settling: how many times the base is read, and its marker (drive.js; 2.9.009)
  settle: async ()=>{ let n = 0; const was = sharedLoadBase; sharedLoadBase = async function(){ n++; return was.apply(this, arguments); }; try{ await sharedDriveSettleBase(sharedConfig()); } finally { sharedLoadBase = was; } return n; },
  mark: ()=> idbGet("state", SHARED_BASE_MARK_KEY),
  sendAgo: (ms)=>{ sharedSendLookedAt -= ms; }, uncover: ()=>{ sharedCoveredFp = null; }, // (2.9.010)
  findAbsent: ()=> sharedFindAbsentAudio(), queueAbsent: (doc, sure)=> sharedQueueAbsentAudio(doc, sure), pend: ()=> sharedLoadPending(), savePend: ()=> sharedSavePending(), get: (st, k)=> idbGet(st, k),
  base: ()=> sharedLoadBase(), setBase: (v)=> sharedSaveBase(v), brakeKeep: (on)=>{ sharedBrakeKeep = on ? {tracks: new Set(), nodes: new Set()} : null; },
  log: ()=> logLines(BG_LOG).slice(-10), absent: ()=> [...sharedAudioAbsent], stored: ()=> storedAudioIds(), cancelTimer: ()=> clearTimeout(sharedSyncTimer),
  // the base saved slowly at a round's end, so an edit can come meanwhile
  slowBase: (ms)=>{ if(!window.__baseWas) window.__baseWas = sharedSaveBase; const was = window.__baseWas; sharedSaveBase = ms ? async function(){ window.__baseWaiting = true; await new Promise(r=> setTimeout(r, ms)); window.__baseWaiting = false; return was.apply(this, arguments); } : was; }};
// Requests outside the sync with the sync's limits (outlimits.js; 2.9.021)
window.__outl = {drive: ()=> driveAvailable(), check: ()=> checkForUpdatesNow(), about: ()=>{ const el = document.createElement("span"); document.body.appendChild(el); return aboutConverterLine(el).then(()=>{ const t = el.textContent; el.remove(); return t; }); },
  progress: (u)=> fetchWithProgress(u).then(b=> b.size), slog: ()=> logLines(BG_LOG).slice(), plog: ()=> logLines(PLAY_LOG).slice()};
// Watches that count time awake, and locks waited on (sleptwatch.js; 2.9.022)
window.__slept = {
  fakeSave: ()=>{ saveAsked.push(Date.now()); saveAskedAwake.push(awakeNow()); }, endFakeSave: ()=>{ saveAsked.shift(); saveAskedAwake.shift(); saveSlowCheck(); },
  saveCheck: ()=> saveSlowCheck(), saveSlow: ()=> saveSlow && saveSlow.level,
  fakeConvert: ()=>{ window.__convOut = null; converterPending = {watched: true, resolve: ()=>{ window.__convOut = "answered"; }, reject: (e)=>{ window.__convOut = e && e.stalled ? "stalled" : "failed"; }}; converterHeardAt = awakeNow(); },
  convCheck: ()=>{ converterWatch(); return window.__convOut; }, convClear: ()=>{ converterPending = null; },
  hold: (name, ms, what)=> lockWait(name, ()=> new Promise(r=> setTimeout(r, ms)), what), wait: (name, what)=> lockWait(name, ()=> "got", what),
  log: ()=> logLines(BG_LOG).slice(-12)}; // saving and locks: the background log (2.9.052)
// Play's read held (playread.js; 2.9.023): the recording's read never answers until let go.
window.__pread = {hold: ()=>{ const was = getPlayableAudioUrl; let let_; const gate = new Promise(r=> let_ = r); window.__preadGo = ()=>{ getPlayableAudioUrl = was; let_(); }; getPlayableAudioUrl = async function(){ await gate; return was.apply(this, arguments); }; }, go: ()=> window.__preadGo && window.__preadGo()};
// A sync round with no progress given up (rounddead.js; 2.9.024): the base's read held, or slowed.
window.__rdead = {hold: ()=>{ const was = sharedLoadBase; let let_; const gate = new Promise(r=> let_ = r); window.__rdeadGo = ()=>{ sharedLoadBase = was; let_(); }; sharedLoadBase = async function(){ await gate; return was.apply(this, arguments); }; },
  go: ()=> window.__rdeadGo && window.__rdeadGo(),
  slow: (ms)=>{ const wb = sharedLoadBase, ws = sharedGetState; sharedLoadBase = async function(){ await new Promise(r=> setTimeout(r, ms)); return wb.apply(this, arguments); }; sharedGetState = async function(){ await new Promise(r=> setTimeout(r, ms)); return ws.apply(this, arguments); }; window.__rdeadFast = ()=>{ sharedLoadBase = wb; sharedGetState = ws; }; },
  fast: ()=> window.__rdeadFast && window.__rdeadFast(),
  running: ()=> sharedSyncRunning, timer: ()=> !!sharedSyncTimer, round: ()=> !!sharedRound,
  locks: async ()=> (await navigator.locks.query()).held.map(l=> l.name)};
// The start's list (2.9.046, fix 13's home 1; startjobs.js): what ran, when
// after the draw, and how it ended; and the queue's waiting dialogs.
window.__startJobs = {ran: ()=> startJobsRan.slice(), drawnAt: ()=> startDrawnAt, waiting: ()=> modalWaiting.length};
// Housekeeping (2.9.051, fix 13 home 2): its table, a turn now, what ran.
window.__board = {
  recs: [],
  when: (facts, what)=>{ const rec = {called: 0, at: 0}; rec.off = boardWhen(facts, ()=>{ rec.called++; rec.at = Date.now(); }, what || "a test"); window.__board.recs.push(rec); return window.__board.recs.length - 1; },
  until: (facts, what, limit)=>{ const rec = {called: 0, at: 0, answer: null}; boardUntil(facts, what || "a test", limit).then(a=>{ rec.called++; rec.at = Date.now(); rec.answer = a; }); window.__board.recs.push(rec); return window.__board.recs.length - 1; },
  rec: (i)=> ({called: window.__board.recs[i].called, at: window.__board.recs[i].at, answer: window.__board.recs[i].answer}),
  off: (i)=> window.__board.recs[i].off(),
  say: (name)=> boardSay(name), look: ()=> boardLook(),
  list: ()=> boardList.map(e=> ({facts: e.facts, what: e.what})),
  timers: ()=> ({net: !!boardNetTimer, stop: !!playingStopTimer}),
  fact: (name)=> boardTrue([name]), names: ()=> Object.keys(boardFacts),
  setFact: (name, value)=>{ boardFacts[name] = ()=> value(); },
  netMs: BOARD_NET_MS, stoppedMs: BOARD_STOPPED_MS,
  lately: ()=> playingLately(), anywhere: ()=> playingAnywhere(), said: ()=> playingSaid,
  open: (html)=> openModal(html || '<h3>A test dialog</h3><div class="row end"><button class="btn" data-close>Close</button></div>'), close: ()=> closeModal(),
  round: (on)=>{ sharedSyncRunning = !!on; }, bridge: (on)=>{ if(on) startPlayBridge("a test"); else endPlayBridge("a test"); },
  silence: (on)=>{ silenceState.active = !!on; }, sayPlaying: ()=> sayPlaying(),
  // a report that never comes: what the players say is dropped, only the looks (the net) get through
  hush: (on)=>{ if(on && !window.__realSay){ window.__realSay = sayPlaying; sayPlaying = function(by){ if(by) return window.__realSay(by); }; } else if(!on && window.__realSay){ sayPlaying = window.__realSay; window.__realSay = null; sayPlaying(); } },
  during: ()=> duringPlaybackChanged(), // as the "During playback" switch says it
  whenThrow: (facts, what)=> boardWhen(facts, ()=>{ throw new Error("a test's error"); }, what),
};
window.__housekeeping = {
  table: ()=> housekeepingTable.map(l=> ({name: l.name, every: l.every, heavy: !!l.heavy, last: housekeepingLastAt(l), running: !!l.running})),
  setLast: (name, at)=>{ const l = housekeepingTable.find(x=> x.name === name); if(l.lastAt) throw new Error(name + " keeps its own time"); l.last = at; },
  turn: ()=> housekeeping(), ran: ()=> housekeepingRan.slice(), started: ()=> !!housekeepingTimer, every: ()=> HOUSEKEEPING_EVERY_MS,
  setRun: (name, fn)=>{ housekeepingTable.find(x=> x.name === name).run = fn; },
};
// The device's two logs (bglog.js, twolog.js; 2.9.052).
window.__dlogs = {
  play: ()=> PLAY_LOG.entries.slice(), bg: ()=> BG_LOG.entries.slice(), libId: ()=> LIBRARY_ID, window: ()=> LOG_WINDOW,
  playLog: (m, lib)=> playLog(m, lib), bgLog: (m)=> bgLog(m), bgDevice: (m)=> bgLogDevice(m), flush: ()=> playLogFlush(),
  exportLines: (kind, onlyHere)=> logExportLines(LOG_KINDS[kind].log, onlyHere), exportText: (kind, onlyHere)=> logExportText(kind, onlyHere),
  still: ()=> bgStillRunning(), counted: (text)=> bgLogCounted(text),
  add: (which, text, lib)=> deviceLogAdd(which === "play" ? PLAY_LOG : BG_LOG, text, lib),
  fetchLog: async (name)=> (await sharedFetch(sharedConfig(), {op: "log", name})).text(), stem: ()=> logFileStem(),
};
// a track's details (mp3turnup.js: an iPad's "can't be turned down" note)
window.__editTrack = (id)=> openEditLibraryTrack(findLibraryTrack(id));

// A new device starts with Playing's Auto-hide on (2.9.062); tests start with
// it off, so nothing folds under a long test, unless they ask (railhide.js).
if(!window.__p37WantAutoHideDefault) window.__p37NoAutoHideDefault = true;
window.__renderVersion = ()=> renderVersionButton();
window.__libSel = ()=> [...libSelectedTracks].sort((a, b)=> a.localeCompare(b, undefined, {numeric: true})); // tabletouch.js (2.9.074)
// a string's own words for where 37 Player runs (devicewords.js)
window.__dbgT = {t, key: tDeviceKey, strings: ()=> STRINGS, device: ()=> T_DEVICE};
// a change no sync round has taken yet (leavesend.js)
window.__dbgLeave = {waiting: ()=> sharedChangeWaiting};
// one window at a time (onewindow.js, 2.11.015): the window's part, whether
// its library was read, a copy under way stood in for
window.__ow = {role: ()=> oneWindowRole, read: ()=> libraryWasRead, locks: ()=> oneWindowLocks(),
  copying: (on)=>{ copyRunning = on ? {name: "Other", stop(){}, done: Promise.resolve()} : null; },
  ask: (ms)=> oneWindowAsk(ms || 1000).then(m=> m && m.kind)}; // "who has it?": "here", or null with no answer
// Playing's own library (playlib.js, 2.11.020): another library's copy, its IDs, what's queued and what the log's lines carry
window.__playLib = {load: otherLibLoad, id: otherId, parts: otherIdParts, loaded: ()=> [...otherLibs.keys()], loading: ()=> otherLibsLoading.size, tidy: otherLibsTidy,
  play: (id, opts)=> playItem(id, opts), queue: (id)=> queueItem(id), skip: (d)=> skip(d), userSkip: (d)=> userSkip(d), cur: ()=> currentItemId, viewed: ()=> viewedPlaylistId,
  view: (plId)=>{ viewedPlaylistId = plId; root.session = root.session || {}; root.session.viewedPlaylistId = plId; renderRail(); renderPlayer(); },
  track: (id)=>{ const tr = findLibraryTrack(id); return tr ? {id: tr.id, name: tr.name} : null; },
  ctx: (id)=>{ const c = findItemContext(id); return c ? {pl: c.playlist.id, plName: c.playlist.name, item: c.item.id, ref: c.item.refId || null} : null; },
  node: (id)=>{ const f = findNode(id); return f ? f.node.name : null; }, urls: ()=> Object.keys(objectUrlCache), level: (id)=> trackLevel(findLibraryTrack(id)).db,
  cantPlay: (id)=> trackCantPlay(id), missing: (id)=> showAudioMissing(id), here: (lib)=>{ const o = otherLibs.get(lib); return o && o.here ? [...o.here].sort() : null; },
  entries: ()=> PLAY_LOG.entries.map(e=> ({l: e.l, b: e.b || null})), canEdit: libraryCanBeEdited, session: ()=> Object.assign({}, root.session)};
// the rail's library headers (raillibs.js, 2.11.021)
Object.assign(window.__playLib, {railOpen: ()=> railOpenLib, unreadable: ()=> [...railUnreadable.keys()], press: railPressLibrary, fit: railFitHeads});
// one PIN per library (libpin.js, 2.11.022)
window.__libPin = {of: otherLibraryPin, ask: (id)=> askOtherLibraryPin(libraryEntry(id)), there: libraryStorageThere};
window.__playLib.bgEntries = ()=> BG_LOG.entries.map(e=> ({l: e.l, b: e.b || null}));
// another library in Edit Playlists' columns C and D, and copying in from it (edlibs.js, 2.11.026)
window.__edLib = {pick: edPickLibrary, cur: ()=> editorLibC, bad: ()=> (edLibBad && edLibBad.why) || null,
  jobs: ()=> bringIns.map(j=> ({n: j.n, pl: j.playlistId, before: j.beforeId, stopped: j.stopped})), stop: ()=> bringIns.forEach(j=> j.stop()),
  browsing: ()=> browsingPlaylistId, editing: ()=> editingPlaylistId, tab: (x)=>{ editorTab = x; selectedD.clear(); renderEditorScreen(); },
  // a drop as a drag ends it: what the row's own dragstart put in crossDragItems (or these templates), into a playlist of the open library
  drop: (plId, idx, templates)=>{ if(templates){ crossDragItems = templates; dragSource = {pane: "D", sourceArray: null, ids: []}; } const pl = findNode(plId).node; performDrop(pl.items, idx == null ? pl.items.length : idx); },
  dragging: ()=> crossDragItems ? crossDragItems.map(x=> x.refId || x.kind) : null,
  copy: edCopy, paste: pasteIntoEditingPlaylist, clipboard: ()=> editorClipboard.map(x=> x.refId || x.kind),
  forEdit: (pane)=> !!getSingleSelectedForEdit(pane), preview: ()=> edPreviewTrackId, release: otherLibRelease,
  scopes: ()=> exportChoices().choices.map(c=> JSON.stringify(c.scope)),
  closing: ()=> closingWouldStop(), ownBlob: bringInBlob, settled: ()=> bringInChain.then(()=> true), otherTrack: (q)=>{ const t = findLibraryTrack(q); return t ? {artRev: t.artRev || null, audioRev: t.audioRev || null, fileSize: t.fileSize || 0} : null; },
  // the open library's storage made slow, or failing, for recordings (put back by the function returned to fast())
  slow: (ms, fail)=>{ const orig = libStore.put.bind(libStore); window.__edLib.fast = ()=>{ libStore.put = orig; };
    libStore.put = (store, rec)=> store !== "audio" ? orig(store, rec) : new Promise((res, rej)=> setTimeout(()=>{ if(fail) rej(new Error(fail)); else orig(store, rec).then(res, rej); }, ms)); }};
// looking through a folder (placelook.js, 2.11.029): another dialog opened meanwhile
window.__placeLook = {other: ()=>{ askChoice("Another dialog", "<p>Opened while a folder is looked through.</p>", [{label: "OK", value: "ok", kind: "primary"}]); }};
// a playlist or album dragged into a playlist, or onto an empty column B (eddrag.js, 2.11.032)
Object.assign(window.__edLib, {setEditing: (id)=>{ editingPlaylistId = id; selectedB.clear(); renderEditorScreen(); }, unlocked: ()=> unlockedDrag});
// Offerings (2.11.037): offering.js
window.__offer = {make: (scope)=> offeringMake(scope), list: ()=> offeringsList(sharedConfig()), cant: ()=> offeringCantWhy(), pickMake: (first, lasts)=> offeringPickAndMake(first, lasts), what: (id)=> offeringWhatItHolds(id), build: (scope)=> offeringBuild(scope, 'x'), scopeOf: (doc)=> offeringScopeOf(doc), changed: (of)=> offeringChangedSince(of), serverIs: (v)=>{ sharedServerVersion = v; }, token: (id)=> offeringToken(sharedConfig(), id), dropletOf: (tk)=> offeringDropletOf(tk), link: (id)=> offeringLink(id), running: ()=> offeringRunning, end: (id, how)=> offeringEnd(id, how),
  tidyPlan: (days)=> driveTidyPlan(sharedConfig(), days), saidKey: OFFERING_SAID_KEY, ids: (doc)=> [...offeringFileIds(doc)],
  // 2.12.006: editions and expiry
  publish: (id)=> offeringPublish(id), ranOut: ()=> offeringCloseRanOut(), ranOutKey: ()=> OFFERING_RAN_OUT_KEY + LIBRARY_ID, expiresFrom: (lasts, from)=> offeringExpiresFrom(lasts, from),
  housekeepingLine: ()=> housekeepingTable.find(l=> /ran out/.test(l.name)).name, readAgain: ()=> offeringsChanged(), findLink: (text)=> offeringFindLink(text), draw: (shown)=>{ offeringsShown = shown; drawOfferings(); }};
// Taking an offering (2.11.038): offering.js
window.__offerFix = {sureWaits: (w)=>{ OFFERING_SURE_WAITS = w; }, missing: (again, giveUp)=>{ OFFERING_MISSING_AGAIN = again; OFFERING_MISSING_GIVE_UP = giveUp; }, closed: (ids)=> offeringClosedIds(sharedConfig(), ids), closedSeen: ()=> [...offeringClosedSeen.entries()], finish: (id, re)=> offeringFinish(id, re)}; // 2.12.003
window.__offerTake = {open: (tk)=> offeringOpen(tk), parse: (x)=> offeringParseLink(x), pending: ()=> offeringPending, read: (tk)=> offeringRead(tk), down: ()=> offeringDownloadPending(), downloading: ()=> offeringDownloading,
  atStart: ()=> OFFERING_AT_START, startToken: ()=> offeringStartToken(), missing: (id)=> offeringMissing(id), paste: ()=> openOfferingPaste(), linkOf: (tk)=> offeringLinkOf(tk), get: (store, id)=> idbGet(store, id),
  sharedPending: async()=>{ const p = await sharedLoadPending(); return {audio: Object.assign({}, p.audio), art: Object.assign({}, p.art)}; },
  note: (id)=> sharedMissingNote(sharedTrackMissing(id)),
  rail: ()=> railOpenLib, setRail: (x)=>{ railOpenLib = x; }, libId: ()=> LIBRARY_ID, viewed: ()=> viewedPlaylistId};
// Follow (2.12.008): follow.js
window.__follow = {info: ()=> followInfo, why: ()=> libraryReadOnlyWhy(), of: (id)=> followOf(id), find: (tk)=> followFind(tk), fill: ()=> followFill(), filling: ()=> followFilling, explain: ()=> followExplain(),
  canEdit: (id)=> libraryCanBeEdited(id || LIBRARY_ID), targets: ()=> copyTargets().map(l=> l.id), needsBackup: ()=> libraryNeedsBackup(), protectedNow: ()=> libraryProtected(), start: (doc, tk)=> followStart(doc, tk),
  convert: (ids)=> convertTracks(ids), setup: ()=> backupInfo.setupDone, root: ()=> desktopRootOf(LIBRARY_ID), section: ()=> settingsSection, goSection: (id)=> goToSettingsSection(id), importFiles: (files)=> importFiles(files),
  // 2.12.010: keeping up (keepup.js)
  look: (why)=> followLook(why || "asked"), lookNow: ()=> followLookNow(), looking: ()=> followLooking, owed: ()=> followLookOwed, lookedAt: ()=> followLookedAt(), every: ()=> FOLLOW_LOOK_EVERY_MS, again: ()=> FOLLOW_LOOK_AGAIN_MS,
  ended: (f)=> followEnded(f), endedLine: (f)=> followEndedLine(f), line: ()=> housekeepingTable.find(l=> /followed offering/.test(l.name)).name,
  set: async (o)=>{ Object.assign(followInfo, o); Object.keys(o).forEach(k=>{ if(o[k] === null) delete followInfo[k]; }); await followSave(); }};
// The peek (2.12.015): peek.js
window.__peek = {others: ()=> peekOthers(), one: (id)=> peekOne(libraryEntry(id)), newOf: (id)=> peekNewOf(libraryEntry(id)), entry: (id)=> libraryEntry(id), note: ()=> peekNoteHere(), asks: ()=> [...peekAsks.keys()], forget: ()=> peekAsks.clear(),
  drive: ()=> ({signin: driveNeedsSignIn, gone: driveLibraryGone}), base: ()=> sharedBaseVersionKnown, ran: ()=> housekeepingRan.slice()};
window.__ipcSwitched = (cmd)=> desktopIpcSwitched(cmd); // leaving.js: Tauri's slower route noticed, as a cut-off call would have it
// The starter prayer, told by its id only (2.12.018 on). A join first takes
// away a library that holds nothing but the starter prayer, so that it
// isn't sent into the shared library; the page knows the starter by the id
// its own fetch noted (settings.starterTrackId) or by its file's name. Many
// tests import that very file, named starter.mp3, as their one track and
// then join, and the join took their track for the starter (undo, dbl,
// dlcrash, full, hist, pieces, piecesdisk stopped). In the test copy the
// name alone doesn't make a track the starter, unless a test sets
// window.__starterByName.
{ const _ljs = libraryIsJustStarter; libraryIsJustStarter = function(lib, tree, settings){
  if(!window.__starterByName){ const l = lib || root.library, s = settings || root.settings || {}; if(l.length === 1 && l[0].id !== s.starterTrackId) return false; }
  return _ljs.apply(this, arguments);
}; }
// opbar.js (2.12.026): a job with a progress dialog of its own, as an import has
window.__opDialog = (text, key, words)=>{ openModal(`<h3>${words}</h3><p>${text}</p><div class="modal-actions"><button class="btn ghost" data-close>Close</button></div>`); rememberOperationDialog(); setActiveOperationProgress(text, ()=>{ window.__opStopped = key; }, key); };
// anaturn.js (2.12.027): how many recordings are being analysed at once, and which
window.__ana = {on: false, now: 0, max: 0, calls: [], slow: 0};
{ const _aa = analyzeAudio, _mtl = measureTrackLoudness;
  const count = async (what, fn)=>{ const A = window.__ana; A.now++; A.max = Math.max(A.max, A.now); A.calls.push(what); try{ if(A.slow) await new Promise(r=> setTimeout(r, A.slow)); return await fn(); } finally { A.now--; } };
  analyzeAudio = function(){ return window.__ana.on ? count("waveform", ()=> _aa.apply(this, arguments)) : _aa.apply(this, arguments); };
  measureTrackLoudness = function(tr){ return window.__ana.on ? count("loudness:" + tr.id, ()=> _mtl.apply(this, arguments)) : _mtl.apply(this, arguments); };
}
window.__queuePeaks = (id)=> sharedQueuePeaks(id);
window.__dupMeasure = async (tracks)=>{ const keep = dupState, r = renderDuplicatesPage; dupState = {measuring: new Set()}; renderDuplicatesPage = ()=>{}; try{ await dupMeasureNow(tracks); } finally { dupState = keep; renderDuplicatesPage = r; } };
// Meeting another device (meet.js; 2.13.000). `meet` sets what Settings' switch set until 2.13.034 (no screen
// does now, and a library loses it as it loads); `look` is what the panel's Look now did. window.__peerPlaying, when set,
// counts as "playing with During playback at Only when not playing".
window.__peer = {cfg: ()=> sharedConfig(), meets: ()=> peerMeets(sharedConfig()), due: ()=> peerDue(), dueSaid: ()=> peerDueSaid(),
  meet: (on)=>{ const c = sharedConfig(); if(on) c.meet = true; else delete c.meet; return saveState(); },
  connect: (name, o)=> peerConnect(sharedConfig(), name, o).then(l=> ({state: l.state, role: l.role}), e=> ({error: errText(e)})),
  look: ()=> peerTakeNotes(sharedConfig()).then(()=> true, err=>{ peerLog("looking at the noticeboard: " + errText(err)); return false; }), board: (body)=> peerBoard(sharedConfig(), body),
  said: ()=> peerSaid.slice(), sayNothing: ()=>{ peerSaid.length = 0; }, in: ()=> peerIn,
  links: ()=> [...peerLinks.values()].map(l=> ({name: l.name, state: l.state, role: l.role, busy: l.busy, hello: l.hello})),
  pull: (name, size)=> peerPull(peerLinks.get(name), size).catch(e=> ({error: errText(e), given: !!e.netGivenUp})),
  ask: (name, what)=> peerAsk(peerLinks.get(name), what).then(r=> ({head: r.head, end: r.end, bytes: r.bytes}), e=> ({error: errText(e), given: !!e.netGivenUp, refused: e.refused})),
  // a device that takes requests and never answers them (meet.js: a request's limit)
  stall: (name)=>{ peerLinks.get(name).serving = new Promise(()=>{}); },
  close: (name)=> peerClose(peerLinks.get(name), "closed by the test", {bye: "the test"}), leave: ()=> peerLeave(sharedConfig(), "the test"),
  // an answer whose timeout comes late (meet.js, 2.13.007): its timeout taken away, run by the test when it likes; and every look of the offer already past
  hold: (name)=>{ const l = peerLinks.get(name); l.timers.forEach(t=> clearTimeout(t)); l.timers.clear(); return l.state; },
  resume: (name, past)=>{ const l = peerLinks.get(name); if(past) l.looksAt = l.looksAt.map(()=> Date.now() - 1000); peerAnswerSoon(l, false); },
  // a connection that never began: its offer left, taken as answered, closed as its limit would with ICE still "new" (meet.js, 2.13.009)
  neverBegan: (name)=>{ const l = peerLinks.get(name); if(!l || l.state !== "offered") return l ? l.state : null; l.state = "connecting"; peerClose(l, "no connection within 30 s of its answer (" + peerIceSaid(l) + ")"); return "closed"; },
  // this install given another key for the noticeboard, as another device would have (meet.js, 2.13.012)
  newKey: (k)=>{ localStorage.setItem(PEER_KEY_KEY, k); peerKeyCache = null; return peerKey(); },
  // a wait with a limit (meet.js, 2.13.013: Android's question); and a device that sends slowly: its channel's buffer always reads full, and is said to have drained every so often, so each piece waits that long
  within: (ms, after)=> peerWithin(after == null ? new Promise(()=>{}) : new Promise(r=> setTimeout(()=> r("answered"), after)), ms),
  slow: (name, ms)=>{ const l = peerLinks.get(name), dc = l.dc; Object.defineProperty(dc, "bufferedAmount", {configurable: true, get: ()=> PEER_BUFFER_HIGH + 1}); l.slowTimer = setInterval(()=> dc.dispatchEvent(new Event("bufferedamountlow")), ms); },
  // what a connection that didn't open says of itself (meet.js: Chrome on Android, 2.13.004)
  iceSaid: ()=> peerIceSaid({name: "X", pc: {iceConnectionState: "new", localDescription: null, remoteDescription: null}})};
{ const _csw = convertShouldWait; convertShouldWait = function(){ return window.__peerPlaying ? true : _csw.apply(this, arguments); }; }
// Nearby, step 1 (nearby.js; 2.13.016): a room, and a recording carried from
// the giver's device into storage. __nearbyServed: each "file" request a
// giver answered, [name, from, to, who asked].
window.__nearbyServed = [];
{ const _psf = peerServeFile; peerServeFile = function(link, m){ window.__nearbyServed.push([String(m.name), +m.from, +m.to, link.name]); return _psf.apply(this, arguments); }; }
window.__nearby = {
  place: (room)=> [...peerRooms.values()].find(p=> p.room === room),
  rooms: ()=> [...peerRooms.values()].map(p=> ({room: p.room, own: !!p.own, name: p.deviceName, in: p.in, due: peerDue(p), every: p.every, meet: p.meet})),
  // the giver's: a room held, with what it serves there ({audio: {"<id>.<rev>": track ID}}) and, if given, a pace of its own for its looks
  give: async (url, own, files, every)=>{ const p = peerRoom({url, own}); p.files = files; p.every = every || 0; await peerRoomLook(p); return window.__nearby.rooms().find(r=> r.own && r.room === p.room) || {error: peerSaid[peerSaid.length - 1]}; },
  look: (room)=> peerRoomLook(window.__nearby.place(room)).then(r=> !!r),
  pace: (room, every)=>{ const p = window.__nearby.place(room); p.every = every || 0; clearTimeout(p.timer); p.timer = null; },
  files: (room, files)=>{ window.__nearby.place(room).files = files; },
  leave: (room)=> peerRoomLeave(window.__nearby.place(room), "left by the test").then(()=> true),
  housekeeping: ()=> peerRoomsLook(),
  token: (url, room)=> nearbyToken(url, room), of: (token)=> nearbyOf(token), file: (id)=> nearbyFile(id), name: ()=> peerRoomName(),
  // the taker's: a track whose recording is to come from a giving device, listed as an offering's import lists one
  want: async (track, token, size)=>{
    const p = await offeringLoadPending(), tr = Object.assign({}, track), an = sharedAudioName(tr);
    if(!findLibraryTrack(tr.id)) root.library.push(tr);
    p.audio[tr.id] = sharedRev(tr.audioRev); p.files.audio[an] = ["n|" + token + "|audio|" + an, size]; p.from[tr.id] = token; p.names[token] = "Nearby test"; delete p.ended[tr.id];
    await offeringSavePending(); await saveState();
    return an;
  },
  fetch: ()=> offeringDownloadPending().then(()=> true, e=> ({error: errText(e)})), busy: ()=> offeringDownloading,
  pending: async ()=> JSON.parse(JSON.stringify(await offeringLoadPending())),
  ask: (fileId, range)=> nearbyFetch(nearbyFile(fileId), range ? {headers: {Range: range}} : {}).then(async r=> ({status: r.status, range: r.headers.get("Content-Range"), type: r.headers.get("Content-Type"), bytes: (await r.arrayBuffer()).byteLength}), e=> ({error: errText(e), given: !!e.netGivenUp, refused: e.refused})),
  links: ()=> [...peerLinks.values()].filter(l=> l.cfg.kind === "room").map(l=> ({name: l.name, state: l.state, role: l.role, busy: l.busy, room: l.cfg.room, giving: !!l.cfg.own, streams: l.streams || 0, cursor: l.cursor ? l.cursor.at : null})),
  close: (name)=>{ const l = [...peerLinks.values()].find(x=> x.cfg.kind === "room" && x.name === name); if(l) peerClose(l, "closed by the test", {bye: "the test"}); return !!l; },
  streamed: ()=> storedSlicesEndPage(),
  stored: async (id)=>{ const rec = await idbGet("audio", id).catch(()=> null); if(!rec || !rec.blob) return null; const buf = await rec.blob.arrayBuffer(); return {size: buf.byteLength, type: rec.blob.type || "", sha: [...new Uint8Array(await crypto.subtle.digest("SHA-256", buf))].map(b=> b.toString(16).padStart(2, "0")).join("")}; },
  // a stored recording changed where it lies, its size kept: its first and last bytes (a file re-tagged under the same name)
  alter: async (id)=>{ const rec = await idbGet("audio", id), b = new Uint8Array(await rec.blob.arrayBuffer()); b[40] ^= 255; b[b.length - 40] ^= 255; await idbPut("audio", {id, blob: new Blob([b], {type: rec.blob.type})}); return b.length; },
  pieces: async ()=> (await libStore.keys("state", "dlpart:")).length,
  // every room's connection closed, as a network that dropped would; a giver that sends slowly (each piece of a file waits this long first; 0 for as fast as it goes)
  closeAll: ()=>{ let n = 0; peerLinks.forEach(l=>{ if(l.cfg.kind === "room"){ peerClose(l, "closed by the test", {bye: "the test"}); n++; } }); return n; },
  slowAll: (ms)=>{ window.__nearbySlow = ms || 0; },
  // a track and its recording taken off this device again, so it can come once more
  forget: async (id)=>{ root.library = root.library.filter(t=> t.id !== id); await idbDelete("audio", id).catch(()=>{}); await saveState(); },
  // one request over the connection to a room's other device, as it stands
  askRoom: (room, what)=>{ const l = [...peerLinks.values()].find(x=> x.cfg.kind === "room" && x.cfg.room === room && x.state === "open"); return l ? peerAsk(l, what).then(r=> ({head: r.head, end: r.end, bytes: r.bytes}), e=> ({error: errText(e), given: !!e.netGivenUp, refused: e.refused})) : {error: "no connection"}; }};
// Nearby, step 2 (nearby2.js; 2.13.017): giving. The server its rooms are on and its times, set by the test before the page loads
// (window.__nearbyServer, __nearbyTimes: {brisk, wait, again, idle}); the giver's record, its room, who is taking, the status bar's lines;
// a taker's offerings whose giving device is away; a link opened as the app's start opens one.
if(window.__nearbyServer) NEARBY_SERVER = window.__nearbyServer;
{ const n = window.__nearbyTimes || {}; if(n.brisk) NEARBY_BRISK_MS = n.brisk; if(n.wait) NEARBY_WAIT_MS = n.wait; if(n.again) NEARBY_AGAIN_MS = n.again; if(n.idle) NEARBY_GIVING_IDLE_MS = n.idle; }
window.__nearby2 = {
  give: async ()=> JSON.parse(JSON.stringify(await nearbyGiveLoad())),
  place: ()=> nearbyPlace ? {room: nearbyPlace.room, every: nearbyPlace.every, in: nearbyPlace.in, meet: nearbyPlace.meet, lastError: nearbyPlace.lastError || "", held: peerRooms.get(nearbyPlace.key) === nearbyPlace} : null,
  takers: ()=> [...nearbyTakers.values()].map(t=> Object.assign({}, t)),
  away: ()=> [...nearbyAway.keys()],
  brisk: ()=> nearbyBrisk(), briskOff: ()=>{ nearbyBriskUntil = 0; try{ sessionStorage.removeItem(libScoped("37player.nearbyBrisk")); }catch(e){} },
  bar: ()=> [...activeOps.entries()].map(([k, o])=> k + ": " + o.text),
  open: (token)=>{ offeringOpen(token); }, missing: (id)=>{ const m = offeringMissing(id); return m ? {m, note: sharedMissingNote(m)} : null; },
  leave: ()=> nearbyPlace ? peerRoomLeave(nearbyPlace, "left by the test").then(()=> true) : false, start: ()=> nearbyGiveStart().then(()=> true),
  left: (token)=> nearbyLeft(token),
  // the server All settings names (2.13.019), the one this library's room is on, the one kept with it, and its first live offering's link
  server: ()=>{ const d = nearbyGive && nearbyGive.list.find(nearbyLive); return {def: defaultServer(), nearby: nearbyServer(), kept: (nearbyGive && nearbyGive.url) || "", link: d ? nearbyLinkOf(d) : ""}; },
};
// Nearby, step 3 (nearby3.js; 2.13.022): Follow. An offering made, published and turned off without their dialogs, the
// giver's looks made brisk; a follower's "the two may have met again", and housekeeping's own run of its line.
window.__nearby3 = {
  make: (scope)=>{ try{ localStorage.setItem(OFFERING_SAID_KEY, "1"); }catch(e){} nearbyMake(scope, "none"); },
  publish: (id)=> nearbyPublish(id, true), end: (id)=> nearbyEnd(id), brisk: ()=> nearbyBriskFor(),
  met: (why)=> followMetAgain(why || "the test says the two may have met"), metForget: ()=>{ followMetAt = 0; }, metEvery: ()=> FOLLOW_MET_EVERY_MS,
  turn: ()=> housekeepingTable.find(l=> /followed offering/.test(l.name)).run(), near: ()=> followNear(),
};
// a giver whose next n streams of a stored file fail once `after` bytes have been read (nearby.js: a Pixel's Chrome, 24 Dec 2026)
window.__nearby.failStreams = (n, after)=>{ window.__nearbyFail = {n, after}; };
{ const _prf = peerRoomFile; peerRoomFile = async function(){
  const blob = await _prf.apply(this, arguments), f = window.__nearbyFail;
  if(!blob || !f || f.n <= 0) return blob;
  return {size: blob.size, type: blob.type, slice: (a, b)=> blob.slice(a, b), stream: ()=>{
    const real = blob.stream(); if(f.n <= 0) return real;
    // (Given out 64 KB at most at a time: Chrome may hand a small stored file over in one piece, and then nothing was left to fail on.)
    f.n--; f.chunks = []; let got = 0, held = null; const r = real.getReader();
    return {getReader: ()=> ({read: async ()=>{
      if(got >= f.after) throw new TypeError("network error");
      if(!held){ const x = await r.read(); if(x.done) return x; f.chunks.push(x.value.byteLength); held = x.value; }
      const n = Math.min(held.byteLength, 65536), value = held.subarray(0, n); held = n < held.byteLength ? held.subarray(n) : null; got += n;
      return {done: false, value};
    }, cancel: ()=> r.cancel()})};
  }};
}; }
{ const _psp = peerSendPiece; peerSendPiece = async function(link){ if(window.__nearbySlow && link.cfg.kind === "room") await new Promise(r=> setTimeout(r, window.__nearbySlow)); return _psp.apply(this, arguments); }; }
