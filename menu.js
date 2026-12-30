/* ==================================================================
   TITLE SCREEN
   Pick a difficulty, or play today's Daily Challenge.
   ================================================================== */

class Menu extends Phaser.Scene {
  constructor() { super('Menu'); }

  create() {
    window.PORTAL.gameplayStop();   // the menu is not gameplay

    const W = CFG.W;
    const cx = W / 2;
    this.cameras.main.setBackgroundColor(COLORS.bg);
    window.THEME.ensureTextures(this);
    window.THEME.background(this, CFG.W, CFG.H);

    this.text(cx, 58, 'ONE-SHOT', 58, '#f0f0f0', 0.5);
    this.text(cx, 126, 'one input.  one shot.  levels never run out.',
      15, window.THEME.CSS.dim, 0.5);

    // ---- difficulty buttons ----
    this.blurb = this.text(cx, 298, 'Pick a difficulty, or keep going from the menu.', 14,
      window.THEME.CSS.dim, 0.5);

    const keys = Object.keys(window.DIFFICULTIES);
    const gap = 250;
    const startX = cx - gap;

    keys.forEach((key, i) => {
      const preset = window.DIFFICULTIES[key];
      const best = store.get('best:' + key, 0);
      this.button(
        startX + i * gap, 215, 214, 86,
        preset.label,
        best > 0 ? 'best  endless ' + best : 'not played yet',
        () => this.start(key),
        () => this.blurb.setText(preset.blurb)
      );
    });


    // ---- daily challenge ----
    const done = store.get('daily:done', null);
    const today = new Date().toISOString().slice(0, 10);
    const dailyDone = done && done.date === today;

    this.button(
      cx, 404, 330, 64,
      'DAILY CHALLENGE',
      dailyDone ? 'done today in ' + done.shots + ' shots' : 'one level, same for everyone',
      () => this.start('normal', true)
    );

    // ---- intro toggle ----
    const cleared = store.get('introCleared', false);
    if (cleared) {
      this.skip = store.get('skipIntro', true);
      this.skipLabel = this.text(cx, 474,
        '', 14, window.THEME.CSS.dim, 0.5);
      this.paintSkip();
      const z = this.add.zone(cx, 468, 320, 36).setOrigin(0.5).setInteractive();
      z.on('pointerdown', () => {
        this.skip = !this.skip;
        store.set('skipIntro', this.skip);
        this.paintSkip();
        SFX.bounce(0.3);
      });
    } else {
      this.skip = false;
      this.text(cx, 474, 'Easy and Normal start with a 20-level campaign.',
        14, window.THEME.CSS.faint, 0.5);
    }

    const campaignDone = store.get('campaign', 0);
    if (campaignDone > 0) {
      this.text(cx, 330, 'campaign  ' + Math.min(campaignDone, window.LEVELS.length) +
        ' / ' + window.LEVELS.length, 13, window.THEME.CSS.faint, 0.5);
    }

    // ---- footer ----
    this.text(16, CFG.H + 19, 'DRAG ANYWHERE AND RELEASE TO SHOOT', 14, window.THEME.CSS.faint);
    this.soundText = this.text(W - 16, CFG.H + 19,
      'M SOUND ' + (SFX.muted ? 'OFF' : 'ON'), 14, window.THEME.CSS.faint, 1);

    this.add.rectangle(0, CFG.H, W, CFG.HUD, 0x080B14).setOrigin(0, 0).setDepth(-1);
    this.add.rectangle(0, CFG.H, W, 2, 0x2A3354).setOrigin(0, 0).setDepth(-1);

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

  text(x, y, str, size, color, origin) {
    const t = this.add.text(x, y, str, {
      fontFamily: window.THEME.FONT,
      fontSize: size + 'px',
      color: color
    }).setDepth(5);
    t.setOrigin(origin === undefined ? 0 : origin, 0);
    return t;
  }

  /** A tappable box. Sized generously so it works on a phone. */
  button(x, y, w, h, title, sub, onPick, onHover) {
    const glow = this.add.image(x, y, 'glow')
      .setDisplaySize(w * 1.7, h * 2.1).setTint(0x6B86FF).setAlpha(0.10).setDepth(2);
    if (glow.setBlendMode) glow.setBlendMode(Phaser.BlendModes.ADD);

    const box = this.add.rectangle(x, y, w, h, 0x1A2238, 0.92)
      .setStrokeStyle(2, 0x44507A)
      .setDepth(3);

    const label = this.add.text(x, y - (sub ? 11 : 8), title, {
      fontFamily: window.THEME.FONT,
      fontSize: '22px',
      color: window.THEME.CSS.bright
    }).setOrigin(0.5, 0.5).setDepth(5);

    let subLabel = null;
    if (sub) {
      subLabel = this.add.text(x, y + 16, sub, {
        fontFamily: window.THEME.FONT,
        fontSize: '12px',
        color: window.THEME.CSS.dim
      }).setOrigin(0.5, 0.5).setDepth(5);
    }

    box.setInteractive({ useHandCursor: true });
    box.on('pointerover', () => {
      if (onHover) onHover();
      box.setFillStyle(0x24305070, 1).setFillStyle(0x243050).setStrokeStyle(2, 0x8094D6);
      glow.setAlpha(0.24);
    });
    box.on('pointerout',  () => {
      box.setFillStyle(0x1A2238, 0.92).setStrokeStyle(2, 0x44507A);
      glow.setAlpha(0.10);
    });
    box.on('pointerdown', () => {
      box.setFillStyle(0x33406B);
      SFX.bounce(0.5);
      this.tweens.add({
        targets: [box, label, subLabel, glow].filter(Boolean),
        alpha: 0.35, duration: 90, yoyo: true,
        onComplete: () => onPick()
      });
    });

    return box;
  }

  start(difficulty, daily) {
    // The intro is for people who have never played. If you pick HARD,
    // you have said you know the game -- six tutorial levels would just
    // be in the way.
    let skip;
    if (daily || difficulty === 'hard')      skip = true;
    else if (!store.get('introCleared', false)) skip = false;
    else                                     skip = !!this.skip;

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
