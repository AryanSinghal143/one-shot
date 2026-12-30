/* ==================================================================
   PORTAL  --  a thin, safe wrapper around the CrazyGames SDK.

   The game must behave identically in four places:
     1. your own machine / itch.io      -- no SDK at all
     2. CrazyGames Basic Launch         -- SDK present, ads FORBIDDEN
     3. CrazyGames Full Launch          -- SDK present, ads allowed
     4. a player with an adblocker      -- SDK present, ads fail

   So every method here is safe to call at any time. If the SDK is
   missing, disabled, or throws, the game carries on exactly as if it
   had succeeded. Nothing in the game may ever wait forever on an ad.
   ================================================================== */

window.PORTAL = {

  sdk: null,
  active: false,          // a real CrazyGames page, not local or disabled
  adsAllowed: false,      // only true in the Full Launch build
  adInProgress: false,
  platformMuted: false,

  // the game fills these in so it can pause itself while an ad plays
  onAdStart: null,
  onAdEnd: null,
  onMuteChange: null,

  _playing: false,

  /** Resolves once the SDK is ready, or immediately if there is none. */
  init: function () {
    const self = this;
    // The Full Launch build sets this. Basic Launch must never show ads.
    self.adsAllowed = window.PORTAL_ADS === true;

    return new Promise(function (resolve) {
      let settled = false;
      const done = function () {
        if (settled) return;
        settled = true;
        resolve();
      };
      // never let a slow or broken SDK stop the game from starting
      setTimeout(done, 3000);

      try {
        const SDK = window.CrazyGames && window.CrazyGames.SDK;
        if (!SDK || typeof SDK.init !== 'function') { done(); return; }

        Promise.resolve(SDK.init()).then(function () {
          self.sdk = SDK;
          self.active = SDK.environment !== 'disabled';
          self._watchPlatformMute();
          done();
        }).catch(function () { done(); });
      } catch (e) { done(); }
    });
  },

  /** The platform's own sound switch overrides the game's. */
  _watchPlatformMute: function () {
    const self = this;
    try {
      const settings = self.sdk.game && self.sdk.game.settings;
      if (settings && typeof settings.muteAudio === 'boolean') {
        self.platformMuted = settings.muteAudio;
      }
      if (typeof self.sdk.game.addSettingsChangeListener === 'function') {
        self.sdk.game.addSettingsChangeListener(function (s) {
          if (!s || typeof s.muteAudio !== 'boolean') return;
          self.platformMuted = s.muteAudio;
          if (self.onMuteChange) self.onMuteChange(s.muteAudio);
        });
      }
    } catch (e) { /* no settings available; the game's own toggle stands */ }
  },

  _call: function (module, method, arg) {
    try {
      const m = this.sdk && this.sdk[module];
      if (m && typeof m[method] === 'function') m[method](arg);
    } catch (e) { /* an analytics call must never break a game */ }
  },

  // ---- loading and gameplay events (required once the SDK is present) ----

  loadingStart:  function () { this._call('game', 'loadingStart'); },

  /** Loading happens once at startup, not on every level. */
  loadingStop: function () {
    if (this._loaded) return;
    this._loaded = true;
    this._call('game', 'loadingStop');
  },

  /** Only when the player is actually in control. Not menus, not ads. */
  gameplayStart: function () {
    if (this._playing) return;
    this._playing = true;
    this._call('game', 'gameplayStart');
  },

  gameplayStop: function () {
    if (!this._playing) return;
    this._playing = false;
    this._call('game', 'gameplayStop');
  },

  /** Reserved for real achievements. The docs say use it sparingly. */
  happytime: function () { this._call('game', 'happytime'); },

  hasAdblock: function () {
    try {
      if (this.sdk && this.sdk.ad && typeof this.sdk.ad.hasAdblock === 'function') {
        return this.sdk.ad.hasAdblock() === true;
      }
    } catch (e) { /* assume not */ }
    return false;
  },

  canShowAds: function () {
    return !!(this.sdk && this.active && this.adsAllowed && !this.adInProgress);
  },

  /**
   * An ad between levels. `done` always runs exactly once, whatever
   * happens, so the player can never get stuck behind a failed ad.
   */
  midgame: function (done) {
    this._runAd('midgame', function () { done(); }, function () { done(); });
  },

  /**
   * A rewarded ad. `onReward` runs ONLY on a real adFinished.
   * `onFail` runs on any error, and must not give the reward.
   */
  rewarded: function (onReward, onFail) {
    this._runAd('rewarded', onReward, onFail);
  },

  _runAd: function (type, onOk, onFail) {
    const self = this;
    if (!self.canShowAds()) { onFail(); return; }

    let settled = false;
    const finish = function (ok) {
      if (settled) return;
      settled = true;
      self.adInProgress = false;
      if (self.onAdEnd) self.onAdEnd();
      (ok ? onOk : onFail)();
    };

    self.adInProgress = true;
    // If the SDK never calls back, release the player rather than
    // leaving them staring at a frozen screen.
    setTimeout(function () { finish(false); }, 45000);

    try {
      self.sdk.ad.requestAd(type, {
        adStarted:  function () { if (self.onAdStart) self.onAdStart(); },
        adFinished: function () { finish(true); },
        adError:    function () { finish(false); }
      });
    } catch (e) {
      finish(false);
    }
  }
};
