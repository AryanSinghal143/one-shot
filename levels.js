/* ------------------------------------------------------------------
   HAND-MADE CAMPAIGN  --  this file is DATA, not logic.
   Every x,y is the CENTRE of the shape. Units are pixels.
   The play area is 960 wide x 540 tall. The floor sits at y 520.

   Shape types:
     walls    - solid, mildly bouncy. Your building blocks.
     bouncers - very bouncy. Use for bank shots.
     hazards  - touching one = instant fail. Drawn with spikes.
     goal     - touch it to win. One per level.

   After editing ANY level here, run:  node test-handmade.js
   It brute-forces thousands of shots and tells you whether the level
   can be won and how hard it is. Never ship a level it cannot solve.
   ------------------------------------------------------------------ */

window.LEVELS = [
  // ---------- 1 : aim and power ----------
  {
    name: "Straight Line",
    hint: "Drag anywhere and let go. Longer drag = more power.",
    ball: { x: 120, y: 440 },
    goal: { x: 820, y: 452, w: 68, h: 68 },
    walls: [ { x: 480, y: 520, w: 960, h: 40 } ],
    bouncers: [], hazards: []
  },
  // ---------- 2 : arc over something ----------
  {
    name: "Over The Top",
    hint: "More power, higher angle.",
    ball: { x: 120, y: 440 },
    goal: { x: 850, y: 452, w: 68, h: 68 },
    walls: [
      { x: 480, y: 520, w: 960, h: 40 },
      { x: 470, y: 430, w: 40,  h: 180 }
    ],
    bouncers: [], hazards: []
  },
  // ---------- 3 : thread a gap ----------
  {
    name: "Needle",
    hint: "There is a gap. Find it.",
    ball: { x: 110, y: 440 },
    goal: { x: 860, y: 452, w: 68, h: 68 },
    walls: [
      { x: 480, y: 520, w: 960, h: 40 },
      { x: 500, y: 150, w: 40,  h: 300 },
      { x: 500, y: 505, w: 40,  h: 70  }
    ],
    bouncers: [], hazards: []
  },
  // ---------- 4 : hazards ----------
  {
    name: "Hot Floor",
    hint: "The floor will kill you. Land on the pad.",
    ball: { x: 110, y: 420 },
    goal: { x: 835, y: 440, w: 66, h: 66 },
    walls: [
      { x: 110, y: 500, w: 220, h: 40 },
      { x: 835, y: 500, w: 220, h: 40 }
    ],
    bouncers: [],
    hazards: [ { x: 472, y: 510, w: 500, h: 60 } ]
  },
  // ---------- 5 : land on a small target ----------
  {
    name: "Stepping Stone",
    hint: "One safe landing. Drop onto it.",
    ball: { x: 100, y: 430 },
    goal: { x: 700, y: 404, w: 64, h: 64 },
    walls: [
      { x: 100, y: 500, w: 200, h: 40 },
      { x: 700, y: 450, w: 190, h: 26 }
    ],
    bouncers: [],
    hazards: [ { x: 540, y: 525, w: 740, h: 30 } ]
  },
  // ---------- 6 : keep it flat ----------
  {
    name: "Low Ceiling",
    hint: "No room to arc. Go flat and fast.",
    ball: { x: 110, y: 450 },
    goal: { x: 855, y: 452, w: 66, h: 66 },
    walls: [
      { x: 480, y: 520, w: 960, h: 40 },
      { x: 560, y: 380, w: 700, h: 36 }
    ],
    bouncers: [], hazards: []
  },
  // ---------- 7 : arc over, land clean ----------
  {
    name: "Spike Run",
    hint: "Up and over. Do not clip the spikes.",
    ball: { x: 110, y: 430 },
    goal: { x: 852, y: 440, w: 64, h: 64 },
    walls: [
      { x: 90,  y: 500, w: 180, h: 40 },
      { x: 852, y: 500, w: 216, h: 40 },
      { x: 400, y: 420, w: 30,  h: 160 }
    ],
    bouncers: [],
    hazards: [ { x: 500, y: 515, w: 460, h: 50 } ]
  },
  // ---------- 8 : smaller everything ----------
  {
    name: "Tight Window",
    hint: "Small gap. Smaller goal.",
    ball: { x: 110, y: 450 },
    goal: { x: 860, y: 452, w: 54, h: 54 },
    walls: [
      { x: 480, y: 520, w: 960, h: 40 },
      { x: 540, y: 160, w: 34,  h: 320 },
      { x: 540, y: 496, w: 34,  h: 88  },
      { x: 760, y: 300, w: 28,  h: 180 }
    ],
    bouncers: [], hazards: []
  },
  // ---------- 9 : drop in from above ----------
  {
    name: "The Pocket",
    hint: "The pocket only opens upward.",
    ball: { x: 110, y: 440 },
    goal: { x: 782, y: 462, w: 62, h: 62 },
    walls: [
      { x: 480, y: 520, w: 960, h: 40 },
      { x: 690, y: 465, w: 24,  h: 110 },
      { x: 876, y: 465, w: 24,  h: 110 }
    ],
    bouncers: [], hazards: []
  },
  // ---------- 10 : the bouncer ----------
  {
    name: "Trampoline",
    hint: "The teal block throws you. Use it.",
    ball: { x: 110, y: 440 },
    goal: { x: 620, y: 286, w: 70, h: 70 },
    walls: [
      { x: 150, y: 520, w: 300, h: 40 },
      { x: 620, y: 180, w: 520, h: 36 }
    ],
    bouncers: [ { x: 640, y: 520, w: 420, h: 40 } ],
    hazards: []
  },
  // ---------- 11 : two gaps, one line ----------
  {
    name: "Double Gate",
    hint: "Two gates. One line through both.",
    ball: { x: 100, y: 450 },
    goal: { x: 880, y: 452, w: 62, h: 62 },
    walls: [
      { x: 480, y: 520, w: 960, h: 40 },
      { x: 360, y: 150, w: 32,  h: 300 },
      { x: 360, y: 505, w: 32,  h: 70  },
      { x: 660, y: 170, w: 32,  h: 300 },
      { x: 660, y: 505, w: 32,  h: 70  }
    ],
    bouncers: [], hazards: []
  },
  // ---------- 12 : come in under a lip ----------
  {
    name: "Overhang",
    hint: "The goal hides under the shelf.",
    ball: { x: 110, y: 450 },
    goal: { x: 820, y: 440, w: 62, h: 62 },
    walls: [
      { x: 480, y: 520, w: 960, h: 40 },
      { x: 820, y: 390, w: 280, h: 28 },
      { x: 950, y: 452, w: 24,  h: 96 },
      { x: 700, y: 490, w: 20,  h: 20 }
    ],
    bouncers: [], hazards: []
  },
  // ---------- 13 : threading with a penalty ----------
  {
    name: "Hot Gate",
    hint: "The gate posts bite.",
    ball: { x: 110, y: 450 },
    goal: { x: 862, y: 452, w: 60, h: 60 },
    walls: [ { x: 480, y: 520, w: 960, h: 40 } ],
    bouncers: [],
    hazards: [
      { x: 520, y: 170, w: 34, h: 340 },
      { x: 520, y: 500, w: 34, h: 80  }
    ]
  },
  // ---------- 14 : bounce off the wall ----------
  {
    name: "Bank Shot",
    hint: "The right wall throws you back.",
    ball: { x: 150, y: 450 },
    goal: { x: 560, y: 300, w: 66, h: 66 },
    walls: [
      { x: 480, y: 520, w: 960, h: 40 },
      { x: 560, y: 374, w: 220, h: 24 },
      { x: 560, y: 230, w: 220, h: 24 }
    ],
    bouncers: [ { x: 936, y: 300, w: 28, h: 440 } ],
    hazards: []
  },
  // ---------- 15 : maximum height ----------
  {
    name: "Tall Order",
    hint: "Everything you have, straight up and over.",
    ball: { x: 110, y: 450 },
    goal: { x: 870, y: 452, w: 66, h: 66 },
    walls: [
      { x: 480, y: 520, w: 960, h: 40 },
      { x: 480, y: 370, w: 40,  h: 300 }
    ],
    bouncers: [], hazards: []
  },
  // ---------- 16 : no margin ----------
  {
    name: "Keyhole",
    hint: "One line. No margin.",
    ball: { x: 100, y: 455 },
    goal: { x: 880, y: 452, w: 54, h: 54 },
    walls: [
      { x: 480, y: 520, w: 960, h: 40 },
      { x: 420, y: 148, w: 30,  h: 296 },
      { x: 420, y: 492, w: 30,  h: 96  },
      { x: 700, y: 170, w: 30,  h: 300 },
      { x: 700, y: 500, w: 30,  h: 80  }
    ],
    bouncers: [], hazards: []
  },
  // ---------- 17 : long carry, no landing ----------
  {
    name: "Long Haul",
    hint: "All the way, and nothing to land on.",
    ball: { x: 90, y: 420 },
    goal: { x: 890, y: 420, w: 62, h: 62 },
    walls: [
      { x: 80,  y: 500, w: 160, h: 40 },
      { x: 890, y: 470, w: 140, h: 24 }
    ],
    bouncers: [],
    hazards: [ { x: 520, y: 525, w: 720, h: 30 } ]
  },
  // ---------- 18 : down the shaft ----------
  {
    name: "The Chimney",
    hint: "Straight up the shaft.",
    ball: { x: 110, y: 440 },
    goal: { x: 703, y: 440, w: 66, h: 66 },
    walls: [
      { x: 480, y: 520, w: 960, h: 40 },
      { x: 600, y: 370, w: 28,  h: 260 },
      { x: 806, y: 370, w: 28,  h: 260 }
    ],
    bouncers: [], hazards: []
  },
  // ---------- 19 : spikes above and below ----------
  {
    name: "Crossfire",
    hint: "Spikes above. Spikes below. Thread it.",
    ball: { x: 110, y: 440 },
    goal: { x: 870, y: 440, w: 58, h: 58 },
    walls: [
      { x: 90,  y: 500, w: 180, h: 40 },
      { x: 870, y: 494, w: 180, h: 32 }
    ],
    bouncers: [],
    hazards: [
      { x: 470, y: 525, w: 460, h: 30 },
      { x: 450, y: 160, w: 36,  h: 320 }
    ]
  },
  // ---------- 20 : everything ----------
  {
    name: "Last Word",
    hint: "Everything you have learned, in one shot.",
    ball: { x: 100, y: 430 },
    goal: { x: 858, y: 300, w: 68, h: 68 },
    walls: [
      { x: 90,  y: 500, w: 180, h: 40 },
      { x: 430, y: 340, w: 30,  h: 180 },
      { x: 858, y: 348, w: 240, h: 24 }
    ],
    bouncers: [ { x: 936, y: 180, w: 28, h: 300 } ],
    hazards: [ { x: 560, y: 525, w: 700, h: 30 } ]
  }

];
