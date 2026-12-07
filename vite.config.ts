import { execSync } from 'node:child_process';
import { defineConfig } from 'vitest/config';

// Build version on the start screen: time of the build and the short commit (empty without git).
let commit = '';
try {
  commit = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
} catch {
  commit = '';
}

export default defineConfig({
  base: './',
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
    __BUILD_COMMIT__: JSON.stringify(commit),
  },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
