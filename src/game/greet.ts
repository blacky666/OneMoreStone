// Title menu: the figure faces the camera and every few seconds waves or hops gently (user 05.12.).
// One cycle: pause, wave, pause, two hops in a row (user 05.12.). All times and sizes are TESTWERT.
export const GREET = {
  pause: 5, // s standing between greetings (user 05.12.: more time between waving and hopping)
  wave: 1.6, // s
  hop: 0.6, // s per hop
  hops: 2,
  hopHeight: 0.22, // m
  waveSwing: 0.35, // rad the raised arm swings to each side
  waves: 3, // swings per wave
};

export interface GreetPose {
  lift: number; // m above the ground
  waveArm: { x: number; z: number } | null; // free left arm rotation while waving (the pick is in the right hand)
}

export function greetPose(time: number): GreetPose {
  const { pause, wave, hop } = GREET;
  const cycle = pause * 2 + wave + hop * GREET.hops;
  const t = ((time % cycle) + cycle) % cycle;
  if (t >= pause && t < pause + wave) {
    const k = (t - pause) / wave;
    const raise = Math.min(1, k * 5, (1 - k) * 5); // arm up quickly, down quickly at the end
    return { lift: 0, waveArm: { x: -2.7 * raise, z: Math.sin(k * Math.PI * 2 * GREET.waves) * GREET.waveSwing * raise } };
  }
  const hopStart = pause * 2 + wave;
  if (t >= hopStart) return { lift: Math.abs(Math.sin(((t - hopStart) / hop) * Math.PI)) * GREET.hopHeight, waveArm: null };
  return { lift: 0, waveArm: null };
}
