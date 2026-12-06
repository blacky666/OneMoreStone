// Writes public/castle.json from the concept's blueprint generator (npm run blueprints).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

export function generate() {
  const src = readFileSync(join(here, 'generator.js'), 'utf8');
  return new Function(src + ';return generateBlueprints();')();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  writeFileSync(join(here, '..', '..', 'public', 'castle.json'), JSON.stringify(generate()));
  console.log('public/castle.json written');
}
