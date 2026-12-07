// Gameplay numbers, taken over from the Unreal prototype's DA_Tuning (archiv/unreal/projekt/Tools/Scripts/build_tuning.py).
// Only "carry 3" is a user value; everything else there is a TESTWERT, and so it is here.
export const TUNING = {
  carryCapacity: 3, // user value
  hitsPerStone: 8, // TESTWERT (wooden pickaxe)
  swingCooldown: 0.6, // s, TESTWERT
  reach: 2.5, // m, TESTWERT
  pickRadius: 0.45, // m, the view ray may pass this far beside a slot (OMSBuildSite)
  placeTime: 1.0, // s holding the button, TESTWERT
  moveSpeed: 5.0, // m/s, TESTWERT (500 cm/s)
  climbSpeed: 2.0, // m/s on ladders, TESTWERT
  flightTime: 0.6, // s, TESTWERT
  flightArc: 0.8, // m, TESTWERT
  baseGold: 1, // TESTWERT
  courseFactor: 0.25, // TESTWERT
  courseBonusCap: 15, // TESTWERT
  milestoneFirst: 30, // TESTWERT
  milestoneGrowth: 1.15, // TESTWERT
  eyeHeight: 1.54, // m, figure eye height (capsule 0.9 + 0.64)
  playerRadius: 0.35, // m
  carrySlow: 0.2, // walking -20 % at full load, from half the capacity on (Konzept rev 239)
  autosave: 30, // s, TESTWERT (Konzept rev 203: "alle 30 s und beim Schließen des Tabs")
  workshopReach: 3.2, // m from the shed centre where E opens the shop, TESTWERT
  requestTimeout: 2, // s a guest waits for the host's answer to take/put/place/saw, TESTWERT (own choice)
  siteLanternGap: 1.5, // m, site lanterns stand this far off the building's corners, TESTWERT (own choice)
  workshopHalf: 2.9, // m, half extent of the Bauhütte incl. the stones beside it (measured: WORKSHOP_COLLIDERS 2.45 + 0.45)
  // ---- concept "Stein für Stein" (Konzept rev 171) ----
  strikeBase: 8, // strikes per stone/log at the start, each Schlagkraft level one fewer, at least 1 (user 06.12.)
  toolSpeed: 1.5, // each tool tier speeds up mining by this factor, TESTWERT (Konzept rev 171)
  placeMin: 0.2, // s, lower limit of the place time, TESTWERT (Konzept rev 171)
  moveCap: 2, // Lauftempo upgrades at most double the speed (+100 %), TESTWERT (Konzept rev 171)
  toolCost: [40, 200], // Verstärkt / Meisterlich = this times the Baulohn of the building the tool comes with, TESTWERT (Konzept rev 203)
  placeWindow: 6, // per material, this many next free blocks of the active section glow and can be set; TESTWERT (Konzept rev 203)
  lastBuilding: 2, // stage 1 can build up to here; the next building is shown but locked
  // Mining sites (concept "Abbauorte"); they wander to each new building.
  rockStones: 10, // stones per rock before it regrows, TESTWERT (Konzept rev 203)
  rockRegrow: 60, // s, TESTWERT (Konzept rev 171)
  rocksPerSite: 3, // TESTWERT (Konzept rev 203)
  treeLogs: 3, // logs per tree before it regrows, TESTWERT (Konzept rev 203)
  treeRegrow: 90, // s, TESTWERT (Konzept rev 203)
  treesPerSite: 8, // TESTWERT (Konzept rev 203)
  groveGap: 2.6, // m at least between two trees of the wood (user 07.12.: "ein kleiner Wald", not an avenue), TESTWERT
  groveSize: [6.5, 3.5] as const, // m half width and half depth of the wood, TESTWERT
  sitePatch: 2.8, // m radius of the grass painted under each node and the saw horse (user 07.12.), TESTWERT
  pileClearing: 2.4, // m radius of bare paving under each heap: a full plank heap is 4.2 m wide (5 x 0.84), TESTWERT
  brushHp: 3, // axe strikes to clear the brush in front of the wood, TESTWERT (Konzept rev 203)
  pileCapacity: 30, // carry units per heap, TESTWERT (Konzept rev 171)
  siteDistance: 15, // m from the building to its mining sites, TESTWERT (Konzept rev 171)
  sawTime: 1.5, // s for 1 log -> 3 planks at the saw horse (player), TESTWERT (Konzept rev 171)
  sawPlanks: 3, // TESTWERT (Konzept rev 171)
  // Ladders per building in block coordinates (foot x/z, yaw of the outward direction, top in blocks), TESTWERT.
  // Buildings 1 and 2 are reachable from the ground (castleSite.test.ts), so none yet.
  ladders: {} as Record<number, { x: number; z: number; yaw: number; top: number }[]>,
  fenceMargin: 0.6, // m around the footprint of the current building, TESTWERT (own choice)
  fenceStep: 2, // m between the posts, TESTWERT (own choice)
  luckGold: 5, // a gem (Glück) pays this many stones' gold, TESTWERT (Konzept rev 203)
  splinterEvery: 10, // every 10th luck find is a Rollen-Splitter, TESTWERT (Konzept rev 203)
  splintersPerRoll: 5, // splinters for one Meisterrolle, TESTWERT (Konzept rev 203)
} as const;

// Auftragsbuch (concept rev 239 "Auftragsbuch (Meilensteine)"): one-off tasks in tiers. Reward of tier k:
// gold × Baulohn of the current building × k, splinters as in the concept. The balancing knob: raise `gold` if gold is short.
// User 07.12.: rewards are claimed in the book (Bauhütte).
export const ORDERS: { id: string; name: string; tiers: number[]; gold: number; splinterFrom?: number; unit?: string; note?: string }[] = [
  { id: 'place', name: 'Steine setzen', tiers: [100, 1000, 5000, 10000, 19996], gold: 50, splinterFrom: 3 },
  { id: 'mine', name: 'Material abbauen', tiers: [100, 1000, 5000], gold: 40 },
  { id: 'saw', name: 'Bretter sägen', tiers: [50, 500], gold: 30 },
  { id: 'rolls', name: 'Meisterrollen erhalten', tiers: [10, 25, 50, 81], gold: 0, splinterFrom: 1 },
  { id: 'walk', name: 'Laufen', tiers: [1000, 10000, 50000], gold: 30, unit: 'm' },
  { id: 'helpers', name: 'Helfer einstellen', tiers: [5, 10, 15], gold: 60, note: 'kommt mit den Helfern' },
  { id: 'upgrades', name: 'Werte-Upgrades kaufen', tiers: [10, 50, 150], gold: 40 },
  { id: 'finds', name: 'Funde machen', tiers: [5, 25, 100], gold: 0, splinterFrom: 1 },
];

// Reward ladder (concept rev 239 "Belohnungsleiter", values from "Werte für spätere Etappen"; user 07.12.: a row has at
// least 10 stones, chests pop up in the picture, the three bars under the building field).
export const REWARDS = {
  rowMin: 10, // stones per row at least (user 07.12.)
  rowGap: 0.15, // blueprint units: a new layer starts above this gap in bottom height, TESTWERT (own choice, measured jitter of field stones 0.07, log layers 0.26 apart)
  rowBonus: 0.1, // 10 % on the gold of the row
  rowFind: 0.05, // chance of a find per closed row ...
  rowFindPerLuck: 0.01, // ... +1 % per Glück level
  chestMarks: [0.25, 0.5, 0.75],
  chestGoldShare: 0.05, // a chest pays the gold of 5 % of the section's stones
  chestSplinter: 0.25, // chance of a Rollen-Splitter
  chestPity: 5, // after 5 empty chests the next one surely has a splinter
};

// Finish flight (concept rev 239 "Abschlussfahrt"): the camera circles the finished building once in 8 s, fireworks from
// second 2, then the Zunftbrief; any key skips it after 1 s. Seconds.
export const FINISH = {
  duration: 8,
  fireworksFrom: 2,
  skipAfter: 1,
  rocketGap: 0.5, // TESTWERT (own choice): one rocket every half second
};

// The Bauhütte from inside (concept rev 239, user 07.12.: "ab 6 m beginnt er rein zu zoomen, wenn man weggeht zoomt er
// wieder raus, an die Annäherung gekoppelt; auf 2 m wechselt er zur Innenansicht"). m from the open front.
export const WORKSHOP_VIEW = {
  from: 6,
  inside: 2,
  // TESTWERTE (own choice): inside camera in model space (front = +Z), its field of view, the blueprint size on the
  // bench and how fast it turns by itself
  camera: [0, 1.65, 2.3] as const,
  look: [0, 1.15, -0.9] as const,
  fov: 36,
  blueprintSize: 0.75, // m, longest side (turns on a bench 0.8 m deep)
  blueprintSpin: 0.3, // rad/s
};

// Day and night (user 07.12.: "15 min Tag und 5 min Nacht"), minutes. The night block holds dusk and dawn; their 1 min each
// is kept from concept rev 239. Lanterns burn from the middle of dusk to the middle of dawn (4 min).
export const DAY = { light: 15, dusk: 1, night: 3, dawn: 1 };

// The six stats (concept table "Die sechs Werte"): price of level n = baseCost * rate^n. TESTWERT (Konzept rev 171).
export const STAT_DEFS = [
  { id: 'strike', name: 'Schlagkraft', baseCost: 10, rate: 1.15 },
  { id: 'carry', name: 'Tragkraft', baseCost: 25, rate: 1.25 },
  { id: 'move', name: 'Lauftempo', baseCost: 20, rate: 1.18 },
  { id: 'place', name: 'Setztempo', baseCost: 15, rate: 1.15 },
  { id: 'goldYield', name: 'Goldertrag', baseCost: 50, rate: 1.18 },
  { id: 'luck', name: 'Glück', baseCost: 100, rate: 1.25 },
] as const;

// Metres per blueprint block. The concept says 0.6 m with a figure of 2.7 blocks; the user keeps the figure at 1.8 m
// (06.12.), so the ratio stays and the block grows: 1.8 / 2.7 m.
export const BLOCK = 1.8 / 2.7;

// Map layout in metres (the Unreal map: smithy at the origin, quarry 44 m away, workshop beside it).
export const MAP = {
  // Map variant B (user 06.12.): the castle area in the middle, everything else around it. castle = the footprints of
  // all 13 buildings (castle.json: x -39.5..39.4, z -31.7..61.8 m) plus castleMargin, rounded out; castleArea.test.ts
  // checks it against castle.json.
  castleMargin: 6, // m, TESTWERT (room for mining sites at the edge)
  castle: { minX: -46, maxX: 46, minZ: -38, maxZ: 68 },
  start: { x: 0, z: 74 }, // south of the Feldsteinmauer (z 61.7), outside the castle area; TESTWERT
  // Water (user 05.12.: "mehrere kleine Teiche, einen Fluss und die Brücke"), moved out of the castle area. TESTWERT
  ponds: [
    { x: 70, z: -14, rx: 7, rz: 4.5, angle: 0.5 },
    { x: -30, z: -62, rx: 4, rz: 3, angle: 0.3 },
    { x: 64, z: 40, rx: 3.5, rz: 2.5, angle: -0.6 },
    { x: 30, z: -70, rx: 4.5, rz: 3, angle: 1.0 },
    { x: 60, z: 82, rx: 3, rz: 2.2, angle: 0.8 },
  ],
  river: {
    width: 4, // m of water between the sandy rims
    bridge: { x: -68, z: 74 }, // west of the start, where the road from the start leaves into the world; faces the start
    // the course away from the bridge on both sides (m), listed from the bridge outwards
    upstream: [{ x: -66, z: 92 }, { x: -60, z: 100 }],
    downstream: [{ x: -70, z: 50 }, { x: -66, z: 0 }, { x: -64, z: -40 }, { x: -72, z: -100 }],
  },
} as const;
