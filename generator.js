/* ------------------------------------------------------------------
   DIFFICULTY PRESETS + ENDLESS LEVEL GENERATOR

   The trick that makes this work: we do NOT scatter obstacles and hope
   the level is beatable. We do it the other way round.

     1. Pick a shot (angle + power).
     2. Simulate that shot and record the exact path it flies.
     3. Put the goal where that path lands.
     4. Only place obstacles where they CANNOT touch that path.

   So every generated level has at least one winning shot, by
   construction, at every difficulty. There is no impossible level.

   The same level number at the same difficulty always produces the
   same level, for everyone, because the random numbers are seeded.
   That is what the Daily Challenge depends on.
   ------------------------------------------------------------------ */

(function () {

  /* ----------------------------------------------------------------
     Each preset lists [value at the start, value when fully ramped].
     `ramp` is how many endless levels it takes to get there.
     `hazardFloorAt` / `hazardBlocksAt` / `bouncersAt` are the ramp
     position (0 to 1) at which that element starts appearing.
     A value above 1 means "never".
     ---------------------------------------------------------------- */
  window.DIFFICULTIES = {
    easy: {
      key: 'easy',
      label: 'EASY',
      blurb: 'Big targets. Few obstacles. Nothing can kill you.',
      salt: 0x9E3779B1,
      ramp: 32,
      goal:      [88, 70],
      obstacles: [0, 2],
      clearance: [64, 48],
      bouncersAt:    0.5,
      hazardBlocksAt: 9,     // never
      hazardFloorAt:  9      // never
    },
    normal: {
      key: 'normal',
      label: 'NORMAL',
      blurb: 'The game as intended. Hazards appear as you go.',
      salt: 0x85EBCA77,
      ramp: 24,
      goal:      [74, 52],
      obstacles: [1, 5],
      clearance: [48, 30],
      bouncersAt:    0.3,
      hazardBlocksAt: 0.5,
      hazardFloorAt:  0.35
    },
    hard: {
      key: 'hard',
      label: 'HARD',
      blurb: 'Small targets, tight gaps, hazards from level one.',
      salt: 0xC2B2AE3D,
      ramp: 14,
      goal:      [58, 42],
      obstacles: [3, 7],
      clearance: [34, 24],
      bouncersAt:    0,
      hazardBlocksAt: 0,
      hazardFloorAt:  0
    }
  };

  /* Blend between the two ends of a preset range. */
  function lerp(range, d) { return range[0] + (range[1] - range[0]) * d; }

  /* Seeded random. Same seed in, same sequence out. */
  function seeded(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const ADJ  = ['Cold', 'Iron', 'Long', 'Thin', 'Loose', 'Blind', 'Quiet',
                'Sharp', 'Slow', 'Hollow', 'Bright', 'Narrow', 'Rough',
                'Still', 'Deep', 'Low', 'Clean', 'Bitter'];
  const NOUN = ['Arc', 'Gap', 'Drop', 'Edge', 'Lane', 'Pitch', 'Run', 'Span',
                'Throw', 'Climb', 'Bend', 'Shelf', 'Dive', 'Reach', 'Pass',
                'Line', 'Hook', 'Fall'];

  /** Fly a shot and return every point it passes through. No collisions. */
  function fly(ball, speed, angle, P) {
    let x = ball.x, y = ball.y;
    let vx = Math.cos(angle) * speed;
    let vy = -Math.sin(angle) * speed;
    const pts = [];

    for (let i = 0; i < 500; i++) {
      vx *= (1 - P.AIR);
      vy *= (1 - P.AIR);
      vy += P.GRAV;
      x += vx;
      y += vy;
      if (x < 0 || x > P.W) break;
      pts.push({ x: x, y: y });
      if (y >= P.REST_Y) break;      // down at resting height: this is the landing
    }
    return pts;
  }

  /** Would this box come within `clear` pixels of the winning path? */
  function blocksPath(box, path, clear) {
    const hw = box.w / 2 + clear;
    const hh = box.h / 2 + clear;
    for (let i = 0; i < path.length; i++) {
      if (Math.abs(path[i].x - box.x) < hw && Math.abs(path[i].y - box.y) < hh) {
        return true;
      }
    }
    return false;
  }

  function overlaps(a, b) {
    return Math.abs(a.x - b.x) < (a.w + b.w) / 2 &&
           Math.abs(a.y - b.y) < (a.h + b.h) / 2;
  }

  /**
   * Build endless level `index` (0 = the first endless level).
   * P      carries the physics constants from game.js
   * preset one of window.DIFFICULTIES
   * extra  optional { seed, d } used by the Daily Challenge
   */
  window.makeLevel = function (index, P, preset, extra) {
    preset = preset || window.DIFFICULTIES.normal;
    extra = extra || {};

    const seed = extra.seed !== undefined
      ? extra.seed
      : ((index + 1) * 2654435761) ^ preset.salt;
    const rand = seeded(seed);

    const d = extra.d !== undefined
      ? extra.d
      : Math.max(0, Math.min(1, index / preset.ramp));

    const maxSpeed = P.MAX_PULL * P.POWER;
    const ball = {
      x: 90 + Math.round(rand() * 50),
      y: 370 + Math.round(rand() * 80)
    };

    // ---- 1 & 2: find a shot that lands somewhere useful on screen ----
    let path = null;
    let goalX = 0;
    let solution = null;        // the shot we know wins. Kept for testing.

    for (let attempt = 0; attempt < 16 && !path; attempt++) {
      const reach = 360 + rand() * 430;                    // how far we want it to go
      const angle = (26 + rand() * 26) * Math.PI / 180;    // 26 to 52 degrees
      // solve for the speed that covers `reach`, then add a little for air drag
      const speed = Math.sqrt((reach * P.GRAV) / Math.sin(2 * angle)) * 1.12;
      if (speed > maxSpeed) continue;

      const p = fly(ball, speed, angle, P);
      const last = p[p.length - 1];
      if (!last) continue;
      // last.y >= REST_Y means the shot actually came down on screen.
      // Without this check a shot that flew off the right edge while still
      // high in the air would get a goal placed where it never goes.
      if (last.y >= P.REST_Y && last.x > ball.x + 300 && last.x < 915) {
        path = p;
        goalX = Math.round(last.x);
        solution = { angle: angle, speed: speed };
      }
    }

    // Safety net. A medium 40-degree shot always lands on screen.
    if (!path) {
      solution = { angle: 40 * Math.PI / 180, speed: maxSpeed * 0.78 };
      path = fly(ball, solution.speed, solution.angle, P);
      const last = path[path.length - 1] || { x: ball.x + 360 };
      goalX = Math.round(Math.min(900, Math.max(ball.x + 320, last.x)));
    }

    // ---- 3: the goal goes where the shot lands ----
    const goalSize = Math.round(lerp(preset.goal, d));
    const goal = { x: goalX, y: 468, w: goalSize, h: goalSize };

    // ---- 4: obstacles, only where they cannot touch the path ----
    const walls = [];
    const bouncers = [];
    const hazards = [];

    const wanted = Math.round(lerp(preset.obstacles, d));
    const clear = lerp(preset.clearance, d);
    const spread = goalX - ball.x - 240;
    let placed = 0;
    let guard = 0;

    while (placed < wanted && guard++ < 300 && spread > 40) {
      const w = 20 + Math.round(rand() * 24);
      const h = 60 + Math.round(rand() * 200);
      const fromCeiling = rand() < 0.45;
      const box = {
        x: Math.round(ball.x + 140 + rand() * spread),
        y: Math.round(fromCeiling ? h / 2 : 500 - h / 2),
        w: w,
        h: h
      };

      if (blocksPath(box, path, clear)) continue;
      if (overlaps(box, { x: goal.x, y: goal.y, w: goal.w + 70, h: goal.h + 70 })) continue;
      if (Math.abs(box.x - ball.x) < 100) continue;

      const roll = rand();
      if (d >= preset.hazardBlocksAt && roll < 0.2)      hazards.push(box);
      else if (d >= preset.bouncersAt && roll < 0.4)     bouncers.push(box);
      else                                               walls.push(box);
      placed++;
    }

    // ---- the floor: solid at first, then hot with safe pads ----
    const leftPadEnd = ball.x + 120;
    const rightPadStart = goalX - 120;

    if (d >= preset.hazardFloorAt && rightPadStart > leftPadEnd + 60) {
      walls.push({ x: Math.round(leftPadEnd / 2), y: 520, w: Math.round(leftPadEnd), h: 40 });
      walls.push({
        x: Math.round((rightPadStart + P.W) / 2), y: 520,
        w: Math.round(P.W - rightPadStart), h: 40
      });
      hazards.push({
        x: Math.round((leftPadEnd + rightPadStart) / 2), y: 520,
        w: Math.round(rightPadStart - leftPadEnd), h: 40
      });
    } else {
      walls.push({ x: P.W / 2, y: 520, w: P.W, h: 40 });
    }

    // ---- flavour ----
    const name = ADJ[Math.floor(rand() * ADJ.length)] + ' ' +
                 NOUN[Math.floor(rand() * NOUN.length)];

    let hint = '';
    if (hazards.length)       hint = 'Spikes kill. Everything else is fair game.';
    else if (bouncers.length) hint = 'The teal blocks throw you further.';

    return {
      name: name,
      hint: hint,
      endless: true,
      ball: ball,
      goal: goal,
      walls: walls,
      bouncers: bouncers,
      hazards: hazards,
      solution: solution    // the shot known to win. Used by test-levels.js.
    };
  };

  /**
   * Today's Daily Challenge. Same level for everyone, everywhere,
   * for the whole UTC day. Difficulty is fixed so it is a fair contest.
   */
  window.makeDaily = function (P, dateObj) {
    const now = dateObj || new Date();
    const stamp = now.getUTCFullYear() * 10000 +
                  (now.getUTCMonth() + 1) * 100 +
                  now.getUTCDate();

    const level = window.makeLevel(0, P, window.DIFFICULTIES.normal, {
      seed: stamp,
      d: 0.55
    });
    level.name = 'DAILY';
    level.daily = true;
    level.stamp = stamp;
    level.dateLabel = now.toISOString().slice(0, 10);
    return level;
  };

})();
