import { expect, test } from 'vitest';
import { buildLabel } from './buildInfo';

test('the start screen shows the build: commit, date and time in local time', () => {
  const label = buildLabel('2026-12-07T09:05:00.000Z', 'ff1f8fe', 'Europe/Vienna');
  expect(label).toBe('Build ff1f8fe · 07.12.2026, 10:05');
});

test('without a commit (local dev without git) only date and time', () => {
  expect(buildLabel('2026-12-07T09:05:00.000Z', '', 'Europe/Vienna')).toBe('Build 07.12.2026, 10:05');
});
