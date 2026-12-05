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
  // pickaxe
  quarry: '<svg viewBox="0 0 24 24"><path d="M14.8 3.2c3-.9 5.9.1 6.9 1.1-2.1-.4-4.4 0-6 .9l-1-1zM13.4 4.6l2 2-9.8 9.8L4.2 15l9.2-10.4zM4.6 16.8l2.6 2.6-2.3 2.3a1.8 1.8 0 0 1-2.6-2.6l2.3-2.3z"/></svg>',
  // house
  site: '<svg viewBox="0 0 24 24"><path d="M12 3 2 11.5h3V21h5.5v-6h3v6H19v-9.5h3L12 3z"/></svg>',
  // hammer
  workshop: '<svg viewBox="0 0 24 24"><path d="M3 7.5 9 2l3 3-1.5 1.5L13 9l-2 2-2.5-2.5L7 10 3 7.5zM11.2 12.2l2-2 8.3 8.3a1.4 1.4 0 0 1-2 2l-8.3-8.3z"/></svg>',
};
