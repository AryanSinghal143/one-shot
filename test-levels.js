/* Checks that generated levels are actually winnable, at every difficulty.

   For each level it replays the shot the generator built the level
   around, this time checking every obstacle, and asserts that the ball
   reaches the goal without touching a wall or a hazard first.

   Run with:  node test-levels.js
   Run it after ANY change to generator.js or to the CFG physics values. */

const fs = require('fs');
const path = require('path');

// generator.js expects a browser, so give it a window object
global.window = {};
new Function(fs.readFileSync(path.join(__dirname, 'generator.js'), 'utf8'))();

const P = {
  W: 960,
  AIR: 0.006,
  GRAV: 0.2778,
  POWER: 0.105,
  MAX_PULL: 170,
  REST_Y: 500 - 14
};
const BALL_R = 14;
const COUNT = 2000;

/** Does a circle of radius r at (cx,cy) overlap this rectangle? */
function hits(cx, cy, r, box) {
  const dx = Math.abs(cx - box.x) - box.w / 2;
  const dy = Math.abs(cy - box.y) - box.h / 2;
  if (dx > r || dy > r) return false;
  if (dx <= 0 || dy <= 0) return true;
  return dx * dx + dy * dy <= r * r;
}

function play(level) {
  const s = level.solution;
  let x = level.ball.x, y = level.ball.y;
  let vx = Math.cos(s.angle) * s.speed;
  let vy = -Math.sin(s.angle) * s.speed;

  const solid = [].concat(level.walls || [], level.bouncers || []);
  const hazards = level.hazards || [];

  for (let i = 0; i < 600; i++) {
    vx *= (1 - P.AIR);
    vy *= (1 - P.AIR);
    vy += P.GRAV;
    x += vx;
    y += vy;

    if (hits(x, y, BALL_R, level.goal)) return { ok: true };
    for (const h of hazards) if (hits(x, y, BALL_R, h)) return { ok: false, why: 'hazard', x, y };
    for (const w of solid)   if (hits(x, y, BALL_R, w)) return { ok: false, why: 'blocked', x, y };
    if (x < -50 || x > P.W + 50 || y > 900) return { ok: false, why: 'off screen', x, y };
  }
  return { ok: false, why: 'never landed', x, y };
}

let exitCode = 0;

for (const key of Object.keys(window.DIFFICULTIES)) {
  const preset = window.DIFFICULTIES[key];
  let pass = 0;
  const failures = [];
  let obstacleTotal = 0;

  for (let i = 0; i < COUNT; i++) {
    const level = window.makeLevel(i, P, preset);
    // floor pieces all sit at y 520; count only real obstacles
    obstacleTotal += [].concat(level.walls, level.bouncers, level.hazards)
      .filter(b => b.y !== 520).length;
    const r = play(level);
    if (r.ok) pass++;
    else failures.push(`  level ${i + 1} (${level.name}): ${r.why} at ${Math.round(r.x)},${Math.round(r.y)}`);
  }

  const avg = (obstacleTotal / COUNT).toFixed(1);
  console.log(`${preset.label.padEnd(7)} winnable ${pass}/${COUNT}   avg obstacles ${avg}`);
  if (failures.length) {
    console.log(failures.slice(0, 8).join('\n'));
    exitCode = 1;
  }
}

// the Daily Challenge, checked for the next 400 days
let dailyPass = 0;
for (let n = 0; n < 400; n++) {
  const when = new Date(Date.UTC(2026, 11, 29) + n * 86400000);
  const level = window.makeDaily(P, when);
  if (play(level).ok) dailyPass++;
  else console.log(`  daily ${level.dateLabel} is not winnable`);
}
console.log(`DAILY   winnable ${dailyPass}/400`);
if (dailyPass !== 400) exitCode = 1;

console.log(exitCode === 0
  ? '\nevery generated level has a winning shot.'
  : '\nFAILURES above -- do not ship this.');
process.exit(exitCode);
