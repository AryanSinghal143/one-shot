/* Static security audit for One-Shot.

   Run with:  node security-audit.js
   Run it before every portal submission.

   This game has no server and no accounts, so the realistic risks are
   narrow: code that could execute untrusted input, anything that sends
   data off the device, and a tampered copy of the game engine. That is
   what this checks.

   It does NOT replace thinking. If you add a backend or a leaderboard,
   the rules change -- see the notes at the bottom of this file. */

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const OURS = ['portal.js', 'theme.js', 'levels.js', 'generator.js', 'menu.js', 'game.js', 'build.js'];

// The only outside host this game is allowed to touch. It is required for
// CrazyGames Full Launch and is injected by build.js, never by the source.
const ALLOWED_HOST = 'sdk.crazygames.com';

// Phaser 3.80.1 as published on npm. If this ever fails to match, the
// engine file has been changed and you must not ship it.
const PHASER_SHA256 = '62081f6a1b51d040473f919ffedef9009953c20833518e146da5a8d1c9405ea8';

const RULES = [
  { re: /\beval\s*\(/,                       name: 'eval()', why: 'executes arbitrary code' },
  { re: /new\s+Function\s*\(/,               name: 'new Function()', why: 'executes arbitrary code' },
  { re: /\.innerHTML\s*=/,                   name: 'innerHTML assignment', why: 'can inject HTML' },
  { re: /\.outerHTML\s*=/,                   name: 'outerHTML assignment', why: 'can inject HTML' },
  { re: /insertAdjacentHTML/,                name: 'insertAdjacentHTML', why: 'can inject HTML' },
  { re: /document\s*\.\s*write/,             name: 'document.write', why: 'can inject HTML' },
  { re: /\bfetch\s*\(/,                      name: 'fetch()', why: 'sends data off the device' },
  { re: /XMLHttpRequest/,                    name: 'XMLHttpRequest', why: 'sends data off the device' },
  { re: /new\s+WebSocket/,                   name: 'WebSocket', why: 'sends data off the device' },
  { re: /EventSource/,                       name: 'EventSource', why: 'opens a network stream' },
  { re: /sendBeacon/,                        name: 'sendBeacon', why: 'sends data off the device' },
  { re: /document\s*\.\s*cookie/,            name: 'document.cookie', why: 'not needed by this game' },
  { re: /postMessage\s*\(/,                  name: 'postMessage', why: 'talks to the embedding page' },
  { re: /setTimeout\s*\(\s*['"`]/,           name: 'setTimeout with a string', why: 'behaves like eval' },
  { re: /https?:\/\/(?!localhost|127\.|sdk\.crazygames\.com)/,
    name: 'hard-coded external URL', why: 'portals reject outside requests' }
];

let problems = 0;
const note = (s) => console.log('  ' + s);

console.log('\n1. Scanning our own code for dangerous patterns');
for (const file of OURS) {
  const full = path.join(ROOT, file);
  if (!fs.existsSync(full)) { note(`SKIP ${file} (missing)`); continue; }
  const lines = fs.readFileSync(full, 'utf8').split('\n');
  lines.forEach((line, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;        // ignore comments
    for (const rule of RULES) {
      if (rule.re.test(line)) {
        console.log(`  FAIL ${file}:${i + 1}  ${rule.name} -- ${rule.why}`);
        console.log(`       ${line.trim().slice(0, 90)}`);
        problems++;
      }
    }
  });
}
if (!problems) note('clean -- no eval, no HTML injection, no network calls');

console.log('\n2. Checking saved data is never trusted');
const game = fs.readFileSync(path.join(ROOT, 'game.js'), 'utf8');
const rawReads = (game.match(/localStorage\s*\.\s*getItem/g) || []).length;
if (rawReads === 1 && /typeof fallback === 'number'/.test(game)) {
  note('ok -- one read, behind a validating helper');
} else {
  console.log(`  FAIL localStorage is read ${rawReads} times, or validation is missing.`);
  console.log('       Saved data is editable by the player. Validate every read.');
  problems++;
}
if (/hasOwnProperty\.call\(window\.DIFFICULTIES/.test(game)) {
  note('ok -- difficulty names are checked against an allow-list');
} else {
  console.log('  FAIL difficulty name is used to index an object without an own-key check.');
  console.log('       A saved value of "__proto__" would reach Object.prototype.');
  problems++;
}

console.log('\n3. Verifying the game engine has not been modified');
const crypto = require('crypto');
const phaser = path.join(ROOT, 'vendor', 'phaser.min.js');
if (!fs.existsSync(phaser)) {
  console.log('  FAIL vendor/phaser.min.js is missing');
  problems++;
} else {
  const sum = crypto.createHash('sha256').update(fs.readFileSync(phaser)).digest('hex');
  if (sum === PHASER_SHA256) {
    note('ok -- matches the published Phaser 3.80.1 release');
  } else {
    console.log('  FAIL vendor/phaser.min.js does not match the official release.');
    console.log('       expected ' + PHASER_SHA256);
    console.log('       found    ' + sum);
    problems++;
  }
}

console.log('\n4. Checking the page loads nothing from the internet');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const remote = html.match(/(src|href)\s*=\s*["']https?:\/\/[^"']+/gi);
if (remote) {
  remote.forEach(r => console.log('  FAIL ' + r));
  problems++;
} else {
  note('ok -- the source page is fully local');
}

console.log('\n5. Checking each build folder');
for (const dir of ['dist', 'dist-crazygames', 'dist-crazygames-full']) {
  const page = path.join(ROOT, dir, 'index.html');
  if (!fs.existsSync(page)) { note(`SKIP ${dir} (not built)`); continue; }
  const body = fs.readFileSync(page, 'utf8');
  const hosts = (body.match(/(src|href)\s*=\s*["']https?:\/\/[^"'\/]+/gi) || [])
    .map(h => h.split('//')[1]);
  const unexpected = hosts.filter(h => h !== ALLOWED_HOST);
  const adsOn = /window\.PORTAL_ADS\s*=\s*true/.test(body);

  if (unexpected.length) {
    unexpected.forEach(h => console.log(`  FAIL ${dir} loads from ${h}`));
    problems++;
  } else if (dir === 'dist' && hosts.length) {
    console.log(`  FAIL ${dir} should have no SDK at all`);
    problems++;
  } else if (dir === 'dist-crazygames' && adsOn) {
    console.log('  FAIL dist-crazygames has ads enabled. Basic Launch forbids ads.');
    problems++;
  } else {
    note(`ok -- ${dir}: SDK ${hosts.length ? 'yes' : 'no'}, ads ${adsOn ? 'ON' : 'off'}`);
  }
}

console.log('\n' + (problems === 0
  ? 'PASSED. Nothing to fix.\n'
  : `${problems} problem(s) found. Fix them before submitting.\n`));

/* ------------------------------------------------------------------
   What this audit does NOT cover, and when it stops being enough:

   - Scores are stored in the browser and the player can edit them.
     That is fine while they are only for the player. The moment you
     add an online leaderboard, the server must recompute or verify
     every score. Never trust a score the client sends you.

   - The CrazyGames SDK is a third-party script with full access to the
     page. You cannot audit it. That is an accepted cost of monetizing,
     and it is safe here only because the game holds nothing sensitive:
     no accounts, no personal data, no payment details. Keep it that way.

   - If you ever collect a name, an email or anything else from the
     player, none of this applies any more and you need a privacy
     policy and a real backend review.
   ------------------------------------------------------------------ */
