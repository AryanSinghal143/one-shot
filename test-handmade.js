/* Proves the hand-made levels in levels.js are beatable, and measures
   how hard each one is.

   Run with:  node test-handmade.js

   It brute-forces thousands of shots per level through a physics
   simulation that includes bouncing off walls and bouncers, and reports
   what fraction of shots win. That fraction is the difficulty:

     over 12%  -- very forgiving, fine for levels 1-3
     3 to 12%  -- a normal level
     0.5 to 3% -- hard, good for late levels
     under 0.5% -- probably too fiddly
     0%        -- IMPOSSIBLE. Do not ship it.

   The simulation approximates Matter.js rather than reproducing it, so
   treat the percentages as a guide, not gospel. The 0% case is the one
   that matters and it is reliable. */

const fs = require('fs');
const path = require('path');

global.window = {};
new Function(fs.readFileSync(path.join(__dirname, 'levels.js'), 'utf8'))();

const R = 14;
const AIR = 0.006;
const GRAV = 0.2778;
const MAX_SPEED = 170 * 0.105;
const BALL_REST = 0.55;          // Matter combines restitution as the max of the pair

function circleHitsRect(cx, cy, r, b) {
  const dx = Math.abs(cx - b.x) - b.w / 2;
  const dy = Math.abs(cy - b.y) - b.h / 2;
  if (dx > r || dy > r) return false;
  if (dx <= 0 || dy <= 0) return true;
  return dx * dx + dy * dy <= r * r;
}

function simulate(level, angle, speed) {
  let x = level.ball.x, y = level.ball.y;
  let vx = Math.cos(angle) * speed;
  let vy = -Math.sin(angle) * speed;

  const solid = []
    .concat((level.walls || []).map(w => ({ b: w, rest: BALL_REST })))
    .concat((level.bouncers || []).map(b => ({ b: b, rest: 1.15 })));
  const hazards = level.hazards || [];

  let still = 0;

  for (let step = 0; step < 900; step++) {
    vx *= (1 - AIR);
    vy *= (1 - AIR);
    vy += GRAV;
    x += vx;
    y += vy;

    if (circleHitsRect(x, y, R, level.goal)) return { win: true, step: step };
    for (let i = 0; i < hazards.length; i++) {
      if (circleHitsRect(x, y, R, hazards[i])) return { win: false, why: 'hazard' };
    }

    // push out of anything solid and bounce off it
    for (let i = 0; i < solid.length; i++) {
      const b = solid[i].b;
      if (!circleHitsRect(x, y, R, b)) continue;
      const dx = x - b.x, dy = y - b.y;
      const overlapX = (b.w / 2 + R) - Math.abs(dx);
      const overlapY = (b.h / 2 + R) - Math.abs(dy);
      if (overlapX < overlapY) {                   // hit a side
        x += (dx < 0 ? -1 : 1) * overlapX;
        vx = -vx * solid[i].rest;
        vy *= 0.94;
      } else {                                     // hit top or bottom
        y += (dy < 0 ? -1 : 1) * overlapY;
        vy = -vy * solid[i].rest;
        vx *= 0.94;
      }
    }

    if (x < -60 || x > 1020 || y > 820) return { win: false, why: 'out of bounds' };

    if (Math.hypot(vx, vy) < 0.5) {
      if (++still > 35) return { win: false, why: 'stopped' };
    } else {
      still = 0;
    }
  }
  return { win: false, why: 'timeout' };
}

/** Try thousands of shots and see how many win. */
function solve(level) {
  let wins = 0, total = 0;
  let best = null;
  for (let deg = 8; deg <= 172; deg += 2) {
    for (let p = 0.15; p <= 1.0001; p += 0.03) {
      total++;
      const r = simulate(level, deg * Math.PI / 180, p * MAX_SPEED);
      if (r.win) {
        wins++;
        if (!best || r.step < best.step) best = { deg: deg, power: Math.round(p * 100), step: r.step };
      }
    }
  }
  return { wins: wins, total: total, rate: wins / total, best: best };
}

const levels = window.LEVELS;
let failed = 0;

console.log(`\nChecking ${levels.length} hand-made levels\n`);
console.log('  #   name               winning shots   difficulty');
console.log('  --  -----------------  -------------   ----------');

levels.forEach((level, i) => {
  const r = solve(level);
  const pct = (r.rate * 100);
  let verdict;
  if (r.wins === 0)      { verdict = 'IMPOSSIBLE'; failed++; }
  else if (pct > 12)     verdict = 'very easy';
  else if (pct > 3)      verdict = 'normal';
  else if (pct > 0.5)    verdict = 'hard';
  else                   verdict = 'very hard';

  const shot = r.best ? `${r.best.deg}deg @ ${r.best.power}%` : '--';
  console.log(
    `  ${String(i + 1).padStart(2)}  ${(level.name || '').padEnd(17)}  ` +
    `${pct.toFixed(1).padStart(5)}%        ${verdict.padEnd(10)} ${shot}`
  );
});

console.log('');
if (failed) {
  console.log(`${failed} level(s) cannot be won. Fix them before shipping.\n`);
  process.exit(1);
}
console.log('every hand-made level has at least one winning shot.\n');
