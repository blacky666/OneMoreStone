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
  autosave: 60, // s, TESTWERT
  workshopReach: 3.2, // m from the shed centre where E opens the shop, TESTWERT
} as const;

// Map layout in metres (the Unreal map: smithy at the origin, quarry 44 m away, workshop beside it).
export const MAP = {
  site: { x: 0, z: 0 },
  quarry: { x: 40, z: 18 },
  start: { x: -9, z: 0 },
  workshop: { x: -18, z: -16 }, // Unreal L_Valley WORKSHOP (-1800, 1600) cm; web z = -Unreal y
  pond: { x: -8, z: -26, rx: 8, rz: 5.5, angle: 0.5 }, // user 05.12. "Wasser"; spot and size TESTWERT

} as const;
