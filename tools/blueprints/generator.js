// Copied unchanged from the artifact "Stein für Stein – Baupläne" (claude.ai, slug d6243c1c-1b67-41f8-a6c9-7f29d3d67a74,
// version 1796560722-d041): the <script> body up to generateBlueprints()'s end. Do not edit; re-copy on a new version.
// ---- Baukasten (style.js) ----
// Stein für Stein – Bauteile im Stil der Vorlage (handgemachter Low-Poly-Look)
// Jedes Bauteil: { m, p:[x,y,z], s:[sx,sy,sz], r:[rx,ry,rz] (Euler, Reihenfolge YXZ), sec }
// Einheit: 1 = 0,6 m. Figur = 2,7 hoch.

const PALETTE = {
  stein:   ['#9d9c97', '#a9a8a2', '#8f8e8a', '#b3b1aa', '#969590'],
  stein_d: ['#7f7e7a', '#8a8984', '#75746f'],
  holz:    ['#a8693a', '#b47544', '#9b5f33', '#b9804d'],
  balken:  ['#8f5630', '#9a5f36', '#83502c'],
  brett:   ['#b8743e', '#c3814a', '#a9693a', '#c98a52'],
  ziegel:  ['#9b4f32', '#a95a3a', '#8e472d', '#b0623f'],
  eisen:   ['#4b4f56', '#5a5f66'],
  eiche:   ['#8a5a32', '#94623a', '#7f5330', '#9a6a40'],
  feuer:   ['#ffb02e', '#ff7a1a', '#ffd25a'],
  lehm:    ['#a9774e', '#b5835a', '#9c6c45'],
  quader:  ['#c7c0b0', '#d0c9ba', '#bdb6a6', '#cbc4b4'],
  grossquader: ['#d6cfbf', '#cdc6b5', '#ddd6c6', '#c9c2b1'],
  zierstein: ['#e8e1d0', '#efe8d8', '#e2dac8'],
  schiefer: ['#4f5a68', '#56626f', '#47515e', '#5d6875'],
  gold:    ['#e3b544', '#d9a838', '#edc35a'],
  banner:  ['#c0302e', '#b52a28'],
  glas:    ['#3f7fd0', '#d94a3a', '#e8b93a', '#3fae6a'],
  haut:    ['#f0c69c'], rot: ['#d63a2f'], braun: ['#5a3426'], gelb: ['#f2c230'], grau: ['#9aa0a6'],
  gras:    ['#7cc04e', '#8fd05a', '#6fb544'], blatt: ['#3f9a4a', '#4aa856', '#3a8f45'], erde: ['#d4ad74'],
};

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function makeKit(seed) {
  const R = rng(seed);
  const rand = (a, b) => a + (b - a) * R();
  const pick = (arr) => arr[Math.floor(R() * arr.length)];
  const out = [];
  let sec = 0;
  const put = (m, p, s, r = [0, 0, 0], extra = {}) => { out.push({ m, p, s, r, c: extra.c || pick(PALETTE[m] || ['#ff00ff']), sec, ...extra }); };
  const K = {
    out, R, rand, pick, put,
    section(i) { sec = i; },
    // Mauer aus unregelmäßigen Steinen im Läuferverband, von A nach B
    wall(o) {
      const { x0, z0, x1, z1, y0 = 0, courses, h = 0.7, depth = 0.9, minL = 0.75, maxL = 1.45, m = 'stein', openings = [], ext = () => [0, 0], inset = 0 } = o;
      const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
      const yaw = Math.atan2(-dz, dx);
      for (let c = 0; c < courses; c++) {
        const [ea, eb] = ext(c);
        const y = y0 + c * h, a0 = -ea, b0 = L + eb;
        // Öffnungen in dieser Lage ausschneiden
        let iv = [[a0, b0]];
        for (const op of openings) if (y + h > op.y0 + 0.01 && y < op.y1 - 0.01) {
          iv = iv.flatMap(([a, b]) => (op.u1 <= a || op.u0 >= b) ? [[a, b]] : [[a, Math.min(b, op.u0)], [Math.max(a, op.u1), b]].filter(([p, q]) => q - p > 0.25));
        }
        for (const [a, b] of iv) {
          let u = a + (c % 2 ? rand(-0.35, 0) : 0);
          u = a; let first = true;
          while (u < b - 0.05) {
            let l = first && c % 2 ? rand(minL * 0.5, maxL * 0.7) : rand(minL, maxL); first = false;
            if (b - u < l + minL * 0.55) l = b - u;
            const cu = u + l / 2, off = rand(-0.05, 0.05) + inset;
            const hh = h * rand(0.9, 0.97), dd = depth * rand(0.92, 1.0);
            put(m, [x0 + ux * cu + nx * off, y + h / 2 + rand(-0.02, 0.02), z0 + uz * cu + nz * off], [l - rand(0.05, 0.1), hh, dd], [rand(-0.02, 0.02), yaw + rand(-0.03, 0.03), rand(-0.025, 0.025)]);
            u += l;
          }
        }
      }
    },
    // Rechteckiges Gebäude aus vier verzahnten Mauern; Ecken (x0,z0)-(x1,z1) sind die Mauermitten
    rectWalls(o) {
      const { x0, z0, x1, z1, depth = 0.9, skip = [], open = {} } = o;
      const d2 = depth / 2;
      const sides = {
        S: { x0, z0: z1, x1, z1, alongX: true }, E: { x0: x1, z0: z1, x1, z1: z0, alongX: false },
        N: { x0: x1, z0, x1: x0, z1: z0, alongX: true }, W: { x0, z0, x1: x0, z1, alongX: false },
      };
      for (const [k, sd] of Object.entries(sides)) {
        if (skip.includes(k)) continue;
        const order = ['S', 'E', 'N', 'W'], i = order.indexOf(k), prev = order[(i + 3) % 4], next = order[(i + 1) % 4];
        K.wall({ ...o, ...sd, openings: open[k] || [], ext: (c) => { const e = ((c % 2 === 0) === sd.alongX) ? d2 : -d2; return [skip.includes(prev) ? d2 : e, skip.includes(next) ? d2 : e]; } });
      }
    },
    // Satteldach aus überlappenden Brettern. Firstrichtung 'x' oder 'z'.
    roof(o) {
      const { cx, cz, w, l, eaveY, pitch = 0.62, over = 0.7, overL = 0.7, axis = 'z', m = 'brett', gable = true, gm = 'holz', bw0 = 0.75, bw1 = 1.25, rowL = 0.82 } = o;
      const half = w / 2 + over, S = half / Math.cos(pitch), rows = Math.ceil(S / rowL), ridgeY = eaveY + (w / 2) * Math.tan(pitch);
      const Lr = l + 2 * overL;
      for (const side of [-1, 1]) for (let k = 0; k < rows; k++) {
        const t = (k + 0.5) * (S / rows), hd = half - t * Math.cos(pitch), y = eaveY - over * Math.tan(pitch) + t * Math.sin(pitch) + 0.12 + k * 0.015;
        let v = -Lr / 2 + (k % 2 ? rand(0, 0.5) : 0);
        while (v < Lr / 2 - 0.1) {
          let bw = rand(bw0, bw1); if (Lr / 2 - v < bw + 0.4) bw = Lr / 2 - v;
          const cv = v + bw / 2, len = S / rows * 1.32;
          const ang = side * pitch + rand(-0.03, 0.03);
          if (axis === 'z') put(m, [cx + side * hd, y, cz + cv], [len, 0.17, bw - 0.06], [0, 0, ang * -1 * -1 * (side > 0 ? -1 : -1) * side * side], {});
          else put(m, [cx + cv, y, cz + side * hd], [bw - 0.06, 0.17, len], [ang, 0, 0]);
          // Drehung korrigieren (Bretter folgen der Dachneigung)
          const last = out[out.length - 1];
          if (axis === 'z') last.r = [0, rand(-0.02, 0.02), -side * pitch + rand(-0.03, 0.03)];
          else last.r = [side * pitch + rand(-0.03, 0.03), rand(-0.02, 0.02), 0];
          v += bw;
        }
      }
      // Firstbalken und Windbretter
      if (axis === 'z') put('balken', [cx, ridgeY + 0.32, cz], [0.42, 0.36, Lr + 0.2]);
      else put('balken', [cx, ridgeY + 0.32, cz], [Lr + 0.2, 0.36, 0.42]);
      for (const end of [-1, 1]) for (const side of [-1, 1]) {
        const mid = half / 2, y = eaveY - over * Math.tan(pitch) + (half / 2) * Math.tan(pitch) + 0.22;
        if (axis === 'z') put('balken', [cx + side * (half - mid), y, cz + end * (Lr / 2 + 0.05)], [S + 0.3, 0.32, 0.26], [0, 0, -side * pitch]);
        else put('balken', [cx + end * (Lr / 2 + 0.05), y, cz + side * (half - mid)], [0.26, 0.32, S + 0.3], [side * pitch, 0, 0]);
      }
      // Giebeldreiecke aus senkrechten Brettern
      if (gable) for (const end of [-1, 1]) {
        let x = -w / 2;
        while (x < w / 2 - 0.05) {
          const bw = Math.min(rand(0.5, 0.7), w / 2 - x); const xc = x + bw / 2;
          const hgt = Math.max(0.1, (w / 2 - Math.abs(xc)) * Math.tan(pitch) - 0.1);
          if (axis === 'z') put(gm, [cx + xc, eaveY + hgt / 2, cz + end * (l / 2)], [bw - 0.05, hgt, 0.22]);
          else put(gm, [cx + end * (l / 2), eaveY + hgt / 2, cz + xc], [0.22, hgt, bw - 0.05]);
          x += bw;
        }
      }
      return ridgeY;
    },
    beam(a, b, t = 0.38, m = 'balken') { // Balken zwischen zwei Punkten
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
      const yaw = Math.atan2(-dz, dx), hz = Math.hypot(dx, dz), pitch = Math.atan2(dy, hz);
      put(m, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [L, t, t], [0, yaw, pitch]);
    },
    post(x, z, y0, y1, t = 0.38, m = 'balken') { put(m, [x, (y0 + y1) / 2, z], [t, y1 - y0, t]); },
    ladder(x, z, y0, y1, yaw = 0, w = 0.8) { // Leiter mit Holmen und Sprossen
      const c = Math.cos(yaw), s = Math.sin(yaw), lean = 0.18;
      for (const side of [-1, 1]) put('holz', [x + c * side * w / 2, (y0 + y1) / 2, z - s * side * w / 2], [0.16, y1 - y0, 0.16], [lean, yaw, 0]);
      for (let y = y0 + 0.45; y < y1 - 0.2; y += 0.55) {
        const dz = (y - (y0 + y1) / 2) * Math.tan(lean);
        put('holz', [x + s * dz, y, z + c * dz], [w, 0.1, 0.12], [0, yaw, 0]);
      }
    },
    railing(pts, y, hgt = 0.9) { // Geländer: Pfosten + Handlauf
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.2));
        for (let k = 0; k <= n; k++) { if (k === n && i < pts.length - 2) continue; const t = k / n; K.post(ax + (bx - ax) * t, az + (bz - az) * t, y, y + hgt + 0.15, 0.2, 'holz'); }
        K.beam([ax, y + hgt, az], [bx, y + hgt, bz], 0.18, 'holz');
      }
    },
    planks(x0, z0, x1, z1, y, alongX = true, m = 'brett') { // Bretterboden
      if (alongX) { let z = z0; while (z < z1 - 0.05) { const bw = Math.min(rand(0.45, 0.6), z1 - z); put(m, [(x0 + x1) / 2 + rand(-0.05, 0.05), y, z + bw / 2], [x1 - x0, 0.16, bw - 0.05], [0, rand(-0.01, 0.01), 0]); z += bw; } }
      else { let x = x0; while (x < x1 - 0.05) { const bw = Math.min(rand(0.45, 0.6), x1 - x); put(m, [x + bw / 2, y, (z0 + z1) / 2 + rand(-0.05, 0.05)], [bw - 0.05, 0.16, z1 - z0], [0, rand(-0.01, 0.01), 0]); x += bw; } }
    },
    stack(cx, cz, y0, courses, w = 1.6, m = 'stein', h = 0.62) { // Kamin / Pfeiler aus groben Steinen
      for (let c = 0; c < courses; c++) {
        const y = y0 + c * h + h / 2, rot = c % 2;
        const a = rand(0.42, 0.58) * w;
        if (rot) { put(m, [cx - w / 2 + a / 2, y, cz], [a - 0.06, h * 0.94, w * 0.97], [0, rand(-.03, .03), 0]); put(m, [cx + a / 2, y, cz], [w - a - 0.06, h * 0.94, w * 0.97], [0, rand(-.03, .03), 0]); }
        else { put(m, [cx, y, cz - w / 2 + a / 2], [w * 0.97, h * 0.94, a - 0.06], [0, rand(-.03, .03), 0]); put(m, [cx, y, cz + a / 2], [w * 0.97, h * 0.94, w - a - 0.06], [0, rand(-.03, .03), 0]); }
      }
    },
    rock(x, z, size) { put('stein', [x, size * 0.32, z], [size * rand(1, 1.4), size * rand(0.6, 0.85), size * rand(0.9, 1.2)], [rand(-.2, .2), rand(0, 3), rand(-.15, .15)], { c: pick(PALETTE.stein), bevel: 0.22, sec: -1 }); },
    // Runde Mauer (Turm, Brunnen, Ofen). openings: [{a0, a1, y0, y1}] in Radiant
    roundWall(o) {
      const { cx, cz, r, y0 = 0, courses, h = 0.7, depth = 0.9, minL = 0.8, maxL = 1.3, m = 'stein', openings = [], taper = 0 } = o;
      for (let c = 0; c < courses; c++) {
        const rr = r - taper * c, y = y0 + c * h, circ = 2 * Math.PI * rr;
        let u = (c % 2) * rand(0.3, 0.6);
        const n = Math.max(6, Math.round(circ / ((minL + maxL) / 2)));
        let a = (c % 2) * Math.PI / n;
        const step = 2 * Math.PI / n;
        for (let i = 0; i < n; i++, a += step) {
          const am = a + step / 2;
          if (openings.some(op => y + h > op.y0 && y < op.y1 && ((am - op.a0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) < ((op.a1 - op.a0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI))) continue;
          const len = 2 * rr * Math.sin(step / 2) + 0.12;
          const px = cx + Math.cos(am) * rr, pz = cz + Math.sin(am) * rr, yaw = Math.atan2(-Math.cos(am), -Math.sin(am));
          put(m, [px + rand(-.04, .04), y + h / 2, pz + rand(-.04, .04)], [len - rand(0.05, 0.1), h * rand(0.9, 0.97), depth * rand(0.92, 1)], [rand(-.02, .02), yaw + rand(-.03, .03), rand(-.02, .02)]);
        }
      }
    },
    // Kegeldach aus Schindeln
    coneRoof(o) {
      const { cx, cz, r, y0, height, m = 'schiefer', over = 0.5 } = o;
      const R0 = r + over, slope = Math.hypot(R0, height), pitch = Math.atan2(height, R0), rows = Math.max(2, Math.ceil(slope / 0.75));
      for (let k = 0; k < rows; k++) {
        const t = (k + 0.5) / rows, rr = R0 * (1 - t), y = y0 + height * t + 0.1 + k * 0.01;
        const n = Math.max(4, Math.round(2 * Math.PI * rr / 0.8)), step = 2 * Math.PI / n, off = (k % 2) * step / 2;
        for (let i = 0; i < n; i++) {
          const a = i * step + off, yaw = Math.atan2(-Math.cos(a), -Math.sin(a));
          put(m, [cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr], [2 * rr * Math.sin(step / 2) + 0.2, 0.15, slope / rows * 1.35], [-pitch, yaw, 0]);
        }
      }
      put(m === 'gold' ? 'gold' : 'balken', [cx, y0 + height + 0.3, cz], [0.3, 0.8, 0.3]);
    },
    // Zinnen entlang einer Linie
    crenels(ax, az, bx, bz, y, o = {}) {
      const { w = 1.2, gap = 1.0, h = 1.2, depth = 1.0, m = 'stein' } = o;
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.floor((L + gap) / (w + gap))), yaw = Math.atan2(-(bz - az), bx - ax);
      const used = n * w + (n - 1) * gap, start = (L - used) / 2;
      for (let i = 0; i < n; i++) { const u = (start + i * (w + gap) + w / 2) / L; put(m, [ax + (bx - ax) * u, y + h / 2, az + (bz - az) * u], [w * rand(0.95, 1.02), h * rand(0.95, 1.02), depth], [rand(-.02, .02), yaw + rand(-.04, .04), rand(-.02, .02)]); }
    },
    roundCrenels(cx, cz, r, y, n, o = {}) {
      const { h = 1.1, depth = 1.0, m = 'stein' } = o;
      for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, yaw = Math.atan2(-Math.cos(a), -Math.sin(a)); put(m, [cx + Math.cos(a) * r, y + h / 2, cz + Math.sin(a) * r], [2 * Math.PI * r / n * 0.55, h, depth], [0, yaw, 0]); }
    },
    // Blockhauswand aus liegenden Stämmen
    logWall(ax, az, bx, bz, y0, courses, d = 0.42, gaps = []) {
      const L = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(-(bz - az), bx - ax);
      for (let c = 0; c < courses; c++) {
        const y = y0 + c * d + d / 2;
        let iv = [[-0.35, L + 0.35]];
        for (const g of gaps) if (y > g.y0 && y < g.y1) iv = iv.flatMap(([a, b]) => (g.u1 <= a || g.u0 >= b) ? [[a, b]] : [[a, g.u0], [g.u1, b]].filter(([p, q]) => q - p > 0.3));
        for (const [a, b] of iv) { const u = (a + b) / 2 / L; put('holz', [ax + (bx - ax) * u, y, az + (bz - az) * u], [b - a, d * 0.92, d * 0.95], [rand(-.02, .02), yaw + rand(-.015, .015), rand(-.01, .01)], { bevel: 0.14 }); }
      }
    },
  };
  return K;
}

// Blockige Figur wie im Bild
function figure(K, x, z, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const P = (lx, y, lz) => [x + c * lx + s * lz, y, z - s * lx + c * lz];
  const part = (m, lp, sz, r = 0) => K.put(m, P(...lp), sz, [r, yaw, 0], { sec: -1, bevel: 0.04 });
  part('braun', [-0.2, 0.42, 0], [0.34, 0.84, 0.36]); part('braun', [0.2, 0.42, 0], [0.34, 0.84, 0.36]);
  part('rot', [0, 1.3, 0], [0.86, 1.0, 0.52]); part('braun', [0, 1.02, 0], [0.88, 0.13, 0.54]); part('gelb', [0, 1.02, 0.28], [0.16, 0.11, 0.04]);
  part('braun', [-0.18, 1.45, 0.27], [0.1, 0.9, 0.03], 0);
  part('haut', [0, 2.13, 0], [0.74, 0.7, 0.66]); part('rot', [0, 2.58, 0], [0.8, 0.24, 0.72]); part('rot', [0, 2.49, 0.45], [0.8, 0.07, 0.34]);
  part('braun', [-0.13, 2.18, 0.335], [0.07, 0.12, 0.02]); part('braun', [0.13, 2.18, 0.335], [0.07, 0.12, 0.02]); part('braun', [0, 1.98, 0.335], [0.22, 0.06, 0.02]);
  part('rot', [-0.56, 1.34, 0], [0.26, 0.86, 0.28]); part('rot', [0.56, 1.34, 0.12], [0.26, 0.86, 0.28], -0.5); part('haut', [0.56, 0.92, 0.42], [0.24, 0.24, 0.24]);
  K.put('holz', P(0.62, 1.3, 0.55), [0.1, 1.1, 0.1], [0.2, yaw, -0.15], { sec: -1, bevel: 0.03 });
  K.put('grau', P(0.66, 1.86, 0.62), [0.85, 0.16, 0.18], [0.2, yaw, -0.15], { sec: -1, bevel: 0.04 });
}

// ---------------- Schmiede (nach der Vorlage) ----------------
function schmiede(K, ox = 0, oz = 0) {
  const x0 = ox - 3, x1 = ox + 3, z0 = oz - 3.2, z1 = oz + 2.6, H = 0.7, C = 6;
  K.section(0); // Fundament
  K.wall({ x0: x0 - 0.3, z0: z1 + 0.5, x1: x1 + 0.3, z1: z1 + 0.5, courses: 1, h: 0.35, depth: 1.2, y0: -0.35, m: 'stein_d' });
  K.planks(x0 + 0.5, z0 + 0.5, x1 - 0.5, z1 + 0.9, 0.08, false, 'brett');
  K.section(1); // Esse
  // Ziegel-Rückwand innen und Esse mit Feuer
  K.wall({ x0: x0 + 0.6, z0: z0 + 0.65, x1: x1 - 0.6, z1: z0 + 0.65, courses: 9, h: 0.42, depth: 0.32, minL: 0.5, maxL: 0.8, m: 'ziegel' });
  K.wall({ x0: x0 + 0.65, z0: z0 + 0.7, x1: x0 + 0.65, z1: z1 - 0.5, courses: 9, h: 0.42, depth: 0.3, minL: 0.5, maxL: 0.8, m: 'ziegel' });
  K.wall({ x0: x1 - 0.65, z0: z1 - 0.5, x1: x1 - 0.65, z1: z0 + 0.7, courses: 9, h: 0.42, depth: 0.3, minL: 0.5, maxL: 0.8, m: 'ziegel' });
  K.planks(ox - 1.4, oz - 1.4, ox + 1.4, oz - 0.2, 1.05, true, 'holz');
  for (const [px, pz] of [[-1.25, -1.3], [1.25, -1.3], [-1.25, -0.3], [1.25, -0.3]]) K.post(ox + px, oz + pz, 0.1, 1.0, 0.22, 'holz');
  for (const [dx, dz, s, c] of [[0, -0.8, 1.0, '#ff7a1a'], [-0.22, -0.72, 0.7, '#ff9a22'], [0.24, -0.74, 0.75, '#ff8a1e'], [0.02, -0.7, 0.62, '#ffd04a'], [0.0, -0.66, 0.4, '#fff0a0']])
    K.put('feuer', [ox + dx, 1.2 + s * 0.42, oz + dz], [0.36 * s, 0.36 * s, 0.36 * s], [0.62, 0.79, 0], { glow: 1, sec: 1, c, bevel: 0.02 });
  for (const [dx, sc] of [[-0.15, 1], [0.15, 0.9]]) K.put('feuer', [ox + dx, 1.62 + sc * 0.3, oz - 0.74], [0.12, 0.5 * sc, 0.12], [0, 0.8, 0.2 * Math.sign(dx)], { glow: 1, sec: 1, c: '#ffb02e', bevel: 0.02 });
  K.put('balken', [ox - 0.6, 1.25, oz - 0.75], [0.7, 0.18, 0.18], [0, 0.4, 0]); K.put('balken', [ox + 0.6, 1.25, oz - 0.85], [0.7, 0.18, 0.18], [0, -0.5, 0]);
  K.put('stein', [ox + 0.9, 1.25, oz - 0.5], [0.5, 0.28, 0.4], [0, 0.2, 0]);
  K.stack(x0 + 0.9, z0 + 0.4, 0, 15, 1.7, 'stein');           // Steinkamin
  K.stack(x0 + 0.9, z0 + 0.4, 15 * 0.62, 1, 2.0, 'stein', 0.5);
  K.section(2); // Werkstatt mit Eisentor
  const win = { u0: 2.2, u1: 3.4, y0: 1.4, y1: 2.8 };
  K.rectWalls({ x0, z0, x1, z1, courses: C, h: H, skip: ['S'], open: { W: [win] } });
  // Fensterrahmen
  const wx = x0, wz = z0 + 2.8;
  K.put('holz', [wx - 0.05, 1.32, wz], [1.05, 0.2, 1.5]); K.put('holz', [wx - 0.05, 2.88, wz], [1.05, 0.2, 1.5]);
  for (const s of [-1, 1]) K.put('holz', [wx - 0.05, 2.1, wz + s * 0.68], [1.05, 1.6, 0.2]);
  K.put('holz', [wx - 0.05, 2.1, wz], [1.0, 1.4, 0.1]);
  // offene Vorderseite: Fachwerk mit Pfosten, Querbalken, Kopfbändern
  const fz = z1 + 0.1;
  for (const s of [-1, 1]) K.post(ox + s * 2.55, fz, 0, C * H, 0.5);
  K.beam([x0 - 0.3, C * H + 0.15, fz], [x1 + 0.3, C * H + 0.15, fz], 0.5);
  for (const s of [-1, 1]) K.beam([ox + s * 2.55, C * H - 1.1, fz], [ox + s * 1.5, C * H - 0.05, fz], 0.26);
  K.post(ox, fz, C * H + 0.3, C * H + 1.6, 0.36);
  // Eisentor an der Seite (Ostwand) als Beschlag
  for (const y of [0.9, 1.9]) K.put('eisen', [x1 + 0.48, y, oz - 0.5], [0.06, 0.14, 1.0]);
  K.section(3); // Kohlenlager (Holzvorrat und Kohle an der Seite)
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4 - i; j++) K.put('holz', [x1 + 1.0, 0.25 + i * 0.42, oz - 1.6 + j * 0.45 + i * 0.22], [1.3, 0.38, 0.38], [0, 0, 0], { bevel: 0.15 });
  K.put('stein_d', [x1 + 1.1, 0.25, oz + 0.9], [1.0, 0.5, 0.9], [0, 0.3, 0]);
  K.section(4); // Dach und Wetterfahne
  const ridge = K.roof({ cx: ox, cz: oz - 0.3, w: 6.0, l: 5.8, eaveY: C * H + 0.4, pitch: 0.62, over: 0.8, overL: 0.8, axis: 'z' });
  K.post(ox, oz - 0.3, ridge + 0.5, ridge + 1.8, 0.1, 'eisen'); K.put('eisen', [ox + 0.35, ridge + 1.6, oz - 0.3], [0.6, 0.3, 0.04]);
  // Werkbank mit Hammer und Steinen vor der Schmiede
  K.section(2);
  const bx = x0 - 1.2, bz = z1 + 0.6;
  K.planks(bx - 0.9, bz - 0.5, bx + 0.9, bz + 0.5, 1.05, true, 'holz');
  for (const [dx, dz] of [[-0.75, -0.35], [0.75, -0.35], [-0.75, 0.35], [0.75, 0.35]]) K.put('holz', [bx + dx, 0.5, bz + dz], [0.18, 1.0, 0.18], [0, 0, dx > 0 ? -0.12 : 0.12]);
  K.put('eisen', [bx - 0.3, 1.25, bz], [0.5, 0.22, 0.24], [0, 0.4, 0]); K.put('holz', [bx - 0.1, 1.18, bz + 0.25], [0.6, 0.08, 0.08], [0, 0.4, 0]);
  K.put('stein', [bx + 0.45, 1.22, bz], [0.45, 0.25, 0.3], [0, -0.2, 0]);
}

// ---------------- Wachturm (nach der Vorlage) ----------------
function wachturm(K, ox = 0, oz = 0) {
  const s = 2.1, x0 = ox - s, x1 = ox + s, z0 = oz - s, z1 = oz + s, H = 0.7;
  const door = { u0: 1.45, u1: 2.75, y0: 6.3, y1: 9.3 };
  K.section(0); // Steinsockel: breiter, größere Steine
  K.rectWalls({ x0: x0 - 0.15, z0: z0 - 0.15, x1: x1 + 0.15, z1: z1 + 0.15, courses: 3, h: 0.8, depth: 1.15, minL: 1.0, maxL: 1.7, y0: -0.1 });
  K.section(1); // Gemörtelter Schaft
  K.rectWalls({ x0, z0, x1, z1, courses: 13, h: H, y0: 2.3, open: { S: [door] } });
  // Rundbogentür: Gewände, Keilsteine, dunkle Öffnung
  const dcx = x0 + 2.1, ac = 8.15, r = 0.78;
  for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) K.put('stein', [dcx + sd * 0.78, 6.6 + k * 0.6, z1 + 0.02], [0.5, 0.56, 0.98], [0, K.rand(-.03, .03), 0]);
  for (let i = 0; i <= 6; i++) { const a = Math.PI * (i / 6); K.put('stein', [dcx + Math.cos(a) * r, ac + Math.sin(a) * r, z1 + 0.04], [0.36, 0.56, 1.0], [0, 0, a - Math.PI / 2]); }
  for (let k = 0; k < 3; k++) K.put('stein', [dcx + (k - 1) * 0.75, ac + r + 0.55, z1], [0.72, 0.5, 0.95], [0, K.rand(-.03, .03), 0]);
  K.put('stein_d', [dcx, 7.2, z1 - 0.25], [1.05, 1.9, 0.4]);
  for (let i = 0; i <= 6; i++) { const a = Math.PI * (i / 6); K.put('stein_d', [dcx + Math.cos(a) * 0.32, ac + Math.sin(a) * 0.32, z1 - 0.25], [0.5, 0.45, 0.4]); }
  K.section(2); // Holzplattform mit Geländer und Leiter
  const py = 6.15;
  K.planks(x0 - 1.6, z1 + 0.45, x1 + 1.6, z1 + 1.9, py, false, 'brett');
  K.planks(x1 + 0.45, z0 + 0.5, x1 + 1.9, z1 + 0.45, py, true, 'brett');
  for (const [px, pz] of [[x0 - 1.4, z1 + 1.75], [x1 + 1.75, z1 + 1.75], [x1 + 1.75, z0 + 0.7]]) K.beam([px, py - 0.1, pz], [px - Math.sign(px - ox) * 1.2, py - 1.6, pz - Math.sign(pz - oz) * 1.2], 0.24);
  K.beam([x0 - 1.6, py - 0.15, z1 + 1.8], [x1 + 1.8, py - 0.15, z1 + 1.8], 0.3); K.beam([x1 + 1.8, py - 0.15, z1 + 1.8], [x1 + 1.8, py - 0.15, z0 + 0.5], 0.3);
  K.railing([[x0 - 1.5, z1 + 1.8], [x0 + 0.6, z1 + 1.8]], py + 0.08);
  K.railing([[x1 - 0.6, z1 + 1.8], [x1 + 1.8, z1 + 1.8], [x1 + 1.8, z0 + 0.6]], py + 0.08);
  K.ladder(ox + 1.5, z1 + 2.7, 0, py + 0.2, 0, 0.85);
  K.section(3); // Zinnen: Kragsteine, Brüstung, wuchtige Zinnen
  const yt = 2.3 + 13 * H;
  K.rectWalls({ x0: x0 - 0.2, z0: z0 - 0.2, x1: x1 + 0.2, z1: z1 + 0.2, courses: 1, h: 0.6, depth: 1.25, y0: yt, minL: 0.9, maxL: 1.3 });
  for (const [ax, az, bx, bz] of [[x0 - 0.3, z1 + 0.3, x1 + 0.3, z1 + 0.3], [x1 + 0.3, z1 + 0.3, x1 + 0.3, z0 - 0.3], [x1 + 0.3, z0 - 0.3, x0 - 0.3, z0 - 0.3], [x0 - 0.3, z0 - 0.3, x0 - 0.3, z1 + 0.3]]) {
    const L = Math.hypot(bx - ax, bz - az), n = 3;
    for (let i = 0; i <= n; i++) { const t = i / n; if (i === n) continue; K.put('stein', [ax + (bx - ax) * t, yt + 0.6 + 0.65, az + (bz - az) * t], [1.25, 1.3, 1.25], [K.rand(-.03, .03), K.rand(-.06, .06), K.rand(-.03, .03)]); }
    K.put('stein', [ax + (bx - ax) * 0.5, yt + 0.6 + 0.35, az + (bz - az) * 0.5], [L * 0.25, 0.7, 1.1], [0, Math.atan2(-(bz - az), bx - ax), 0]);
  }
  for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) K.put('stein', [ox + dx * 0.0, yt + 0.6 + 0.35, oz + dz * 0], [0.1, 0.1, 0.1]);
  // Steine am Fuß
  K.section(0);
  K.rock(x0 - 0.8, z1 + 0.9, 1.1); K.rock(x1 + 1.2, z1 + 0.4, 0.9); K.rock(x0 + 0.6, z1 + 1.3, 0.8);
}

// ---- Gebäude (buildings.js) ----
// Stein für Stein – alle 13 Gebäude im Stil der Vorlage, großzügiger Lageplan
// Einheit: 1 = 0,6 m. x = Osten, z = Süden, y = oben.
// Ringmauer ±45 × ±32 (54 × 38 m), Graben ringsum, Vorburg südlich des Grabens.

const LAYOUT = {
  ring: { x: 45, z: 32 }, moatIn: { x: 52, z: 41 }, moatOut: { x: 58, z: 47 }, moatBottom: -2.0, moatWater: -0.85,
  towers: { NW: [-45, -32], NE: [45, -32], SE: [45, 32] }, towerR: 4.5,
  wachturm: [-45, 32], torhaus: [0, 32], brunnen: [0, 6], huette: [-30, 12], kapelle: [28, 6],
  bergfried: [-28, -22], palas: [8, -24], kalkofen: [-28, 64], steinmetz: [-16, 74], schmiede: [17, 70],
};
const L = LAYOUT;

// ---------- Hilfen ----------
function pyramidRoof(K, cx, cz, half, y0, height, m = 'schiefer', over = 0.6) {
  const R0 = half + over, slope = Math.hypot(R0, height), pitch = Math.atan2(height, R0), rows = Math.max(2, Math.ceil(slope / 0.78));
  for (let side = 0; side < 4; side++) {
    const a = side * Math.PI / 2, nx = Math.cos(a), nz = Math.sin(a), tx = -nz, tz = nx, yaw = Math.atan2(-Math.cos(a), -Math.sin(a));
    for (let k = 0; k < rows; k++) {
      const t = (k + 0.5) / rows, d = R0 * (1 - t), y = y0 + height * t + 0.1 + k * 0.01, w = d * 2;
      const n = Math.max(1, Math.round(w / 1.0)), bw = w / n;
      for (let i = 0; i < n; i++) { const u = -w / 2 + (i + 0.5) * bw + (k % 2 ? bw * 0.3 : 0); if (Math.abs(u) > d) continue;
        K.put(m, [cx + nx * d + tx * u, y, cz + nz * d + tz * u], [bw * 1.02, 0.15, slope / rows * 1.35], [-pitch, yaw, 0]); }
    }
  }
  K.put('balken', [cx, y0 + height + 0.35, cz], [0.35, 0.9, 0.35]);
}
function archOver(K, cx, cz, yTop, halfW, yaw = 0, n = 7, m = 'stein', depth = 1.0) { // Rundbogen in einer Wand
  const c = Math.cos(yaw), s = Math.sin(yaw), r = halfW + 0.22, yc = yTop - halfW;
  for (let i = 0; i <= n - 1; i++) { const a = Math.PI * (i / (n - 1)); const lx = Math.cos(a) * r; K.put(m, [cx + c * lx, yc + Math.sin(a) * r, cz - s * lx], [Math.PI * r / n * 1.05, 0.55, depth], [0, yaw, a - Math.PI / 2]); }
}
function flatStone(K, x, z, l, w, yaw, m = 'stein') { K.put(m, [x, 0.06, z], [l, 0.14, w], [0, yaw, 0], { bevel: 0.05 }); }
function pathStones(K, pts, width = 3) { // gepflasterter Weg entlang Punkten
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], Lg = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / Lg, uz = (bz - az) / Lg, yaw = Math.atan2(-uz, ux);
    let row = 0;
    for (let t = 0; t < Lg; t += 1.05, row++) {
      let v = -width / 2 + (row % 2 ? K.rand(-0.4, 0) : 0);
      while (v < width / 2 - 0.2) { const l = Math.min(K.rand(0.8, 1.3), width / 2 - v); const cv = v + l / 2;
        flatStone(K, ax + ux * (t + 0.5) - uz * cv, az + uz * (t + 0.5) + ux * cv, 0.98, l - 0.08, yaw + K.rand(-.04, .04), K.pick(['stein', 'stein', 'stein_d'])); v += l; }
    }
  }
}
function chain(K, a, b, link = 0.36) { const Lg = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(Lg / link));
  const yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]), pitch = Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2]));
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; K.put('eisen', [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], [link * 1.1, 0.12, 0.05], [i % 2 ? Math.PI / 2 : 0, yaw, pitch], { bevel: 0.03 }); } }

// ---------- 1 Feldsteinmauer ----------
function feldsteinmauer(K) {
  K.section(0); K.wall({ x0: -11, z0: 92, x1: 11, z1: 92, courses: 1, h: 0.8, depth: 1.15, minL: 0.95, maxL: 1.3, y0: 0 });
  K.section(1); K.wall({ x0: -10.8, z0: 92, x1: 10.8, z1: 92, courses: 1, h: 0.62, depth: 0.95, minL: 0.85, maxL: 1.25, y0: 0.8 });
}
// ---------- 2 Holzfällerhütte (Blockhaus) ----------
function huette(K) {
  const [cx, cz] = L.huette, x0 = cx - 2.5, x1 = cx + 2.5, z0 = cz - 2, z1 = cz + 2;
  K.section(0); K.rectWalls({ x0, z0, x1, z1, courses: 1, h: 0.5, depth: 0.8, minL: 0.85, maxL: 1.25, y0: 0 });
  K.section(1);
  const door = [{ u0: 1.9, u1: 3.1, y0: 0, y1: 2.6 }];
  K.logWall(x0, z1, x1, z1, 0.5, 6, 0.42, door); K.logWall(x1, z1, x1, z0, 0.5, 6, 0.42);
  K.logWall(x1, z0, x0, z0, 0.5, 6, 0.42); K.logWall(x0, z0, x0, z1, 0.5, 6, 0.42);
  K.section(2); K.roof({ cx, cz, w: 4, l: 5, eaveY: 3.05, pitch: 0.66, over: 0.6, overL: 0.5, axis: 'x', gm: 'holz', bw0: 1.3, bw1: 1.9, rowL: 1.05 });
}
// ---------- 3 Brunnen ----------
function brunnen(K) {
  const [cx, cz] = L.brunnen;
  K.section(0);
  K.roundWall({ cx, cz, r: 2.7, y0: -0.18, courses: 1, h: 0.3, depth: 1.0, minL: 1.0, maxL: 1.3 });
  K.roundWall({ cx, cz, r: 1.75, y0: 0, courses: 5, h: 0.55, depth: 0.7, minL: 0.7, maxL: 1.0 });
  K.section(1); K.roundWall({ cx, cz, r: 1.18, y0: 0, courses: 3, h: 0.5, depth: 0.35, minL: 0.55, maxL: 0.7, m: 'lehm' });
  K.put('glas', [cx, 0.85, cz], [1.9, 0.12, 1.9], [0, 0, 0], { c: '#5fb3e3', bevel: 0.02 });
  K.section(2);
  for (const s of [-1, 1]) K.post(cx + s * 1.95, cz, 0, 4.6, 0.32);
  K.beam([cx - 2.2, 3.7, cz], [cx + 2.2, 3.7, cz], 0.28); K.put('holz', [cx + 2.45, 3.4, cz], [0.12, 0.7, 0.12]);
  K.put('eisen', [cx, 2.6, cz], [0.05, 2.1, 0.05]); K.put('holz', [cx, 1.45, cz], [0.5, 0.5, 0.5], [0, 0.3, 0], { bevel: 0.1 });
  K.roof({ cx, cz, w: 2.4, l: 4.0, eaveY: 4.35, pitch: 0.7, over: 0.45, overL: 0.35, axis: 'x', gable: false });
}
// ---------- 4 Kalkofen ----------
function kalkofen(K) {
  const [cx, cz] = L.kalkofen;
  K.section(0);
  K.roundWall({ cx, cz, r: 2.8, y0: 0, courses: 3, h: 0.6, depth: 1.0, minL: 0.95, maxL: 1.3, openings: [{ a0: -0.42, a1: 0.42, y0: 0, y1: 1.3 }] });
  archOver(K, cx + 2.8, cz, 1.6, 0.6, Math.PI / 2, 5);
  K.put('stein_d', [cx + 2.4, 0.6, cz], [0.4, 1.2, 1.1]); K.put('feuer', [cx + 2.3, 0.35, cz], [0.3, 0.4, 0.6], [0.6, 0.8, 0], { glow: 1, c: '#ff8a1e', bevel: 0.02 });
  K.section(1); K.roundWall({ cx, cz, r: 2.6, y0: 1.8, courses: 9, h: 0.45, depth: 0.7, minL: 0.55, maxL: 0.8, m: 'ziegel', taper: 0.13 });
  K.section(2); K.stack(cx, cz, 5.85, 6, 1.3, 'ziegel', 0.5); K.stack(cx, cz, 8.85, 1, 1.6, 'stein', 0.4);
  K.section(3);
  const sx = cx - 6, sz = cz;
  for (const [dx, dz] of [[-1.6, -2.4], [1.6, -2.4], [-1.6, 2.4], [1.6, 2.4]]) K.post(sx + dx, sz + dz, 0, 2.6 + (dx > 0 ? 0.5 : 0), 0.3);
  K.roof({ cx: sx, cz: sz, w: 3.2, l: 4.8, eaveY: 2.9, pitch: 0.5, over: 0.5, overL: 0.4, axis: 'z', gable: false });
  for (let i = 0; i < 12; i++) K.put('stein', [sx + K.rand(-1.2, 1.2), 0.3 + (i > 7 ? 0.5 : 0), sz + K.rand(-1.8, 1.8)], [K.rand(0.6, 0.9), 0.5, K.rand(0.5, 0.8)], [0, K.rand(0, 3), 0], { bevel: 0.12, c: '#d9d4c4' });
}
// ---------- 5 Wachturm (Südwest-Ecke, Plattform über der Mauerkrone) ----------
function wachturm(K) {
  const [ox, oz] = L.wachturm, s = 2.1, x0 = ox - s, x1 = ox + s, z0 = oz - s, z1 = oz + s, H = 0.7;
  const top = 2.3 + 19 * H, py = 9.86;
  K.section(0); K.rectWalls({ x0: x0 - 0.15, z0: z0 - 0.15, x1: x1 + 0.15, z1: z1 + 0.15, courses: 3, h: 0.8, depth: 1.15, minL: 1.0, maxL: 1.7, y0: -0.1 });
  K.section(1);
  const door = { u0: 1.45, u1: 2.75, y0: py + 0.1, y1: py + 3.1 };
  K.rectWalls({ x0, z0, x1, z1, courses: 19, h: H, y0: 2.3, minL: 0.8, maxL: 1.4, open: { N: [door] } });
  archOver(K, ox, z0, py + 3.0, 0.55, Math.PI, 7); K.put('stein_d', [ox, py + 1.1, z0 + 0.25], [1.05, 2.0, 0.4]);
  K.section(2);
  K.planks(x0 - 1.7, z0 - 1.9, x1 + 1.9, z0 - 0.45, py, false, 'brett');
  K.planks(x1 + 0.45, z0 - 0.45, x1 + 1.9, z1 + 0.2, py, true, 'brett');
  K.beam([x0 - 1.8, py - 0.15, z0 - 1.8], [x1 + 1.85, py - 0.15, z0 - 1.8], 0.3); K.beam([x1 + 1.85, py - 0.15, z0 - 1.8], [x1 + 1.85, py - 0.15, z1 + 0.2], 0.3);
  for (const [px, pz, qx, qz] of [[x0 - 1.4, z0 - 1.75, x0 - 0.2, z0 - 0.5], [x1 + 1.75, z0 - 1.75, x1 + 0.5, z0 - 0.5], [x1 + 1.75, z1, x1 + 0.5, z1]]) K.beam([px, py - 0.1, pz], [qx, py - 1.7, qz], 0.24);
  // Geländer nur dort, wo keine Mauer anschließt (Westmauer bei x = ox, Südmauer bei z = oz)
  K.railing([[x0 - 1.6, z0 - 1.8], [ox - 1.4, z0 - 1.8]], py + 0.08); K.railing([[ox + 2.2, z0 - 1.8], [x1 + 1.8, z0 - 1.8], [x1 + 1.8, oz - 1.9]], py + 0.08);
  K.planks(x0 + 0.5, z0 + 0.5, x1 - 0.5, z1 - 0.5, py, true, 'brett'); K.ladder(x1 - 1.0, z1 - 1.2, py + 0.1, top + 0.6, Math.PI, 0.7);
  K.ladder(x1 - 0.6, z0 - 2.8, 0, py + 0.2, Math.PI, 0.85);
  K.section(3);
  K.planks(x0 + 0.5, z0 + 0.5, x1 - 0.5, z1 - 0.5, top + 0.55, false, 'brett');
  K.rectWalls({ x0: x0 - 0.2, z0: z0 - 0.2, x1: x1 + 0.2, z1: z1 + 0.2, courses: 1, h: 0.6, depth: 1.25, y0: top, minL: 0.9, maxL: 1.3 });
  const e = s + 0.3;
  for (const [ax, az, bx, bz] of [[ox - e, oz + e, ox + e, oz + e], [ox + e, oz + e, ox + e, oz - e], [ox + e, oz - e, ox - e, oz - e], [ox - e, oz - e, ox - e, oz + e]])
    K.crenels(ax, az, bx, bz, top + 0.6, { w: 1.25, gap: 0.6, h: 1.3, depth: 1.2 });
}
// ---------- 6 Steinmetzhütte ----------
function steinmetz(K) {
  const [cx, cz] = L.steinmetz, x0 = cx - 4.5, x1 = cx + 4.5, z0 = cz - 3.5, z1 = cz + 3.5;
  K.section(0); K.rectWalls({ x0: x0 - 0.1, z0: z0 - 0.1, x1: x1 + 0.1, z1: z1 + 0.1, courses: 1, h: 0.45, depth: 1.2, minL: 1.0, maxL: 1.5, y0: -0.05, m: 'stein_d' });
  K.planks(x0 + 0.5, z0 + 0.5, x1 - 0.5, z1 - 0.5, 0.45, true, 'brett');
  K.section(1);
  K.rectWalls({ x0, z0, x1, z1, courses: 9, h: 0.66, y0: 0.4, minL: 0.7, maxL: 1.1, m: 'quader', open: { E: [{ u0: 1.6, u1: 5.2, y0: 0, y1: 3.4 }], W: [{ u0: 2.6, u1: 3.6, y0: 2.1, y1: 3.4 }], S: [{ u0: 2.2, u1: 3.2, y0: 2.1, y1: 3.4 }, { u0: 5.8, u1: 6.8, y0: 2.1, y1: 3.4 }] } });
  K.beam([x1 + 0.1, 3.75, z0 + 1.3], [x1 + 0.1, 3.75, z1 - 1.3], 0.42);
  K.roof({ cx, cz, w: 7, l: 9, eaveY: 6.35, pitch: 0.6, over: 0.75, overL: 0.7, axis: 'x', gm: 'holz' });
  K.section(2);
  for (const [dx, dz] of [[-4, 0.6], [4, 0.6], [-4, 3.2], [4, 3.2]]) K.post(cx + dx, z1 + dz, 0, 2.8, 0.3);
  K.roof({ cx, cz: z1 + 1.9, w: 3, l: 8.4, eaveY: 2.8, pitch: 0.35, over: 0.4, overL: 0.4, axis: 'x', gable: false });
  for (let p = 0; p < 3; p++) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++)
    K.put('quader', [cx - 2.8 + p * 2.8 + (i - 1) * 0.72, 0.3 + k * 0.56, z1 + 1.4 + j * 0.9], [0.68, 0.52, 0.82], [0, K.rand(-.05, .05), 0]);
  K.section(3);
  const kx = x1 + 4, kz = cz - 1;
  for (const [dx, dz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) K.beam([kx + dx, 0, kz + dz], [kx + dx * 0.2, 6.2, kz + dz * 0.2], 0.3);
  K.beam([kx - 0.6, 6.4, kz], [kx + 4.2, 6.9, kz], 0.32); K.beam([kx - 1.5, 6.3, kz], [kx + 0.6, 6.3, kz], 0.28);
  K.put('eisen', [kx + 3.9, 5.2, kz], [0.05, 3.2, 0.05]); K.put('quader', [kx + 3.9, 3.3, kz], [1.0, 0.7, 0.8]);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; K.put('holz', [kx - 2.3, 1.7 + Math.sin(a) * 1.5, kz + Math.cos(a) * 1.5], [0.5, 0.16, 0.85], [a, Math.PI / 2, 0]); }
  K.post(kx - 2.3, kz, 0, 1.8, 0.24);
  for (let i = 0; i < 4; i++) { K.put('holz', [cx - 3 + i * 2, 0.4, z0 - 2.2], [0.3, 0.8, 0.9]); K.put('quader', [cx - 3 + i * 2, 1.15, z0 - 2.2], [0.9, 0.65, 0.75], [0, K.rand(-.2, .2), 0]); }
  for (let p = 0; p < 2; p++) for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) K.put('stein', [x0 - 2.2 - p * 1.6, 0.3 + k * 0.56, cz - 2 + i * 0.95], [1.1, 0.52, 0.85], [0, K.rand(-.1, .1), 0]);
}
// ---------- 7 Schmiede (wie die Vorlage, größer) ----------
function schmiede(K) {
  const [ox, oz] = L.schmiede, x0 = ox - 4, x1 = ox + 4, z0 = oz - 4, z1 = oz + 3.4, H = 0.7, C = 9;
  K.section(0);
  K.wall({ x0: x0 - 0.3, z0: z1 + 0.5, x1: x1 + 0.3, z1: z1 + 0.5, courses: 1, h: 0.35, depth: 1.2, y0: -0.35, m: 'stein_d' });
  K.planks(x0 + 0.5, z0 + 0.5, x1 - 0.5, z1 + 0.9, 0.08, false, 'brett');
  K.section(1);
  K.wall({ x0: x0 + 0.6, z0: z0 + 0.65, x1: x1 - 0.6, z1: z0 + 0.65, courses: 14, h: 0.42, depth: 0.32, minL: 0.5, maxL: 0.8, m: 'ziegel' });
  K.wall({ x0: x0 + 0.65, z0: z0 + 0.7, x1: x0 + 0.65, z1: z1 - 0.5, courses: 14, h: 0.42, depth: 0.3, minL: 0.5, maxL: 0.8, m: 'ziegel' });
  K.wall({ x0: x1 - 0.65, z0: z1 - 0.5, x1: x1 - 0.65, z1: z0 + 0.7, courses: 14, h: 0.42, depth: 0.3, minL: 0.5, maxL: 0.8, m: 'ziegel' });
  K.wall({ x0: ox - 1.8, z0: oz - 2.6, x1: ox + 1.8, z1: oz - 2.6, courses: 3, h: 0.36, depth: 1.6, minL: 0.5, maxL: 0.7, m: 'ziegel' });
  for (const [dx, dz, s, c] of [[0, -2.6, 1.0, '#ff7a1a'], [-0.25, -2.5, 0.7, '#ff9a22'], [0.28, -2.55, 0.75, '#ff8a1e'], [0.02, -2.5, 0.62, '#ffd04a'], [0, -2.45, 0.4, '#fff0a0']])
    K.put('feuer', [ox + dx, 1.1 + s * 0.42, oz + dz], [0.36 * s, 0.36 * s, 0.36 * s], [0.62, 0.79, 0], { glow: 1, c, bevel: 0.02 });
  K.planks(ox - 1.2, oz - 0.6, ox + 1.2, oz + 0.6, 0.95, true, 'holz');
  for (const [px, pz] of [[-1.05, -0.5], [1.05, -0.5], [-1.05, 0.5], [1.05, 0.5]]) K.post(ox + px, oz + pz, 0.1, 0.9, 0.2, 'holz');
  K.put('eisen', [ox + 2.4, 0.9, oz + 0.8], [0.9, 0.35, 0.45]); K.put('holz', [ox + 2.4, 0.4, oz + 0.8], [0.6, 0.7, 0.6], [0, 0, 0], { bevel: 0.12 });
  K.stack(x0 + 1.0, z0 + 0.4, 0, 18, 1.8, 'stein'); K.stack(x0 + 1.0, z0 + 0.4, 18 * 0.62, 1, 2.1, 'stein', 0.5);
  K.section(2);
  const win = { u0: 3.0, u1: 4.3, y0: 1.6, y1: 3.0 };
  K.rectWalls({ x0, z0, x1, z1, courses: C, h: H, skip: ['S'], minL: 0.7, maxL: 1.3, open: { W: [win], E: [{ u0: 4.3, u1: 5.5, y0: 0, y1: 2.8 }] } });
  const wz = z1 - 3.65;
  K.put('holz', [x0 - 0.05, 1.52, wz], [1.05, 0.2, 1.55]); K.put('holz', [x0 - 0.05, 3.08, wz], [1.05, 0.2, 1.55]);
  for (const s of [-1, 1]) K.put('holz', [x0 - 0.05, 2.3, wz + s * 0.7], [1.05, 1.6, 0.2]);
  const fz = z1 + 0.1;
  for (const s of [-1, 1]) K.post(ox + s * 3.55, fz, 0, C * H, 0.5);
  K.beam([x0 - 0.3, C * H + 0.15, fz], [x1 + 0.3, C * H + 0.15, fz], 0.5);
  for (const s of [-1, 1]) K.beam([ox + s * 3.55, C * H - 1.3, fz], [ox + s * 2.3, C * H - 0.05, fz], 0.26);
  K.post(ox, fz, C * H + 0.3, C * H + 2.2, 0.36);
  for (const y of [0.7, 1.6, 2.4]) K.put('eisen', [x1 + 0.5, y, oz + 0.9], [0.06, 0.14, 1.15]);
  K.section(3);
  const kx = x1 + 3.2;
  K.rectWalls({ x0: kx - 1.6, z0: oz - 3.2, x1: kx + 1.6, z1: oz + 1.6, courses: 4, h: 0.62, depth: 0.7, minL: 0.7, maxL: 1.1, skip: ['W'] });
  K.roof({ cx: kx, cz: oz - 0.8, w: 3.6, l: 5.2, eaveY: 2.6, pitch: 0.5, over: 0.5, overL: 0.4, axis: 'z', gable: false });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4 - i; j++) K.put('holz', [x1 + 1.0, 0.25 + i * 0.42, oz - 2.6 + j * 0.45 + i * 0.22], [1.3, 0.38, 0.38], [0, 0, 0], { bevel: 0.15 });
  for (let i = 0; i < 6; i++) K.put('stein_d', [kx + K.rand(-0.8, 0.8), 0.25 + (i > 3 ? 0.45 : 0), oz + K.rand(-2.4, 0.8)], [0.7, 0.45, 0.7], [0, K.rand(0, 3), 0], { bevel: 0.15, c: '#3a3836' });
  K.section(4);
  const ridge = K.roof({ cx: ox, cz: oz - 0.3, w: 8.0, l: 7.4, eaveY: C * H + 0.4, pitch: 0.62, over: 0.8, overL: 0.8, axis: 'z' });
  K.post(ox, oz - 0.3, ridge + 0.5, ridge + 1.9, 0.1, 'eisen'); K.put('eisen', [ox + 0.35, ridge + 1.7, oz - 0.3], [0.6, 0.3, 0.04]);
  K.section(2);
  const bx = x0 - 1.3, bz = z1 + 0.8;
  K.planks(bx - 0.9, bz - 0.5, bx + 0.9, bz + 0.5, 1.05, true, 'holz');
  for (const [dx, dz] of [[-0.75, -0.35], [0.75, -0.35], [-0.75, 0.35], [0.75, 0.35]]) K.put('holz', [bx + dx, 0.5, bz + dz], [0.18, 1.0, 0.18], [0, 0, dx > 0 ? -0.12 : 0.12]);
  K.put('eisen', [bx - 0.3, 1.25, bz], [0.5, 0.22, 0.24], [0, 0.4, 0]); K.put('holz', [bx - 0.1, 1.18, bz + 0.25], [0.6, 0.08, 0.08], [0, 0.4, 0]);
  // Eisen: beschlagenes Tor, Fenstergitter, Werkzeugwand, Hufeisen, Fassreifen
  const gz = oz + 0.9;
  for (let r = 0; r < 6; r++) for (const s of [-1, 1]) K.put('eisen', [x1 + 0.47, 0.27 + r * 0.45, gz + s * 0.29], [0.05, 0.43, 0.55], [0, 0, 0], { bevel: 0.02 });
  for (let r = 0; r < 6; r++) for (const s of [-1, 0, 1]) K.put('eisen', [x1 + 0.52, 0.27 + r * 0.45, gz + s * 0.45], [0.06, 0.08, 0.08], [0, 0, 0], { bevel: 0.02 });
  for (let k = 0; k < 4; k++) K.put('eisen', [x0 - 0.12, 2.3, wz - 0.45 + k * 0.3], [0.06, 1.4, 0.06]);
  K.put('eisen', [x0 - 0.12, 2.3, wz], [0.06, 0.06, 1.3]);
  K.put('holz', [x0 + 0.85, 2.2, oz + 1.5], [0.1, 0.12, 2.2]);
  for (let k = 0; k < 8; k++) { const tz = oz + 0.55 + k * 0.27; K.put('holz', [x0 + 0.9, 1.75, tz], [0.06, 0.8, 0.06]); K.put('eisen', [x0 + 0.9, 1.3, tz], [0.1, 0.18, 0.16]); }
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) K.put('eisen', [x1 + 0.55, 2.0 + k * 0.3, gz + s * 0.8], [0.04, 0.2, 0.2], [0, 0, 0], { bevel: 0.03 });
  K.put('holz', [x1 + 1.1, 0.5, oz + 2.6], [0.8, 1.0, 0.8], [0, 0, 0], { bevel: 0.2 });
  for (const y of [0.15, 0.5, 0.85]) K.put('eisen', [x1 + 1.1, y, oz + 2.6], [0.86, 0.06, 0.86], [0, 0, 0], { bevel: 0.03 });
  K.section(1);
  // Rauchfang aus Eisenblech über der Esse
  for (let k = 0; k < 5; k++) { const w = 1.6 - 0.25 * k, d = 1.0 - 0.15 * k, y = 2.6 + k * 0.42, cz = oz - 3.35 + d;
    K.put('eisen', [ox, y, cz], [2 * w, 0.42, 0.08], [0, 0, 0], { bevel: 0.02 });
    for (const s of [-1, 1]) K.put('eisen', [ox + s * w, y, cz - d / 2], [0.08, 0.42, d], [0, 0, 0], { bevel: 0.02 }); }
}
// ---------- 8 Kapelle ----------
function kapelle(K) {
  const [cx, cz] = L.kapelle, x0 = cx - 7, x1 = cx + 7, z0 = cz - 4, z1 = cz + 4, C = 11, H = 0.7;
  const wins = [2.6, 6.6, 10.6].map(u => ({ u0: u, u1: u + 1.0, y0: 2.2, y1: 5.2 }));
  K.section(0);
  K.rectWalls({ x0: x0 - 0.15, z0: z0 - 0.15, x1: x1 + 0.15, z1: z1 + 0.15, courses: 1, h: 0.45, depth: 1.2, minL: 1.0, maxL: 1.5, y0: -0.05, m: 'stein_d' });
  K.roundWall({ cx: x1, cz, r: 3.2, y0: -0.05, courses: 1, h: 0.45, depth: 1.2, minL: 1.0, maxL: 1.4, m: 'stein_d', openings: [{ a0: Math.PI / 2 + 0.2, a1: 3 * Math.PI / 2 - 0.2, y0: -1, y1: 9 }] });
  K.planks(x0 + 0.5, z0 + 0.5, x1 - 0.5, z1 - 0.5, 0.45, false, 'brett');
  K.section(1);
  K.rectWalls({ x0, z0, x1, z1, courses: C, h: H, y0: 0.4, minL: 0.85, maxL: 1.4, m: 'quader', skip: ['E'], open: { S: [...wins, { u0: 0.9, u1: 2.1, y0: 0, y1: 3.2 }], N: wins } });
  for (const s of [-1, 1]) for (const u of [2.2, 6.2, 10.2, 13.2]) K.stack(x0 + u, cz + s * (4 + 0.55), 0, 6, 0.75, 'quader', 0.66);
  archOver(K, x0 + 1.5, z1, 3.4, 0.6, 0, 7, 'quader');
  K.roof({ cx, cz, w: 8, l: 14, eaveY: 0.4 + C * H, pitch: 0.72, over: 0.8, overL: 0.6, axis: 'x', m: 'ziegel', gm: 'quader' });
  K.section(2);
  K.roundWall({ cx: x1, cz, r: 3.2, y0: 0.4, courses: 9, h: H, depth: 0.9, minL: 0.8, maxL: 1.2, m: 'quader', openings: [{ a0: Math.PI / 2 + 0.15, a1: 3 * Math.PI / 2 - 0.15, y0: -1, y1: 20 }, { a0: -0.22, a1: 0.22, y0: 2.2, y1: 4.8 }] });
  K.coneRoof({ cx: x1, cz, r: 3.4, y0: 0.4 + 9 * H, height: 2.6, m: 'ziegel', over: 0.4 });
  K.section(3);
  const tx = x0 - 2.5;
  K.rectWalls({ x0: tx - 2.5, z0: cz - 2.5, x1: tx + 2.5, z1: cz + 2.5, courses: 23, h: H, y0: 0, minL: 0.9, maxL: 1.4, m: 'quader', open: { S: [{ u0: 1.9, u1: 3.1, y0: 0, y1: 2.6 }, { u0: 1.8, u1: 3.2, y0: 12.9, y1: 14.6 }], N: [{ u0: 1.8, u1: 3.2, y0: 12.9, y1: 14.6 }], W: [{ u0: 1.8, u1: 3.2, y0: 12.9, y1: 14.6 }], E: [{ u0: 1.8, u1: 3.2, y0: 12.9, y1: 14.6 }] } });
  K.rectWalls({ x0: tx - 2.65, z0: cz - 2.65, x1: tx + 2.65, z1: cz + 2.65, courses: 1, h: 0.5, depth: 1.0, y0: 16.1, minL: 0.9, maxL: 1.3, m: 'quader' });
  pyramidRoof(K, tx, cz, 2.5, 16.6, 4.2, 'ziegel', 0.5);
  K.section(4);
  for (const zz of [z0, z1]) for (const w of wins) for (let k = 0; k < 3; k++) K.put('glas', [x0 + (w.u0 + w.u1) / 2, 2.7 + k * 0.95, zz], [0.9, 0.88, 0.25], [0, 0, 0], { c: K.pick(['#3f7fd0', '#d94a3a', '#e8b93a', '#3fae6a', '#8a4fc8']), bevel: 0.03 });
  for (let k = 0; k < 3; k++) K.put('glas', [x1 + 3.2, 2.5 + k * 0.85, cz], [0.25, 0.8, 0.8], [0, 0, 0], { c: K.pick(['#3f7fd0', '#d94a3a', '#e8b93a']), bevel: 0.03 });
  K.section(5);
  K.put('eisen', [tx, 13.6, cz], [1.2, 1.3, 1.2], [0, 0.4, 0], { c: '#b08a3a', bevel: 0.25 }); K.put('balken', [tx, 14.5, cz], [4.5, 0.3, 0.3]);
  K.put('quader', [x1 + 0.6, 0.95, cz], [1.0, 1.0, 2.0]); K.put('zierstein', [x1 + 0.6, 1.55, cz], [1.2, 0.2, 2.2], [0, 0, 0], { c: '#e4dccb' });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { K.put('holz', [x0 + 3 + i * 2.2, 0.85, cz + s * 1.8], [1.6, 0.18, 2.2]); K.put('holz', [x0 + 3 + i * 2.2, 0.65, cz + s * 1.8], [0.2, 0.4, 2.0]); }
}
// ---------- 9 Torhaus ----------
function torhaus(K) {
  const [ox, oz] = L.torhaus, x0 = ox - 7, x1 = ox + 7, z0 = oz - 4.5, z1 = oz + 4.5, H = 0.7, yt = 14 * H, tt = 21 * H;
  const gate = { u0: 5, u1: 9, y0: 0, y1: 5.2 };
  const lowSide = (cn, y0) => {
    K.rectWalls({ x0, z0, x1, z1, courses: cn, h: H, y0, depth: 1.2, minL: 0.9, maxL: 1.5, m: 'quader', open: { S: [gate], N: [gate] } });
    K.rectWalls({ x0: x0 + 1.3, z0: z0 + 1.3, x1: x1 - 1.3, z1: z1 - 1.3, courses: cn, h: H, y0, depth: 0.9, minL: 0.9, maxL: 1.5, m: 'stein', open: { S: [{ u0: 3.7, u1: 7.7, y0: 0, y1: 5.2 }], N: [{ u0: 3.7, u1: 7.7, y0: 0, y1: 5.2 }] } });
  };
  const tw = s => ({ cx: ox + s * 8, cz: z1, ang: s > 0 ? Math.atan2(-4.5, -8) : Math.atan2(-4.5, 8) });
  K.section(0);
  lowSide(8, 0);
  for (const s of [-1, 1]) { K.wall({ x0: ox + s * 2.4, z0: z0 + 1.3, x1: ox + s * 2.4, z1: z1 - 1.3, courses: 8, h: H, depth: 0.9, m: 'stein' }); const t = tw(s); K.roundWall({ cx: t.cx, cz: t.cz, r: 3.0, y0: 0, courses: 10, h: H, depth: 1.0, minL: 0.9, maxL: 1.3, m: 'quader' }); }
  K.section(1);
  for (const zz of [z0, z1]) archOver(K, ox, zz, 5.6, 2.0, 0, 9, 'quader', 1.25);
  lowSide(6, 8 * H);
  for (const s of [-1, 1]) K.wall({ x0: ox + s * 2.4, z0: z0 + 1.3, x1: ox + s * 2.4, z1: z1 - 1.3, courses: 6, h: H, y0: 8 * H, depth: 0.9, m: 'stein' });
  for (const s of [-1, 1]) { const t = tw(s); K.roundWall({ cx: t.cx, cz: t.cz, r: 3.0, y0: 10 * H, courses: 11, h: H, depth: 1.0, minL: 0.9, maxL: 1.3, m: 'quader', openings: [{ a0: t.ang - 0.34, a1: t.ang + 0.34, y0: yt, y1: yt + 2.3 }] }); }
  K.section(2);
  for (let i = -3; i <= 3; i++) K.put('eisen', [ox + i * 0.62, 3.2, z1 + 0.4], [0.12, 4.0, 0.12]);
  for (const y of [1.6, 3.0, 4.4]) K.put('eisen', [ox, y, z1 + 0.4], [4.0, 0.12, 0.12]);
  K.section(3); // Wehrgang: Torplatz zum Begehen, Zinnen vorn und hinten, offene Turmplattformen mit Leiter
  K.planks(x0 + 0.6, z0 + 0.6, x1 - 0.6, z1 - 0.6, yt - 0.05, true, 'brett');
  for (const zz of [z0 - 0.15, z1 + 0.15]) K.crenels(x0, zz, x1, zz, yt, { w: 1.2, gap: 0.8, h: 1.1, depth: 1.1, m: 'quader' });
  for (const s of [-1, 1]) { const t = tw(s);
    K.planks(t.cx - 1.7, t.cz - 1.7, t.cx + 1.7, t.cz + 1.7, yt - 0.05, false, 'brett'); K.planks(t.cx - 1.7, t.cz - 1.7, t.cx + 1.7, t.cz + 1.7, tt - 0.05, true, 'brett');
    K.ladder(t.cx + s * 1.0, t.cz + 0.6, yt, tt + 0.1, s > 0 ? -Math.PI / 2 : Math.PI / 2, 0.7);
    K.roundCrenels(t.cx, t.cz, 3.0, tt, 9, { m: 'quader' }); }
  K.section(4);
  for (let x = x0 + 0.5; x < x1; x += 1.0) K.put('quader', [x, yt - 0.35, z1 + 0.85], [0.8, 0.55, 0.6], [0, 0, 0]);
  for (let x = x0 + 1; x < x1 - 0.5; x += 2.0) K.put('quader', [x, yt - 0.95, z1 + 0.75], [0.5, 0.6, 0.45]);
  K.section(5); // Windenstube für Fallgitter und Zugbrücke, mit Schieferdach; man kann rundherum gehen
  const wx0 = ox - 3.6, wx1 = ox + 3.6, wz0 = oz - 1.4, wz1 = oz + 1.4, wy = yt + 0.03, wh = 2.5;
  for (const [ax, az, bx, bz] of [[wx0, wz1, wx1, wz1], [wx1, wz1, wx1, wz0], [wx1, wz0, wx0, wz0], [wx0, wz0, wx0, wz1]]) {
    const Lg = Math.hypot(bx - ax, bz - az), n = Math.round(Lg / 0.45), yaw = Math.atan2(-(bz - az), bx - ax);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, px = ax + (bx - ax) * t, pz = az + (bz - az) * t; if (ax === wx0 && bx === wx0 && Math.abs(pz - oz) < 0.6) continue; K.put('brett', [px, wy + wh / 2, pz], [0.43, wh, 0.14], [0, yaw, 0]); }
  }
  for (const [px, pz] of [[wx0, wz0], [wx1, wz0], [wx0, wz1], [wx1, wz1]]) K.post(px, pz, wy, wy + wh + 0.1, 0.3);
  K.roof({ cx: ox, cz: oz, w: 2.8, l: 7.2, eaveY: wy + wh + 0.1, pitch: 0.7, over: 0.5, overL: 0.4, axis: 'x', m: 'schiefer', gm: 'holz' });
}
// ---------- 10 Bergfried ----------
function bergfried(K) {
  const [cx, cz] = L.bergfried, s = 5.5, x0 = cx - s, x1 = cx + s, z0 = cz - s, z1 = cz + s, H = 0.7;
  const ring2 = (y0, cn, open = {}) => {
    K.rectWalls({ x0, z0, x1, z1, courses: cn, h: H, y0, depth: 1.0, minL: 0.9, maxL: 1.5, m: 'grossquader', open });
    K.rectWalls({ x0: x0 + 1.1, z0: z0 + 1.1, x1: x1 - 1.1, z1: z1 - 1.1, courses: cn, h: H, y0, depth: 0.9, minL: 0.9, maxL: 1.4, m: 'stein', open: Object.fromEntries(Object.entries(open).map(([k, v]) => [k, v.map(o => ({ ...o, u0: o.u0 - 1.1, u1: o.u1 - 1.1 }))])) });
  };
  let y = 0;
  K.section(0); K.rectWalls({ x0: x0 - 0.2, z0: z0 - 0.2, x1: x1 + 0.2, z1: z1 + 0.2, courses: 3, h: 0.8, depth: 1.3, minL: 1.2, maxL: 1.9, m: 'grossquader' });
  K.rectWalls({ x0: x0 + 1.0, z0: z0 + 1.0, x1: x1 - 1.0, z1: z1 - 1.0, courses: 3, h: 0.8, depth: 1.0, minL: 1.0, maxL: 1.6 }); y = 2.4;
  K.section(1); ring2(y, 6); y += 6 * H;
  K.section(2); K.planks(x0 + 1.6, z0 + 1.6, x1 - 1.6, z1 - 1.6, y, true, 'brett'); ring2(y, 6, { E: [{ u0: 5, u1: 6, y0: y + 1, y1: y + 2.4 }] }); y += 6 * H;
  const ladderUp = (ya, yb, k) => K.ladder(x0 + 2.4 + (k % 2) * 6, z0 + 2.4, ya + 0.1, yb + 0.2, 0, 0.75);
  ladderUp(y - 6 * H, y, 0);
  const door = { u0: 4.8, u1: 6.2, y0: y, y1: y + 2.6 };
  K.section(3); ring2(y, 5, { E: [door] }); archOver(K, x1, cz, y + 2.55, 0.65, Math.PI / 2, 7, 'grossquader');
  K.put('stein_d', [x1 - 0.2, y + 1.1, cz], [0.4, 2.1, 1.25]);
  K.planks(x1 + 0.5, cz - 1.6, x1 + 2.3, cz + 1.6, y - 0.1, true, 'brett'); K.railing([[x1 + 0.5, cz - 1.6], [x1 + 2.3, cz - 1.6]], y); K.railing([[x1 + 0.5, cz + 1.6], [x1 + 2.3, cz + 1.6]], y);
  for (const dz of [-1.4, 1.4]) K.beam([x1 + 2.2, y - 0.2, cz + dz], [x1 + 0.5, y - 2.2, cz + dz], 0.26);
  K.roof({ cx: x1 + 1.3, cz, w: 2.4, l: 3.4, eaveY: y + 2.9, pitch: 0.45, over: 0.3, overL: 0.3, axis: 'z', gable: false });
  const yDoor = y; K.planks(x0 + 1.6, z0 + 1.6, x1 - 1.6, z1 - 1.6, y, false, 'brett'); ladderUp(y, y + 5 * H, 1); y += 5 * H;
  const win = (u) => ({ u0: u, u1: u + 0.9, y0: 0, y1: 0 });
  const wl = (yy) => [5.0].map(u => ({ u0: u, u1: u + 1.0, y0: yy + 1.2, y1: yy + 2.6 }));
  K.section(4); K.planks(x0 + 1.6, z0 + 1.6, x1 - 1.6, z1 - 1.6, y, false, 'brett'); ring2(y, 9, { S: wl(y), W: wl(y), N: wl(y) }); ladderUp(y, y + 9 * H, 1); y += 9 * H;
  K.section(5); K.planks(x0 + 1.6, z0 + 1.6, x1 - 1.6, z1 - 1.6, y, true, 'brett'); ring2(y, 10, { S: wl(y + 2), E: wl(y + 2), W: wl(y + 2), N: wl(y + 2) }); ladderUp(y, y + 10 * H, 0); y += 10 * H;
  K.section(6); K.planks(x0 + 0.6, z0 + 0.6, x1 - 0.6, z1 - 0.6, y + 0.05, false, 'brett');
  K.rectWalls({ x0: x0 - 0.25, z0: z0 - 0.25, x1: x1 + 0.25, z1: z1 + 0.25, courses: 1, h: 0.6, depth: 1.3, y0: y, minL: 1.0, maxL: 1.4, m: 'grossquader' });
  K.section(7);
  const e = s + 0.35;
  for (const [ax, az, bx, bz] of [[cx - e, cz + e, cx + e, cz + e], [cx + e, cz + e, cx + e, cz - e], [cx + e, cz - e, cx - e, cz - e], [cx - e, cz - e, cx - e, cz + e]])
    K.crenels(ax, az, bx, bz, y + 0.6, { w: 1.3, gap: 0.75, h: 1.3, depth: 1.2, m: 'grossquader' });
  K.section(8); pyramidRoof(K, cx, cz, 2.9, y + 0.6, 6.0, 'schiefer', 0.3);
  K.section(9); K.post(cx, cz, y + 7.0, y + 8.8, 0.1, 'eisen'); K.put('eisen', [cx + 0.4, y + 8.5, cz], [0.7, 0.35, 0.04]);
  return yDoor;
}
// ---------- 11 Ringmauer mit Ecktürmen und Burggraben ----------
function ringmauer(K) {
  const X = L.ring.x, Z = L.ring.z, R = L.towerR, C = 11, top = 14 * 0.7, H = top / C; // Mauerkrone = Höhe des Torplatzes
  const wallO = { h: H, depth: 1.6, minL: 1.7, maxL: 2.4, m: 'stein' };
  const [wx, wz] = L.wachturm;
  const segs = {
    N: [[-X + R, -Z, X - R, -Z]], E: [[X, -Z + R, X, Z - R]], W: [[-X, -Z + R, -X, wz - 2.2]],
    S: [[wx + 2.2, Z, -7, Z], [7, Z, X - R, Z]],   // die Mauer schließt direkt an das Torhaus an
  };
  const out = ([x0, z0, x1, z1]) => { const Lg = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / Lg, uz = (z1 - z0) / Lg; let nx = -uz, nz = ux; const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; const sgn = nx * mx + nz * mz >= 0 ? 1 : -1; return { ux, uz, Lg, ox: nx * sgn, oz: nz * sgn, sgn }; };
  const near = (x0, z0, x1, z1, px, pz, d) => { const Lg = Math.hypot(x1 - x0, z1 - z0); const ux = (x1 - x0) / Lg, uz = (z1 - z0) / Lg; const t = (px - x0) * ux + (pz - z0) * uz; return [Math.max(0, t - d), Math.min(Lg, t + d), ux, uz, Lg]; };
  const build = (sec, list, filter) => { K.section(sec); for (const [x0, z0, x1, z1] of list) {
    const pieces = filter ? filter(x0, z0, x1, z1) : [[x0, z0, x1, z1]];
    for (const [a, b, c, d] of pieces) if (Math.hypot(c - a, d - b) > 0.6) K.wall({ ...wallO, x0: a, z0: b, x1: c, z1: d, courses: C }); } };
  const cut = (x0, z0, x1, z1, zones) => {
    const Lg = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / Lg, uz = (z1 - z0) / Lg; let iv = [[0, Lg]];
    for (const [px, pz, d] of zones) { const t = (px - x0) * ux + (pz - z0) * uz, off = Math.abs(-(px - x0) * uz + (pz - z0) * ux); if (off > 3) continue;
      iv = iv.flatMap(([a, b]) => (t + d <= a || t - d >= b) ? [[a, b]] : [[a, Math.min(b, t - d)], [Math.max(a, t + d), b]].filter(([p, q]) => q - p > 0.6)); }
    return iv.map(([a, b]) => [x0 + ux * a, z0 + uz * a, x0 + ux * b, z0 + uz * b]);
  };
  const zones = [[wx, wz, 8.5], [0, Z, 16]];
  build(0, segs.N); build(1, segs.E); build(2, segs.S, (a, b, c, d) => cut(a, b, c, d, zones)); build(3, segs.W, (a, b, c, d) => cut(a, b, c, d, zones));
  // Ecktürme: Türen vom Wehrgang, Boden auf Wehrgang-Höhe, Leiter zur offenen Zinnenplattform
  const tH = 0.76, tC = 19, tTop = tC * tH;
  const towerDirs = { NW: [0, Math.PI / 2], NE: [Math.PI, Math.PI / 2], SE: [Math.PI, -Math.PI / 2] };
  let sec = 4;
  for (const [key, [tx, tz]] of Object.entries(L.towers)) {
    K.section(sec++);
    const openings = towerDirs[key].map(a => ({ a0: a - 0.32, a1: a + 0.32, y0: top, y1: top + 2.3 }));
    K.roundWall({ cx: tx, cz: tz, r: R, y0: 0, courses: tC, h: tH, depth: 1.2, minL: 1.2, maxL: 1.6, m: 'stein', openings });
    K.planks(tx - 2.6, tz - 2.6, tx + 2.6, tz + 2.6, top + 0.02, true, 'brett');
    K.planks(tx - 2.6, tz - 2.6, tx + 2.6, tz + 2.6, tTop - 0.05, false, 'brett');
    K.ladder(tx - Math.sign(tx) * 1.3, tz - Math.sign(tz) * 1.3, top + 0.1, tTop + 0.1, Math.atan2(Math.sign(tx), Math.sign(tz)) , 0.7);
    K.roundCrenels(tx, tz, R + 0.1, tTop, 12);
  }
  const zoneOnly = (px, pz, d) => (x0, z0, x1, z1) => { const [a, b, ux, uz] = near(x0, z0, x1, z1, px, pz, d); const off = Math.abs(-(px - x0) * uz + (pz - z0) * ux); return off > 3 || b <= a ? [] : [[x0 + ux * a, z0 + uz * a, x0 + ux * b, z0 + uz * b]]; };
  build(sec++, [...segs.W, ...segs.S], zoneOnly(wx, wz, 8.5));
  build(sec++, segs.S, zoneOnly(0, Z, 16));
  const all = [...segs.N, ...segs.E, ...segs.S, ...segs.W];
  // Wehrgang: Bohlen an der Innenseite, bündig mit der Mauerkrone, und vier Treppen vom Hof
  K.section(sec++);
  for (const sg of all) { const [x0, z0, x1, z1] = sg, o = out(sg), inx = -o.ox, inz = -o.oz;
    for (let t = 0.2; t < o.Lg - 0.3; t += 2.4) { const l = Math.min(2.4, o.Lg - t - 0.1); const px = x0 + o.ux * (t + l / 2) + inx * 1.25, pz = z0 + o.uz * (t + l / 2) + inz * 1.25;
      K.put('brett', [px, top + 0.02, pz], [Math.abs(o.ux) * l + Math.abs(o.uz) * 1.1, 0.16, Math.abs(o.uz) * l + Math.abs(o.ux) * 1.1]); K.put('balken', [px, top - 0.45, pz], [Math.abs(o.ux) * 0.3 + Math.abs(o.uz) * 1.0, 0.5, Math.abs(o.uz) * 0.3 + Math.abs(o.ux) * 1.0]); } }
  const stair = (x, z, dx, dz) => { const n = 18, run = 0.56, hs = (top + 0.1) / n, L = n * run;
    for (let k = 0; k < n; k++) { const s0 = k * run, len = L - s0; const parts = Math.max(1, Math.round(len / 1.15)); const off = (k % 2) * 0.5;
      const cuts = [0]; for (let q = 1; q < parts; q++) cuts.push(Math.min(len, (q - off) * len / parts)); cuts.push(len);
      for (let q = 0; q + 1 < cuts.length; q++) { const a = cuts[q], e = cuts[q + 1]; if (e - a < 0.3) continue; const c = s0 + (a + e) / 2, l = e - a - 0.04;
        K.put(k === n - 1 || q === 0 ? 'quader' : 'stein', [x + dx * c, k * hs + hs / 2, z + dz * c], [Math.abs(dx) * l + Math.abs(dz) * 1.5, hs - 0.02, Math.abs(dz) * l + Math.abs(dx) * 1.5], [0, 0, 0], { bevel: 0.07 }); } } };
  stair(-21.2, Z - 1.65, 1, 0); stair(21.2, Z - 1.65, -1, 0); stair(27, -Z + 1.65, 1, 0); stair(-X + 1.65, 2.5, 0, -1);
  // Brüstung mit Schießscharten an der Außenkante, darauf die Zinnen
  K.section(sec++);
  for (const sg of all) { const [x0, z0, x1, z1] = sg, o = out(sg); K.wall({ ...wallO, x0, z0, x1, z1, courses: 1, y0: top, depth: 0.9, h: 0.7, inset: 0.35 * o.sgn, openings: (() => { const r = []; for (let u = 3; u < o.Lg - 2; u += 6) r.push({ u0: u, u1: u + 0.35, y0: top, y1: top + 0.7 }); return r; })() }); }
  K.section(sec++);
  for (const sg of all) { const [x0, z0, x1, z1] = sg, o = out(sg); K.crenels(x0 + o.ox * 0.35, z0 + o.oz * 0.35, x1 + o.ox * 0.35, z1 + o.oz * 0.35, top + 0.7, { w: 1.4, gap: 1.0, h: 1.1, depth: 0.9 }); }
  for (const s of [-1, 1]) { K.put('zierstein', [s * 13, 6.2, Z + 0.9], [1.6, 2.0, 0.25], [0, 0, 0], { bevel: 0.2 }); K.put('banner', [s * 13, 6.3, Z + 1.05], [0.9, 1.1, 0.08]); }
  // Burggraben: abgesenkte Steinwände innen und außen
  const MI = L.moatIn, MO = L.moatOut, moat = (o, courses, side) => {
    const pts = [[-o.x, -o.z], [o.x, -o.z], [o.x, o.z], [-o.x, o.z]];
    for (let i = 0; i < 4; i++) { const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % 4];
      if (az === bz) { if ((side === 'S') !== (az > 0)) continue; K.wall({ x0: ax, z0: az, x1: bx, z1: bz, courses, h: 0.97, depth: 1.0, minL: 1.5, maxL: 2.1, y0: -1.95, m: 'stein_d' }); }
      else { const za = side === 'S' ? 0 : Math.min(az, bz), zb = side === 'S' ? Math.max(az, bz) : 0; K.wall({ x0: ax, z0: za, x1: bx, z1: zb, courses, h: 0.97, depth: 1.0, minL: 1.5, maxL: 2.1, y0: -1.95, m: 'stein_d' }); } }
  };
  K.section(sec++); moat(MI, 2, 'S'); moat(MO, 2, 'S');
  K.section(sec++); moat(MI, 2, 'N'); moat(MO, 2, 'N');
}
// ---------- 12 Zugbrücke (Holz) ----------
function zugbruecke(K) {
  // ebenerdig: Klappe an der inneren Grabenkante eingehängt, Pfähle unten im Graben, Belag bündig mit dem Weg
  const zT = L.ring.z + 4.6, zH = L.moatIn.z, zA = L.moatIn.z + 3.2, zO = L.moatOut.z, zE = 52, hw = 2.8, yB = L.moatBottom, yD = 0.07;
  K.section(0); // Brückenpfeiler im Graben + Auflagerbalken an den Grabenkanten
  for (const z of [zA, zO - 0.6]) {
    for (const x of [-hw + 0.3, -0.95, 0.95, hw - 0.3]) K.post(x, z, yB, -0.32, 0.38);
    K.beam([-hw - 0.2, -0.5, z], [hw + 0.2, -0.5, z], 0.34);
    for (const s of [-1, 1]) K.beam([s * (hw - 0.3), -0.6, z], [0, yB + 0.2, z], 0.2);
  }
  for (const z of [zH + 0.1, zO + 0.1]) K.put('balken', [0, -0.2, z], [2 * hw + 0.6, 0.34, 0.5]);
  K.section(1); // Tragbalken über dem Grabenteil
  for (const x of [-hw + 0.4, -0.9, 0.9, hw - 0.4]) K.put('balken', [x, -0.17, (zA + zO) / 2], [0.3, 0.3, zO - zA + 0.6]);
  K.section(2); // Bohlenbelag: über dem Graben und als Bohlenweg bis zum Vortor
  for (let z = zA, row = 0; z < zE; z += 0.34, row++) {
    const cuts = row % 2 ? [-hw, -1.5, 0, 1.5, hw] : [-hw, -0.8, 0.8, hw];
    for (let i = 0; i < cuts.length - 1; i++) K.put('brett', [(cuts[i] + cuts[i + 1]) / 2, yD, z + 0.17], [cuts[i + 1] - cuts[i] - 0.05, 0.14, 0.31], [0, K.rand(-.01, .01), 0]);
  }
  K.section(3); // Klappe: Längsbohlen mit Querriegeln und Eisenbändern, Scharnier an der inneren Grabenkante
  for (let x = -hw + 0.2; x < hw; x += 0.4) K.put('brett', [x, yD, (zH + zA) / 2], [0.38, 0.14, zA - zH - 0.04]);
  for (const zz of [zH + 0.5, (zH + zA) / 2, zA - 0.5]) K.put('balken', [0, -0.13, zz], [2 * hw - 0.2, 0.16, 0.28]);
  for (const s of [-1, 1]) { for (const zz of [zH + 0.8, zA - 0.8]) K.put('eisen', [s * (hw - 0.6), yD + 0.09, zz], [0.25, 0.04, 1.2]); K.put('eisen', [s * (hw - 0.4), 0.05, zH + 0.05], [0.5, 0.3, 0.3], [0, 0, 0], { bevel: 0.1 }); }
  K.section(4); // Ketten vom Klappenende zu den Rollen über dem Tor, Winde im Torhaus
  for (const s of [-1, 1]) { chain(K, [s * (hw - 0.3), yD + 0.1, zA - 0.3], [s * (hw - 0.3), 7.3, zT - 0.4]); K.put('eisen', [s * (hw - 0.3), 7.4, zT - 0.35], [0.35, 0.35, 0.35], [0, 0, 0], { bevel: 0.1 }); }
  K.put('holz', [0, 6.2, L.ring.z + 2.2], [4.6, 0.7, 0.7], [0, 0, 0], { bevel: 0.25 }); for (const s of [-1, 1]) K.put('holz', [s * 2.6, 6.2, L.ring.z + 2.2], [0.2, 1.2, 0.2], [0.5, 0, 0]);
  for (let z = zT + 0.2, row = 0; z < zH - 0.1; z += 0.9, row++) for (let x = -hw + 0.1; x < hw; x += 1.1) K.put('stein', [x + (row % 2) * 0.5, 0.06, z + 0.45], [1.0, 0.14, 0.82], [0, 0, 0], { bevel: 0.05 });
  K.section(5); // Geländer über dem Graben und Vortor
  for (const s of [-1, 1]) { K.railing([[s * (hw + 0.05), zH + 0.2], [s * (hw + 0.05), zO + 0.6]], yD + 0.07, 1.0); K.beam([s * (hw + 0.05), yD + 0.6, zH + 0.3], [s * (hw + 0.05), yD + 0.6, zO + 0.5], 0.13, 'holz'); }
  for (const s of [-1, 1]) {
    const lx = s * (hw + 0.75);
    for (let k = 0; k < 6; k++) K.put('brett', [lx, 1.9, zE + 0.6 + k * 0.42], [0.16, 3.4, 0.4]);
    for (const y of [0.9, 2.9]) K.put('balken', [lx + s * 0.14, y, zE + 1.65], [0.12, 0.26, 2.5]);
    K.put('balken', [lx + s * 0.14, 1.9, zE + 1.65], [0.12, 0.22, 2.4], [Math.atan2(2.0, 2.3), 0, 0]);
  }
  for (const s of [-1, 1]) K.post(s * (hw + 0.4), zE + 0.3, 0, 4.6, 0.42);
  K.beam([-hw - 0.9, 4.75, zE + 0.3], [hw + 0.9, 4.75, zE + 0.3], 0.42);
  K.roof({ cx: 0, cz: zE + 0.3, w: 1.6, l: 6.6, eaveY: 5.0, pitch: 0.7, over: 0.4, overL: 0.3, axis: 'x', gable: false });
}
// ---------- 13 Große Burg ----------
function grosseBurg(K, yHoch) {
  const [px, pz] = L.palas, x0 = px - 14, x1 = px + 14, z0 = pz - 5, z1 = pz + 5;
  K.section(0);
  // jeder Weg endet an einer Tür, Treppe oder Leiter
  pathStones(K, [[0, L.ring.z - 5], [0, 12], [10, z1 + 1.2]], 3);                 // Tor -> Brunnen -> Palastür
  pathStones(K, [[2, 8], [22.5, 11]], 2.4);                                        // -> Kapellentür
  pathStones(K, [[-2, 8], [-30, 15]], 2.4);                                        // -> Hüttentür
  pathStones(K, [[2, 3], [29, -19.6]], 2.4);                                       // -> Küchentür
  pathStones(K, [[-2, L.ring.z - 6], [-21.5, L.ring.z - 1.8]], 2.2);               // -> Treppe Südwest
  pathStones(K, [[2, L.ring.z - 6], [21.5, L.ring.z - 1.8]], 2.2);                 // -> Treppe Südost
  pathStones(K, [[-21.5, L.ring.z - 3], [-42.4, L.ring.z - 4.6]], 2.0);            // -> Leiter Wachturm
  pathStones(K, [[-30, 15], [-43, 3]], 2.0);                                       // -> Treppe West
  pathStones(K, [[29, -19.6], [26.6, -L.ring.z + 2.5]], 2.0);                      // -> Treppe Nord
  pathStones(K, [[0, 52.5], [0, 91]], 3); pathStones(K, [[2, 77], [16, 77]], 2.2); pathStones(K, [[-2, 74], [-10.6, 74]], 2.2); pathStones(K, [[-2, 64], [-24.6, 64]], 2.2);
  K.section(1); K.rectWalls({ x0: x0 - 0.2, z0: z0 - 0.2, x1: x1 + 0.2, z1: z1 + 0.2, courses: 1, h: 0.5, depth: 1.4, minL: 1.2, maxL: 1.8, m: 'grossquader' });
  K.planks(x0 + 0.8, z0 + 0.8, x1 - 0.8, z1 - 0.8, 0.5, true, 'brett');
  const H = 0.7, wins = (yy) => [3, 7, 11, 15, 19, 23].map(u => ({ u0: u, u1: u + 1.1, y0: yy + 1.3, y1: yy + 3.1 }));
  const two = (y0, cn, open) => { K.rectWalls({ x0, z0, x1, z1, courses: cn, h: H, y0, depth: 1.0, minL: 1.0, maxL: 1.5, m: 'grossquader', open });
    K.rectWalls({ x0: x0 + 1.05, z0: z0 + 1.05, x1: x1 - 1.05, z1: z1 - 1.05, courses: cn, h: H, y0, depth: 0.9, minL: 1.0, maxL: 1.5, m: 'stein', open: Object.fromEntries(Object.entries(open).map(([k, v]) => [k, v.map(o => ({ ...o, u0: o.u0 - 1.05, u1: o.u1 - 1.05 }))])) }); };
  K.section(2); two(0.5, 8, { S: [...wins(0.5).filter((w, i) => i !== 3), { u0: 15, u1: 17, y0: 0, y1: 3.2 }], N: wins(0.5) });
  archOver(K, px + 2, z1, 3.4, 1.0, 0, 7, 'grossquader');
  const yR = 0.5 + 8 * H;
  K.section(3); K.planks(x0 + 1.6, z0 + 1.6, x1 - 1.6, z1 - 1.6, yR, false, 'brett'); two(yR, 8, { S: wins(yR), N: wins(yR), W: [{ u0: 6.3, u1: 7.7, y0: yR, y1: yR + 2.6 }] });
  for (let k = 0; k < 13; k++) K.put('holz', [x0 + 2.2 + k * 0.5, 0.5 + (k + 1) * (yR - 0.5) / 13 - 0.1, z0 + 2.4], [0.5, 0.2, 1.3]);  // Innentreppe zum Rittersaal
  for (const w of wins(yR)) for (const zz of [z0, z1]) for (let k = 0; k < 2; k++) K.put('glas', [x0 + (w.u0 + w.u1) / 2, w.y0 + 0.45 + k * 0.9, zz], [1.0, 0.85, 0.25], [0, 0, 0], { c: K.pick(['#3f7fd0', '#d94a3a', '#e8b93a', '#3fae6a']), bevel: 0.03 });
  const yT = yR + 8 * H;
  // Küche
  K.section(4);
  const kx = x1 + 7, kz = pz;
  K.rectWalls({ x0: kx - 3, z0: kz - 3, x1: kx + 3, z1: kz + 3, courses: 7, h: H, minL: 0.8, maxL: 1.2, open: { S: [{ u0: 2.4, u1: 3.6, y0: 0, y1: 2.6 }], E: [{ u0: 2.5, u1: 3.5, y0: 1.8, y1: 3.0 }] } });
  K.roof({ cx: kx, cz: kz, w: 6, l: 6, eaveY: 7 * H, pitch: 0.65, over: 0.6, overL: 0.5, axis: 'z', m: 'brett', gm: 'holz' });
  K.stack(kx - 2.2, kz - 2.2, 0, 13, 1.4, 'ziegel', 0.62);
  // Stallungen
  K.section(5);
  const [hx, hz] = L.huette, sx0 = hx - 6, sx1 = hx + 6, sz0 = hz + 4, sz1 = hz + 9;
  K.rectWalls({ x0: sx0, z0: sz0, x1: sx1, z1: sz1, courses: 1, h: 0.5, depth: 0.8, minL: 1.0, maxL: 1.4, skip: ['E'] });
  K.logWall(sx0, sz1, sx1, sz1, 0.5, 7, 0.42); K.logWall(sx0, sz0, sx0, sz1, 0.5, 7, 0.42); K.logWall(sx1, sz1, sx1, sz0 + 0.6, 0.5, 7, 0.42, [{ u0: 1.0, u1: 3.4, y0: 0, y1: 2.6 }]);
  for (let x = sx0 + 2; x < sx1; x += 2) K.post(x, sz0, 0, 3.4, 0.32);
  K.roof({ cx: hx, cz: (sz0 + sz1) / 2, w: 5, l: 12, eaveY: 3.45, pitch: 0.62, over: 0.6, overL: 0.5, axis: 'x', m: 'schiefer', gm: 'holz' });
  for (let i = 0; i < 6; i++) K.put('holz', [sx0 + 1.5 + i * 1.6, 0.45, sz0 + 2.5], [1.2, 0.9, 1.0], [0, K.rand(-.2, .2), 0], { c: '#e1c46a', bevel: 0.2 });
  // Wachturm-Zinnen und Helm
  K.section(6);
  const [wx, wz] = L.wachturm, wt = 2.3 + 19 * 0.7 + 1.9;
  { const e = 2.1 + 0.3; for (const [ax, az, bx, bz] of [[wx - e, wz + e, wx + e, wz + e], [wx + e, wz + e, wx + e, wz - e], [wx + e, wz - e, wx - e, wz - e], [wx - e, wz - e, wx - e, wz + e]])
    K.crenels(ax, az, bx, bz, wt - 0.05, { w: 1.4, gap: 0.45, h: 0.28, depth: 1.35, m: 'zierstein' });
    for (const [px, pz] of [[wx, wz - 2.45], [wx + 2.45, wz]]) K.put('zierstein', [px, 12.6, pz], [1.3, 1.6, 0.25], [0, pz !== wz ? 0 : Math.PI / 2, 0], { bevel: 0.15 }); }
  // Vorburg-Mauer mit Quaderkrone
  K.section(7);
  K.wall({ x0: -10.8, z0: 92, x1: 10.8, z1: 92, courses: 1, h: 0.5, depth: 1.0, y0: 1.42, minL: 1.0, maxL: 1.4, m: 'quader' });
  const vx = 42, vz0 = 52, vz1 = 92;
  for (const [a, b, c, d] of [[-vx, vz0, -4, vz0], [4, vz0, vx, vz0], [vx, vz0, vx, vz1], [vx, vz1, 11.5, vz1], [-11.5, vz1, -vx, vz1], [-vx, vz1, -vx, vz0]]) {
    K.wall({ x0: a, z0: b, x1: c, z1: d, courses: 3, h: 0.7, depth: 1.1, minL: 1.2, maxL: 1.8 });
    K.wall({ x0: a, z0: b, x1: c, z1: d, courses: 1, h: 0.5, depth: 1.2, minL: 1.2, maxL: 1.7, y0: 2.1, m: 'quader' });
  }
  // Brücke zum Bergfried (Holzsteg vom Rittersaal zum Hocheingang)
  K.section(8);
  const [bfx, bfz] = L.bergfried, ax = bfx + 5.5 + 2.3, bx = x0 - 0.1, dz = -0.0, zB = bfz;
  const yA = yHoch - 0.05, yB = yR - 0.05, n = Math.ceil((bx - ax) / 0.36);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, xx = ax + (bx - ax) * t, yy = yA + (yB - yA) * t; K.put('brett', [xx, yy, zB], [0.33, 0.14, 2.2], [0, 0, Math.atan2(yB - yA, bx - ax)]); }
  for (const s of [-1, 1]) K.beam([ax, yA - 0.25, zB + s * 0.9], [bx, yB - 0.25, zB + s * 0.9], 0.28);
  for (let k = 1; k < 4; k++) { const t = k / 4, xx = ax + (bx - ax) * t, yy = yA + (yB - yA) * t; for (const s of [-1, 1]) K.post(xx, zB + s * 0.9, 0, yy - 0.3, 0.34); K.beam([xx, 0.8, zB - 0.9], [xx, yy - 0.6, zB + 0.9], 0.2); }
  for (const s of [-1, 1]) { const pts = []; for (let k = 0; k <= 6; k++) pts.push([ax + (bx - ax) * k / 6, zB + s * 1.05]); for (let k = 0; k < 6; k++) { const t0 = k / 6, t1 = (k + 1) / 6; K.post(ax + (bx - ax) * t0, zB + s * 1.05, yA + (yB - yA) * t0, yA + (yB - yA) * t0 + 1.05, 0.18, 'holz'); K.beam([ax + (bx - ax) * t0, yA + (yB - yA) * t0 + 1.0, zB + s * 1.05], [ax + (bx - ax) * t1, yA + (yB - yA) * t1 + 1.0, zB + s * 1.05], 0.14, 'holz'); } }
  // Palas-Dach
  K.section(9);
  K.roof({ cx: px, cz: pz, w: 10, l: 28, eaveY: yT, pitch: 0.68, over: 0.8, overL: 0.6, axis: 'x', m: 'schiefer', gm: 'grossquader' });
  // Fahnentürme
  K.section(10);
  for (const fx of [x0, x1]) { K.roundWall({ cx: fx, cz: z0, r: 2.0, y0: 0, courses: 27, h: H, depth: 0.9, minL: 0.9, maxL: 1.1, m: 'zierstein' }); K.roundWall({ cx: fx, cz: z0, r: 2.05, y0: 27 * H, courses: 1, h: 0.5, depth: 1.0, minL: 0.9, maxL: 1.1, m: 'zierstein' }); K.coneRoof({ cx: fx, cz: z0, r: 2.0, y0: 27 * H + 0.5, height: 3.8, m: 'schiefer', over: 0.4 }); }
  // Thronsaal als Flügel nach Süden
  K.section(11);
  const tx0 = px - 4, tx1 = px + 4, tz0 = z1, tz1 = z1 + 8;
  K.rectWalls({ x0: tx0, z0: tz0, x1: tx1, z1: tz1, courses: 18, h: H, y0: 0, minL: 0.9, maxL: 1.4, m: 'zierstein', skip: ['N'], open: { S: [{ u0: 3.4, u1: 4.6, y0: 0, y1: 3.0 }, { u0: 1.5, u1: 2.6, y0: 5, y1: 8.6 }, { u0: 5.4, u1: 6.5, y0: 5, y1: 8.6 }], E: [{ u0: 3.4, u1: 4.6, y0: 5, y1: 8.6 }], W: [{ u0: 3.4, u1: 4.6, y0: 5, y1: 8.6 }] } });
  for (const [gx, gz, ry] of [[tx0 + 2.05, tz1, 0], [tx0 + 5.95, tz1, 0], [tx1, tz0 + 4, 1], [tx0, tz0 + 4, 1]]) for (let k = 0; k < 4; k++) K.put('glas', [gx, 5.5 + k * 0.85, gz], ry ? [0.25, 0.8, 1.0] : [1.0, 0.8, 0.25], [0, 0, 0], { c: K.pick(['#3f7fd0', '#d94a3a', '#e8b93a', '#8a4fc8']), bevel: 0.03 });
  K.crenels(tx0 - 0.1, tz1 + 0.1, tx1 + 0.1, tz1 + 0.1, 18 * H, { w: 1.0, gap: 0.7, h: 0.9, depth: 0.9, m: 'zierstein' });
  // Banner
  K.section(12);
  const tops = [[...L.bergfried, 2.4 + 6 * 0.7 * 0 + 0], ...Object.values(L.towers).map(t => [...t]), [-8, L.ring.z + 4.5], [8, L.ring.z + 4.5], [L.kapelle[0] - 9.5, L.kapelle[1]], [x0, z0], [x1, z0]];
  for (const [bxp, bzp] of tops) { K.put('banner', [bxp + 0.55, 0, bzp], [0.9, 0.7, 0.06], [0, 0, 0], { bevel: 0.02, needTop: true }); }
  // Vergoldung
  K.section(13);
  pyramidRoof(K, px, tz0 + 4, 4.0, 18 * H + 0.9, 4.5, 'gold', 0.5);
  for (const zz of [tz1 + 0.5]) for (let x = tx0; x <= tx1; x += 1.0) K.put('gold', [x, 18 * H - 0.25, zz], [0.85, 0.3, 0.25]);
}

// ---------- Bauordnung ----------
const BUILDINGS = [
  { id: 'feldsteinmauer', name: 'Feldsteinmauer', target: 40, sections: ['Fundament', 'Mauerkrone'], fn: feldsteinmauer },
  { id: 'holzfaellerhuette', name: 'Holzfällerhütte', target: 90, sections: ['Steinsockel', 'Holzwände', 'Schindeldach'], fn: huette },
  { id: 'brunnen', name: 'Brunnen', target: 160, sections: ['Schacht', 'Lehmabdichtung', 'Holzwinde mit Dach'], fn: brunnen },
  { id: 'kalkofen', name: 'Kalkofen', target: 280, sections: ['Feuerraum', 'Ziegelmantel', 'Schornstein', 'Vorratsschuppen'], fn: kalkofen },
  { id: 'wachturm', name: 'Wachturm', target: 450, sections: ['Steinsockel', 'Gemörtelter Schaft', 'Holzplattform', 'Zinnen'], fn: wachturm },
  { id: 'steinmetzhuette', name: 'Steinmetzhütte', target: 700, sections: ['Quaderfundament', 'Werkhalle', 'Lager für Rohsteine', 'Kran-Gerüst'], fn: steinmetz },
  { id: 'schmiede', name: 'Schmiede', target: 1050, sections: ['Fundament', 'Esse', 'Werkstatt mit Eisentor', 'Kohlenlager', 'Dach und Wetterfahne'], fn: schmiede },
  { id: 'kapelle', name: 'Kapelle', target: 1500, sections: ['Fundament', 'Schiff', 'Apsis', 'Glockenturm', 'Buntglasfenster', 'Glocke und Altar'], fn: kapelle },
  { id: 'torhaus', name: 'Torhaus', target: 2100, sections: ['Torpfeiler', 'Torbogen', 'Fallgitter', 'Wehrgang', 'Pechnasen', 'Schieferdach'], fn: torhaus },
  { id: 'bergfried', name: 'Bergfried', target: 3000, sections: ['Sockel', 'Kerker', 'Untergeschoss', 'Hocheingang', 'Wohngeschoss', 'Wachgeschoss', 'Wehrplattform', 'Zinnenkranz', 'Turmhelm', 'Wetterfahne'], fn: bergfried },
  { id: 'ringmauer', name: 'Ringmauer mit Burggraben', target: 4200, sections: ['Nordmauer', 'Ostmauer', 'Südmauer', 'Westmauer', 'Eckturm Nordwest', 'Eckturm Nordost', 'Eckturm Südost', 'Anschluss Wachturm', 'Anschluss Torhaus', 'Wehrgang', 'Schießscharten', 'Wappen und Zinnen', 'Burggraben Süd', 'Burggraben Nord'], fn: ringmauer },
  { id: 'zugbruecke', name: 'Zugbrücke', target: 300, sections: ['Brückenpfeiler', 'Tragbalken', 'Bohlenbelag', 'Klappe', 'Ketten und Winde', 'Geländer und Vortor'], fn: zugbruecke },
  { id: 'grosse_burg', name: 'Große Burg', target: 5700, sections: ['Burghof-Pflaster', 'Palas-Fundament', 'Palas-Erdgeschoss', 'Rittersaal', 'Küche', 'Stallungen (Ausbau Holzfällerhütte)', 'Wachturm-Zinnen (Ausbau)', 'Vorburg-Mauer mit Quaderkrone (Ausbau)', 'Brücke zum Bergfried', 'Palas-Dach', 'Fahnentürme', 'Thronsaal', 'Banner an allen Türmen', 'Vergoldung des Thronsaals'], fn: grosseBurg },
];

// Material erst ab dem Gebäude, in dem es freigeschaltet wird
const UNLOCK = { stein: 1, stein_d: 1, holz: 2, balken: 2, brett: 2, lehm: 3, ziegel: 4, feuer: 4, quader: 6, eisen: 7, glas: 8, schiefer: 9, grossquader: 10, zierstein: 11, eiche: 12, gold: 13, banner: 13 };
const FALLBACK = { eisen: 'balken', glas: 'stein_d', zierstein: 'quader', grossquader: 'quader', schiefer: 'brett', quader: 'stein', ziegel: 'stein', feuer: 'stein_d', eiche: 'brett', gold: 'zierstein', banner: 'brett', lehm: 'stein' };
function recolor(p, m, j) { const pal = PALETTE[m]; return { ...p, m, c: pal[j % pal.length] }; }
function applyMaterialRules(B, num, pieces) {
  return pieces.map((p, j) => {
    let m = p.m;
    if (B.id === 'zugbruecke' && m === 'brett') m = 'eiche';
    if (B.id === 'ringmauer' && B.sections[p.sec] === 'Wappen und Zinnen' && (m === 'stein' || m === 'stein_d' || m === 'quader')) m = 'zierstein';
    while ((UNLOCK[m] ?? 1) > num) m = FALLBACK[m];
    return m === p.m ? p : recolor(p, m, j);
  });
}
// Abschnitte gleich groß schneiden, damit jede Meisterrolle etwa gleich lange dauert
function evenSections(names, pieces) {
  const k = names.length, n = pieces.length, out = [];
  for (let c = 0; c < k; c++) {
    const from = Math.round(c * n / k), to = Math.round((c + 1) * n / k) - 1;
    const cnt = new Map(); for (let j = from; j <= to; j++) { const nm = names[pieces[j].sec]; cnt.set(nm, (cnt.get(nm) || 0) + 1); }
    const size = to - from + 1;
    let main = [...cnt.entries()].filter(([, v]) => v >= size * 0.25).map(([nm]) => nm).slice(0, 2);
    if (!main.length) main = [[...cnt.entries()].sort((a, b) => b[1] - a[1])[0][0]];
    out.push({ name: main.join(' · '), from, to });
  }
  const seen = new Map(); out.forEach(s => seen.set(s.name, (seen.get(s.name) || 0) + 1));
  const idx = new Map(); out.forEach(s => { if (seen.get(s.name) > 1) { const t = (idx.get(s.name) || 0) + 1; idx.set(s.name, t); s.name = `${s.name} (Teil ${t})`; } });
  return out;
}

function generateBlueprints() {
  const out = []; let yHoch = 12;
  const all = [];
  BUILDINGS.forEach((B, i) => {
    const K = makeKit(1000 + i * 77);
    const res = B.fn(K, yHoch); if (B.id === 'bergfried') yHoch = res;
    let pieces = K.out.filter(p => p.sec >= 0);
    // Banner: Stange auf die höchste Stelle des jeweiligen Turms
    pieces = pieces.flatMap(p => {
      if (!p.needTop) return [p];
      let top = 0; for (const q of all) if (Math.abs(q.p[0] - (p.p[0] - 0.55)) < 1.2 && Math.abs(q.p[2] - p.p[2]) < 1.2) top = Math.max(top, q.p[1] + q.s[1] / 2);
      const x = p.p[0] - 0.55, z = p.p[2];
      return [{ ...p, m: 'eisen', c: '#4b4f56', p: [x, top + 1.1, z], s: [0.1, 2.2, 0.1], needTop: undefined }, { ...p, p: [x + 0.5, top + 1.8, z], needTop: undefined }];
    });
    pieces.sort((a, b) => (a.sec - b.sec) || (a.p[1] - a.s[1] / 2) - (b.p[1] - b.s[1] / 2));
    pieces = applyMaterialRules(B, i + 1, pieces);
    const sections = evenSections(B.sections, pieces);
    const blocks = pieces.map(({ m, p, s, r, c, bevel, glow }) => ({ m, p: p.map(v => +v.toFixed(3)), s: s.map(v => +v.toFixed(3)), r: r.map(v => +v.toFixed(4)), c, ...(bevel !== undefined ? { b: bevel } : {}), ...(glow ? { g: 1 } : {}) }));
    all.push(...pieces);
    out.push({ id: B.id, number: i + 1, name: B.name, target: B.target, sections, blocks });
  });
  return { unit: 0.6, figureHeight: 2.7, rotationOrder: 'YXZ', layout: LAYOUT, buildings: out };
}
