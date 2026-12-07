import { describe, expect, it } from 'vitest';
import { edgeMarker, spreadMarkers } from './markers';

const W = 1600, H = 900, M = { top: 110, side: 60, bottom: 70 };

describe('edgeMarker', () => {
  it('shows nothing for a target on screen', () => {
    expect(edgeMarker(800, 450, false, W, H, M)).toBeNull();
    expect(edgeMarker(300, 600, false, W, H, M)).toBeNull();
  });

  it('pins a target far to the right onto the right edge, pointing right', () => {
    const m = edgeMarker(5000, 450, false, W, H, M)!;
    expect(m.x).toBeCloseTo(W - M.side);
    expect(m.y).toBeCloseTo(450);
    expect(m.angle).toBeCloseTo(0);
  });

  it('pins a target above onto the top edge below the HUD, pointing up', () => {
    const m = edgeMarker(800, -3000, false, W, H, M)!;
    expect(m.y).toBeCloseTo(M.top);
    expect(m.x).toBeCloseTo(800);
    expect(m.angle).toBeCloseTo(-Math.PI / 2);
  });

  it('keeps the direction from the centre on diagonal targets', () => {
    const m = edgeMarker(800 + 2000, 450 + 2000, false, W, H, M)!;
    expect(m.y).toBeCloseTo(H - M.bottom);
    expect(m.x - 800).toBeCloseTo(m.y - 450);
  });

  it('flips a target behind the camera so it points the other way', () => {
    // behind the camera the projection mirrors: a projected point left of centre is really to the right
    const m = edgeMarker(700, 450, true, W, H, M)!;
    expect(m.x).toBeCloseTo(W - M.side);
  });
});

describe('spreadMarkers', () => {
  it('pushes overlapping markers apart along their edge, never into each other', () => {
    const top = spreadMarkers([{ x: 600, y: 110 }, { x: 630, y: 110 }, { x: 615, y: 110 }], 42, W, H, M);
    for (const p of top) expect(p.y).toBe(110);
    for (let i = 0; i < top.length; i++) for (let j = i + 1; j < top.length; j++) expect(Math.abs(top[i].x - top[j].x)).toBeGreaterThanOrEqual(42);
    const side = spreadMarkers([{ x: W - 60, y: 400 }, { x: W - 60, y: 410 }], 42, W, H, M);
    expect(side[0]).toEqual({ x: W - 60, y: 400 });
    expect(side[1].x).toBe(W - 60);
    expect(Math.abs(side[1].y - side[0].y)).toBeGreaterThanOrEqual(42);
  });

  it('leaves markers that do not touch where they are', () => {
    const ps = [{ x: 300, y: 110 }, { x: 900, y: 110 }];
    expect(spreadMarkers(ps, 42, W, H, M)).toEqual(ps);
  });
});
