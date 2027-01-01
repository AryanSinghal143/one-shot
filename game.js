/* ==================================================================
   ONE-SHOT
   One input. One shot. Instant restart. Levels never run out.

   Menu  -> pick EASY / NORMAL / HARD, or the Daily Challenge
   Play  -> 6 hand-made intro levels (levels.js), then endless
            generated levels at the chosen difficulty (generator.js)

   Tuning knobs live in CFG. Change those first before changing logic.
   ================================================================== */

const CFG = {
  W: 960,
  H: 540,     // play area height -- levels are authored against this
  HUD: 56,    // status strip below the play area, outside the physics world

  BALL_R:      14,
  MAX_PULL:    170,     // longest useful drag, in pixels
  POWER:       0.105,   // launch velocity per pixel of drag
  BALL_BOUNCE: 0.55,
  BALL_AIR:    0.006,   // air drag

  REST_SPEED:  0.5,     // below this speed the ball counts as stopped
  REST_FRAMES: 35,      // frames stopped before you fail

  GRAV_STEP:   0.2778   // matches Matter's default gravity, for the aim guide
};

const C = window.THEME.C;
const COLORS = {
  bg:      C.deepTop,
  grid:    C.grid,
  wall:    C.wall,
  bouncer: C.bouncer,
  hazard:  C.hazard,
  goal:    C.goal,
  ball:    C.ball,
  aim:     C.aim,
  ghost:   C.ghost
};

/** The physics numbers the generator needs. Kept in one place. */
function PHYS() {
  return {
    W: CFG.W,
    AIR: CFG.BALL_AIR,
    GRAV: CFG.GRAV_STEP,
    POWER: CFG.POWER,
    MAX_PULL: CFG.MAX_PULL,
    REST_Y: 500 - CFG.BALL_R      // where a ball comes to rest on the floor
  };
}

/* ------------------------------------------------------------------
   Saved data. localStorage can be blocked or full, so every call is
   wrapped. The game must work perfectly even if nothing saves.
   ------------------------------------------------------------------ */
const store = {
  get: function (key, fallback) {
    try {
      const raw = localStorage.getItem('oneshot:' + key);
      if (raw === null) return fallback;
      const value = JSON.parse(raw);
      // Saved data is attacker-editable: anyone can open devtools and
      // rewrite it. Never trust its shape -- only accept a value that
      // looks like what we stored, otherwise fall back.
      if (typeof fallback === 'number') {
        return (typeof value === 'number' && isFinite(value)) ? value : fallback;
      }
      if (typeof fallback === 'boolean') {
        return typeof value === 'boolean' ? value : fallback;
      }
      return value;
    } catch (e) { return fallback; }
  },
  set: function (key, value) {
    try { localStorage.setItem('oneshot:' + key, JSON.stringify(value)); }
    catch (e) { /* nothing to do, and nothing worth telling the player */ }
  }
};

/* ------------------------------------------------------------------
   Sound, generated in the browser. No audio files to load or license.
   ------------------------------------------------------------------ */
class Sfx {
  constructor() {
    this.ctx = null;
    this.adMuted = false;
    this.muted = store.get('muted', false);
  }

  ready() {
    // the platform's own sound switch, and any playing ad, both win
    if (this.muted || this.adMuted || window.PORTAL.platformMuted) return false;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    } catch (e) { return false; }
  }

  tone(freq, seconds, shape, volume, slideTo) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();

    osc.type = shape || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);

    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(volume, t + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds);

    osc.connect(amp);
    amp.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.03);
  }

  launch()      { this.tone(200, 0.20, 'triangle', 0.17, 700); }
  bounce(force) { this.tone(170 + force * 300, 0.07, 'square', 0.05 + force * 0.05); }
  win()         { [523, 659, 880].forEach((f, i) => setTimeout(() => this.tone(f, 0.24, 'triangle', 0.15), i * 95)); }
  fail()        { this.tone(170, 0.28, 'sawtooth', 0.10, 70); }

  toggle() {
    this.muted = !this.muted;
    store.set('muted', this.muted);
    return this.muted;
  }
}

const SFX = new Sfx();   // one for the whole game, not one per level

/* Set when the page reloads inside Claude. Harmless everywhere else. */
let RESUME = {};

/**
 * Resolve a difficulty name safely.
 * The name can arrive from saved data or a reload payload, neither of
 * which we control. A plain lookup would happily return something from
 * Object.prototype for "__proto__" or "constructor" and then crash the
 * level builder, so only an own key of our own table is accepted.
 */
function safePreset(key) {
  return Object.prototype.hasOwnProperty.call(window.DIFFICULTIES, key)
    ? window.DIFFICULTIES[key]
    : window.DIFFICULTIES.normal;
}

class Play extends Phaser.Scene {
  constructor() { super('Play'); }

  init(data) {
    // A direct boot carries no data. Land straight into play rather than
    // a menu: CrazyGames Full Launch allows at most one click before
    // gameplay, and zero is better than one.
    if (data.level === undefined) {
      const r = (RESUME.scene === 'play') ? RESUME : null;
      RESUME = {};
      // Resume exactly where the player was, including which mode. The old
      // version stored a single number and always resumed as if it were a
      // campaign level, so finishing endless level 8 dropped you into
      // campaign level 9 having never played 1-8.
      const saved = store.get('resume', null);
      const good = saved && typeof saved === 'object' &&
                   typeof saved.level === 'number' && isFinite(saved.level) &&
                   saved.level >= 0 && saved.level < 100000;
      data = r ? {
        difficulty: r.difficulty, daily: r.daily, skipIntro: r.skipIntro,
        level: r.level || 0, attempts: r.attempts || 0, streak: r.streak || 0, fresh: true
      } : good ? {
        difficulty: saved.difficulty, daily: false, skipIntro: !!saved.skipIntro,
        level: Math.floor(saved.level), attempts: 0, streak: 0, fresh: true
      } : {
        difficulty: 'normal', daily: false, skipIntro: false,
        level: 0, attempts: 0, streak: 0, fresh: true
      };
    }

    this.preset     = safePreset(data.difficulty);
    this.diffKey    = this.preset.key;   // always one of ours, safe in storage keys
    this.daily      = !!data.daily;
    this.skipIntro  = !!data.skipIntro;
    this.levelIndex = data.level || 0;

    if (data.attempts !== undefined) this.registry.set('attempts', data.attempts);
    if (data.streak !== undefined) this.registry.set('streak', data.streak);

    // a fresh level clears the per-level counters and the ghost
    if (data.fresh) {
      this.registry.set('tries', 0);
      this.registry.set('ghost', null);
    }

    this.isNewLevel = !!data.fresh;
    this.leaving = false;
    this.launched = false;
    this.dead = false;
    this.won = false;
    this.aiming = false;
    this.restFrames = 0;
    this.flightPath = [];
  }

  /** Everything needed to rebuild this scene. */
  ctx(level, fresh) {
    return {
      difficulty: this.diffKey,
      daily: this.daily,
      skipIntro: this.skipIntro,
      level: level,
      fresh: !!fresh
    };
  }

  /** True while playing the hand-made campaign rather than endless levels. */
  inCampaign() {
    return !this.skipIntro && this.levelIndex < window.LEVELS.length;
  }

  /** Which endless level this is, counted from 1, however the run started. */
  endlessNumber() {
    return this.skipIntro ? this.levelIndex + 1
                          : this.levelIndex - window.LEVELS.length + 1;
  }

  /** Campaign levels first (unless skipped), then endless at this difficulty. */
  resolveLevel(index) {
    if (this.daily) return window.makeDaily(PHYS());
    const intro = window.LEVELS;
    if (!this.skipIntro && index < intro.length) return intro[index];
    const endlessIndex = this.skipIntro ? index : index - intro.length;
    return window.makeLevel(endlessIndex, PHYS(), this.preset);
  }

  create() {
    const L = this.resolveLevel(this.levelIndex);
    this.L = L;

    if (!this.daily) {
      store.set('resume', {
        difficulty: this.diffKey,
        skipIntro: this.skipIntro,
        level: this.levelIndex
      });
      if (this.inCampaign()) {
        if (this.levelIndex + 1 > store.get('campaign', 0)) {
          store.set('campaign', this.levelIndex + 1);
        }
      } else {
        const key = 'best:' + this.diffKey;
        if (this.endlessNumber() > store.get(key, 0)) {
          store.set(key, this.endlessNumber());
        }
      }
    }

    this.cameras.main.setBackgroundColor(COLORS.bg);
    window.THEME.ensureTextures(this);
    window.THEME.background(this, CFG.W, CFG.H);
    window.THEME.ambient(this, CFG.W, CFG.H);
    this.drawGhost();

    // ---- world -------------------------------------------------
    (L.walls    || []).forEach(o => this.addBlock(o, 'wall'));
    (L.bouncers || []).forEach(o => this.addBlock(o, 'bouncer'));
    (L.hazards  || []).forEach(o => this.addBlock(o, 'hazard'));
    this.addBlock(L.goal, 'goal');

    // ---- ball --------------------------------------------------
    this.ball = this.add.circle(L.ball.x, L.ball.y, CFG.BALL_R, COLORS.ball)
      .setDepth(6);
    this.matter.add.gameObject(this.ball, {
      shape:       { type: 'circle', radius: CFG.BALL_R },
      restitution: CFG.BALL_BOUNCE,
      friction:    0.02,
      frictionAir: CFG.BALL_AIR,
      label:       'ball'
    });
    this.ball.setStatic(true);
    this.halo = window.THEME.ballGlow(this, this.ball, CFG.BALL_R);

    this.trail = this.add.particles(0, 0, 'dot', {
      follow: this.ball,
      lifespan: 300,
      speed: 0,
      scale: { start: 0.8, end: 0 },
      alpha: { start: 0.4, end: 0 },
      frequency: 18,
      blendMode: 'ADD',
      emitting: false
    }).setDepth(5);

    this.aimGfx = this.add.graphics().setDepth(10);

    this.buildHud();
    this.bindInput();
    this.matter.world.on('collisionstart', (e) => this.onHit(e));

    this.startTime = this.time.now;
    this.cameras.main.fadeIn(140, 21, 22, 26);
    window.PORTAL.loadingStop();
    window.PORTAL.gameplayStart();
    if (this.isNewLevel) this.announceLevel();

    // Optional: keeps your place if the page reloads inside Claude.
    // Does nothing anywhere else. Safe to delete.
    if (window.claude && window.claude.hot && window.claude.hot.snapshot) {
      window.claude.hot.snapshot(() => ({
        scene: 'play',
        difficulty: this.diffKey,
        daily: this.daily,
        skipIntro: this.skipIntro,
        level: this.levelIndex,
        attempts: this.registry.get('attempts') || 0,
        streak: this.registry.get('streak') || 0
      }));
    }
  }

  // ================================================================
  //  WORLD BUILDING
  // ================================================================

  /** Faint replay of the shot that just missed, so you can correct it. */
  drawGhost() {
    const ghost = this.registry.get('ghost');
    if (!ghost || !ghost.length) return;
    const g = this.add.graphics().setDepth(1);
    for (let i = 0; i < ghost.length; i++) {
      g.fillStyle(COLORS.ghost, 0.30);
      g.fillCircle(ghost[i].x, ghost[i].y, 2.5);
    }
  }

  addBlock(o, type) {
    if (!o) return null;
    const rect = this.add.rectangle(o.x, o.y, o.w, o.h, COLORS[type]);

    this.matter.add.gameObject(rect, {
      isStatic:    true,
      isSensor:    type === 'goal',
      restitution: type === 'bouncer' ? 1.15 : 0.15,
      friction:    0.6,
      label:       type
    });

    if (o.angle) rect.setAngle(o.angle);

    window.THEME.decorate(this, rect, o, type);

    return rect;
  }

  /** A short spray of particles. Used for impacts and for winning. */
  burst(x, y, tint, count, power) {
    const e = this.add.particles(x, y, 'dot', {
      lifespan: { min: 160, max: 460 },
      speed:    { min: 30, max: power },
      angle:    { min: 0, max: 360 },
      scale:    { start: 0.85, end: 0 },
      alpha:    { start: 0.95, end: 0 },
      tint:     tint,
      blendMode: 'ADD',
      emitting: false
    }).setDepth(12);

    e.explode(count);
    this.time.delayedCall(800, () => e.destroy());
  }

  // ================================================================
  //  HUD
  // ================================================================

  levelTag() {
    const name = (this.L.name || '').toUpperCase();
    if (this.daily) return 'DAILY  ' + this.L.dateLabel;
    if (this.inCampaign()) {
      return 'LEVEL ' + (this.levelIndex + 1) + '/' + window.LEVELS.length + '  ' + name;
    }
    return this.preset.label + '  ENDLESS ' + this.endlessNumber() + '  ' + name;
  }

  buildHud() {
    const T   = window.THEME.T;
    const bar = CFG.H;
    const attempts = this.registry.get('attempts') || 0;
    const streak   = this.registry.get('streak')   || 0;

    // Chrome sits on glass, so it reads over whatever the level puts behind it.
    const TOPBAR = T.SP.xxl - T.SP.s;                    // 40
    window.THEME.glass(this, CFG.W / 2, TOPBAR / 2, CFG.W, TOPBAR,
      { radius: 0, fill: 0x0A0F1C, alpha: 0.62, depth: 16 });
    window.THEME.glass(this, CFG.W / 2, bar + CFG.HUD / 2, CFG.W, CFG.HUD,
      { radius: 0, fill: 0x0A0F1C, alpha: 0.72, depth: 18 });

    const label = (x, y, text, size, color, origin) => {
      const t = this.add.text(x, y, text, {
        fontFamily: window.THEME.FONT,
        fontSize: size + 'px',
        color: color
      }).setDepth(20);
      t.setOrigin(origin === undefined ? 0 : origin, 0.5);
      return t;
    };

    // primary: which level you are on
    label(T.SP.l, TOPBAR / 2, this.levelTag(), T.TYPE.s, window.THEME.CSS.text)
      .setAlpha(T.A.high);

    // tertiary: how you are doing -- quieter than the level itself
    let corner;
    if (this.daily)             corner = 'ONE LEVEL A DAY';
    else if (this.inCampaign()) corner = 'STREAK ' + streak + '   BEST ' + store.get('campaign', 1) + '/' + window.LEVELS.length;
    else                        corner = 'STREAK ' + streak + '   BEST ' + store.get('best:' + this.diffKey, 1);
    label(CFG.W - T.SP.l, TOPBAR / 2, corner, T.TYPE.s, window.THEME.CSS.dim, 1)
      .setAlpha(T.A.mid);

    this.attemptsText = label(T.SP.l, bar + CFG.HUD / 2, 'SHOTS ' + attempts,
      T.TYPE.s, window.THEME.CSS.dim).setAlpha(T.A.mid);

    // Every control is tappable as well as keyed. A phone has no Esc
    // key, so without this there is no way out of a level on touch.
    const touch = this.sys.game.device.input.touch;
    const mkButton = (text, onTap) => {
      const b = label(0, bar + CFG.HUD / 2, text, T.TYPE.s, window.THEME.CSS.dim, 1);
      b.setAlpha(T.A.mid);
      b.setInteractive({ useHandCursor: true });
      b.on('pointerover', () => b.setColor(window.THEME.CSS.bright).setAlpha(T.A.full));
      b.on('pointerout',  () => b.setColor(window.THEME.CSS.dim).setAlpha(T.A.mid));
      b.on('pointerdown', (ptr, lx, ly, ev) => { if (ev) ev.stopPropagation(); onTap(); });
      return b;
    };

    // Portals put their own fullscreen / sound controls in the bottom
    // right corner of the frame. Keep our buttons clear of it, or they
    // get covered and stop being clickable.
    let rightX = CFG.W - T.SP.huge;
    this.menuBtn = mkButton(touch ? 'MENU' : 'ESC MENU', () => this.toMenu());
    this.menuBtn.setX(rightX);
    rightX -= this.menuBtn.width + T.SP.l;

    this.soundBtn = mkButton(this.soundLabel(touch), () => this.toggleSound());
    this.soundBtn.setX(rightX);
    rightX -= this.soundBtn.width + T.SP.l;

    this.retryBtn = mkButton(touch ? 'RETRY' : 'R RETRY', () => { if (!this.won) this.restart(); });
    this.retryBtn.setX(rightX);
    this.isTouch = touch;

    // The hint gets its own pane, and leaves the moment you commit.
    const hint = this.L.hint || '';
    const hintY = T.SP.huge + T.SP.m;                    // 80
    this.hintText = label(CFG.W / 2, hintY, hint, T.TYPE.m, window.THEME.CSS.text, 0.5)
      .setAlpha(hint ? T.A.high : 0);
    this.hintLayer = [this.hintText];
    if (hint) {
      const plate = window.THEME.pill(this, CFG.W / 2, hintY,
        this.hintText.width + T.SP.xxl, T.SP.xxl - T.SP.s, { depth: 16, alpha: 0.5 });
      this.hintLayer = plate.concat(this.hintLayer);
    }

    // The banner is the loudest thing on screen, so it gets the thickest glass.
    const bannerY = CFG.H / 2;
    this.bannerLayer = window.THEME.glass(this, CFG.W / 2, bannerY,
      T.SP.huge * 9, T.SP.xxl * 3 + T.SP.xl,             // 576 x 176
      { depth: 22, alpha: 0.72, shadowAlpha: 0.46 });
    this.bannerLayer.forEach(o => o.setAlpha(0));

    this.bigText = label(CFG.W / 2, bannerY - T.SP.l, '', T.TYPE.xl,
      window.THEME.CSS.bright, 0.5).setAlpha(0).setDepth(23);
    this.subText = label(CFG.W / 2, bannerY + T.SP.xl, '', T.TYPE.m,
      window.THEME.CSS.text, 0.5).setAlpha(0).setDepth(23);

    this.powerBar = this.add.rectangle(0, bar - T.SP.xs, 0, T.SP.xs, 0xf0f0f0)
      .setOrigin(0, 0).setDepth(21).setAlpha(0);

    this.vignette = this.add.rectangle(0, 0, CFG.W, CFG.H + CFG.HUD, 0xffffff)
      .setOrigin(0, 0).setDepth(17).setAlpha(0);
  }

  toMenu() {
    this.leaving = true;        // stop any queued "next level" from firing
    window.PORTAL.gameplayStop();
    this.scene.start('Menu');
  }

  soundLabel(touch) {
    const word = SFX.muted ? 'MUTED' : 'SOUND';
    return touch ? word : 'M ' + word;
  }

  toggleSound() {
    SFX.toggle();
    if (this.soundBtn) this.soundBtn.setText(this.soundLabel(this.isTouch));
  }

  /** A brief title card so each level feels like an arrival. */
  announceLevel() {
    const title = this.add.text(CFG.W / 2, CFG.H / 2 - window.THEME.T.SP.l, (this.L.name || '').toUpperCase(), {
      fontFamily: window.THEME.FONT, fontSize: window.THEME.T.TYPE.l + 'px', color: window.THEME.CSS.bright
    }).setOrigin(0.5).setDepth(22).setAlpha(0);

    let caption = '';
    if (this.daily)             caption = this.L.dateLabel;
    else if (this.inCampaign()) caption = (this.levelIndex + 1) + ' of ' + window.LEVELS.length;
    else                        caption = this.preset.label + '  ' + this.endlessNumber();

    const sub = this.add.text(CFG.W / 2, CFG.H / 2 + window.THEME.T.SP.m, caption, {
      fontFamily: window.THEME.FONT, fontSize: window.THEME.T.TYPE.s + 'px', color: window.THEME.CSS.dim
    }).setOrigin(0.5).setDepth(22).setAlpha(0);

    this.tweens.add({
      targets: [title, sub], alpha: 1, duration: 170, hold: 480, yoyo: true,
      onComplete: () => { title.destroy(); sub.destroy(); }
    });
  }

  /** Expanding ring where the goal was. */
  goalPop(x, y) {
    const ring = this.add.graphics().setDepth(14);
    this.tweens.addCounter({
      from: 0, to: 1, duration: 430, ease: 'Cubic.easeOut',
      onUpdate: (tw) => {
        const v = tw.getValue();
        ring.clear();
        ring.lineStyle(5 * (1 - v), 0xA7F3D0, 1 - v);
        ring.strokeCircle(x, y, 18 + v * 95);
      },
      onComplete: () => ring.destroy()
    });
  }

  banner(main, sub, color, tint) {
    this.bigText.setText(main).setColor(color).setAlpha(0).setScale(0.82);
    this.subText.setText(sub).setAlpha(0);
    this.hintLayer.forEach(o => o.setAlpha(0));

    this.bannerLayer.forEach(o => o.setAlpha(0));
    this.tweens.add({ targets: this.bannerLayer, alpha: 1, duration: 200 });
    this.tweens.add({
      targets: this.bigText, alpha: 1, scale: 1, duration: 220, ease: 'Back.easeOut'
    });
    this.tweens.add({ targets: this.subText, alpha: 1, duration: 260, delay: 90 });

    this.vignette.setFillStyle(tint).setAlpha(0.3);
    this.tweens.add({ targets: this.vignette, alpha: 0, duration: 420 });
  }

  // ================================================================
  //  INPUT
  // ================================================================

  bindInput() {
    this.input.on('pointerdown', (p) => {
      // the status strip below the play area has its own buttons
      if (p.worldY > CFG.H) return;
      if (this.dead) { this.restart(); return; }
      if (this.launched || this.won) return;
      this.aiming = true;
      this.powerBar.setAlpha(1);
      // Aim from wherever the drag STARTS, not from the ball. The ball
      // sits near the bottom-left corner, so pulling back from it ran
      // off the edge of the screen and full power was unreachable on
      // every level. Starting anywhere gives the player room to pull.
      this.dragFrom = { x: p.worldX, y: p.worldY };
      this.pointerPos = { x: p.worldX, y: p.worldY };
    });

    this.input.on('pointermove', (p) => {
      if (!this.aiming) return;
      this.pointerPos = { x: p.worldX, y: p.worldY };
    });

    this.input.on('pointerup', () => {
      if (!this.aiming) return;
      this.aiming = false;
      this.powerBar.setAlpha(0);
      this.launch();
    });

    this.input.keyboard.on('keydown-R', () => { if (!this.won) this.restart(); });
    this.input.keyboard.on('keydown-ESC', () => this.toMenu());
    this.input.keyboard.on('keydown-M', () => this.toggleSound());
    this.input.keyboard.on('keydown-C', () => {
      if (this.daily && this.won) this.copyResult();
    });
  }

  /** Slingshot: drag in any direction, the ball fires the opposite way. */
  getPull() {
    if (!this.pointerPos || !this.dragFrom) return { x: 0, y: 0, len: 0 };
    let dx = this.dragFrom.x - this.pointerPos.x;
    let dy = this.dragFrom.y - this.pointerPos.y;
    const len = Math.hypot(dx, dy);
    if (len > CFG.MAX_PULL) {
      dx = (dx / len) * CFG.MAX_PULL;
      dy = (dy / len) * CFG.MAX_PULL;
    }
    return { x: dx, y: dy, len: Math.min(len, CFG.MAX_PULL) };
  }

  launch() {
    const pull = this.getPull();
    if (pull.len < 8) return;              // ignore accidental taps

    this.launched = true;
    this.aimGfx.clear();
    this.hintLayer.forEach(o => o.setAlpha(0));

    const attempts = (this.registry.get('attempts') || 0) + 1;
    this.registry.set('attempts', attempts);
    this.registry.set('tries', (this.registry.get('tries') || 0) + 1);
    this.attemptsText.setText('SHOTS ' + attempts);

    this.ball.setStatic(false);
    this.ball.setVelocity(pull.x * CFG.POWER, pull.y * CFG.POWER);

    this.trail.start();
    this.burst(this.ball.x, this.ball.y, 0xffffff, 10, 90);
    this.cameras.main.shake(70, 0.004);
    SFX.launch();                          // first sound follows a real tap, so it is allowed
  }

  // ================================================================
  //  OUTCOMES
  // ================================================================

  onHit(event) {
    if (this.won || this.dead) return;

    event.pairs.forEach(pair => {
      const a = pair.bodyA.label;
      const b = pair.bodyB.label;
      if (a !== 'ball' && b !== 'ball') return;
      const other = a === 'ball' ? b : a;

      if (other === 'goal') { this.win(); return; }
      if (other === 'hazard') { this.fail('HAZARD'); return; }

      if (other === 'wall' || other === 'bouncer') {
        const v = this.ball.body.velocity;
        const force = Math.min(1, Math.hypot(v.x, v.y) / 16);
        if (force > 0.12) {
          this.burst(this.ball.x, this.ball.y,
            other === 'bouncer' ? 0x6fc5bd : 0x9aa2b1,
            Math.round(3 + force * 7), 70 + force * 90);
          this.cameras.main.shake(40, 0.002 + force * 0.003);
          SFX.bounce(force);
        }
      }
    });
  }

  win() {
    if (this.won) return;
    this.won = true;
    this.trail.stop();

    const seconds = ((this.time.now - this.startTime) / 1000).toFixed(1);
    const tries = this.registry.get('tries') || 1;

    this.burst(this.L.goal.x, this.L.goal.y, 0x8fd694, 34, 240);
    this.goalPop(this.L.goal.x, this.L.goal.y);
    SFX.win();

    if (this.daily) {
      this.dailyShots = tries;
      const prev = store.get('daily:done', null);
      const keep = (prev && prev.date === this.L.dateLabel && typeof prev.shots === 'number')
        ? Math.min(prev.shots, tries) : tries;
      store.set('daily:done', { date: this.L.dateLabel, shots: keep });
      this.banner('DAILY DONE',
        tries + (tries === 1 ? ' shot' : ' shots') + '   --   C to copy, ESC for menu',
        window.THEME.CSS.good, 0x5bbf6a);
      return;                                   // no auto-advance
    }

    // finishing the last intro level unlocks the skip option on the menu
    if (!this.skipIntro && this.levelIndex === window.LEVELS.length - 1) {
      store.set('introCleared', true);
    }

    let streak = this.registry.get('streak') || 0;
    streak = tries === 1 ? streak + 1 : 0;
    this.registry.set('streak', streak);

    // used sparingly, as the docs ask: a real run, or finishing the campaign
    if (streak === 5 || (this.inCampaign() && this.levelIndex === window.LEVELS.length - 1)) {
      window.PORTAL.happytime();
    }

    const headline = tries === 1 ? 'FIRST TRY' : 'CLEAR';
    let sub = seconds + 's,  ' + tries + (tries === 1 ? ' shot' : ' shots');
    if (streak >= 2) sub += '   --   ' + streak + ' in a row';

    this.banner(headline, sub, window.THEME.CSS.good, 0x5bbf6a);

    this.time.delayedCall(760, () => {
      if (this.leaving) return;
      window.PORTAL.gameplayStop();

      const advance = () => {
        if (this.leaving) return;
        this.cameras.main.fadeOut(120, 21, 22, 26);
        this.time.delayedCall(130, () => {
          if (this.leaving) return;
          this.scene.restart(this.ctx(this.levelIndex + 1, true));
        });
      };

      // Between levels only, never during play. The platform caps the
      // real frequency; this just keeps requests sensible.
      if ((this.levelIndex + 1) % 3 === 0 && window.PORTAL.canShowAds()) {
        this.bigText.setText('');
        this.subText.setText('');
        this.bannerLayer.forEach(o => o.setAlpha(0));
        window.PORTAL.midgame(advance);
      } else {
        advance();
      }
    });
  }

  fail(reason) {
    if (this.dead || this.won) return;
    this.dead = true;
    this.trail.stop();

    // remember the miss so the next attempt can see it
    this.registry.set('ghost', this.flightPath);

    window.PORTAL.gameplayStop();
    this.banner('MISSED', reason + '   --   tap or press R', window.THEME.CSS.bad, 0xc0434f);

    const tries = this.registry.get('tries') || 0;
    if (!this.daily && tries >= 6 && window.PORTAL.canShowAds() && !window.PORTAL.hasAdblock()) {
      this.offerSkip();
    }
    this.burst(this.ball.x, this.ball.y, 0xe2727f, 16, 150);
    this.cameras.main.shake(150, 0.009);
    SFX.fail();
  }

  /**
   * Shown only after six misses on the same level. Watching is always
   * optional -- every level in this game is solvable without it, and the
   * KEEP TRYING button beside it is identical in size, font and colour.
   */
  offerSkip() {
    const y = CFG.H / 2 + window.THEME.T.SP.xxl + window.THEME.T.SP.xl;
    const make = (x, text, onTap) => {
      const b = this.add.text(x, y, text, {
        fontFamily: window.THEME.FONT,
        fontSize: window.THEME.T.TYPE.m + 'px',
        color: window.THEME.CSS.text,
        backgroundColor: '#1A2238',
        padding: { x: 18, y: 10 }
      }).setOrigin(0.5).setDepth(23).setInteractive({ useHandCursor: true });
      b.on('pointerover', () => b.setColor(window.THEME.CSS.bright));
      b.on('pointerout',  () => b.setColor(window.THEME.CSS.text));
      b.on('pointerdown', (p, lx, ly, ev) => { if (ev) ev.stopPropagation(); onTap(); });
      return b;
    };
    make(CFG.W / 2 - 132, 'KEEP TRYING', () => this.restart());
    make(CFG.W / 2 + 132, 'SKIP: WATCH VIDEO', () => this.watchToSkip());
  }

  watchToSkip() {
    if (this.skipping) return;
    this.skipping = true;
    this.subText.setText('loading video...');
    window.PORTAL.rewarded(
      () => {
        // a skipped level is not a cleared level
        this.registry.set('streak', 0);
        this.scene.restart(this.ctx(this.levelIndex + 1, true));
      },
      () => {
        this.skipping = false;
        this.subText.setText('no video available  --  keep trying');
      }
    );
  }

  copyResult() {
    const text = 'One-Shot Daily ' + this.L.dateLabel + '\n' +
      'Cleared in ' + this.dailyShots +
      (this.dailyShots === 1 ? ' shot' : ' shots');
    try {
      navigator.clipboard.writeText(text).then(
        () => this.subText.setText('copied   --   ESC for menu'),
        () => this.subText.setText('could not copy   --   ESC for menu')
      );
    } catch (e) {
      this.subText.setText('could not copy   --   ESC for menu');
    }
  }

  restart() {
    this.scene.restart(this.ctx(this.levelIndex, false));
  }

  // ================================================================
  //  LOOP
  // ================================================================

  update() {
    if (this.halo) this.halo.setPosition(this.ball.x, this.ball.y);
    this.drawAim();
    if (!this.launched || this.won || this.dead) return;

    // record the flight so a miss can be replayed as a ghost
    if (this.flightPath.length < 400) {
      this.flightPath.push({ x: Math.round(this.ball.x), y: Math.round(this.ball.y) });
    }

    const v = this.ball.body.velocity;
    const speed = Math.hypot(v.x, v.y);

    if (speed < CFG.REST_SPEED) {
      this.restFrames++;
      if (this.restFrames > CFG.REST_FRAMES) this.fail('NO MOMENTUM');
    } else {
      this.restFrames = 0;
    }

    if (this.ball.x < -140 || this.ball.x > CFG.W + 140 || this.ball.y > CFG.H + 240) {
      this.fail('OUT OF BOUNDS');
    }
  }

  /** Dotted preview of where the shot will go. Collisions are ignored. */
  drawAim() {
    this.aimGfx.clear();
    if (!this.aiming || this.launched) return;

    const pull = this.getPull();
    if (pull.len < 8) return;

    const pct = pull.len / CFG.MAX_PULL;
    this.powerBar.width = CFG.W * pct;
    this.powerBar.fillColor = pct > 0.85 ? 0xe2c272 : 0xf0f0f0;

    // the stretched band
    this.aimGfx.lineStyle(2, COLORS.aim, 0.35);
    this.aimGfx.lineBetween(
      this.ball.x, this.ball.y,
      this.ball.x - pull.x, this.ball.y - pull.y
    );

    // predicted arc
    let x  = this.ball.x;
    let y  = this.ball.y;
    let vx = pull.x * CFG.POWER;
    let vy = pull.y * CFG.POWER;

    for (let dot = 0; dot < 34; dot++) {
      for (let step = 0; step < 3; step++) {
        vx *= (1 - CFG.BALL_AIR);
        vy *= (1 - CFG.BALL_AIR);
        vy += CFG.GRAV_STEP;
        x += vx;
        y += vy;
      }
      if (y > CFG.H + 60 || x < -60 || x > CFG.W + 60) break;
      this.aimGfx.fillStyle(COLORS.aim, 0.9 - dot * 0.024);
      this.aimGfx.fillCircle(x, y, 3);
    }
  }
}

const GAME_CONFIG = {
  type: Phaser.AUTO,
  parent: 'game',
  width: CFG.W,
  height: CFG.H + CFG.HUD,
  backgroundColor: '#15161a',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  physics: {
    default: 'matter',
    matter: {
      gravity: { y: 1 },
      debug: false,
      // Fixed timestep. Without this Matter advances by real frame time,
      // so a 144Hz monitor produces different trajectories from a 60Hz
      // one -- the aim preview would lie and the level solver's
      // guarantees would not hold. CrazyGames requires consistent
      // physics across refresh rates.
      runner: { isFixed: true, delta: 1000 / 60 }
    }
  },
  scene: [Play, Menu]
};

function boot(saved) {
  RESUME = saved || {};
  window.PORTAL.loadingStart();
  window.PORTAL.onAdStart = function () { SFX.adMuted = true; };
  window.PORTAL.onAdEnd   = function () { SFX.adMuted = false; };
  new Phaser.Game(GAME_CONFIG);
}

// The SDK is optional. init() resolves either way, and never hangs.
window.PORTAL.init().then(function () {
  if (window.claude && window.claude.hot && window.claude.hot.ready) {
    window.claude.hot.ready(boot);
  } else {
    boot({});
  }
});
