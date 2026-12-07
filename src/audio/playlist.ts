// Background music in the game (user 05.12., 15 more on 07.12.): 30 tracks generated with YuE2 (credits: CC BY-NC 4.0), played in order
// and wrapping around. Names from the user's file names (I:/AI/ComfyUI/output/audio/YuE2/bgm/bgm_NN_<name>_*.mp3).
const SLUGS = [
  'morning-meadow', 'tea-by-the-tower', 'clouds-over-the-quarry', 'sunny-scaffold', 'havana-brickyard',
  'rose-cobblestones', 'lemonade-lanterns', 'pastel-parade', 'mossy-steps', 'seaside-mortar',
  'bakery-on-the-hill', 'rainy-window', 'guajira-garden', 'kite-over-the-keep', 'starlit-courtyard',
  'sunny-side-reggae', 'sweet-soul-stonework', 'disco-in-the-quarry', 'coconut-harbor', 'barn-raising-bluegrass',
  'pastel-synth-skyline', 'market-day-highlife', 'cobblestone-jig', 'jangle-and-mortar', 'rock-and-roll-rooftops',
  'city-pop-sunset', 'ukulele-lagoon', 'swing-on-the-bridge', 'samba-of-the-stones', 'surfside-sandcastles',
];
const SMALL = new Set(['by', 'the', 'over', 'on', 'of', 'in', 'and']);

export const BGM: { file: string; name: string }[] = SLUGS.map((slug, i) => ({
  file: `audio/bgm/${String(i + 1).padStart(2, '0')}-${slug}.mp3`,
  name: slug
    .split('-')
    .map((w, k) => (k > 0 && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1)))
    .join(' '),
}));

export const wrapTrack = (i: number): number => ((i % BGM.length) + BGM.length) % BGM.length;

export const trackLabel = (i: number): string => `${i + 1} / ${BGM.length} – ${BGM[i].name}`;
