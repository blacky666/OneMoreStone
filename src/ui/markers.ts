// Subtle way markers (user 05.12.): when the quarry, the building site or the Bauhütte is off screen, a small icon
// sits at the screen edge with an arrow pointing towards it.
import type * as THREE from 'three/webgpu';

export interface Margins {
  top: number; // below the HUD chips
  side: number;
  bottom: number;
}

// Screen position (px) of a target -> where its marker sits on the edge, or null when the target is on screen.
// behind: the target is behind the camera; the projection is mirrored then, and the marker always shows.
export function edgeMarker(sx: number, sy: number, behind: boolean, w: number, h: number, m: Margins): { x: number; y: number; angle: number } | null {
  const cx = w / 2, cy = h / 2;
  let dx = sx - cx, dy = sy - cy;
  if (behind) {
    dx = -dx;
    dy = -dy;
    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) dy = 1;
  } else if (sx >= m.side && sx <= w - m.side && sy >= m.top && sy <= h - m.bottom) return null;
  // scale the direction from the centre until it touches the inner rectangle
  const kx = dx > 0 ? (w - m.side - cx) / dx : dx < 0 ? (m.side - cx) / dx : Infinity;
  const ky = dy > 0 ? (h - m.bottom - cy) / dy : dy < 0 ? (m.top - cy) / dy : Infinity;
  const k = Math.min(kx, ky);
  return { x: cx + dx * k, y: cy + dy * k, angle: Math.atan2(dy, dx) };
}

export interface MarkerTarget {
  pos: THREE.Vector3;
  icon: string; // inline SVG
  title: string;
}

const MARGINS: Margins = { top: 120, side: 50, bottom: 105 }; // px, clear of the HUD chips and the mute button

export class Markers {
  private els: HTMLElement[];

  constructor(private targets: MarkerTarget[], parent: HTMLElement) {
    this.els = targets.map((t) => {
      const el = document.createElement('div');
      el.className = 'marker';
      el.title = t.title;
      el.innerHTML = `<div class="arrow"></div>${t.icon}`;
      parent.appendChild(el);
      return el;
    });
  }

  update(camera: THREE.Camera, visible: boolean): void {
    const w = innerWidth, h = innerHeight;
    this.targets.forEach((t, i) => {
      const el = this.els[i];
      const p = visible ? t.pos.clone().project(camera) : null;
      const m = p && edgeMarker((p.x * 0.5 + 0.5) * w, (-p.y * 0.5 + 0.5) * h, p.z > 1, w, h, MARGINS);
      if (!m) {
        el.style.display = 'none';
        return;
      }
      el.style.display = '';
      el.style.transform = `translate(${m.x}px, ${m.y}px)`;
      (el.firstElementChild as HTMLElement).style.transform = `rotate(${m.angle}rad) translateX(27px)`;
    });
  }
}

// Icons, white on the marker disc.
export const ICONS = {
  // small mountain
  quarry: '<svg viewBox="0 0 24 24"><path d="M1 21 9 4.5l4.2 8 3.2-4.8L23 21H1z"/><path d="m9 4.5 2.2 4.2-2.2-1-1.9 1.4L9 4.5z" fill="rgba(70,40,140,.5)"/></svg>',
  // house
  site: '<svg viewBox="0 0 24 24"><path d="M12 3 2 11.5h3V21h5.5v-6h3v6H19v-9.5h3L12 3z"/></svg>',
  // dollar sign (the shop)
  workshop: '<svg viewBox="0 0 24 24"><text x="12" y="19" text-anchor="middle" font-family="Nunito, sans-serif" font-weight="900" font-size="20">$</text></svg>',
};
