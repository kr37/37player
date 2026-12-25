// Send feedback (1.4.136): the form in Help, posted to the real feedback.php
// (under php -S, its mail caught by a stand-in sendmail): the message and
// logs kept on the server, mailed only to the developer, the reply address
// only as Reply-To, what was sent listed on the device, and the rate limit.
//   node feedback.js        (needs PHP; starts its own server on 8874)
const puppeteer = require('puppeteer-core'); const sleep = ms=>new Promise(r=>setTimeout(r,ms));
const fs = require('fs'), path = require('path'), os = require('os'), {spawn, execFileSync} = require('child_process');
let fails = 0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
const clickText = (p, sel, src) => p.evaluate((sel, src)=>{ const re=new RegExp(src); const el=[...document.querySelectorAll(sel)].find(e=>e.offsetParent!==null && re.test(e.textContent.trim())); if(el){ el.click(); return true; } return false; }, sel, src);
(async()=>{
  execFileSync('python3', [path.join(__dirname, 'make-debug-copy.py')]);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'p37fb-')), www = path.join(root, 'www'), data = path.join(root, 'data'), mail = path.join(root, 'mail.txt');
  fs.mkdirSync(www); fs.mkdirSync(data);
  fs.copyFileSync(path.join(__dirname, 'www', '37-player.html'), path.join(www, '37-player.html'));
  fs.copyFileSync(path.join(__dirname, '..', 'feedback.php'), path.join(www, 'feedback.php'));
  // Mail takes 3 s here: the answer mustn't wait for it (2.8.030).
  const slowMail = path.join(root, 'slowmail.sh');
  fs.writeFileSync(slowMail, '#!/bin/sh\nsleep 3\ncat >> \'' + mail + '\'\n'); fs.chmodSync(slowMail, 0o755);
  const php = spawn('php', ['-d', 'sendmail_path=' + slowMail, '-S', '127.0.0.1:8874', '-t', www], {env: Object.assign({}, process.env, {SYNC37_DATA_DIR: data}), stdio: 'ignore'});
  await sleep(800);
  const b = await puppeteer.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  try{
    const p = await b.newPage(); await p.setViewport({width: 1300, height: 900});
    p.on('pageerror', e=>{ console.log('PAGE ERROR:', e.message); fails++; });
    await p.evaluateOnNewDocument(()=>{ window.__feedbackLimitMs = 4000; });
    await p.goto('http://127.0.0.1:8874/37-player.html', {waitUntil: 'networkidle0'}); await sleep(800);
    for(const x of ['^English$', '^No, just start$']){ await clickText(p, '.modal button', x); await sleep(300); }
    await p.evaluate(()=> document.getElementById('btnHelp').click()); await sleep(400);
    ok(await p.evaluate(()=> document.getElementById('helpFeedback')?.textContent) === 'Send feedback…', 'Help has Send feedback…');
    await p.evaluate(()=> document.getElementById('helpFeedback').click()); await sleep(300);
    const form = await p.evaluate(()=> document.querySelector('.modal')?.innerText || '');
    ok(/the author of PujaPlayer/.test(form) && !/kr37/.test(form) && /playback log \(\d+ lines\)/.test(form), 'the form says who it goes to and lists the playback log: ' + form.split('\n').slice(0, 3).join(' / '));
    await p.evaluate(()=> document.getElementById('fbSend').click()); await sleep(200);
    ok(/Write something first/.test(await p.evaluate(()=> document.getElementById('fbMsg').textContent)), 'an empty message isn\'t sent');
    // Scrolled down to the button, as on a short window (2.5.034: WebKit kept that scroll on the shorter "Thank you", an empty box).
    await p.evaluate(()=>{ const m = document.querySelector('.modal'); m.style.maxHeight = '200px'; m.scrollTop = m.scrollHeight; });
    const sendAt = Date.now();
    await p.evaluate(()=>{ document.getElementById('fbMessage').value = 'The iPad stopped at a stop\nand then nothing'; document.getElementById('fbReply').value = 'someone@example.org'; document.getElementById('fbSend').click(); });
    ok(/slow connection this can take a minute/.test(await p.evaluate(()=> document.getElementById('fbMsg')?.textContent || '')), 'while sending, the dialog says it can take a minute on a slow connection');
    for(let i = 0; i < 40 && !/Thank you/.test(await p.evaluate(()=> document.querySelector('.modal')?.innerText || '')); i++) await sleep(100);
    const sentIn = Date.now() - sendAt;
    ok(/Thank you/.test(await p.evaluate(()=> document.querySelector('.modal')?.innerText || '')), 'sent: "Thank you"');
    ok(sentIn < 2500, 'answered before the mail went (' + sentIn + ' ms; mail takes 3 s here)');
    for(let i = 0; i < 40 && !(fs.existsSync(mail) && /filename=/.test(fs.readFileSync(mail, 'utf8'))); i++) await sleep(200);
    ok((await p.evaluate(()=> window.__bglog().filter(l=> /feedback: sent in \d+\.\d s/.test(l)).length)) === 1, 'the background log says how long it took');
    ok(await p.evaluate(()=> document.querySelector('.modal').scrollTop) === 0, '"Thank you" starts at the top of its dialog');
    await p.evaluate(()=>{ document.querySelector('.modal').style.maxHeight = ''; });
    const dirs = fs.readdirSync(path.join(data, 'feedback')).filter(d=> d !== 'rate');
    ok(dirs.length === 1, 'one message kept on the server: ' + dirs.join(','));
    const kept = dirs.length ? fs.readdirSync(path.join(data, 'feedback', dirs[0])) : [];
    ok(kept.includes('message.txt') && kept.some(f=> /^37player-playback-log.*\.txt$/.test(f)), 'with the message and the playback log: ' + kept.join(', '));
    const msg = dirs.length ? fs.readFileSync(path.join(data, 'feedback', dirs[0], 'message.txt'), 'utf8') : '';
    ok(/The iPad stopped/.test(msg) && /Version: \d/.test(msg) && /Reply to: someone@example\.org/.test(msg), 'the message says what, which version, and whom to reply to');
    const m = fs.existsSync(mail) ? fs.readFileSync(mail, 'utf8') : '';
    ok(/^To: rinzin@kr37\.net/m.test(m), 'mailed to rinzin@kr37.net');
    ok(/^Reply-To: someone@example\.org/m.test(m) && !/^(To|Cc|Bcc):.*someone@/m.test(m), 'the reply address only as Reply-To');
    const subj = (m.match(/^Subject: =\?UTF-8\?B\?([^?]+)\?=/m) || [])[1];
    ok(subj && Buffer.from(subj, 'base64').toString('utf8') === '37-Player: The iPad stopped at a stop', 'subject: "37-Player: " and the first line');
    ok(/filename="37player-playback-log/.test(m), 'the log attached');
    // listed on the device
    await clickText(p, '.modal button', '^OK$'); await sleep(200);
    await p.evaluate(()=> document.getElementById('helpFeedback').click()); await sleep(300);
    ok(/Sent from this device \(1\)/.test(await p.evaluate(()=> document.querySelector('.modal')?.innerText || '')) && await p.evaluate(()=> document.getElementById('fbReply').value) === 'someone@example.org', 'the form lists what was sent, and remembers the reply address');
    // No answer within the limit (2 minutes; 4 s here): said, the message
    // kept, Send to try again; files held while it went, and let go after.
    await clickText(p, '.modal button', '^Cancel$'); await sleep(200);
    await p.setRequestInterception(true);
    let hang = true;
    p.on('request', req=>{ if(hang && req.method() === 'POST' && /feedback\.php/.test(req.url())) return; req.continue().catch(()=>{}); });
    await p.evaluate(()=> document.getElementById('helpFeedback').click()); await sleep(300);
    await p.evaluate(()=>{ document.getElementById('fbMessage').value = 'A report with no answer'; document.getElementById('fbSend').click(); });
    await sleep(800);
    const held = await p.evaluate(()=> window.__pick.holds());
    ok(held.includes('feedback'), 'sending and receiving wait while a report goes (' + held.join(',') + ')');
    for(let i = 0; i < 40 && !/No answer in 2 minutes/.test(await p.evaluate(()=> document.getElementById('fbMsg')?.textContent || '')); i++) await sleep(200);
    const after = await p.evaluate(()=> ({note: document.getElementById('fbMsg')?.textContent || '', msg: document.getElementById('fbMessage')?.value, send: !document.getElementById('fbSend').disabled, held: window.__pick.holds()}));
    ok(/No answer in 2 minutes, so it may not have been sent/.test(after.note) && after.msg === 'A report with no answer' && after.send, 'no answer in time: said, the message still there, Send ready (' + JSON.stringify(after) + ')');
    ok(!after.held.includes('feedback'), 'and the files carry on');
    hang = false; await p.setRequestInterception(false);
    await clickText(p, '.modal button', '^Cancel$'); await sleep(200);
    // the rate limit: 6 an hour
    const codes = await p.evaluate(async()=>{ const out = []; for(let i = 0; i < 6; i++){ const r = await fetch('feedback.php?op=send', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({message: 'x' + i})}); out.push(r.status); } return out; });
    ok(codes.slice(0, 5).every(c=> c === 200) && codes[5] === 429, 'the seventh message in an hour is refused: ' + codes.join(','));
    // another site can't send through it
    const other = await p.evaluate(async()=>{ const r = await fetch('feedback.php?op=status'); return r.status; });
    ok(other === 200, 'status answers this site');
    // The desktop app (1.4.187): its page isn't at a web address, so the
    // server lets its addresses in, with the headers a browser needs; any
    // other site still can't.
    const ask = (method, origin)=> new Promise(res=>{
      const req = require('http').request({host: '127.0.0.1', port: 8874, path: '/feedback.php?op=status', method, headers: {Origin: origin, 'Sec-Fetch-Site': 'cross-site', 'Access-Control-Request-Method': 'POST'}}, r=>{ r.resume(); r.on('end', ()=> res({code: r.statusCode, acao: r.headers['access-control-allow-origin'] || ''})); });
      req.end(); });
    for(const o of ['tauri://localhost', 'https://tauri.localhost']){
      const pre = await ask('OPTIONS', o), get = await ask('GET', o);
      ok(pre.code === 204 && get.code === 200 && get.acao === o, 'the desktop app (' + o + ') may send: ' + JSON.stringify([pre, get]));
    }
    const evil = await ask('GET', 'https://example.org');
    ok(evil.code === 403 && !evil.acao, 'another site may not: ' + evil.code);
  } finally {
    await b.close(); php.kill();
    fs.rmSync(root, {recursive: true, force: true});
  }
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})();
