/* Assembles the folder you upload to a portal.

   node build.js                     -> dist/
       No SDK, no external requests. Use for itch.io, your own site,
       GitHub Pages, and for local testing.

   node build.js crazygames          -> dist-crazygames/
       Loads the CrazyGames SDK so gameplay and loading events are
       reported, but ADS STAY OFF. This is the Basic Launch build.
       Basic Launch forbids monetization, so do not ship the full build.

   node build.js crazygames-full     -> dist-crazygames-full/
       SDK plus ads enabled. Only upload this AFTER CrazyGames has
       selected the game for Full Launch.

   Files are copied, not bundled: what you ship is the code you debug. */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SDK_HOST = 'sdk.crazygames.com';
const SDK_TAG = '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>';

const MODES = {
  'plain':            { dir: 'dist',                  sdk: false, ads: false },
  'crazygames':       { dir: 'dist-crazygames',       sdk: true,  ads: false },
  'crazygames-full':  { dir: 'dist-crazygames-full',  sdk: true,  ads: true  }
};

const modeName = process.argv[2] || 'plain';
const mode = MODES[modeName];
if (!mode) {
  console.error(`Unknown build "${modeName}". Use one of: ${Object.keys(MODES).join(', ')}`);
  process.exit(1);
}

const root = __dirname;
const dist = path.join(root, mode.dir);

const FILES = [
  'index.html',
  'portal.js',
  'theme.js',
  'levels.js',
  'generator.js',
  'menu.js',
  'game.js',
  'vendor/phaser.min.js'
];

fs.rmSync(dist, { recursive: true, force: true });

let total = 0;
for (const rel of FILES) {
  const from = path.join(root, rel);
  if (!fs.existsSync(from)) {
    console.error(`BUILD FAILED: ${rel} is missing`);
    process.exit(1);
  }
  const to = path.join(dist, rel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  total += fs.statSync(to).size;
}

// ---- inject whatever this build needs into the page ----
const htmlPath = path.join(dist, 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');
let inject = '';
if (mode.sdk) inject += '  ' + SDK_TAG + '\n';
if (mode.ads) inject += '  <script>window.PORTAL_ADS = true;</script>\n';
html = html.replace('<!--PORTAL-SDK-->', inject.trim() || '');
fs.writeFileSync(htmlPath, html);

// ---- a file that does not parse must never reach a build folder ----
for (const rel of FILES) {
  if (!rel.endsWith('.js') || rel.startsWith('vendor/')) continue;
  try {
    new vm.Script(fs.readFileSync(path.join(dist, rel), 'utf8'), { filename: rel });
  } catch (err) {
    console.error(`BUILD FAILED: ${rel} does not parse`);
    console.error('  ' + err.message);
    process.exit(1);
  }
}

// ---- nothing may load from the internet except the approved SDK ----
const remote = html.match(/(src|href)\s*=\s*["']https?:\/\/[^"']+/gi) || [];
const bad = remote.filter(r => !(mode.sdk && r.includes(SDK_HOST)));
if (bad.length) {
  console.error('BUILD FAILED: the page loads something from the internet:');
  bad.forEach(r => console.error('  ' + r));
  process.exit(1);
}

// ---- a note in the folder, so the wrong build never gets uploaded ----
fs.writeFileSync(path.join(dist, 'BUILD.txt'),
  `build: ${modeName}\n` +
  `CrazyGames SDK: ${mode.sdk ? 'yes' : 'no'}\n` +
  `ads enabled: ${mode.ads ? 'YES -- Full Launch only' : 'no'}\n` +
  `built: ${new Date().toISOString()}\n`);

console.log(
  `built ${mode.dir}/  (${FILES.length} files, ${(total / 1024 / 1024).toFixed(2)} MB)  ` +
  `SDK ${mode.sdk ? 'on' : 'off'}, ads ${mode.ads ? 'ON' : 'off'}`
);
if (mode.ads) {
  console.log('  NOTE: ads are enabled. Only upload this after Full Launch selection.');
}
