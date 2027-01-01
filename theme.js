/* ==================================================================
   THEME
   Every colour and every decorative flourish lives here, so the look
   can be changed without touching game logic.

   All art is drawn in code at runtime. There are no image files, which
   keeps the download small and means nothing to license.
   ================================================================== */

window.THEME = {

  /* Numbers for Phaser fills/tints */
  C: {
    deepTop:   0x0B0E17,
    deepBot:   0x161E33,
    nebulaA:   0x2B3A8C,
    nebulaB:   0x1E6E7A,
    grid:      0x1C2440,

    wall:      0x2E3650,
    wallTop:   0x4A5578,

    bouncer:   0x11A99A,
    bouncerEd: 0x5EEAD4,

    hazard:    0xC2374C,
    hazardEd:  0xFF8097,

    goal:      0x27B877,
    goalEd:    0xA7F3D0,

    ball:      0xFFFFFF,
    ghost:     0xFF8097,
    aim:       0xDCE3F5
  },

  /* Strings for text styles */
  CSS: {
    bright: '#EAF0FF',
    text:   '#C3CBE0',
    dim:    '#6B7490',
    faint:  '#4A5169',
    good:   '#6EE7A8',
    bad:    '#FF8097',
    warn:   '#F5C97B'
  },

  FONT: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace',

  /* ----------------------------------------------------------------
     Textures generated once per run: a soft glow and a small dot.
     Both are plain 2D canvas work, so they also render when WebGL
     is unavailable.
     ---------------------------------------------------------------- */
  ensureTextures: function (scene) {
    if (!scene.textures.exists('dot')) {
      const g = scene.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xffffff, 1);
      g.fillCircle(4, 4, 4);
      g.generateTexture('dot', 8, 8);
      g.destroy();
    }

    if (!scene.textures.exists('glow')) {
      const size = 128;
      const tex = scene.textures.createCanvas('glow', size, size);
      if (tex) {
        const ctx = tex.getContext();
        const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
        grad.addColorStop(0.00, 'rgba(255,255,255,1)');
        grad.addColorStop(0.28, 'rgba(255,255,255,0.45)');
        grad.addColorStop(0.60, 'rgba(255,255,255,0.12)');
        grad.addColorStop(1.00, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
        tex.refresh();
      }
    }

    if (!scene.textures.exists('vignette')) {
      const size = 256;
      const tex = scene.textures.createCanvas('vignette', size, size);
      if (tex) {
        const ctx = tex.getContext();
        const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.28, size / 2, size / 2, size * 0.62);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(0,0,0,0.62)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
        tex.refresh();
      }
    }
  },

  /* ----------------------------------------------------------------
     Background: gradient, two drifting colour clouds, a faint grid
     and a vignette. Drawn behind everything.
     ---------------------------------------------------------------- */
  background: function (scene, w, h, opts) {
    opts = opts || {};
    const C = this.C;

    // vertical gradient, painted as a stack of bands
    const bands = 24;
    const g = scene.add.graphics().setDepth(-40);
    for (let i = 0; i < bands; i++) {
      const t = i / (bands - 1);
      g.fillStyle(this.mix(C.deepTop, C.deepBot, t), 1);
      g.fillRect(0, (h / bands) * i - 1, w, h / bands + 2);
    }

    // soft colour clouds
    const clouds = [
      { x: w * 0.18, y: h * 0.22, s: 5.2, tint: C.nebulaA, a: 0.30 },
      { x: w * 0.82, y: h * 0.70, s: 4.4, tint: C.nebulaB, a: 0.22 },
      { x: w * 0.55, y: h * 0.10, s: 3.2, tint: C.nebulaA, a: 0.16 }
    ];
    clouds.forEach((c, i) => {
      const img = scene.add.image(c.x, c.y, 'glow')
        .setScale(c.s).setTint(c.tint).setAlpha(c.a).setDepth(-39);
      if (img.setBlendMode) img.setBlendMode(Phaser.BlendModes.ADD);
      scene.tweens.add({
        targets: img,
        x: c.x + (i % 2 ? -38 : 38),
        y: c.y + (i % 2 ? 24 : -24),
        duration: 9000 + i * 2600,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    });

    // grid
    const grid = scene.add.graphics().setDepth(-38);
    grid.lineStyle(1, C.grid, 0.55);
    for (let x = 0; x <= w; x += 60) grid.lineBetween(x, 0, x, h);
    for (let y = 0; y <= h; y += 60) grid.lineBetween(0, y, w, y);

    // drifting dust, so the background is never completely static
    if (opts.dust !== false) {
      scene.add.particles(0, 0, 'dot', {
        x: { min: 0, max: w },
        y: { min: 0, max: h },
        lifespan: 7000,
        speedY: { min: -9, max: -22 },
        speedX: { min: -5, max: 5 },
        scale: { min: 0.12, max: 0.34 },
        alpha: { start: 0.30, end: 0 },
        frequency: 420,
        quantity: 1,
        tint: 0x8FA2D8
      }).setDepth(-37);
    }

    // vignette on top of the backdrop
    scene.add.image(w / 2, h / 2, 'vignette')
      .setDisplaySize(w * 1.02, h * 1.02)
      .setDepth(-36)
      .setAlpha(0.9);
  },

  /* Blend two packed colours. */
  mix: function (a, b, t) {
    const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
    const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
    return (Math.round(ar + (br - ar) * t) << 16) |
           (Math.round(ag + (bg - ag) * t) << 8) |
            Math.round(ab + (bb - ab) * t);
  },

  /* ----------------------------------------------------------------
     Block decoration. The physics rectangle is created by the game;
     this adds the look on top of it.
     ---------------------------------------------------------------- */
  decorate: function (scene, rect, o, type) {
    const C = this.C;
    const left = o.x - o.w / 2;
    const right = o.x + o.w / 2;
    const top = o.y - o.h / 2;
    const bottom = o.y + o.h / 2;

    if (type === 'wall') {
      rect.setFillStyle(C.wall);
      const g = scene.add.graphics().setDepth(2);
      // lit top edge, so blocks read as solid rather than flat
      g.fillStyle(C.wallTop, 1);
      g.fillRect(left, top, o.w, Math.min(4, o.h));
      g.fillStyle(0x000000, 0.22);
      g.fillRect(left, bottom - 3, o.w, 3);
      return;
    }

    if (type === 'bouncer') {
      rect.setFillStyle(C.bouncer);
      rect.setStrokeStyle(2, C.bouncerEd, 0.9);
      const g = scene.add.graphics().setDepth(2);
      g.lineStyle(2, C.bouncerEd, 0.75);
      // chevrons along the long axis
      const tall = o.h >= o.w;
      const step = 20;
      if (tall) {
        for (let y = top + 12; y < bottom - 6; y += step) {
          g.beginPath();
          g.moveTo(left + 4, y);
          g.lineTo(o.x, y - 7);
          g.lineTo(right - 4, y);
          g.strokePath();
        }
      } else {
        for (let x = left + 12; x < right - 6; x += step) {
          g.beginPath();
          g.moveTo(x, top + 4);
          g.lineTo(x - 7, o.y);
          g.lineTo(x, bottom - 4);
          g.strokePath();
        }
      }
      const glow = scene.add.image(o.x, o.y, 'glow')
        .setDisplaySize(o.w * 2.6, o.h * 1.5)
        .setTint(C.bouncerEd).setAlpha(0.14).setDepth(1);
      if (glow.setBlendMode) glow.setBlendMode(Phaser.BlendModes.ADD);
      return;
    }

    if (type === 'hazard') {
      rect.setFillStyle(C.hazard);
      rect.setStrokeStyle(2, C.hazardEd, 0.85);
      const g = scene.add.graphics().setDepth(2);
      g.fillStyle(C.hazardEd, 1);
      // Spikes as well as colour: red/green alone is unreadable for
      // a lot of players, so the shape has to carry the meaning too.
      const hangs = top <= 2;
      for (let sx = left + 3; sx < right - 14; sx += 17) {
        if (hangs) g.fillTriangle(sx, bottom, sx + 7, bottom + 10, sx + 14, bottom);
        else       g.fillTriangle(sx, top, sx + 7, top - 10, sx + 14, top);
      }
      const glow = scene.add.image(o.x, hangs ? bottom : top, 'glow')
        .setDisplaySize(o.w * 1.6, 54)
        .setTint(C.hazardEd).setAlpha(0.16).setDepth(1);
      if (glow.setBlendMode) glow.setBlendMode(Phaser.BlendModes.ADD);
      return;
    }

    if (type === 'goal') {
      // the physics body stays, the look is drawn on top of it
      rect.setFillStyle(C.goal, 0.16);
      rect.setStrokeStyle(0);

      const glow = scene.add.image(o.x, o.y, 'glow')
        .setDisplaySize(o.w * 3.1, o.h * 3.1)
        .setTint(C.goalEd).setAlpha(0.20).setDepth(1);
      if (glow.setBlendMode) glow.setBlendMode(Phaser.BlendModes.ADD);

      const r = Math.min(12, o.w / 4);
      const ring = scene.add.graphics().setDepth(3);
      ring.lineStyle(3, C.goalEd, 0.95);
      ring.strokeRoundedRect(left, top, o.w, o.h, r);
      ring.lineStyle(2, C.goalEd, 0.35);
      ring.strokeRoundedRect(left + 9, top + 9, o.w - 18, o.h - 18, Math.max(3, r - 5));

      scene.tweens.add({
        targets: glow, alpha: 0.42, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'
      });
      scene.tweens.add({
        targets: ring, alpha: 0.55, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'
      });
      return;
    }
  },

  /* A soft halo that follows the ball. */
  ballGlow: function (scene, ball, size) {
    const img = scene.add.image(ball.x, ball.y, 'glow')
      .setDisplaySize(size * 6, size * 6)
      .setTint(0xBFD4FF).setAlpha(0.33).setDepth(4);
    if (img.setBlendMode) img.setBlendMode(Phaser.BlendModes.ADD);
    return img;
  },

  /* ==================================================================
     DESIGN TOKENS
     Every size, gap and opacity in the interface comes from here.
     Nothing in the UI uses a number that is not in this block.
     ================================================================== */
  T: {
    /* 8-point spacing. Chrome positions snap to these; XS is the only
       half-step, for optical centring inside a bar. */
    SP: { xs: 4, s: 8, m: 16, l: 24, xl: 32, xxl: 48, huge: 64 },

    /* Four type sizes, and only four. The smallest is 15 because at the
       smallest iframe a portal will serve (800x450) the canvas renders
       at 0.755 scale, and 15 x 0.755 = 11.3px -- the floor for legibility. */
    TYPE: { xl: 48, l: 28, m: 20, s: 15 },

    /* Hierarchy is carried by opacity as much as by size.
       full = the thing you act on, low = background information. */
    A: { full: 1, high: 0.74, mid: 0.48, low: 0.26 },

    R: { sm: 4, md: 8, lg: 16, pill: 9999 },

    /* The key light sits above and to the left, so every lit edge in the
       interface is a top edge and every shadow falls down and right. */
    LIGHT: { x: 0.30, y: -0.10, tint: 0x8FA8FF }
  },

  /* ------------------------------------------------------------------
     A pane of glass: soft shadow, translucent body, a sheen across the
     top half and a lit top edge. Used for every surface that floats
     above the playfield.
     ------------------------------------------------------------------ */
  glass: function (scene, x, y, w, h, o) {
    o = o || {};
    const depth = o.depth === undefined ? 10 : o.depth;
    const r = Math.min(o.radius === undefined ? this.T.R.lg : o.radius, h / 2, w / 2);
    const left = x - w / 2, top = y - h / 2;
    const out = [];

    if (o.shadow !== false) {
      const sh = scene.add.image(x, y + this.T.SP.s, 'glow')
        .setDisplaySize(w * 1.04, h * 1.9)
        .setTint(0x000000)
        .setAlpha(o.shadowAlpha === undefined ? 0.34 : o.shadowAlpha)
        .setDepth(depth - 1);
      out.push(sh);
    }

    const g = scene.add.graphics().setDepth(depth);

    g.fillStyle(o.fill === undefined ? 0x0E1526 : o.fill,
                o.alpha === undefined ? 0.58 : o.alpha);
    g.fillRoundedRect(left, top, w, h, r);

    // Sheen: the glass is brighter where the key light strikes it.
    // Stacked bands rather than one block, so it fades out instead of
    // ending on a hard line across the middle of the pane.
    const sheen = o.sheen === undefined ? 0.045 : o.sheen;
    const bands = 8;
    const reach = Math.max(h * 0.62, r);
    for (let i = 1; i <= bands; i++) {
      g.fillStyle(0xFFFFFF, sheen / bands);
      g.fillRoundedRect(left, top, w, Math.max(reach * (i / bands), r),
                        { tl: r, tr: r, bl: 0, br: 0 });
    }

    // the lit top edge, and a darker one underneath it for thickness
    g.fillStyle(0xFFFFFF, 0.17);
    g.fillRect(left + r, top, w - r * 2, 1);
    g.fillStyle(0x000000, 0.22);
    g.fillRect(left + r, top + h - 1, w - r * 2, 1);

    g.lineStyle(1, o.edge === undefined ? 0xFFFFFF : o.edge,
                   o.edgeAlpha === undefined ? 0.08 : o.edgeAlpha);
    g.strokeRoundedRect(left + 0.5, top + 0.5, w - 1, h - 1, r);

    out.push(g);
    return out;
  },

  /* A fully rounded pane, for a single line of text. */
  pill: function (scene, x, y, w, h, o) {
    o = Object.assign({ radius: h / 2 }, o || {});
    return this.glass(scene, x, y, w, h, o);
  },

  /* ------------------------------------------------------------------
     Ambient light. One key light above and left, one cool bounce off
     the floor, both breathing slowly so the scene is never flat.
     ------------------------------------------------------------------ */
  ambient: function (scene, w, h) {
    const L = this.T.LIGHT;

    const key = scene.add.image(w * L.x, h * L.y, 'glow')
      .setDisplaySize(w * 1.3, h * 1.5)
      .setTint(L.tint).setAlpha(0.14).setDepth(-35);
    if (key.setBlendMode) key.setBlendMode(Phaser.BlendModes.ADD);

    const bounce = scene.add.image(w * 0.64, h * 1.04, 'glow')
      .setDisplaySize(w * 1.15, h * 0.7)
      .setTint(this.C.bouncerEd).setAlpha(0.06).setDepth(-35);
    if (bounce.setBlendMode) bounce.setBlendMode(Phaser.BlendModes.ADD);

    scene.tweens.add({
      targets: key, alpha: 0.20, duration: 5200,
      yoyo: true, repeat: -1, ease: 'Sine.easeInOut'
    });
    scene.tweens.add({
      targets: bounce, alpha: 0.10, duration: 6800, delay: 900,
      yoyo: true, repeat: -1, ease: 'Sine.easeInOut'
    });
    return [key, bounce];
  }
};
