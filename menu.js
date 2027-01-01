/* ==================================================================
   TITLE SCREEN
   Pick a difficulty, or play today's Daily Challenge.

   Layout, type and colour all come from window.THEME.T. Nothing here
   invents a number: positions are multiples of 8, text uses one of
   four sizes, and every surface is the same pane of glass.
   ================================================================== */

class Menu extends Phaser.Scene {
  constructor() { super('Menu'); }

  create() {
    window.PORTAL.gameplayStop();   // the menu is not gameplay

    const T  = window.THEME.T;
    const W  = CFG.W;
    const cx = W / 2;

    this.cameras.main.setBackgroundColor(COLORS.bg);
    window.THEME.ensureTextures(this);
    window.THEME.background(this, CFG.W, CFG.H);
    window.THEME.ambient(this, CFG.W, CFG.H);

    // ---- 1. the name, the loudest thing here ----
    const title = this.text(cx, T.SP.huge + T.SP.s, 'ONE-SHOT',
      T.TYPE.xl, window.THEME.CSS.bright, 0.5);
    const halo = this.add.image(cx, T.SP.huge + T.SP.s, 'glow')
      .setDisplaySize(T.SP.huge * 9, T.SP.huge * 4)
      .setTint(0x7C9BFF).setAlpha(0.16).setDepth(1);
    if (halo.setBlendMode) halo.setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: halo, alpha: 0.26, duration: 2600,
      yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // ---- 2. what the game is ----
    this.text(cx, T.SP.xxl * 2 + T.SP.l, 'one input.  one shot.  levels never run out.',
      T.TYPE.m, window.THEME.CSS.text, 0.5).setAlpha(T.A.mid);

    // ---- 3. the choice: three cards of equal weight ----
    const keys   = Object.keys(window.DIFFICULTIES);
    const cardY  = T.SP.xxl * 4 + T.SP.xl;                 // 224
    const gap    = T.SP.huge * 4 - T.SP.s;                 // 248

    keys.forEach((key, i) => {
      const preset = window.DIFFICULTIES[key];
      const best   = store.get('best:' + key, 0);
      this.card(
        cx - gap + i * gap, cardY, T.SP.l * 9, T.SP.xl * 3,  // 216 x 96
        preset.label,
        best > 0 ? 'best  endless ' + best : 'not played yet',
        () => this.start(key),
        () => this.blurb.setText(preset.blurb)
      );
    });

    // ---- 4. what the hovered card means ----
    this.blurb = this.text(cx, T.SP.xxl * 6 + T.SP.m, 'Pick a difficulty, or keep going from the menu.',
      T.TYPE.m, window.THEME.CSS.text, 0.5).setAlpha(T.A.mid);

    const campaignDone = store.get('campaign', 0);
    if (campaignDone > 0) {
      this.text(cx, T.SP.xxl * 7, 'campaign  ' + Math.min(campaignDone, window.LEVELS.length) +
        ' / ' + window.LEVELS.length, T.TYPE.s, window.THEME.CSS.dim, 0.5).setAlpha(T.A.mid);
    }

    // ---- 5. the other way to play ----
    const done  = store.get('daily:done', null);
    const today = new Date().toISOString().slice(0, 10);
    const dailyDone = done && done.date === today;

    this.card(cx, T.SP.xxl * 8 + T.SP.l, T.SP.xl * 10 + T.SP.s, T.SP.xxl + T.SP.l,  // 328 x 72
      'DAILY CHALLENGE',
      dailyDone ? 'done today in ' + done.shots + ' shots' : 'one level, same for everyone',
      () => this.start('normal', true));

    // ---- 6. the quiet setting ----
    const cleared = store.get('introCleared', false);
    const toggleY = T.SP.xxl * 10;                          // 480
    if (cleared) {
      this.skip = store.get('skipIntro', true);
      this.skipLabel = this.text(cx, toggleY, '', T.TYPE.s, window.THEME.CSS.dim, 0.5)
        .setAlpha(T.A.mid);
      this.paintSkip();
      const z = this.add.zone(cx, toggleY, T.SP.xxl * 8, T.SP.xl)
        .setOrigin(0.5).setInteractive({ useHandCursor: true });
      z.on('pointerover', () => this.skipLabel.setAlpha(T.A.full));
      z.on('pointerout',  () => this.skipLabel.setAlpha(T.A.mid));
      z.on('pointerdown', () => {
        this.skip = !this.skip;
        store.set('skipIntro', this.skip);
        this.paintSkip();
        SFX.bounce(0.3);
      });
    } else {
      this.skip = false;
      this.text(cx, toggleY, 'Easy and Normal start with a 20-level campaign.',
        T.TYPE.s, window.THEME.CSS.dim, 0.5).setAlpha(T.A.mid);
    }

    // ---- 7. the footer bar, same glass as in play ----
    window.THEME.glass(this, cx, CFG.H + CFG.HUD / 2, W, CFG.HUD,
      { radius: 0, fill: 0x0A0F1C, alpha: 0.72, depth: 2 });

    this.text(T.SP.l, CFG.H + CFG.HUD / 2, 'DRAG ANYWHERE AND RELEASE TO SHOOT',
      T.TYPE.s, window.THEME.CSS.dim, 0, 0.5).setAlpha(T.A.mid);
    this.soundText = this.text(W - T.SP.l, CFG.H + CFG.HUD / 2,
      'M SOUND ' + (SFX.muted ? 'OFF' : 'ON'), T.TYPE.s, window.THEME.CSS.dim, 1, 0.5)
      .setAlpha(T.A.mid);

    this.input.keyboard.on('keydown-M', () => {
      const muted = SFX.toggle();
      this.soundText.setText('M SOUND ' + (muted ? 'OFF' : 'ON'));
    });

    if (window.claude && window.claude.hot && window.claude.hot.snapshot) {
      window.claude.hot.snapshot(() => ({ scene: 'menu' }));
    }
  }

  paintSkip() {
    this.skipLabel.setText(this.skip
      ? '[ X ]  skip the 20 campaign levels      (click to change)'
      : '[   ]  skip the 20 campaign levels      (click to change)');
  }

  text(x, y, str, size, color, originX, originY) {
    const t = this.add.text(x, y, str, {
      fontFamily: window.THEME.FONT,
      fontSize: size + 'px',
      color: color
    }).setDepth(6);
    t.setOrigin(originX === undefined ? 0 : originX,
                originY === undefined ? 0.5 : originY);
    return t;
  }

  /** A pane of glass you can press. Sized generously so it works on a phone. */
  card(x, y, w, h, title, sub, onPick, onHover) {
    const T = window.THEME.T;

    // light pooling behind the card, brighter while the pointer is on it
    const pool = this.add.image(x, y, 'glow')
      .setDisplaySize(w * 1.6, h * 2.2).setTint(0x6B86FF).setAlpha(0.08).setDepth(2);
    if (pool.setBlendMode) pool.setBlendMode(Phaser.BlendModes.ADD);

    const base = window.THEME.glass(this, x, y, w, h, { depth: 3, alpha: 0.5 });

    // a second, brighter pane that fades in under the pointer
    const lit = window.THEME.glass(this, x, y, w, h,
      { depth: 4, alpha: 0.5, fill: 0x2A3A66, sheen: 0.10,
        edge: 0xBFD0FF, edgeAlpha: 0.34, shadow: false });
    lit.forEach(o => o.setAlpha(0));

    const label = this.text(x, y - (sub ? T.SP.m - T.SP.xs : 0), title,
      T.TYPE.l, window.THEME.CSS.bright, 0.5);
    const subLabel = sub
      ? this.text(x, y + T.SP.l - T.SP.xs, sub, T.TYPE.s, window.THEME.CSS.dim, 0.5)
          .setAlpha(T.A.mid)
      : null;

    const zone = this.add.zone(x, y, w, h).setOrigin(0.5)
      .setInteractive({ useHandCursor: true }).setDepth(7);

    zone.on('pointerover', () => {
      if (onHover) onHover();
      this.tweens.add({ targets: lit,  alpha: 1,    duration: 140 });
      this.tweens.add({ targets: pool, alpha: 0.22, duration: 140 });
    });
    zone.on('pointerout', () => {
      this.tweens.add({ targets: lit,  alpha: 0,    duration: 180 });
      this.tweens.add({ targets: pool, alpha: 0.08, duration: 180 });
    });
    zone.on('pointerdown', () => {
      SFX.bounce(0.5);
      const all = base.concat(lit, [label, subLabel, pool]).filter(Boolean);
      this.tweens.add({
        targets: all, alpha: 0.3, duration: 90, yoyo: true,
        onComplete: () => onPick()
      });
    });

    return zone;
  }

  start(difficulty, daily) {
    // The intro is for people who have never played. If you pick HARD,
    // you have said you know the game -- the tutorial levels would just
    // be in the way.
    let skip;
    if (daily || difficulty === 'hard')         skip = true;
    else if (!store.get('introCleared', false)) skip = false;
    else                                        skip = !!this.skip;

    this.scene.start('Play', {
      difficulty: difficulty,
      daily: !!daily,
      skipIntro: skip,
      level: 0,
      attempts: 0,     // a new run starts from zero, not where the last one stopped
      streak: 0,
      fresh: true
    });
  }
}
