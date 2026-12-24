<?php
/*
 * 37 Player — shared library sync server.
 * Version 2.13.016 (the 37 Player version this file was last changed for;
 * keep it the same as SYNC_VERSION below).
 *
 * One file, plain PHP (7.4+), no database. It keeps each shared library in
 * its own folder outside the web root:
 *
 *   DATA_DIR/<library>/
 *     meta.json            name, hash of the join code, created
 *     latest               current version number
 *     lock                 held briefly while a new version is written
 *     state/000123.json.gz the library document at each version (its history)
 *     state/000123.json    who saved that version and what it changed, for History;
 *                          and (2.5.015) the ids of the tracks, folders and
 *                          playlists that differ from the version before ("c")
 *     audio/<id>.<rev>     audio files, never overwritten
 *     artwork/<id>.<rev>   artwork files, never overwritten
 *     peaks/<id>.<rev>     waveform data for each audio file (small JSON)
 *     logs/<device>-<kind>.txt  each device's latest playback and sync log
 *     offerings/<id>.json  an offering's own file (2.12.016): one playlist or
 *                          folder given to other people by a link
 *     board/               the noticeboard (2.13.000): in.json, when each device
 *                          that asked to be found last checked in; n-*.json,
 *                          notes left by one device for another
 *
 *   DATA_DIR/_rooms/<room>/      a room (2.13.016): a noticeboard that belongs to no
 *                          library (see below). giver: its giver's network, as a
 *                          hash; board/, as a library's. Gone with its giver.
 *   DATA_DIR/_rooms/salt         what the rooms' "giver" hashes are salted with
 *
 * Every request carries the library's join code in an "X-Library" header
 * (URL-encoded): the library's name, then its passphrase — "ikrc Death comes
 * to us all!", or a generated one, "ikrc-ABCD-EFGH-JKLM-NPQR". Capitals,
 * spaces and punctuation in the passphrase don't matter (passphraseKey), so
 * it's easy to type on a phone. Only a hash of it is stored here.
 *
 * Web requests (all on this file, chosen by ?op=):
 *   GET  op=state                 current document; version in X-Version (0 = empty)
 *   GET  op=state&dev=D&due=S     (2.13.000) the same, and device D checks in at the
 *                                 noticeboard (see below): X-Devices-In and X-Notes
 *   GET  op=state&version=N       an earlier version
 *   POST op=state&base=N          save a new document, only if the current
 *                                 version is still N; otherwise 409 with
 *                                 {"version": current}
 *   GET  op=list                  names of every stored audio/artwork/peaks file
 *                                 (and flatPeaks: waveforms that are only a stand-in)
 *   GET  op=file&kind=K&name=X    download one (Range requests supported)
 *   PUT  op=file&kind=K&name=X    upload one (kept as-is if it already exists;
 *                                 a waveform can be replaced with &replace=1)
 *   PUT  op=file&kind=audio&name=X&at=N&total=T
 *                                 one piece of a big upload (1.4.187: Safari can't
 *                                 send 1.3 GB at once): appended to X.part when the
 *                                 part holds exactly N bytes; at T bytes it becomes
 *                                 X. Otherwise 409 {"have": bytes so far}, so the
 *                                 sender carries on from there (also after a
 *                                 break). Answers {"have": …} or {"stored": true}.
 *   POST op=peaks                 {"names":[...]} → {"name": peaks, ...}
 *   GET  op=history               recent versions: number, time, size, and
 *                                 who saved each and what it changed ("by",
 *                                 "what"), when the device said so
 *   GET  op=changes&since=N       (2.5.015) {"kept": [every version kept],
 *                                 "versions": {"N+1": {"t": [track ids],
 *                                 "n": [folder and playlist ids], "tn"/"nn":
 *                                 {id: [name after, name before]}}, …}}:
 *                                 what each version after N changed, worked
 *                                 out here as it was saved (names: 2.5.016)
 *   GET  op=logs                  devices' logs kept here: [{name, size, time}]
 *   GET  op=log&name=X            one of them (text)
 *   PUT  op=log&name=X            a device's log, replacing its last copy (1 MB at most)
 *   GET  op=offerings             (2.12.016) the library's offerings: [{id, time, doc}]
 *   PUT  op=offering&id=X         an offering's own file, as the app wrote it: made,
 *                                 its next edition, or turned off. Each file it
 *                                 lists must be here (otherwise 409 {"missing":
 *                                 [...]}); their sizes are filled in from the disk.
 *                                 Turned off, only its name, edition, dates and
 *                                 that it ended are kept.
 *
 *   GET  op=readcode              (2.12.018) whether the library has a join code that only
 *                                 reads: {"has": true|false, "made": "<date>",
 *                                 "code": "<library> <passphrase>"} (the code since
 *                                 2.12.021; null for one made before, of which only
 *                                 the hash was kept)
 *   POST op=readcode              a new one, replacing the last: {"code": "<library> <passphrase>"};
 *                                 &off=1 removes it
 *
 * The noticeboard (2.13.000; desktop/PLAN-wifi-share.md, "How devices meet"):
 * how two devices of a library on the same network find each other, to pass
 * files straight between them. Only a device that asks to be found is noted.
 *   Checking in: a device names itself (dev=D on GET op=state, or "dev" in
 *     POST op=board), and may say in how many seconds its next round is due
 *     (due=S), which is when it will next look at the board by itself. Kept:
 *     the time here, when that round is due, and its network as a hash (an
 *     IPv4 address, or an IPv6 address's first half), never the address. The
 *     answer says who else checked in during the last BOARD_IN_SECONDS (7
 *     minutes: two rounds and some): [[name, seconds ago, same network: 1,
 *     0, or null when it can't be told (one by IPv4, one by IPv6), seconds
 *     until its next round is due (negative once past; null if never said)],
 *     …]. On op=state that list is the header X-Devices-In (JSON, URL-encoded; "+"
 *     when it's too long for a header: ask op=board), with X-Notes, how many
 *     notes wait for the device.
 *   Notes: small messages for another device (a connection's offer and its
 *     answer), 64 KB at most, one per sender, receiver and kind (a new one
 *     replaces the last), gone after 10 minutes or once taken.
 *   A device's key (2.13.012): a secret of its own, sent with every board
 *     request ("key" in POST op=board, the header X-Device-Key on GET
 *     op=state), kept here as a hash. While a device that gave one is in,
 *     its name is its own: a request under that name with another key, or
 *     none, is refused (409 on op=board, "Another device is on the
 *     noticeboard under this name"; on op=state the header X-Board: held
 *     and nothing of the board), so nobody else can be listed as it, take
 *     its notes, leave notes as it or make it leave. Seven minutes after
 *     it was last heard the name is free again (a device whose storage was
 *     cleared has a new key), and what waited for the old one is dropped. A
 *     name checked in without a key (a page before 2.13.012) is as it was,
 *     until a key comes with it. "page": an id new with each load of the
 *     app; a leave from a page that isn't the one last heard from is a
 *     closing page's, arriving after its reload checked in, and is ignored.
 *   POST op=board                 {"dev": D, "key": K, "page": P, "due": S,
 *                                 "put": [{"to", "kind", "body"}, …],
 *                                 "take": true, "leave": true}, all but dev
 *                                 optional: checks in (or, with leave, is
 *                                 forgotten), leaves the notes, and answers
 *                                 {"in": [...], "waiting": N, "notes": [{"from",
 *                                 "kind", "ago", "body"}, …]} (notes only with
 *                                 take, which removes them). Times are seconds
 *                                 by this server's clock, never a device's.
 *
 * A room (2.13.016; desktop/PLAN-nearby.md): a noticeboard that belongs to no
 * library, where the device that gives an offering from itself and the
 * devices that take it find each other. No join code, and nothing of
 * anyone's is kept: who is in, and the notes two devices pass to connect.
 *   POST op=room                  the body of op=board, and one of:
 *                                 "own": the giver's key for this room (22 to
 *                                 128 letters, digits, - or _), made by its
 *                                 device and never passed on; the room's name
 *                                 is worked out from it here, so only that
 *                                 device can be the room's giver;
 *                                 "room": the name (32 hex digits), which is
 *                                 what the offering's link carries.
 *                                 Answers as op=board does, with "room" (its
 *                                 name), and in "in" a fifth value for each
 *                                 device: 1 for the giver, 0 for the rest.
 *   A room is there only while its giver is: made by the giver's first
 *   request, removed when it leaves or, once it hasn't been heard for
 *   BOARD_IN_SECONDS, by the next request for it or for a new room. Asked
 *   for meanwhile, it answers as an empty room and nothing is kept. Every
 *   device in one gives a key. Limits: ROOM_MAX rooms at once and ROOM_MAX_PER_NET made
 *   from one network (507 "Too many rooms"), ROOM_MAX_DEVICES devices and
 *   ROOM_MAX_NOTES notes of ROOM_NOTE_BYTES in each. A device's name is its
 *   own by its key, as on a library's noticeboard.
 *
 * A join code that only reads (2.12.018; TODO.md #15, step 6): every read
 * above but the logs, and nothing that writes (403 "This join code only
 * reads") except its device's own log (PUT op=log, 2.12.021: whoever looks
 * after the library reads it there) and the noticeboard (POST op=board,
 * 2.13.000: it meets the other devices as any does). Its answers say
 * X-Read-Only: 1. Made by
 * a device with the full code (op=readcode) or here (readcode below); a
 * library has at most one, kept in meta.json so those devices can show it
 * again (kr37, 23 Dec 2026: a second room joined later needs the same one).
 *
 * With no join code, by an offering's link (2.12.016; TODO.md #15, step 4):
 *   GET  op=offering&lib=L&id=X   the offering's own file; once turned off or past
 *                                 its expiry, only its name, edition, dates and
 *                                 that it ended (404 if there's no such offering)
 *   GET  op=offeringfile&lib=L&id=X&kind=K&name=N
 *                                 one file it lists, while it's current (Range
 *                                 supported); anything else 404
 *   Nothing else of the library can be read this way. What names an offering
 *   is its ID, a random UUID, which the app puts after "#" in the link, so no
 *   server sees or logs it.
 *
 * Command line (as the web server's user, e.g. sudo -u www-data php sync.php …):
 *   php sync.php version                            which version this file is
 *   php sync.php create <library> ["Display name"] ["passphrase"]
 *                                   make a library; prints its join code (a
 *                                   passphrase is generated if none is given)
 *   php sync.php newcode <library> ["passphrase"]    replace its join code (old one stops working)
 *   php sync.php list                                list libraries: newest version,
 *                                   the space it needs, all the space taken
 *   php sync.php readcode <library> [off]      (2.12.018) a join code that only reads, replacing
 *                                   the last; "off" removes it
 *   php sync.php cleanup [library] [days] [--versions N] [--dry-run] [--list]
 *                                   prune old versions and the files no kept
 *                                   version or current offering uses: every
 *                                   library, or one; keeps
 *                                   every version from the last [days] days
 *                                   (30) and at least the newest N (300);
 *                                   --dry-run only says what it would remove;
 *                                   files of 100 MB or more are named, and
 *                                   with --list every recording
 *
 * Settings: DATA_DIR below, or a sync-config.php beside this file that
 * defines it (so updating this file never loses the setting), or the
 * SYNC37_DATA_DIR environment variable. RESERVE_BYTES (or
 * SYNC37_RESERVE_BYTES): the space uploads always leave free, 1 GB.
 */

if (is_file(__DIR__ . '/sync-config.php')) require __DIR__ . '/sync-config.php';
if (!defined('DATA_DIR')) define('DATA_DIR', getenv('SYNC37_DATA_DIR') ?: '/var/lib/37player');
if (!defined('KEEP_DAYS')) define('KEEP_DAYS', 30);       // every version from the last 30 days is kept
if (!defined('KEEP_VERSIONS')) define('KEEP_VERSIONS', 300); // and at least the last 300, however old
if (!defined('MAX_DOC_BYTES')) define('MAX_DOC_BYTES', 50 * 1024 * 1024);
if (!defined('MAX_LOG_BYTES')) define('MAX_LOG_BYTES', 1024 * 1024);
if (!defined('MAX_READ_LOGS')) define('MAX_READ_LOGS', 200);
if (!defined('MAX_OFFERING_BYTES')) define('MAX_OFFERING_BYTES', 20 * 1024 * 1024);
// The noticeboard (2.13.000): how long a device counts as "in" after it last
// checked in (two 3-minute rounds and a minute), how long a note waits, a
// note's size, and how many devices and notes a library's board holds.
if (!defined('BOARD_IN_SECONDS')) define('BOARD_IN_SECONDS', 420);
if (!defined('BOARD_NOTE_SECONDS')) define('BOARD_NOTE_SECONDS', 600);
if (!defined('MAX_NOTE_BYTES')) define('MAX_NOTE_BYTES', 64 * 1024);
if (!defined('BOARD_MAX_DEVICES')) define('BOARD_MAX_DEVICES', 200);
if (!defined('BOARD_MAX_NOTES')) define('BOARD_MAX_NOTES', 200);
// A room (2.13.016): how many there may be at once, how many made from one
// network, and how many devices and notes, of what size, each holds: at
// the worst 300 rooms of 40 notes of 16 KB, under 200 MB.
if (!defined('ROOM_MAX')) define('ROOM_MAX', 300);
if (!defined('ROOM_MAX_PER_NET')) define('ROOM_MAX_PER_NET', 20);
if (!defined('ROOM_MAX_DEVICES')) define('ROOM_MAX_DEVICES', 40);
if (!defined('ROOM_MAX_NOTES')) define('ROOM_MAX_NOTES', 40);
if (!defined('ROOM_NOTE_BYTES')) define('ROOM_NOTE_BYTES', 16 * 1024);
// Space always left free on the disk for the libraries' lists (2.8.002): an
// upload that would leave less is refused ("out of space", 507), so big
// recordings can never fill the disk and leave a list half written.
if (!defined('RESERVE_BYTES')) define('RESERVE_BYTES', getenv('SYNC37_RESERVE_BYTES') !== false ? intval(getenv('SYNC37_RESERVE_BYTES')) : 1024 * 1024 * 1024);

const KINDS = ['audio', 'artwork', 'peaks'];
// The 37 Player version this file was last changed for (it doesn't change
// with every release of the app, only when this file does). Shown in the
// app's Settings → Shared library, and by `php sync.php version`.
const SYNC_VERSION = '2.13.016';

if (PHP_SAPI === 'cli') { exit(cli($argv)); }

// ---------- web ----------
// A warning (a full disk's "No space left on device") goes to the server's
// log, not into an answer, where it made the JSON unreadable (2.8.002).
ini_set('display_errors', '0');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, HEAD, OPTIONS');
header('Access-Control-Allow-Headers: X-Library, Content-Type, Range, X-Body-Gzip, X-Saved-By, X-Change, X-Device-Key');
header('Access-Control-Expose-Headers: X-Version, X-Library-Name, X-Accepts-Gzip, X-Sync-Version, X-Read-Only, X-Devices-In, X-Notes, X-Board, Content-Range, Content-Length, Accept-Ranges');
header('X-Sync-Version: ' . SYNC_VERSION);
header('Cache-Control: no-store');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

// An offering's link: no join code (see the top).
if (in_array($_GET['op'] ?? '', ['offering', 'offeringfile'], true) && in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD'], true) && isset($_GET['lib'])) offering_public();

// A room: no join code either (see the top).
if (($_GET['op'] ?? '') === 'room' && $_SERVER['REQUEST_METHOD'] === 'POST') room_request();

$readOnly = false;
$lib = authenticate($readOnly);
$dir = DATA_DIR . '/' . $lib;
$op = $_GET['op'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];
// A join code that only reads (2.12.018): nothing that writes, and not the
// other devices' logs (they're for whoever looks after the library). Its
// own log it may send (2.12.021; kr37: "Why can't [it] send logs?"), for
// that same person to read.
if ($readOnly) {
    header('X-Read-Only: 1');
    $sendsLog = $op === 'log' && $method === 'PUT';
    if (!$sendsLog && ($method === 'PUT' || ($method === 'POST' && $op !== 'peaks' && $op !== 'board') || $op === 'logs' || $op === 'log' || $op === 'readcode')) fail(403, 'This join code only reads');
}

// The join code that only reads: whether there is one; a new one; none.
if ($op === 'readcode' && $method === 'GET') {
    $meta = json_decode(file_get_contents("$dir/meta.json"), true);
    json_out(['has' => !empty($meta['readHash']), 'made' => $meta['readMade'] ?? null, 'code' => !empty($meta['readHash']) && !empty($meta['readCode']) ? "$lib " . $meta['readCode'] : null]);
}
if ($op === 'readcode' && $method === 'POST') {
    $phrase = read_code_set($dir, !empty($_GET['off']));
    json_out($phrase === null ? ['code' => null] : ['code' => "$lib $phrase"]);
}

if ($op === 'state' && $method === 'GET') {
    $v = isset($_GET['version']) ? intval($_GET['version']) : latest($dir);
    $meta = json_decode(file_get_contents("$dir/meta.json"), true);
    header('X-Library-Name: ' . rawurlencode($meta['name'] ?? $lib));
    header('X-Version: ' . latest($dir));
    header('X-Accepts-Gzip: 1');
    // A device that asks to be found checks in with its round's first
    // request (2.13.000): who else is in, and whether a note waits for it.
    if (isset($_GET['dev']) && ($dev = board_dev($_GET['dev'])) !== null) {
        $in = board_check_in($dir, $dev, false, $_GET['due'] ?? null, board_key($_SERVER['HTTP_X_DEVICE_KEY'] ?? null), board_page($_GET['page'] ?? null));
        if ($in === null) header('X-Board: held'); // the name is another device's just now (2.13.012): syncing goes on, and nothing of the board is said
        else {
            $in = json_encode($in, JSON_UNESCAPED_SLASHES);
            header('X-Devices-In: ' . (strlen(rawurlencode($in)) <= 1500 ? rawurlencode($in) : '+'));
            header('X-Notes: ' . count(board_notes($dir, $dev, false)));
        }
    }
    // The device already has this version (?have=N, 37 Player 2.5.043): an
    // empty "not modified" instead of the whole list again (361 KB for
    // 2,800 tracks, every 3 minutes on every open device). Older pages
    // don't ask, and get the list as before.
    if (!isset($_GET['version']) && isset($_GET['have']) && intval($_GET['have']) === $v && $v > 0) {
        header('Cache-Control: no-store');
        http_response_code(304);
        exit;
    }
    if ($v <= 0) { json_out(null); }
    $f = state_file($dir, $v);
    if (!is_file($f)) fail(404, 'No such version');
    header('Content-Type: application/json');
    header('X-Version: ' . $v);
    send_gz($f);
}

if ($op === 'state' && $method === 'POST') {
    $base = intval($_GET['base'] ?? -1);
    $body = file_get_contents('php://input', false, null, 0, MAX_DOC_BYTES + 1);
    if ($body === false || strlen($body) > MAX_DOC_BYTES) fail(413, 'Too large');
    $received = strlen($body);
    // 37 Player sends the document gzip-compressed when this script says it can (X-Accepts-Gzip).
    if (($_SERVER['HTTP_X_BODY_GZIP'] ?? '') === '1') {
        $body = @gzdecode($body, MAX_DOC_BYTES + 1);
        if ($body === false) fail(400, 'Compressed document incomplete (' . $received . ' of ' . ($_SERVER['CONTENT_LENGTH'] ?? '?') . ' bytes arrived)');
        if (strlen($body) > MAX_DOC_BYTES) fail(413, 'Too large');
    }
    $doc = json_decode($body, true, 512, JSON_INVALID_UTF8_SUBSTITUTE);
    if (!is_array($doc) || !isset($doc['tracks']) || !isset($doc['tree']))
        fail(400, 'Not a library document (' . json_last_error_msg() . '; ' . $received . ' of ' . ($_SERVER['CONTENT_LENGTH'] ?? '?') . ' bytes arrived)');
    $lock = fopen($dir . '/lock', 'c');
    flock($lock, LOCK_EX);
    $cur = latest($dir);
    if ($cur !== $base) { flock($lock, LOCK_UN); http_response_code(409); header('X-Version: ' . $cur); json_out(['version' => $cur]); }
    $new = $cur + 1;
    // Numbered at least ?next=N (2.8.008): a device putting its own library
    // up after the shared library went back (versions after $cur gone) asks
    // for a number after the newest it had, so every device that had a
    // version up to that one finds a newer one and carries on. Never the
    // number of a version still kept.
    if (isset($_GET['next'])) {
        $new = max($new, intval($_GET['next']));
        for ($i = 0; $i < 1000 && is_file(state_file($dir, $new)); $i++) $new++;
    }
    // A version is never written over (2.8.002): "latest" behind the files
    // kept means something's wrong here, not a new version to save.
    if (is_file(state_file($dir, $new))) { flock($lock, LOCK_UN); fail(500, "Version $new is already saved but the newest on record is $cur: nothing saved"); }
    // Every write checked (2.8.002; kr37's library, 29 Nov 2026: the disk
    // most likely full, "latest" was written empty, so this said "no
    // versions at all", and a device took that for an emptied library).
    if (!write_whole(state_file($dir, $new), gzencode($body, 6))) { flock($lock, LOCK_UN); fail(507, 'The server is out of space: nothing saved'); }
    // Who saved it and what it changed, as the device says (1.4.084): small,
    // and read by op=history without opening the documents themselves.
    $by = substr(rawurldecode($_SERVER['HTTP_X_SAVED_BY'] ?? ''), 0, 120);
    $what = substr(rawurldecode($_SERVER['HTTP_X_CHANGE'] ?? ''), 0, 1000);
    $info = [];
    if ($by !== '' || $what !== '') {
        $info['by'] = $by;
        $w = json_decode($what, true);
        if (is_array($w)) $info['what'] = $w;
    }
    // What it changed, by id (2.5.015): worked out here, so it never depends
    // on what a device says, and it has no size limit.
    $prev = $cur > 0 && is_file(state_file($dir, $cur)) ? json_decode(gzdecode(file_get_contents(state_file($dir, $cur))), true) : null;
    $info['c'] = changed_ids(is_array($prev) ? $prev : ['tracks' => [], 'tree' => []], $doc);
    // The version is saved only once "latest" names it; if that can't be
    // written, it's taken away again and "latest" still names the one before.
    if (!write_whole(info_file($dir, $new), json_encode($info, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES))
        || !write_whole($dir . '/latest', (string)$new)) {
        @unlink(info_file($dir, $new)); @unlink(state_file($dir, $new));
        flock($lock, LOCK_UN); fail(507, 'The server is out of space: nothing saved');
    }
    flock($lock, LOCK_UN);
    header('X-Version: ' . $new);
    json_out(['version' => $new]);
}

if ($op === 'list' && $method === 'GET') {
    $out = [];
    foreach (KINDS as $k) {
        $names = [];
        foreach (scandir($dir . '/' . $k) ?: [] as $n) if ($n[0] !== '.' && !preg_match('/\.(tmp|part|partlock)$/', $n)) $names[] = $n;
        $out[$k] = $names;
    }
    // Waveforms that are only the flat stand-in (every value the same), so a
    // device that has made the real one sends it in their place.
    $flat = [];
    foreach ($out['peaks'] as $n) {
        $f = "$dir/peaks/$n";
        if (filesize($f) !== 3601) continue; // the stand-in, 720 × 0.15, is exactly this size: no need to read the rest
        $p = json_decode(file_get_contents($f), true);
        if (is_array($p) && count($p) && count(array_unique($p)) === 1) $flat[] = $n;
    }
    $out['flatPeaks'] = $flat;
    json_out($out);
}

if ($op === 'file') {
    $kind = $_GET['kind'] ?? '';
    $name = $_GET['name'] ?? '';
    if (!in_array($kind, KINDS, true) || !valid_name($name)) fail(400, 'Bad file name');
    $f = "$dir/$kind/$name";
    if ($method === 'PUT') {
        // Never replaced, as names are per version — except a waveform, which a
        // device may send again once it has made a real one in place of the
        // flat stand-in it had (replace=1).
        if (is_file($f) && !($kind === 'peaks' && ($_GET['replace'] ?? '') === '1')) json_out(['stored' => false, 'exists' => true]);
        if (isset($_GET['at'])) put_piece($f, intval($_GET['at']), intval($_GET['total'] ?? -1));
        $tmp = $f . '.' . bin2hex(random_bytes(4)) . '.tmp';
        ignore_user_abort(true); // finish the checks below even if the sender has gone
        $expected = isset($_SERVER['CONTENT_LENGTH']) ? intval($_SERVER['CONTENT_LENGTH']) : -1;
        room_for($dir, max(0, $expected));
        $in = fopen('php://input', 'rb'); $out = fopen($tmp, 'wb');
        $copied = $out ? stream_copy_to_stream($in, $out) : false; fclose($in); $closed = $out && fclose($out);
        if ($copied === false || !$closed) { @unlink($tmp); fail(507, 'The server is out of space'); }
        clearstatcache(true, $tmp);
        $got = filesize($tmp);
        // A connection that dropped part-way (a laptop going to sleep) leaves
        // a short file: never keep it, or later attempts would skip it as
        // already here. Browsers always say how much they're sending.
        if (!$got || ($expected >= 0 && $got !== $expected)) { unlink($tmp); fail(400, 'Incomplete upload'); }
        rename($tmp, $f);
        json_out(['stored' => true]);
    }
    if ($method === 'GET' || $method === 'HEAD') {
        if (!is_file($f)) fail(404, 'Not found');
        send_file($f, $method === 'HEAD');
    }
}

if ($op === 'peaks' && $method === 'POST') {
    $req = json_decode(file_get_contents('php://input'), true);
    $out = [];
    foreach (($req['names'] ?? []) as $n) {
        if (!is_string($n) || !valid_name($n)) continue;
        $f = "$dir/peaks/$n";
        if (is_file($f)) $out[$n] = json_decode(file_get_contents($f), true);
    }
    json_out($out);
}

if ($op === 'history' && $method === 'GET') {
    $rows = [];
    foreach (versions($dir) as $v) {
        $f = state_file($dir, $v);
        $row = ['version' => $v, 'time' => filemtime($f) * 1000, 'size' => filesize($f)];
        $i = info_file($dir, $v);
        if (is_file($i)) { $info = json_decode(file_get_contents($i), true); if (is_array($info)) { unset($info['c']); $row += $info; } }
        $rows[] = $row;
    }
    usort($rows, fn($a, $b) => $b['version'] - $a['version']);
    json_out(array_slice($rows, 0, 500));
}

if ($op === 'changes' && $method === 'GET') {
    $since = intval($_GET['since'] ?? 0);
    $kept = versions($dir); $out = [];
    foreach ($kept as $v) {
        if ($v <= $since || !is_file(info_file($dir, $v))) continue;
        $info = json_decode(file_get_contents(info_file($dir, $v)), true);
        if (is_array($info) && isset($info['c'])) { $c = $info['c']; foreach (['tn', 'nn', 'tx', 'nx'] as $k) if (isset($c[$k])) $c[$k] = (object)$c[$k]; $out[(string)$v] = $c; } // an empty {} reads back as []
    }
    json_out(['kept' => array_values($kept), 'versions' => (object)$out]);
}

// Devices' logs (1.4.137): each device keeps a short copy of its playback
// and sync logs here, so one device's log can be read on another (Send
// feedback lists them). Named by the device: "<device>-<kind>.txt".
if ($op === 'logs' && $method === 'GET') {
    $out = [];
    foreach (scandir("$dir/logs") ?: [] as $n) {
        if ($n[0] === '.' || !preg_match('/\.txt$/', $n)) continue;
        $out[] = ['name' => $n, 'size' => filesize("$dir/logs/$n"), 'time' => filemtime("$dir/logs/$n")];
    }
    json_out($out);
}
if ($op === 'log') {
    $name = $_GET['name'] ?? '';
    if (!is_string($name) || !preg_match('/^[A-Za-z0-9._-]{1,100}\.txt$/', $name)) fail(400, 'Bad log name');
    $f = "$dir/logs/$name";
    if ($method === 'PUT') {
        $body = file_get_contents('php://input', false, null, 0, MAX_LOG_BYTES + 1);
        if ($body === false || strlen($body) > MAX_LOG_BYTES) fail(413, 'Log too big');
        if (!is_dir("$dir/logs")) @mkdir("$dir/logs", 0770, true);
        // A join code that only reads is handed on more freely: it adds no
        // new log once the library has MAX_READ_LOGS of them (a megabyte each).
        if ($readOnly && !is_file($f) && count(glob("$dir/logs/*.txt") ?: []) >= MAX_READ_LOGS) fail(507, 'Too many logs');
        $tmp = "$f." . bin2hex(random_bytes(4));
        file_put_contents($tmp, $body);
        rename($tmp, $f);
        json_out(['stored' => true]);
    }
    if (!is_file($f)) fail(404, 'No such log');
    header('Content-Type: text/plain; charset=utf-8');
    readfile($f);
    exit;
}

// The library's offerings (2.12.016), for its devices' Settings → Shared library.
if ($op === 'offerings' && $method === 'GET') {
    $out = [];
    foreach (offering_ids($dir) as $id) {
        $doc = offering_doc($dir, $id);
        if ($doc) $out[] = ['id' => $id, 'time' => filemtime(offering_file($dir, $id)) * 1000, 'doc' => $doc];
    }
    json_out($out);
}
if ($op === 'offering' && $method === 'PUT') {
    $id = $_GET['id'] ?? '';
    if (!valid_offering_id($id)) fail(400, 'Bad offering ID');
    $body = file_get_contents('php://input', false, null, 0, MAX_OFFERING_BYTES + 1);
    if ($body === false || strlen($body) > MAX_OFFERING_BYTES) fail(413, 'Offering too big');
    // As objects, so what the app wrote as {} stays {}.
    $doc = json_decode($body);
    if (!is_object($doc) || ($doc->p37 ?? '') !== 'offering' || ($doc->id ?? '') !== $id) fail(400, 'Not an offering');
    if (empty($doc->ended)) {
        if (!isset($doc->files) || !is_object($doc->files)) fail(400, 'Not an offering');
        $missing = []; $bytes = 0;
        foreach (KINDS as $k) {
            if (!isset($doc->files->$k)) { $doc->files->$k = new stdClass(); continue; }
            if (!is_object($doc->files->$k)) fail(400, 'Not an offering');
            foreach (get_object_vars($doc->files->$k) as $name => $_) {
                if (!valid_name($name)) fail(400, 'Bad file name');
                $f = "$dir/$k/$name";
                if (!is_file($f)) { $missing[] = "$k/$name"; continue; }
                $doc->files->$k->$name = [$name, filesize($f)];
                if ($k === 'audio') $bytes += filesize($f);
            }
        }
        if ($missing) { http_response_code(409); json_out(['missing' => $missing]); }
        if (isset($doc->covers) && is_object($doc->covers)) $doc->covers->bytes = $bytes;
    } else $doc = offering_stub($doc); // turned off: nothing of what it held
    if (!is_dir("$dir/offerings")) @mkdir("$dir/offerings", 0770, true);
    room_for($dir, strlen($body));
    if (!write_whole(offering_file($dir, $id), json_encode($doc, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE))) fail(507, 'The server is out of space');
    json_out(['doc' => $doc]);
}

// The noticeboard (2.13.000; see the top).
if ($op === 'board' && $method === 'POST') {
    $body = file_get_contents('php://input', false, null, 0, 8 * MAX_NOTE_BYTES + 1);
    $req = $body === false || strlen($body) > 8 * MAX_NOTE_BYTES ? null : json_decode($body, true);
    $dev = is_array($req) ? board_dev($req['dev'] ?? null) : null;
    if ($dev === null) fail(400, 'Bad device name');
    // Who it is comes first (2.13.012): nothing is left, taken or forgotten under a name that is another device's.
    $in = board_check_in($dir, $dev, !empty($req['leave']), $req['due'] ?? null, board_key($req['key'] ?? null), board_page($req['page'] ?? null));
    if ($in === null) fail(409, 'Another device is on the noticeboard under this name');
    if (!empty($req['leave'])) json_out(['in' => [], 'waiting' => 0, 'notes' => []]);
    foreach ((is_array($req['put'] ?? null) ? $req['put'] : []) as $n) {
        $to = is_array($n) ? board_dev($n['to'] ?? null) : null; $kind = is_array($n) ? ($n['kind'] ?? '') : '';
        if ($to === null || !is_string($kind) || !preg_match('/^[a-z]{1,20}$/', $kind) || !array_key_exists('body', $n)) fail(400, 'Bad note');
        board_put($dir, $dev, $to, $kind, $n['body']);
    }
    $take = !empty($req['take']);
    $notes = board_notes($dir, $dev, $take);
    json_out(['in' => $in, 'waiting' => $take ? 0 : count($notes), 'notes' => $take ? $notes : []]);
}

fail(400, 'Unknown request');

// ---------- the noticeboard (2.13.000) ----------
// A device's name as it gives it: some text, not long, no control characters.
function board_dev($s) { return is_string($s) && ($s = trim($s)) !== '' && strlen($s) <= 240 && mb_check_encoding($s, 'UTF-8') && !preg_match('/[\x00-\x1f\x7f]/', $s) ? $s : null; }
// The network a request comes from, to compare with another's: [4 or 6, a
// hash]. An IPv4 address whole (devices behind one router share it); an IPv6
// address's first 64 bits (a network's prefix). Hashed with the library's
// own (a room's: its name), so what's kept can be compared but isn't an address.
function board_net($dir) {
    $bin = @inet_pton($_SERVER['REMOTE_ADDR'] ?? '');
    if ($bin === false) return [0, ''];
    if (strlen($bin) === 16 && substr($bin, 0, 12) === "\0\0\0\0\0\0\0\0\0\0\xff\xff") $bin = substr($bin, 12); // IPv4 written as IPv6
    $meta = json_decode((string)@file_get_contents("$dir/meta.json"), true);
    return [strlen($bin) === 4 ? 4 : 6, substr(hash('sha256', ($meta['hash'] ?? basename($dir)) . '|' . (strlen($bin) === 4 ? $bin : substr($bin, 0, 8))), 0, 16)]; // (a room has no meta.json: its own name)
}
// A device's own key for the noticeboard (2.13.012; see the top): 16 to 128
// letters, digits, - or _, kept only as a hash. And the page a request
// comes from: a short id, new with each load of the app.
function board_key($s) { return is_string($s) && preg_match('/^[A-Za-z0-9_-]{16,128}$/', $s) ? substr(hash('sha256', $s), 0, 32) : null; }
function board_page($s) { return is_string($s) && preg_match('/^[A-Za-z0-9_-]{6,64}$/', $s) ? $s : null; }
// What waits for a name, dropped when the name passes to another device.
function board_drop_notes($dir, $dev) { foreach (glob("$dir/board/n-" . substr(sha1($dev), 0, 16) . '-*.json') ?: [] as $f) @unlink($f); }
// Notes that this device is in (or, $leave, forgets it), and returns who
// else is: [[name, seconds ago, same network: 1, 0 or null, seconds until
// its next round is due or null], …], the latest first. $due: in how many
// seconds this device's next round is due, if it says (kept from its last
// check-in if not). A device not heard from for a day is forgotten. If the
// board can't be opened or written (the disk full), nobody is in: syncing
// goes on without it.
// $key (2.13.012): null is returned, and nothing done, when the name is in
// under another key (in.json keeps, per name: when heard, the network's
// kind and hash, when its round is due, the key's hash, the page's id).
// A room's (2.13.016): $max devices, and $mark, 1 for its giver and 0 for
// the rest, kept with the name and given as each row's fifth value.
function board_check_in($dir, $dev, $leave = false, $due = null, $key = null, $page = null, $max = BOARD_MAX_DEVICES, $mark = null) {
    $b = "$dir/board";
    if (!is_dir($b)) @mkdir($b, 0770, true);
    $lock = @fopen("$b/lock", 'c');
    if (!$lock) return [];
    flock($lock, LOCK_EX);
    $in = json_decode((string)@file_get_contents("$b/in.json"), true);
    if (!is_array($in)) $in = [];
    $now = time(); $net = board_net($dir);
    foreach ($in as $name => $rec) if (!is_array($rec) || count($rec) < 3 || $now - $rec[0] > 86400) unset($in[$name]);
    $rec = $in[$dev] ?? null; $has = $rec[4] ?? null;
    if ($has !== null && $has !== $key && $now - $rec[0] <= BOARD_IN_SECONDS) { flock($lock, LOCK_UN); fclose($lock); return null; }
    $wrote = true;
    if ($leave && $rec && $page !== null && ($rec[5] ?? null) !== null && $rec[5] !== $page) $leave = 'not this page'; // (a closing page's leave, after its reload checked in)
    elseif ($leave) unset($in[$dev]);
    elseif ($rec || count($in) < $max) {
        if ($has !== null && $has !== $key) board_drop_notes($dir, $dev);
        $in[$dev] = [$now, $net[0], $net[1], is_numeric($due) ? $now + max(0, min(3600, intval($due))) : ($rec[3] ?? null), $key, $page ?? ($rec[5] ?? null)];
        if ($mark !== null) $in[$dev][] = $mark;
    }
    if ($leave !== 'not this page') $wrote = write_whole("$b/in.json", json_encode((object)$in, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    flock($lock, LOCK_UN); fclose($lock);
    if (!$wrote) return [];
    $out = [];
    foreach ($in as $name => $rec) {
        if ((string)$name === $dev || $now - $rec[0] > BOARD_IN_SECONDS) continue;
        $out[] = [(string)$name, max(0, $now - $rec[0]), !$net[0] || !$rec[1] || $net[0] !== $rec[1] ? null : ($net[1] === $rec[2] ? 1 : 0), isset($rec[3]) ? $rec[3] - $now : null];
        if ($mark !== null) $out[count($out) - 1][] = $rec[6] ?? 0;
    }
    usort($out, fn($a, $b) => $a[1] - $b[1]);
    return $out;
}
function board_note_file($dir, $to, $from, $kind) { return "$dir/board/n-" . substr(sha1($to), 0, 16) . '-' . substr(sha1($from . "\n" . $kind), 0, 16) . '.json'; }
// Leaves a note, in place of the last of its kind from this device to that one.
function board_put($dir, $from, $to, $kind, $body, $maxBytes = MAX_NOTE_BYTES, $maxNotes = BOARD_MAX_NOTES) {
    $json = json_encode(['from' => $from, 'to' => $to, 'kind' => $kind, 'body' => $body], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false || strlen($json) > $maxBytes) fail(413, 'Note too big');
    if (!is_dir("$dir/board")) @mkdir("$dir/board", 0770, true);
    $f = board_note_file($dir, $to, $from, $kind);
    if (!is_file($f) && count(glob("$dir/board/n-*.json") ?: []) >= $maxNotes) { board_notes($dir, '', false); if (count(glob("$dir/board/n-*.json") ?: []) >= $maxNotes) fail(507, 'Too many notes'); }
    room_for($dir, strlen($json));
    if (!write_whole($f, $json)) fail(507, 'The server is out of space');
}
// The notes waiting for a device, the oldest first; $take removes them (each
// goes to one taker only: it is renamed first, and only one rename succeeds).
// Any note past its time is removed in passing, whoever it was for.
function board_notes($dir, $dev, $take) {
    $b = "$dir/board"; $out = []; $now = time(); $mine = 'n-' . substr(sha1($dev), 0, 16) . '-';
    foreach (is_dir($b) ? (scandir($b) ?: []) : [] as $n) {
        if (!preg_match('/^n-[0-9a-f]{16}-[0-9a-f]{16}\.json(\.[0-9a-f]{8}\.(taken|tmp))?$/', $n, $m)) continue;
        $f = "$b/$n"; $age = $now - (int)@filemtime($f);
        if ($age > BOARD_NOTE_SECONDS) { @unlink($f); continue; }
        if (!empty($m[1]) || strpos($n, $mine) !== 0) continue;
        if ($take) { $t = $f . '.' . bin2hex(random_bytes(4)) . '.taken'; if (!@rename($f, $t)) continue; $f = $t; }
        $note = json_decode((string)@file_get_contents($f), true);
        if ($take) @unlink($f);
        if (is_array($note) && ($note['to'] ?? null) === $dev) $out[] = ['from' => $note['from'] ?? '', 'kind' => $note['kind'] ?? '', 'ago' => max(0, $age), 'body' => $note['body'] ?? null];
    }
    usort($out, fn($a, $b) => $b['ago'] - $a['ago']);
    return $out;
}

// ---------- a room (2.13.016; see the top) ----------
// Whether a room's giver is in: heard within BOARD_IN_SECONDS.
// The network a room was made from, for ROOM_MAX_PER_NET: hashed as a
// noticeboard hashes one, with a salt the server makes once for its rooms
// (a room's own noticeboard salts with the room's name, so one room's list
// says nothing of another's).
function room_net() {
    $f = DATA_DIR . '/_rooms/salt';
    $salt = @file_get_contents($f);
    if (!is_string($salt) || strlen($salt) < 32) {
        @mkdir(DATA_DIR . '/_rooms', 0770, true);
        $salt = bin2hex(random_bytes(16));
        if (!write_whole($f, $salt)) return '';
        $salt = (string)@file_get_contents($f);   // (two first requests at once: the one that was kept)
    }
    $bin = @inet_pton($_SERVER['REMOTE_ADDR'] ?? '');
    if ($bin === false) return '';
    if (strlen($bin) === 16 && substr($bin, 0, 12) === "\0\0\0\0\0\0\0\0\0\0\xff\xff") $bin = substr($bin, 12);
    return substr(hash('sha256', $salt . '|' . (strlen($bin) === 4 ? $bin : substr($bin, 0, 8))), 0, 16);
}
// A room whose giver is gone without a word. (One made this moment has no
// giver on its list yet: its "giver" file is that new.)
function room_gone($dir) {
    return !room_has_giver($dir) && time() - (int)@filemtime("$dir/giver") > 10;
}
function room_has_giver($dir) {
    $in = json_decode((string)@file_get_contents("$dir/board/in.json"), true);
    foreach (is_array($in) ? $in : [] as $rec) if (is_array($rec) && ($rec[6] ?? 0) === 1 && time() - $rec[0] <= BOARD_IN_SECONDS) return true;
    return false;
}
function room_remove($dir) {
    foreach (glob("$dir/board/*") ?: [] as $f) @unlink($f);
    @rmdir("$dir/board"); @unlink("$dir/giver"); @rmdir($dir);
}
function room_request() {
    $body = file_get_contents('php://input', false, null, 0, 4 * ROOM_NOTE_BYTES + 1);
    $req = $body === false || strlen($body) > 4 * ROOM_NOTE_BYTES ? null : json_decode($body, true);
    $dev = is_array($req) ? board_dev($req['dev'] ?? null) : null;
    if ($dev === null) fail(400, 'Bad device name');
    $own = $req['own'] ?? null; $room = $req['room'] ?? null; $giver = $own !== null;
    if ($giver && is_string($own) && preg_match('/^[A-Za-z0-9_-]{22,128}$/', $own)) $room = substr(hash('sha256', 'room|' . $own), 0, 32);
    elseif ($giver || !is_string($room) || !preg_match('/^[0-9a-f]{32}$/', $room)) fail(400, 'Bad room');
    $base = DATA_DIR . '/_rooms'; $dir = "$base/$room"; $leave = !empty($req['leave']);
    $none = ['room' => $room, 'in' => [], 'waiting' => 0, 'notes' => []];
    // Its giver gone without a word: the room goes, and is made afresh if this is the giver back.
    if (is_dir($dir) && room_gone($dir)) room_remove($dir);
    if (!is_dir($dir)) {
        if (!$giver || $leave) json_out($none);
        // A new room: those whose givers are gone go first, then the limits.
        $net = room_net(); $rooms = 0; $mine = 0;
        foreach (is_dir($base) ? (scandir($base) ?: []) : [] as $n) {
            if (!preg_match('/^[0-9a-f]{32}$/', $n)) continue;
            if (room_gone("$base/$n")) { room_remove("$base/$n"); continue; }
            $rooms++; if ($net !== '' && @file_get_contents("$base/$n/giver") === $net) $mine++;
        }
        if ($rooms >= ROOM_MAX || $mine >= ROOM_MAX_PER_NET) fail(507, 'Too many rooms');
        room_for(DATA_DIR, ROOM_NOTE_BYTES);
        if (!@mkdir("$dir/board", 0770, true) || !write_whole("$dir/giver", $net)) { room_remove($dir); fail(507, 'The server is out of space'); }
    }
    // Every device in a room has a key: without one its name, the giver's too, could be taken over.
    $key = board_key($req['key'] ?? null);
    if ($key === null) fail(400, 'Bad key');
    $in = board_check_in($dir, $dev, $leave, $req['due'] ?? null, $key, board_page($req['page'] ?? null), ROOM_MAX_DEVICES, $giver ? 1 : 0);
    if ($in === null) fail(409, 'Another device is in the room under this name');
    if ($leave) { if ($giver ? !room_has_giver($dir) : room_gone($dir)) room_remove($dir); json_out($none); }
    foreach ((is_array($req['put'] ?? null) ? $req['put'] : []) as $n) {
        $to = is_array($n) ? board_dev($n['to'] ?? null) : null; $kind = is_array($n) ? ($n['kind'] ?? '') : '';
        if ($to === null || !is_string($kind) || !preg_match('/^[a-z]{1,20}$/', $kind) || !array_key_exists('body', $n)) fail(400, 'Bad note');
        board_put($dir, $dev, $to, $kind, $n['body'], ROOM_NOTE_BYTES, ROOM_MAX_NOTES);
    }
    $take = !empty($req['take']);
    $notes = board_notes($dir, $dev, $take);
    json_out(['room' => $room, 'in' => $in, 'waiting' => $take ? 0 : count($notes), 'notes' => $take ? $notes : []]);
}

// ---------- offerings (2.12.016) ----------
function valid_offering_id($id) { return is_string($id) && preg_match('/^[A-Za-z0-9-]{16,64}$/', $id); }
function offering_file($dir, $id) { return "$dir/offerings/$id.json"; }
function offering_ids($dir) {
    $ids = [];
    foreach (is_dir("$dir/offerings") ? (scandir("$dir/offerings") ?: []) : [] as $n) if (preg_match('/^([A-Za-z0-9-]{16,64})\.json$/', $n, $m)) $ids[] = $m[1];
    return $ids;
}
function offering_doc($dir, $id) {
    $f = offering_file($dir, $id);
    if (!valid_offering_id($id) || !is_file($f)) return null;
    $doc = json_decode((string)@file_get_contents($f));
    return is_object($doc) && ($doc->p37 ?? '') === 'offering' && ($doc->id ?? '') === $id ? $doc : null;
}
// Current: not turned off, and not past its expiry (milliseconds, as the app keeps time).
function offering_live($doc) { return empty($doc->ended) && !(!empty($doc->expires) && $doc->expires <= time() * 1000); }
// What a link gives once it has ended: that it ended and when (its expiry, if it ran out).
function offering_stub($doc) {
    $out = ['p37' => 'offering', 'format' => $doc->format ?? 1, 'id' => $doc->id, 'name' => $doc->name ?? '', 'from' => $doc->from ?? '', 'edition' => $doc->edition ?? 1, 'published' => $doc->published ?? null];
    if (!empty($doc->expires)) $out['expires'] = $doc->expires;
    $out['ended'] = !empty($doc->ended) ? $doc->ended : ($doc->expires ?? time() * 1000);
    return (object)$out;
}
function offering_public() {
    $lib = $_GET['lib'] ?? ''; $id = $_GET['id'] ?? '';
    $doc = is_string($lib) && preg_match('/^[a-z0-9]{1,40}$/', $lib) ? offering_doc(DATA_DIR . "/$lib", $id) : null;
    if (!$doc) { usleep(200000); fail(404, 'No such offering'); }
    $live = offering_live($doc);
    if ($_GET['op'] === 'offering') json_out($live ? $doc : offering_stub($doc));
    $kind = $_GET['kind'] ?? ''; $name = $_GET['name'] ?? '';
    if (!$live || !in_array($kind, KINDS, true) || !valid_name($name) || !isset($doc->files->$kind) || !is_object($doc->files->$kind) || !property_exists($doc->files->$kind, $name)) fail(404, 'Not found');
    $f = DATA_DIR . "/$lib/$kind/$name";
    if (!is_file($f)) fail(404, 'Not found');
    send_file($f, $_SERVER['REQUEST_METHOD'] === 'HEAD');
}
// The files its current offerings list, which cleanup keeps.
function offering_files_used($dir) {
    $used = ['audio' => [], 'artwork' => [], 'peaks' => []];
    foreach (offering_ids($dir) as $id) {
        $doc = offering_doc($dir, $id);
        if (!$doc || !offering_live($doc) || !isset($doc->files) || !is_object($doc->files)) continue;
        foreach (KINDS as $k) if (isset($doc->files->$k) && is_object($doc->files->$k)) foreach (get_object_vars($doc->files->$k) as $name => $_) $used[$k][$name] = 1;
    }
    return $used;
}

// ---------- helpers ----------
// "ikrc Death comes to us all!" → ["ikrc", "deathcomestousall"]. Any run of
// spaces, a colon or a hyphen separates the name from the passphrase.
function parse_join_code($code) {
    $code = trim(rawurldecode($code));
    if (!preg_match('/^([A-Za-z0-9]{1,40})[\s:\-]+(.+)$/su', $code, $m)) return null;
    $key = passphraseKey($m[2]);
    if (mb_strlen($key) < 8) return null;
    return [strtolower($m[1]), $key];
}
// Only letters and digits count, in lower case — any script (Tibetan too).
function passphraseKey($s) { return preg_replace('/[^\p{L}\p{N}\p{M}]+/u', '', mb_strtolower($s, 'UTF-8')); }
function authenticate(&$readOnly = null) {
    $parsed = parse_join_code($_SERVER['HTTP_X_LIBRARY'] ?? '');
    if (!$parsed) fail(401, 'Missing or malformed join code');
    [$lib, $key] = $parsed;
    $metaF = DATA_DIR . "/$lib/meta.json";
    $meta = is_file($metaF) ? json_decode(file_get_contents($metaF), true) : null;
    $h = hash('sha256', $key);
    $readOnly = false;
    if ($meta && hash_equals($meta['hash'], $h)) return $lib;
    if ($meta && !empty($meta['readHash']) && hash_equals($meta['readHash'], $h)) { $readOnly = true; return $lib; }
    usleep(300000); fail(403, 'Unknown library or wrong join code');
}
// A new join code that only reads, replacing the last (or none, $off):
// returns its passphrase. Kept beside its hash (2.12.021), so a device with
// the full code can show it again; the full code opens everything it does.
function read_code_phrase() {
    $alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    $secret = ''; for ($i = 0; $i < 16; $i++) $secret .= $alphabet[random_int(0, strlen($alphabet) - 1)];
    return implode('-', str_split($secret, 4));
}
function read_code_set($dir, $off) {
    $metaF = "$dir/meta.json";
    $meta = json_decode(file_get_contents($metaF), true);
    $phrase = $off ? null : read_code_phrase();
    if ($off) { unset($meta['readHash'], $meta['readMade'], $meta['readCode']); }
    else { $meta['readHash'] = hash('sha256', passphraseKey($phrase)); $meta['readMade'] = date('c'); $meta['readCode'] = $phrase; }
    if (!write_whole($metaF, json_encode($meta, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE))) fail(507, 'The server is out of space');
    return $phrase;
}
// The newest version: what "latest" says, if that version is kept. If
// "latest" is missing, empty or names a version that isn't there (a write
// that failed: 2.8.002), the newest version kept, never "no versions" for a
// library that has some.
function latest($dir) {
    $f = "$dir/latest";
    $v = is_file($f) ? intval(trim((string)@file_get_contents($f))) : 0;
    if ($v > 0 && is_file(state_file($dir, $v))) return $v;
    $vs = versions($dir);
    if ($vs) error_log("37 Player sync: \"latest\" in $dir reads " . var_export(is_file($f) ? @file_get_contents($f) : null, true) . "; using version " . end($vs));
    return $vs ? end($vs) : 0;
}
// A whole small file, written beside its place and then put there: false if
// any of it couldn't be written (the disk full), and then nothing changed.
function write_whole($path, $data) {
    $tmp = $path . '.' . bin2hex(random_bytes(4)) . '.tmp';
    $n = @file_put_contents($tmp, $data);
    if ($n !== strlen($data) || !@rename($tmp, $path)) { @unlink($tmp); return false; }
    return true;
}
// Whether the disk has room for $bytes more and RESERVE_BYTES besides; by
// default refuses at once ("out of space", 507) when it hasn't.
function room_for($dir, $bytes, $refuse = true) {
    $free = @disk_free_space($dir);
    $ok = $free === false || $free - $bytes >= RESERVE_BYTES;
    if (!$ok && $refuse) fail(507, 'The server is out of space');
    return $ok;
}
function state_file($dir, $v) { return sprintf('%s/state/%06d.json.gz', $dir, $v); }
function info_file($dir, $v) { return sprintf('%s/state/%06d.json', $dir, $v); }
function versions($dir) {
    $vs = [];
    foreach (scandir("$dir/state") ?: [] as $n) if (preg_match('/^(\d+)\.json\.gz$/', $n, $m)) $vs[] = intval($m[1]);
    sort($vs); return $vs;
}
function valid_name($n) { return is_string($n) && preg_match('/^[A-Za-z0-9_-]{1,80}\.[A-Za-z0-9_-]{1,40}$/', $n); }
function json_out($v) { header('Content-Type: application/json'); echo json_encode($v, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE); exit; }
function fail($code, $msg) { http_response_code($code); json_out(['error' => $msg]); }
// One piece of a big upload (see op=file above). Pieces arrive in order, one
// at a time per file; the lock keeps two senders of the same file apart.
function put_piece($f, $at, $total) {
    if ($at < 0 || $total <= 0 || $at >= $total) fail(400, 'Bad piece');
    $part = "$f.part";
    $lock = fopen("$f.partlock", 'c');
    flock($lock, LOCK_EX);
    clearstatcache(true, $part);
    $have = is_file($part) ? filesize($part) : 0;
    if ($have > $total) { unlink($part); $have = 0; }
    if ($have !== $at) { flock($lock, LOCK_UN); fclose($lock); http_response_code(409); json_out(['have' => $have]); }
    ignore_user_abort(true);
    $expected = isset($_SERVER['CONTENT_LENGTH']) ? intval($_SERVER['CONTENT_LENGTH']) : -1;
    // Room for this piece twice over (it's written aside, then added to the part) and the reserve (2.8.002).
    if (!room_for(dirname($f), max(0, $expected) * 2, false)) { flock($lock, LOCK_UN); fclose($lock); fail(507, 'The server is out of space'); }
    $tmp = $part . '.' . bin2hex(random_bytes(4)) . '.tmp';
    $in = fopen('php://input', 'rb'); $out = fopen($tmp, 'wb');
    $copied = $out ? stream_copy_to_stream($in, $out) : false; fclose($in); $closed = $out && fclose($out);
    if ($copied === false || !$closed) { @unlink($tmp); flock($lock, LOCK_UN); fclose($lock); fail(507, 'The server is out of space'); }
    clearstatcache(true, $tmp);
    $got = filesize($tmp);
    // Only whole pieces join the part (a dropped connection leaves a short one).
    if (!$got || ($expected >= 0 && $got !== $expected) || $at + $got > $total) { unlink($tmp); flock($lock, LOCK_UN); fclose($lock); fail(400, 'Incomplete piece'); }
    $src = fopen($tmp, 'rb'); $dst = fopen($part, 'ab');
    $copied = $dst ? stream_copy_to_stream($src, $dst) : false; fclose($src); $closed = $dst && fclose($dst); unlink($tmp);
    clearstatcache(true, $part);
    $have = is_file($part) ? filesize($part) : 0;
    // A piece only partly added (the disk full meanwhile): the part goes back
    // to where it was, and the sender is told, rather than answered as if
    // all was well.
    if ($copied !== $got || !$closed || $have !== $at + $got) {
        if (($h = @fopen($part, 'r+'))) { ftruncate($h, $at); fclose($h); }
        flock($lock, LOCK_UN); fclose($lock); fail(507, 'The server is out of space');
    }
    if ($have === $total) { rename($part, $f); flock($lock, LOCK_UN); fclose($lock); @unlink("$f.partlock"); json_out(['stored' => true]); }
    flock($lock, LOCK_UN); fclose($lock);
    json_out(['have' => $have]);
}
// Sends a stored .gz as-is when the browser accepts gzip (they all do).
function send_gz($f) {
    if (stripos($_SERVER['HTTP_ACCEPT_ENCODING'] ?? '', 'gzip') !== false) {
        header('Content-Encoding: gzip');
        header('Content-Length: ' . filesize($f));
        readfile($f);
    } else {
        echo gzdecode(file_get_contents($f));
    }
    exit;
}
// One file, with single-range support (what audio players and the app ask for).
function send_file($f, $headOnly) {
    $size = filesize($f);
    header('Accept-Ranges: bytes');
    header('Content-Type: application/octet-stream');
    $start = 0; $end = $size - 1;
    if (isset($_SERVER['HTTP_RANGE']) && preg_match('/bytes=(\d*)-(\d*)/', $_SERVER['HTTP_RANGE'], $m)) {
        if ($m[1] === '' && $m[2] !== '') { $start = max(0, $size - intval($m[2])); }
        else { $start = intval($m[1]); if ($m[2] !== '') $end = min($end, intval($m[2])); }
        if ($start > $end || $start >= $size) { http_response_code(416); header("Content-Range: bytes */$size"); exit; }
        http_response_code(206);
        header("Content-Range: bytes $start-$end/$size");
    }
    header('Content-Length: ' . ($end - $start + 1));
    if ($headOnly) exit;
    $fh = fopen($f, 'rb'); fseek($fh, $start);
    $left = $end - $start + 1;
    while ($left > 0 && !feof($fh)) { $chunk = fread($fh, min(1 << 16, $left)); echo $chunk; $left -= strlen($chunk); }
    fclose($fh);
    exit;
}

// ---------- command line ----------
function cli($argv) {
    $cmd = $argv[1] ?? '';
    if ($cmd === 'version') { echo "sync.php " . SYNC_VERSION . "\n"; return 0; }
    if ($cmd === 'create' || $cmd === 'newcode') {
        // The web server must own a library's files to save into it: made
        // as someone else, every device's sync would fail (three of the
        // droplet's libraries were, until 8 Nov 2026).
        if (get_current_user_name() !== 'www-data' && get_current_user_name() !== '?' && !getenv('SYNC37_DATA_DIR')) {
            fwrite(STDERR, "Run it as the web server's user, so it can save into the library: sudo -u www-data php sync.php $cmd …\n"); return 1;
        }
        $lib = $argv[2] ?? '';
        if (!preg_match('/^[a-z0-9]{1,40}$/', $lib)) { fwrite(STDERR, "Library name: lowercase letters and digits only, e.g. ikrc\n"); return 1; }
        $dir = DATA_DIR . "/$lib";
        $metaF = "$dir/meta.json";
        if ($cmd === 'create' && is_file($metaF)) { fwrite(STDERR, "$lib already exists (use newcode to replace its join code)\n"); return 1; }
        if ($cmd === 'newcode' && !is_file($metaF)) { fwrite(STDERR, "No library called $lib\n"); return 1; }
        $given = $cmd === 'create' ? ($argv[4] ?? '') : ($argv[3] ?? '');
        if ($given !== '') {
            // Anyone who knows it can change the library, so it should be
            // something nobody would guess: a sentence, not a single word.
            if (mb_strlen(passphraseKey($given)) < 16) { fwrite(STDERR, "That passphrase is too short to be safe: use at least 16 letters or digits (spaces and punctuation don't count).\n"); return 1; }
            $phrase = $given;
        } else {
            $alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
            $secret = ''; for ($i = 0; $i < 16; $i++) $secret .= $alphabet[random_int(0, strlen($alphabet) - 1)];
            $phrase = implode('-', str_split($secret, 4));
        }
        foreach (['', '/state', '/audio', '/artwork', '/peaks'] as $sub) if (!is_dir($dir . $sub)) mkdir($dir . $sub, 0770, true);
        $meta = is_file($metaF) ? json_decode(file_get_contents($metaF), true) : ['name' => $argv[3] ?? $lib, 'created' => date('c')];
        $meta['hash'] = hash('sha256', passphraseKey($phrase));
        file_put_contents($metaF, json_encode($meta, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
        echo "Join code for $lib: $lib " . $phrase . "\n";
        return 0;
    }
    if ($cmd === 'readcode') {
        if (get_current_user_name() !== 'www-data' && get_current_user_name() !== '?' && !getenv('SYNC37_DATA_DIR')) {
            fwrite(STDERR, "Run it as the web server's user: sudo -u www-data php sync.php readcode …\n"); return 1;
        }
        $lib = $argv[2] ?? '';
        if (!preg_match('/^[a-z0-9]{1,40}$/', $lib) || !is_file(DATA_DIR . "/$lib/meta.json")) { fwrite(STDERR, "No library called $lib\n"); return 1; }
        $off = ($argv[3] ?? '') === 'off';
        $phrase = read_code_set(DATA_DIR . "/$lib", $off);
        echo $off ? "$lib has no join code that only reads now\n" : "Join code that only reads, for $lib: $lib $phrase\n";
        return 0;
    }
    if ($cmd === 'list') {
        // The space the newest version needs (its record and every file it
        // uses), and all the library takes (older versions, files kept for
        // them, uploads not yet saved): the difference is what cleanup can free.
        echo str_pad('library', 16) . str_pad('version', 9) . str_pad('newest', 11) . str_pad('all', 11) . "name\n";
        foreach (scandir(DATA_DIR) ?: [] as $lib) {
            $dir = DATA_DIR . "/$lib";
            if ($lib[0] === '.' || !is_file("$dir/meta.json")) continue;
            $meta = json_decode(file_get_contents("$dir/meta.json"), true);
            $v = latest($dir);
            echo str_pad($lib, 16) . str_pad('v' . $v, 9) . str_pad(human_bytes(newest_bytes($dir, $v)), 11) . str_pad(human_bytes(dir_bytes($dir)), 11) . ($meta['name'] ?? '') . "\n";
        }
        return 0;
    }
    if ($cmd === 'cleanup') {
        // Each word is checked: "cleanup rinzin" once meant 0 days.
        $days = KEEP_DAYS; $keep = KEEP_VERSIONS; $dry = false; $only = null; $list = false;
        for ($i = 2; $i < count($argv); $i++) {
            $a = $argv[$i];
            if ($a === '--dry-run') $dry = true;
            elseif ($a === '--list') $list = true;
            elseif ($a === '--versions' && isset($argv[$i + 1]) && ctype_digit($argv[$i + 1])) $keep = max(1, intval($argv[++$i]));
            elseif (ctype_digit($a)) $days = intval($a);
            elseif (preg_match('/^[a-z0-9]{1,40}$/', $a) && is_file(DATA_DIR . "/$a/meta.json") && $only === null) $only = $a;
            else { fwrite(STDERR, "Not understood: $a (a library's name, a number of days, --versions N, --dry-run, --list)\n"); return 1; }
        }
        foreach (scandir(DATA_DIR) ?: [] as $lib) {
            $dir = DATA_DIR . "/$lib";
            if ($lib[0] === '.' || !is_file("$dir/meta.json") || ($only !== null && $lib !== $only)) continue;
            // One the web server can't change can't take saves either: said,
            // and the others are still cleaned up.
            if (!$dry && !is_writable("$dir/state")) { fwrite(STDERR, "$lib: can't change its files as " . get_current_user_name() . ". If they aren't the web server's, no device can save into it: sudo chown -R www-data:www-data $dir\n"); continue; }
            cleanup_library($dir, $days, $keep, $dry, $list);
        }
        return 0;
    }
    $usageMsg = "Usage: \n"
              . "       php sync.php create <library> [\"Display name\"] [\"passphrase\"]\n"
              . "       php sync.php newcode <library> [\"passphrase\"]\n"
              . "       php sync.php readcode <library> [off]\n"
              . "       php sync.php list\n"
              . "       php sync.php cleanup [library] [days] [--versions N] [--dry-run] [--list]\n";
    fwrite(STDERR, $usageMsg);
    return 1;
}
// The files one version uses, by kind: [kind => [name => 1]].
// The ids that differ between two documents (as syncChangedIds in 37 Player):
// tracks compared whole; folders and playlists without their children, with
// the folder they're in.
function canon($v) {
    if (!is_array($v)) return $v;
    if (array_keys($v) !== range(0, count($v) - 1)) ksort($v);
    foreach ($v as $k => $x) $v[$k] = canon($x);
    return $v;
}
function flat_tree($tree, $parent, &$out) {
    foreach (($tree ?: []) as $n) {
        if (!is_array($n) || !isset($n['id'])) continue;
        $rec = meaning_node($n); $rec['parent'] = $parent;
        $out[$n['id']] = json_encode(canon($rec), JSON_UNESCAPED_UNICODE);
        $GLOBALS['flat_names'][$n['id']] = $n['name'] ?? null;
        $GLOBALS['flat_recs'][$n['id']] = ['kind' => $n['kind'] ?? '', 'parent' => $parent, 'items' => $n['items'] ?? []];
        if (($n['kind'] ?? '') === 'folder') flat_tree($n['children'] ?? [], $n['id'], $out);
    }
}
// Only what a person changes counts (2.5.020, as syncMeaningTrack and
// syncMeaningNode in 37 Player): a track without the details 37 Player works
// out by itself; a folder or playlist without its place among its siblings
// and its "needs attention" mark, its entries in order without their order
// numbers. Records made so carry "f": 2.
function meaning_track($t) {
    foreach (['id', 'audioFrom', 'loudness', 'duration', 'fileTags', 'needsConvert', 'fileModified', 'sampleRate', 'channels', 'filename', 'fileType', 'fileSize', 'addedAt', 'changedAt'] as $k) unset($t[$k]);
    return $t;
}
function meaning_node($n) {
    unset($n['id'], $n['order'], $n['needsAttention'], $n['children']);
    if (isset($n['items']) && is_array($n['items'])) {
        $items = $n['items'];
        usort($items, function ($x, $y) { return ($x['order'] ?? 0) <=> ($y['order'] ?? 0); });
        foreach ($items as $i => $it) { if (is_array($it)) unset($items[$i]['order']); }
        $n['items'] = array_values($items);
    }
    return $n;
}
// With the names (2.5.016): for each id, its name after, and before when
// that differs (a deleted one has only its name before).
function both_names($before, $after) {
    $out = [];
    foreach ([$after, $before] as $n) if (is_string($n) && !in_array($n, $out, true)) $out[] = $n;
    return $out;
}
// And (2.5.018): what was added (ta, na), and for what was deleted its kind
// and folder (nx) or its artist, album and playlists (tx).
function changed_ids($a, $b) {
    $ta = []; $tb = []; $tna = []; $tnb = []; $trec = [];
    foreach (($a['tracks'] ?? []) as $x) if (isset($x['id'])) { $ta[$x['id']] = json_encode(canon(meaning_track($x)), JSON_UNESCAPED_UNICODE); $tna[$x['id']] = $x['name'] ?? null; $trec[$x['id']] = $x; }
    foreach (($b['tracks'] ?? []) as $x) if (isset($x['id'])) { $tb[$x['id']] = json_encode(canon(meaning_track($x)), JSON_UNESCAPED_UNICODE); $tnb[$x['id']] = $x['name'] ?? null; }
    $na = []; $nb = [];
    $GLOBALS['flat_names'] = []; $GLOBALS['flat_recs'] = []; flat_tree($a['tree'] ?? [], null, $na); $nna = $GLOBALS['flat_names']; $nra = $GLOBALS['flat_recs'];
    $GLOBALS['flat_names'] = []; flat_tree($b['tree'] ?? [], null, $nb); $nnb = $GLOBALS['flat_names'];
    $used = null;
    $t = []; $tn = []; $tAdd = []; $tx = [];
    foreach (array_unique(array_merge(array_keys($ta), array_keys($tb))) as $id) {
        if (($ta[$id] ?? null) === ($tb[$id] ?? null)) continue;
        $t[] = (string)$id; $tn[(string)$id] = both_names($tna[$id] ?? null, $tnb[$id] ?? null);
        if (!isset($ta[$id])) $tAdd[] = (string)$id;
        elseif (!isset($tb[$id])) {
            if ($used === null) { $used = []; foreach ($nra as $pid => $r) foreach (($r['items'] ?: []) as $it) if (isset($it['refId']) && !in_array((string)$pid, $used[$it['refId']] ?? [], true)) $used[$it['refId']][] = (string)$pid; }
            $tx[(string)$id] = [$trec[$id]['artist'] ?? '', $trec[$id]['album'] ?? '', $used[$id] ?? []];
        }
    }
    $n = []; $nn = []; $nAdd = []; $nx = [];
    foreach (array_unique(array_merge(array_keys($na), array_keys($nb))) as $id) {
        if (($na[$id] ?? null) === ($nb[$id] ?? null)) continue;
        $n[] = (string)$id; $nn[(string)$id] = both_names($nna[$id] ?? null, $nnb[$id] ?? null);
        if (!isset($na[$id])) $nAdd[] = (string)$id;
        elseif (!isset($nb[$id])) $nx[(string)$id] = [$nra[$id]['kind'], $nra[$id]['parent'] === null ? null : (string)$nra[$id]['parent']];
    }
    return ['f' => 2, 't' => $t, 'n' => $n, 'tn' => (object)$tn, 'nn' => (object)$nn, 'ta' => $tAdd, 'na' => $nAdd, 'tx' => (object)$tx, 'nx' => (object)$nx];
}
function files_used($dir, $v) {
    $used = ['audio' => [], 'artwork' => [], 'peaks' => []];
    $f = state_file($dir, $v);
    if (!$v || !is_file($f)) return $used;
    $doc = json_decode(gzdecode(file_get_contents($f)), true);
    foreach (($doc['tracks'] ?? []) as $t) {
        $a = $t['id'] . '.' . ($t['audioRev'] ?? '0');
        $used['audio'][$a] = 1; $used['peaks'][$a] = 1;
        if (!empty($t['hasArtwork'])) $used['artwork'][$t['id'] . '.' . ($t['artRev'] ?? '0')] = 1;
    }
    return $used;
}
function newest_bytes($dir, $v) {
    if (!$v || !is_file(state_file($dir, $v))) return 0;
    $n = filesize(state_file($dir, $v));
    foreach (files_used($dir, $v) as $k => $names) foreach ($names as $name => $_) if (is_file("$dir/$k/$name")) $n += filesize("$dir/$k/$name");
    return $n;
}
function dir_bytes($dir) {
    $n = 0;
    foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS)) as $f) if ($f->isFile()) $n += $f->getSize();
    return $n;
}
function get_current_user_name() { return function_exists('posix_getpwuid') ? (posix_getpwuid(posix_geteuid())['name'] ?? '?') : get_current_user(); }
function human_bytes($n) { foreach (['B', 'KB', 'MB', 'GB'] as $u) { if ($n < 1024 || $u === 'GB') return round($n, $u === 'B' ? 0 : 1) . " $u"; $n /= 1024; } }
// Keeps every version from the last $days days and the newest $keep; then
// deletes files no kept version uses, unless they're newer than $days (an
// upload whose version hasn't been saved yet, or one undone recently), and
// never one less than an hour old (an upload under way, with 0 days).
function cleanup_library($dir, $days, $keep = KEEP_VERSIONS, $dry = false, $list = false) {
    $cutoff = time() - $days * 86400;
    $fileCutoff = min($cutoff, time() - 3600);
    $vs = versions($dir);
    $keepFrom = max(0, count($vs) - max(1, $keep));
    $kept = []; $gone = 0; $freed = 0; $byKind = ['versions' => 0, 'audio' => 0, 'artwork' => 0, 'peaks' => 0]; $count = ['audio' => 0, 'artwork' => 0, 'peaks' => 0];
    foreach ($vs as $i => $v) {
        $f = state_file($dir, $v);
        if ($i >= $keepFrom || filemtime($f) >= $cutoff) { $kept[] = $v; continue; }
        $gone++; $freed += filesize($f); $byKind['versions'] += filesize($f);
        if (!$dry) { unlink($f); if (is_file(info_file($dir, $v))) unlink(info_file($dir, $v)); }
    }
    $used = offering_files_used($dir); // what a current offering lists stays (2.12.016)
    foreach ($kept as $v) foreach (files_used($dir, $v) as $k => $names) $used[$k] += $names;
    $removed = 0; $big = []; $audio = [];
    foreach (KINDS as $k) foreach ((is_dir("$dir/$k") ? scandir("$dir/$k") : []) as $n) {
        if ($n[0] === '.') continue;
        $f = "$dir/$k/$n";
        if (isset($used[$k][$n]) || filemtime($f) >= $fileCutoff) continue;
        $size = filesize($f); $freed += $size; $removed++; $byKind[$k] = ($byKind[$k] ?? 0) + $size; $count[$k] = ($count[$k] ?? 0) + 1;
        $line = "  $k/$n (" . human_bytes($size) . ")";
        if ($size >= 100 * 1048576) $big[] = $line;
        if ($k === 'audio') $audio[] = $line;
        if (!$dry) unlink($f);
    }
    if (is_dir("$dir/logs")) foreach (scandir("$dir/logs") ?: [] as $n) { // a device's log not sent for 90 days
        if ($n[0] !== '.' && filemtime("$dir/logs/$n") < time() - 90 * 86400 && !$dry) unlink("$dir/logs/$n");
    }
    echo basename($dir) . ': kept ' . count($kept) . ' versions, ' . ($dry ? 'would remove ' : 'removed ') . "$gone older versions and $removed unused files, " . human_bytes($freed) . "\n";
    // The big ones by name; with --list every recording, and the rest in a line.
    $verb = $dry ? 'would be deleted' : 'were deleted';
    if ($list) {
        if ($audio) echo "Recordings that $verb:\n" . implode("\n", $audio) . "\n";
        echo "And: $gone older versions (" . human_bytes($byKind['versions']) . "), " . $count['artwork'] . " covers (" . human_bytes($byKind['artwork']) . "), " . $count['peaks'] . " waveforms (" . human_bytes($byKind['peaks']) . ")\n";
    } elseif ($big) echo "Files of 100 MB or more that $verb:\n" . implode("\n", $big) . "\n";
}
