// ============================================================================
// PORT 1:1 TỪ tulip_bouquet.py SANG ENGINE 3D THỜI GIAN THỰC (TypedArray SoA)
// Khớp nguyên bản hình khối, màu sắc, ký tự code, đổ bóng, AO, tia nắng
// + Hoạt ảnh dựng hoa theo video TikTok + Xoay 3D tương tác chuột/cảm ứng
// ============================================================================

const WIDTH = 540;
const HEIGHT = 960;
const BACKGROUND = [5, 5, 5];
const SEED = 7;

const TULIPS = [
  [0.05, -1.05], [-1.00, -0.85], [0.98, -0.72],
  [-1.60, -0.15], [1.55, -0.15], [-0.52, -0.20],
  [0.55, -0.15], [-1.12, 0.62], [1.08, 0.66],
  [0.08, 0.62], [-0.45, 1.25], [0.62, 1.30],
];

const TULIP_HEIGHT = 1.24;
const TULIP_WIDTH = 1.16;
const DEW_PER_PETAL = 3;
const LEAF_COUNT = 20;
const SPRAY_COUNT = 40;
const BLOSSOMS_PER_SPRAY = 11;

const TURN_ANGLE = -22.77;
const SWAY = 0.05;
const LEAN = 4.570;
const BREATH = 0.22;
const CAMERA_TILT = 20.0;
const CAMERA_DISTANCE = 17.0;
const VIEW_WIDTH = 5.7;
const CENTER_HEIGHT = -0.08; // đẩy cao thêm để dòng "I love you" hoàn toàn không chạm đuôi ruy-băng

const SUN_SHADOW = 0.30;
const SUN_SHIFT = -0.891;
const DUST_COUNT = 70;
const DUST_SIZE = 14;
const RAY_LIGHT = 0.30;

const PETAL_COUNT = 30;
const PETAL_SIZE_LO = 0.17;
const PETAL_SIZE_HI = 0.30;

const CELL_FILL = 0.56;
const BRIGHTNESS = 1.55;
const OUTLINE = 0.52;
const OCCLUSION = 0.62;
const TRANSLUCENCY = 0.42;

const PETAL_PINK = [246, 112, 146];
const PETAL_DEEP = [206, 30, 86];
const PETAL_PALE = [255, 230, 226];
const PETAL_BASE = [244, 226, 170];
const STEM_COLOR = [112, 150, 70];
const LEAF_LIGHT = [116, 160, 66];
const LEAF_DARK = [22, 56, 26];
const TWIG_COLOR = [116, 136, 60];
const BLOSSOM_COLORS = [
  [255, 246, 224],
  [255, 246, 224],
  [236, 150, 168],
  [188, 196, 134],
];
const PAPER_LIGHT = [250, 228, 196];
const PAPER_DARK = [150, 108, 76];
const RIBBON_LIGHT = [255, 176, 180];
const RIBBON_DARK = [176, 78, 92];
const SUN_COLOR = [255, 232, 198];
const SHADE_COLOR = [228, 184, 170];
const DUST_COLOR = [255, 206, 130];
const RAY_COLOR = [255, 176, 104];
const ANTHER_COLOR = [92, 62, 40];
const PISTIL_COLOR = [222, 218, 132];

const HUD_COLOR = "rgb(190,190,190)";
const HUD_DIM = "rgb(130,130,130)";
const FONT_FAMILY = "Consolas, 'JetBrains Mono', 'Courier New', monospace";

const EMPTY_M = 0;
const TULIP_M = 1;
const STEM_M = 2;
const LEAF_M = 3;
const BLOSSOM_M = 4;
const PAPER_M = 5;
const RIBBON_M = 6;
const PETAL_M = 7;

const TOKENS = [
  [" ", " ", " "],
  ["(;)", "tulip()", "tulip{}bloom()"],
  ["|;", "stem|", "stem()"],
  [";,", "leaf;", "leaf()"],
  ["*", "*o", "@*"],
  [":;", "wrap=", "paper[]="],
  ["=-", "bow()", "ribbon[]"],
  ["~", "petal", "petal"],
];

const MAT_SHINE = new Float32Array([0, 0.10, 0.08, 0.12, 0.05, 0.08, 0.40, 0.10]);
const MAT_AMBIENT = new Float32Array([0, 0.50, 0.42, 0.36, 0.66, 0.42, 0.50, 0.60]);

// Hệ số đa thức bậc 4 khớp chính xác np.polyfit(knots, closed/opened-closed, 4) từ tulip_bouquet.py
const POLY_CLOSED = [-2.21232724, 5.21573741, -5.07820041, 2.11479023, 0.04];
const POLY_DELTA = [0.06504725, 0.45346359, -0.6106497, 0.36213887, 0.0];

const TAU = Math.PI * 2;
const KNOT_X = 0.0;
const KNOT_Y = -2.30;
const KNOT_Z = 0.0;

const _klLen = Math.hypot(-0.62, 0.55, 0.56);
const KEY_LX = -0.62 / _klLen;
const KEY_LY = 0.55 / _klLen;
const KEY_LZ = 0.56 / _klLen;

// ============================================================================
// HÀM TOÁN HỌC & PRNG
// ============================================================================
function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let spare = null;
  return {
    uniform: (lo = 0, hi = 1) => lo + (hi - lo) * next(),
    integers: (n) => Math.floor(next() * n),
    normal: () => {
      if (spare !== null) {
        const v = spare;
        spare = null;
        return v;
      }
      let u = 0;
      let v = 0;
      while (u === 0) u = next();
      while (v === 0) v = next();
      const mag = Math.sqrt(-2.0 * Math.log(u));
      spare = mag * Math.sin(TAU * v);
      return mag * Math.cos(TAU * v);
    },
    random: next,
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(lo, hi, x) {
  const t = clamp((x - lo) / (hi - lo || 1e-9), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t) {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

function easeInOutCubic(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function polyval(coeffs, x) {
  let r = 0;
  for (let i = 0; i < coeffs.length; i++) r = r * x + coeffs[i];
  return r;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z) || 1e-9;
  return [x / l, y / l, z / l];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}

function domeHeight(x, z) {
  return 1.55 - 0.24 * x * x - 0.62 * z;
}

function flowerFrame(axis, spin) {
  const ref = Math.abs(axis[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
  const s0 = cross3(ref[0], ref[1], ref[2], axis[0], axis[1], axis[2]);
  const side = norm3(s0[0], s0[1], s0[2]);
  const other = cross3(side[0], side[1], side[2], axis[0], axis[1], axis[2]);
  const c = Math.cos(spin);
  const s = Math.sin(spin);
  return [
    [c * side[0] + s * other[0], c * side[1] + s * other[1], c * side[2] + s * other[2]],
    [axis[0], axis[1], axis[2]],
    [c * other[0] - s * side[0], c * other[1] - s * side[1], c * other[2] - s * side[2]],
  ];
}

// Tương đương v @ frame trong NumPy (row vector nhân ma trận 3x3)
function applyRowFrame(x, y, z, f) {
  return [
    x * f[0][0] + y * f[1][0] + z * f[2][0],
    x * f[0][1] + y * f[1][1] + z * f[2][1],
    x * f[0][2] + y * f[1][2] + z * f[2][2],
  ];
}

function bezier(p0, p1, p2, p3, n) {
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0;
    const u = 1 - t;
    const b0 = u * u * u;
    const b1 = 3 * u * u * t;
    const b2 = 3 * u * t * t;
    const b3 = t * t * t;
    out[i * 3] = b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0];
    out[i * 3 + 1] = b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1];
    out[i * 3 + 2] = b0 * p0[2] + b1 * p1[2] + b2 * p2[2] + b3 * p3[2];
  }
  return out;
}

function pathLength(path) {
  const n = path.length / 3;
  let sum = 0;
  for (let i = 1; i < n; i++) {
    const dx = path[i * 3] - path[(i - 1) * 3];
    const dy = path[i * 3 + 1] - path[(i - 1) * 3 + 1];
    const dz = path[i * 3 + 2] - path[(i - 1) * 3 + 2];
    sum += Math.hypot(dx, dy, dz);
  }
  return sum;
}

function resample(path, nOut) {
  const nIn = path.length / 3;
  const out = new Float32Array(nOut * 3);
  for (let i = 0; i < nOut; i++) {
    const pos = nOut > 1 ? (i / (nOut - 1)) * (nIn - 1) : 0;
    const lo = Math.floor(pos);
    const hi = Math.min(nIn - 1, lo + 1);
    const frac = pos - lo;
    out[i * 3] = path[lo * 3] + (path[hi * 3] - path[lo * 3]) * frac;
    out[i * 3 + 1] = path[lo * 3 + 1] + (path[hi * 3 + 1] - path[lo * 3 + 1]) * frac;
    out[i * 3 + 2] = path[lo * 3 + 2] + (path[hi * 3 + 2] - path[lo * 3 + 2]) * frac;
  }
  return out;
}

// Tính pháp tuyến lưới (R, C) tương đương np.gradient(grid, axis=0) x np.gradient(grid, axis=1)
function computeSheetNormals(grid, R, C) {
  const nrm = new Float32Array(R * C * 3);
  for (let r = 0; r < R; r++) {
    const r0 = r === 0 ? 0 : r - 1;
    const r1 = r === R - 1 ? R - 1 : r + 1;
    const drScale = r === 0 || r === R - 1 ? 1.0 : 0.5;
    for (let c = 0; c < C; c++) {
      const c0 = c === 0 ? 0 : c - 1;
      const c1 = c === C - 1 ? C - 1 : c + 1;
      const dcScale = c === 0 || c === C - 1 ? 1.0 : 0.5;

      const iR0 = (r0 * C + c) * 3;
      const iR1 = (r1 * C + c) * 3;
      const iC0 = (r * C + c0) * 3;
      const iC1 = (r * C + c1) * 3;

      const ux = (grid[iR1] - grid[iR0]) * drScale;
      const uy = (grid[iR1 + 1] - grid[iR0 + 1]) * drScale;
      const uz = (grid[iR1 + 2] - grid[iR0 + 2]) * drScale;
      const vx = (grid[iC1] - grid[iC0]) * dcScale;
      const vy = (grid[iC1 + 1] - grid[iC0 + 1]) * dcScale;
      const vz = (grid[iC1 + 2] - grid[iC0 + 2]) * dcScale;

      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1e-9;
      const o = (r * C + c) * 3;
      nrm[o] = nx / l;
      nrm[o + 1] = ny / l;
      nrm[o + 2] = nz / l;
    }
  }
  return nrm;
}

function buildTube(path, radii, spacing) {
  const n = Math.max(3, Math.floor(pathLength(path) / spacing));
  const center = resample(path, n);
  const rArr = new Float32Array(n);
  let rMax = 0;
  for (let i = 0; i < n; i++) {
    const f = n > 1 ? i / (n - 1) : 0;
    let rv;
    if (radii.length === 1) {
      rv = radii[0];
    } else {
      const p = f * (radii.length - 1);
      const lo = Math.floor(p);
      const hi = Math.min(radii.length - 1, lo + 1);
      rv = radii[lo] + (radii[hi] - radii[lo]) * (p - lo);
    }
    rArr[i] = rv;
    if (rv > rMax) rMax = rv;
  }
  const m = Math.max(6, Math.floor((TAU * rMax) / spacing));
  const pos = new Float32Array(n * m * 3);
  const nrm = new Float32Array(n * m * 3);

  for (let i = 0; i < n; i++) {
    const i0 = i === 0 ? 0 : i - 1;
    const i1 = i === n - 1 ? n - 1 : i + 1;
    const sc = i === 0 || i === n - 1 ? 1 : 0.5;
    const tan = norm3(
      (center[i1 * 3] - center[i0 * 3]) * sc,
      (center[i1 * 3 + 1] - center[i0 * 3 + 1]) * sc,
      (center[i1 * 3 + 2] - center[i0 * 3 + 2]) * sc
    );
    const sRaw = cross3(tan[0], tan[1], tan[2], 0.31, 0.22, 0.92);
    const side = norm3(sRaw[0], sRaw[1], sRaw[2]);
    const up = cross3(side[0], side[1], side[2], tan[0], tan[1], tan[2]);
    const rv = rArr[i];
    const cx = center[i * 3];
    const cy = center[i * 3 + 1];
    const cz = center[i * 3 + 2];

    for (let j = 0; j < m; j++) {
      const a = (j / m) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const nx = side[0] * ca + up[0] * sa;
      const ny = side[1] * ca + up[1] * sa;
      const nz = side[2] * ca + up[2] * sa;
      const o = (i * m + j) * 3;
      nrm[o] = nx;
      nrm[o + 1] = ny;
      nrm[o + 2] = nz;
      pos[o] = cx + nx * rv;
      pos[o + 1] = cy + ny * rv;
      pos[o + 2] = cz + nz * rv;
    }
  }
  return { pos, nrm, count: n * m };
}

// ============================================================================
// XÂY DỰNG BÓ HOA 3D (Structure of Arrays - 0 phân bổ bộ nhớ khi render)
// ============================================================================
function buildBouquet(spacing) {
  const rng = makeRng(SEED);
  const grain = makeRng(SEED + 2);

  // Mảng động gom điểm 1 lần rồi đóng gói vào TypedArray phẳng
  const offArr = [];
  const locArr = [];
  const opnArr = [];
  const nrmArr = [];
  const nrmOpnArr = [];
  const colArr = [];
  const matArr = [];
  const itemArr = [];
  const itemKinds = [];

  function newItem(kind) {
    itemKinds.push(kind);
    return itemKinds.length - 1;
  }

  function pushPt(itIdx, ox, oy, oz, lx, ly, lz, dx, dy, dz, nx, ny, nz, nox, noy, noz, r, g, b, mat) {
    offArr.push(ox, oy, oz);
    locArr.push(lx, ly, lz);
    opnArr.push(dx, dy, dz);
    nrmArr.push(nx, ny, nz);
    nrmOpnArr.push(nox, noy, noz);
    colArr.push(r, g, b);
    matArr.push(mat);
    itemArr.push(itIdx);
  }

  // 1) _paper() — 2 lớp giấy gói kraft + chân váy giấy dưới eo
  {
    const it = newItem(PAPER_M);
    const layers = [
      [5, 0.5],
      [7, 0.1],
    ];
    for (let layer = 0; layer < 2; layer++) {
      const [corners, turn] = layers[layer];
      const A = Math.max(8, Math.floor((TAU * 2.6) / spacing));
      const S = Math.max(8, Math.floor(5.8 / spacing));
      const grid = new Float32Array(S * A * 3);
      const keep = new Uint8Array(S * A);
      const cR = new Float32Array(S * A);
      const cG = new Float32Array(S * A);
      const cB = new Float32Array(S * A);

      for (let is = 0; is < S; is++) {
        const s = S > 1 ? is / (S - 1) : 0;
        for (let ia = 0; ia < A; ia++) {
          const a = -Math.PI + (ia / A) * TAU;
          const side = Math.abs(a) / Math.PI;
          const wMod = (((a / TAU) * corners + turn) % 1.0 + 1.0) % 1.0;
          const wedge = Math.abs(wMod * 2 - 1);
          const limit = 0.35 + 0.50 * smoothstep(0.0, 0.55, side) + 0.10 * smoothstep(0.5, 1.0, side);
          const q = s * (limit + 0.12 * wedge * smoothstep(0.05, 0.3, side) - 0.05 * layer);
          const fold = Math.sin(a * 9 + 1.4 * layer) + 0.5 * Math.sin(a * 16 + 2.0);
          const lip = smoothstep(0.80, 1.0, s) * (1.0 - smoothstep(0.35, 0.75, side));
          let r = 0.30 + 2.35 * Math.pow(Math.max(0, q), 0.80) + 0.10 * layer * smoothstep(0.1, 0.5, q) + 0.14 * lip;
          r += 0.055 * fold * smoothstep(0.0, 0.2, q) * (1 - 0.6 * q);
          const y = 5.0 * q - 0.16 * lip * lip;

          const idx = is * A + ia;
          grid[idx * 3] = r * Math.sin(a);
          grid[idx * 3 + 1] = y;
          grid[idx * 3 + 2] = r * Math.cos(a);

          const tone = clamp(0.66 + 0.16 * fold * (1 - 0.6 * q) + 0.10 * s - 0.35 * Math.exp(-Math.pow(q / 0.07, 2)), 0, 1);
          let rr = PAPER_DARK[0] + (PAPER_LIGHT[0] - PAPER_DARK[0]) * tone;
          let gg = PAPER_DARK[1] + (PAPER_LIGHT[1] - PAPER_DARK[1]) * tone;
          let bb = PAPER_DARK[2] + (PAPER_LIGHT[2] - PAPER_DARK[2]) * tone;
          const rim = 0.8 * smoothstep(0.975, 0.99, s);
          rr += (255 - rr) * rim;
          gg += (244 - gg) * rim;
          bb += (216 - bb) * rim;
          cR[idx] = rr;
          cG[idx] = gg;
          cB[idx] = bb;

          const hidden = layer === 1 && side > 0.62 && s < 0.80;
          keep[idx] = hidden ? 0 : 1;
        }
      }
      const nrm = computeSheetNormals(grid, S, A);
      for (let i = 0; i < S * A; i++) {
        if (!keep[i]) continue;
        const o = i * 3;
        pushPt(
          it,
          grid[o], grid[o + 1], grid[o + 2],
          0, 0, 0,
          0, 0, 0,
          nrm[o], nrm[o + 1], nrm[o + 2],
          nrm[o], nrm[o + 1], nrm[o + 2],
          cR[i], cG[i], cB[i],
          PAPER_M
        );
      }
    }

    // Chân váy giấy gói xòe dưới eo nơ
    const A2 = Math.max(8, Math.floor((TAU * 1.4) / spacing));
    const S2 = Math.max(6, Math.floor(2.5 / spacing));
    const grid2 = new Float32Array(S2 * A2 * 3);
    const keep2 = new Uint8Array(S2 * A2);
    const c2R = new Float32Array(S2 * A2);
    const c2G = new Float32Array(S2 * A2);
    const c2B = new Float32Array(S2 * A2);
    for (let is = 0; is < S2; is++) {
      const s = S2 > 1 ? is / (S2 - 1) : 0;
      for (let ia = 0; ia < A2; ia++) {
        const a = (ia / A2) * TAU;
        const fold = Math.sin(a * 7) + 0.5 * Math.sin(a * 12 + 1.0);
        const r = (0.30 + 0.72 * Math.sin((Math.PI / 2) * Math.pow(s, 0.8))) * (1 + 0.10 * fold * (1 - 0.4 * s));
        const idx = is * A2 + ia;
        grid2[idx * 3] = r * Math.sin(a);
        grid2[idx * 3 + 1] = -1.75 * s + 0.05 * fold * s;
        grid2[idx * 3 + 2] = r * Math.cos(a);
        const tone = clamp(0.55 + 0.26 * fold + 0.15 * s, 0, 1);
        c2R[idx] = PAPER_DARK[0] + (PAPER_LIGHT[0] - PAPER_DARK[0]) * tone;
        c2G[idx] = PAPER_DARK[1] + (PAPER_LIGHT[1] - PAPER_DARK[1]) * tone;
        c2B[idx] = PAPER_DARK[2] + (PAPER_LIGHT[2] - PAPER_DARK[2]) * tone;
        keep2[idx] = Math.cos(a) > -0.55 ? 1 : 0;
      }
    }
    const nrm2 = computeSheetNormals(grid2, S2, A2);
    for (let i = 0; i < S2 * A2; i++) {
      if (!keep2[i]) continue;
      const o = i * 3;
      pushPt(
        it,
        grid2[o], grid2[o + 1], grid2[o + 2],
        0, 0, 0,
        0, 0, 0,
        nrm2[o], nrm2[o + 1], nrm2[o + 2],
        nrm2[o], nrm2[o + 1], nrm2[o + 2],
        c2R[i], c2G[i], c2B[i],
        PAPER_M
      );
    }
  }

  // 2) _ribbon() — đai eo, 2 tai nơ, 2 đuôi rủ, nút thắt 900 điểm
  {
    const it = newItem(RIBBON_M);
    const A = Math.max(8, Math.floor((TAU * 0.5) / spacing));
    const H = Math.max(6, Math.floor(0.30 / spacing));
    const bGrid = new Float32Array(H * A * 3);
    const bTone = new Float32Array(H);
    for (let ih = 0; ih < H; ih++) {
      const h = H > 1 ? -1 + (2 * ih) / (H - 1) : 0;
      bTone[ih] = 0.6 + 0.3 * Math.cos(h * 7);
      for (let ia = 0; ia < A; ia++) {
        const a = (ia / A) * TAU;
        const o = (ih * A + ia) * 3;
        bGrid[o] = 0.40 * Math.sin(a);
        bGrid[o + 1] = 0.13 * h;
        bGrid[o + 2] = 0.40 * Math.cos(a);
      }
    }
    const bNrm = computeSheetNormals(bGrid, H, A);
    for (let ih = 0; ih < H; ih++) {
      const tn = bTone[ih];
      const rr = RIBBON_DARK[0] + (RIBBON_LIGHT[0] - RIBBON_DARK[0]) * tn;
      const gg = RIBBON_DARK[1] + (RIBBON_LIGHT[1] - RIBBON_DARK[1]) * tn;
      const bb = RIBBON_DARK[2] + (RIBBON_LIGHT[2] - RIBBON_DARK[2]) * tn;
      for (let ia = 0; ia < A; ia++) {
        const o = (ih * A + ia) * 3;
        pushPt(it, 0, 0, 0, bGrid[o], bGrid[o + 1], bGrid[o + 2], 0, 0, 0, bNrm[o], bNrm[o + 1], bNrm[o + 2], bNrm[o], bNrm[o + 1], bNrm[o + 2], rr, gg, bb, RIBBON_M);
      }
    }

    const frontZ = 0.46;
    const frontY = 0.02;
    for (const sign of [-1, 1]) {
      const loop = bezier([0, 0, 0], [sign * 1.25, 0.95, 0.20], [sign * 1.75, -0.70, 0.34], [0, 0, 0.10], 80);
      const tail = bezier([0, 0, 0.05], [sign * 0.35, -0.50, 0.42], [sign * 0.50, -1.15, 0.75], [sign * 1.05, -2.05, 0.80], 60);
      for (const [path, width] of [[loop, 0.14], [tail, 0.15]]) {
        const n = Math.max(6, Math.floor((pathLength(path) / spacing) * 1.2));
        const center = resample(path, n);
        const V = Math.max(7, Math.floor((2 * width) / spacing * 1.2));
        const rGrid = new Float32Array(n * V * 3);
        const rR = new Float32Array(n * V);
        const rG = new Float32Array(n * V);
        const rB = new Float32Array(n * V);
        for (let i = 0; i < n; i++) {
          const t = n > 1 ? i / (n - 1) : 0;
          const i0 = i === 0 ? 0 : i - 1;
          const i1 = i === n - 1 ? n - 1 : i + 1;
          const sc = i === 0 || i === n - 1 ? 1 : 0.5;
          const gx = (center[i1 * 3] - center[i0 * 3]) * sc;
          const gy = (center[i1 * 3 + 1] - center[i0 * 3 + 1]) * sc;
          const gz = (center[i1 * 3 + 2] - center[i0 * 3 + 2]) * sc;
          const fl = cross3(gx, gy, gz, 0, 0, 1);
          const flat = norm3(fl[0], fl[1], fl[2]);
          const across = norm3(0.8 * flat[0], 0.8 * flat[1], 0.8 * flat[2] + 0.5);
          const w = width * (0.35 + 0.65 * smoothstep(0, 0.2, t));
          for (let j = 0; j < V; j++) {
            const v = V > 1 ? -1 + (2 * j) / (V - 1) : 0;
            const idx = i * V + j;
            rGrid[idx * 3] = center[i * 3] + across[0] * w * v;
            rGrid[idx * 3 + 1] = frontY + center[i * 3 + 1] + across[1] * w * v;
            rGrid[idx * 3 + 2] = frontZ + center[i * 3 + 2] + across[2] * w * v;
            const tone = clamp(0.55 + 0.35 * Math.sin(9 * t + sign) + 0.25 * Math.pow(Math.abs(v), 4), 0, 1);
            rR[idx] = RIBBON_DARK[0] + (RIBBON_LIGHT[0] - RIBBON_DARK[0]) * tone;
            rG[idx] = RIBBON_DARK[1] + (RIBBON_LIGHT[1] - RIBBON_DARK[1]) * tone;
            rB[idx] = RIBBON_DARK[2] + (RIBBON_LIGHT[2] - RIBBON_DARK[2]) * tone;
          }
        }
        const rNrm = computeSheetNormals(rGrid, n, V);
        for (let i = 0; i < n * V; i++) {
          const o = i * 3;
          pushPt(it, 0, 0, 0, rGrid[o], rGrid[o + 1], rGrid[o + 2], 0, 0, 0, rNrm[o], rNrm[o + 1], rNrm[o + 2], rNrm[o], rNrm[o + 1], rNrm[o + 2], rR[i], rG[i], rB[i], RIBBON_M);
        }
      }
    }

    // Nút thắt giữa nơ 900 điểm
    for (let i = 0; i < 900; i++) {
      const n = norm3(grain.normal(), grain.normal(), grain.normal());
      pushPt(
        it,
        0, 0, 0,
        n[0] * 0.15, frontY + n[1] * 0.14, frontZ + 0.08 + n[2] * 0.10,
        0, 0, 0,
        n[0], n[1], n[2],
        n[0], n[1], n[2],
        RIBBON_LIGHT[0], RIBBON_LIGHT[1], RIBBON_LIGHT[2],
        RIBBON_M
      );
    }
  }

  function addStem(it, endX, endY, endZ, radius, color) {
    const ex = endX - KNOT_X;
    const ey = endY - KNOT_Y;
    const ez = endZ - KNOT_Z;
    const path = bezier([0, 0, 0], [ex * 0.15, ey * 0.35, ez * 0.15], [ex * 0.75, ey * 0.68, ez * 0.75], [ex, ey, ez], 40);
    const t = buildTube(path, [radius], spacing);
    for (let i = 0; i < t.count; i++) {
      const o = i * 3;
      pushPt(it, t.pos[o], t.pos[o + 1], t.pos[o + 2], 0, 0, 0, 0, 0, 0, t.nrm[o], t.nrm[o + 1], t.nrm[o + 2], t.nrm[o], t.nrm[o + 1], t.nrm[o + 2], color[0], color[1], color[2], STEM_M);
    }
    return path;
  }

  // 3) 12 bông tulip — chính xác 1:1 hàm _tulip()
  for (const [bx, bz] of TULIPS) {
    const it = newItem(TULIP_M);
    const baseY = domeHeight(bx, bz);
    const size = rng.uniform(0.88, 1.10);
    const deep = rng.uniform(0.0, 0.55);
    const loose = rng.uniform(0.35, 1.0);
    const path = addStem(it, bx, baseY, bz, 0.055, STEM_COLOR);

    const pLast = (path.length / 3 - 1) * 3;
    const pPrev = (path.length / 3 - 6) * 3;
    const tipX = path[pLast];
    const tipY = path[pLast + 1];
    const tipZ = path[pLast + 2];
    const d0 = norm3(tipX - path[pPrev], tipY - path[pPrev + 1], tipZ - path[pPrev + 2]);
    const axis = norm3(
      d0[0] + rng.uniform(-0.20, 0.20),
      d0[1] + rng.uniform(-0.20, 0.20),
      d0[2] + rng.uniform(-0.20, 0.20) + 0.12
    );
    const frame = flowerFrame(axis, rng.uniform(0, TAU));

    const S = Math.max(6, Math.floor((1.25 * TULIP_HEIGHT) / spacing));
    const U = Math.max(6, Math.floor(1.15 / spacing));
    const sVals = new Float32Array(S);
    const uVals = new Float32Array(U);
    const outline = new Float32Array(S);
    for (let is = 0; is < S; is++) {
      const s = S > 1 ? is / (S - 1) : 0;
      sVals[is] = s;
      outline[is] = Math.pow(Math.sin(Math.PI * (0.15 + 0.62 * s)), 0.65) * Math.pow(Math.max(0, 1 - Math.pow(s, 6)), 0.55);
    }
    for (let iu = 0; iu < U; iu++) uVals[iu] = U > 1 ? -1 + (2 * iu) / (U - 1) : 0;

    for (let petal = 0; petal < 6; petal++) {
      const outer = petal % 2 === 0;
      const turn = rng.uniform(-0.10, 0.10);
      const tall = rng.uniform(0.93, 1.06);
      const lean = rng.uniform(-0.03, 0.05);
      const wave = rng.uniform(0, TAU);
      const span = (62 * Math.PI) / 180;

      const gridC = new Float32Array(S * U * 3);
      const gridO = new Float32Array(S * U * 3);
      const cR = new Float32Array(S * U);
      const cG = new Float32Array(S * U);
      const cB = new Float32Array(S * U);

      for (let is = 0; is < S; is++) {
        const s = sVals[is];
        const baseClosed = polyval(POLY_CLOSED, s);
        const baseDelta = polyval(POLY_DELTA, s);
        const s2 = s * s;
        const s5 = s2 * s2 * s;
        const s6 = s5 * s;
        const sinPiS = Math.sin(Math.PI * s);
        const smooth1 = smoothstep(1.0, 0.6, s);
        const smooth2 = smoothstep(0.98, 0.40, s);
        const smooth3 = smoothstep(0.55, 1.0, s);
        const smooth4 = smoothstep(0.95, 0.5, s) * smoothstep(0.1, 0.3, s);
        const smooth5 = smoothstep(0.22, 0.02, s);
        const smooth6 = smoothstep(0.98, 0.70, s);
        const hBase = TULIP_HEIGHT * tall * s * (outer ? 1.0 : 1.04);

        for (let iu = 0; iu < U; iu++) {
          const u = uVals[iu];
          const absU = Math.abs(u);
          const angle = (TAU * petal) / 6 + turn + span * outline[is] * u;
          const ca = Math.cos(angle);
          const sa = Math.sin(angle);
          const mulU = (outer ? 1.07 : 0.90) + 0.060 * u - 0.07 * u * u;
          const rib = 0.020 * Math.exp(-Math.pow(u / 0.10, 2)) * sinPiS + 0.010 * Math.cos(u * 11) * sinPiS;
          const ripple = 0.012 * Math.sin(5 * u + wave) * absU;

          // Closed
          const rc = (baseClosed * TULIP_WIDTH) * mulU + rib + ripple * s5;
          const wc = applyRowFrame(rc * ca * size, hBase * size, rc * sa * size, frame);
          // Opened
          const ro = ((baseClosed + loose * baseDelta) * TULIP_WIDTH) * mulU + lean * loose * s2 + rib + (ripple + 0.05 * loose * (1 - u * u)) * s5;
          const ho = hBase - 0.035 * loose * s6;
          const wo = applyRowFrame(ro * ca * size, ho * size, ro * sa * size, frame);

          const idx = is * U + iu;
          gridC[idx * 3] = wc[0];
          gridC[idx * 3 + 1] = wc[1];
          gridC[idx * 3 + 2] = wc[2];
          gridO[idx * 3] = wo[0];
          gridO[idx * 3 + 1] = wo[1];
          gridO[idx * 3 + 2] = wo[2];

          const border = 0.70 + 0.07 * Math.sin(17 * s + wave) + 0.05 * Math.sin(31 * s + 2 * wave * Math.sign(u)) - 0.30 * smooth3;
          const flame = smoothstep(border + 0.20, border - 0.22, absU);
          const flMix = flame * (0.55 + 0.45 * smooth1);
          let rr = PETAL_PALE[0] + (PETAL_PINK[0] - PETAL_PALE[0]) * flMix;
          let gg = PETAL_PALE[1] + (PETAL_PINK[1] - PETAL_PALE[1]) * flMix;
          let bb = PETAL_PALE[2] + (PETAL_PINK[2] - PETAL_PALE[2]) * flMix;

          const heart = Math.exp(-Math.pow(u / (0.48 - 0.22 * s), 2)) * smooth2;
          const hMix = clamp(0.72 * heart + deep * 0.45 * flame, 0, 1);
          rr += (PETAL_DEEP[0] - rr) * hMix;
          gg += (PETAL_DEEP[1] - gg) * hMix;
          bb += (PETAL_DEEP[2] - bb) * hMix;

          const vein = Math.pow(0.5 + 0.5 * Math.cos(u * 14 * (1 - 0.2 * s) + 0.5 * Math.sin(5 * s + wave)), 3);
          const vMix = 0.30 * vein * flame;
          rr += (PETAL_DEEP[0] - rr) * vMix;
          gg += (PETAL_DEEP[1] - gg) * vMix;
          bb += (PETAL_DEEP[2] - bb) * vMix;

          const mid = 0.35 * Math.exp(-Math.pow(u / 0.07, 2)) * smooth4;
          rr += (PETAL_PALE[0] - rr) * mid;
          gg += (PETAL_PALE[1] - gg) * mid;
          bb += (PETAL_PALE[2] - bb) * mid;

          const bMix = 0.85 * smooth5;
          rr += (PETAL_BASE[0] - rr) * bMix;
          gg += (PETAL_BASE[1] - gg) * bMix;
          bb += (PETAL_BASE[2] - bb) * bMix;

          if (!outer) {
            const shade = 0.92 - 0.34 * smoothstep(0.35, 0.95, absU) * smooth6;
            rr *= shade;
            gg *= shade;
            bb *= shade;
          }
          cR[idx] = rr;
          cG[idx] = gg;
          cB[idx] = bb;
        }
      }

      // Giọt sương trên cánh ngoài
      if (outer) {
        for (let d = 0; d < DEW_PER_PETAL; d++) {
          const ds0 = rng.uniform(0.25, 0.85);
          const du0 = rng.uniform(-0.7, 0.7);
          const drop = rng.uniform(0.026, 0.040);
          const d2 = drop * drop;
          const d2b = (0.75 * drop) * (0.75 * drop);
          for (let is = 0; is < S; is++) {
            const ds = (sVals[is] - ds0) * TULIP_HEIGHT;
            for (let iu = 0; iu < U; iu++) {
              const du = (uVals[iu] - du0) * 0.42;
              const idx = is * U + iu;
              const sh = 1.0 - 0.30 * Math.exp(-((ds + 0.9 * drop) * (ds + 0.9 * drop) + du * du) / d2);
              const hi = 0.92 * Math.exp(-(ds * ds + du * du) / d2b);
              cR[idx] = cR[idx] * sh + (255 - cR[idx] * sh) * hi;
              cG[idx] = cG[idx] * sh + (255 - cG[idx] * sh) * hi;
              cB[idx] = cB[idx] * sh + (255 - cB[idx] * sh) * hi;
            }
          }
        }
      }

      const nrmC = computeSheetNormals(gridC, S, U);
      const nrmO = computeSheetNormals(gridO, S, U);
      for (let i = 0; i < S * U; i++) {
        const o = i * 3;
        pushPt(
          it,
          tipX, tipY, tipZ,
          gridC[o], gridC[o + 1], gridC[o + 2],
          gridO[o] - gridC[o], gridO[o + 1] - gridC[o + 1], gridO[o + 2] - gridC[o + 2],
          nrmC[o], nrmC[o + 1], nrmC[o + 2],
          nrmO[o], nrmO[o + 1], nrmO[o + 2],
          cR[i], cG[i], cB[i],
          TULIP_M
        );
      }
    }

    // 6 bao phấn + 1 nhụy giữa
    for (let j = 0; j < 7; j++) {
      const rrOut = j === 6 ? 0.0 : 0.13;
      const ox = Math.cos((TAU * j) / 6) * rrOut;
      const oz = Math.sin((TAU * j) / 6) * rrOut;
      const tall = j === 6 ? 0.46 : 0.50;
      const p0 = applyRowFrame(ox * 0.4 * size, 0, oz * 0.4 * size, frame);
      const p1 = applyRowFrame(ox * size, tall * 0.5 * size, oz * size, frame);
      const p2 = applyRowFrame(ox * 1.15 * size, tall * size, oz * 1.15 * size, frame);
      const line = bezier(p0, p1, p1, p2, 12);
      const radii = j === 6 ? [0.05, 0.05, 0.07] : [0.014, 0.018, 0.036];
      const t = buildTube(line, radii, spacing);
      const rows = Math.max(1, Math.floor(t.count / Math.max(1, Math.floor(t.count / Math.max(3, Math.floor(pathLength(line) / spacing))))));
      for (let i = 0; i < t.count; i++) {
        const frac = t.count > 1 ? i / (t.count - 1) : 0;
        const useAnther = j !== 6 && frac > 0.45;
        const col = useAnther ? ANTHER_COLOR : PISTIL_COLOR;
        const o = i * 3;
        void rows;
        pushPt(it, tipX, tipY, tipZ, t.pos[o], t.pos[o + 1], t.pos[o + 2], 0, 0, 0, t.nrm[o], t.nrm[o + 1], t.nrm[o + 2], t.nrm[o], t.nrm[o + 1], t.nrm[o + 2], col[0], col[1], col[2], STEM_M);
      }
    }
  }

  // 4) 20 lá xanh (_leaf)
  for (let k = 0; k < LEAF_COUNT; k++) {
    const az = TAU * k * 0.618;
    const reach = rng.uniform(0.7, 1.75);
    const x = reach * Math.sin(az);
    const z = reach * Math.cos(az) * 0.8;
    const ex = x - KNOT_X;
    const ey = domeHeight(x, z) - rng.uniform(0.0, 0.55) - KNOT_Y;
    const ez = z - KNOT_Z;
    const it = newItem(LEAF_M);
    const raw = bezier([0, 0, 0], [ex * 0.2, ey * 0.35, ez * 0.2], [ex * 0.6, ey * 0.75, ez * 0.6], [ex, ey, ez], 60);
    const N = Math.max(8, Math.floor(5.0 / spacing));
    const path = resample(raw, N);
    const V = Math.max(4, Math.floor(0.55 / spacing));
    const out = norm3(x + 1e-6, 0, z + 1e-6);
    const sc0 = cross3(0, 1, 0, out[0], out[1], out[2]);
    const mixRand = rng.uniform(-0.5, 0.5);
    const side = norm3(sc0[0] + mixRand * out[0], sc0[1] + mixRand * out[1], sc0[2] + mixRand * out[2]);
    const wMax = rng.uniform(0.17, 0.25);

    const grid = new Float32Array(N * V * 3);
    const cR = new Float32Array(N * V);
    const cG = new Float32Array(N * V);
    const cB = new Float32Array(N * V);
    for (let i = 0; i < N; i++) {
      const t = N > 1 ? i / (N - 1) : 0;
      const w = wMax * Math.pow(Math.sin(Math.PI * Math.pow(t, 1.5)), 0.8);
      for (let j = 0; j < V; j++) {
        const v = V > 1 ? -1 + (2 * j) / (V - 1) : 0;
        const idx = i * V + j;
        grid[idx * 3] = path[i * 3] + side[0] * w * v + out[0] * 0.10 * v * v;
        grid[idx * 3 + 1] = path[i * 3 + 1] + side[1] * w * v + out[1] * 0.10 * v * v;
        grid[idx * 3 + 2] = path[i * 3 + 2] + side[2] * w * v + out[2] * 0.10 * v * v;
        const tone = clamp(0.20 + 0.60 * t - 0.30 * Math.exp(-Math.pow(v / 0.16, 2)) + 0.12 * Math.cos(v * 16), 0, 1);
        cR[idx] = LEAF_DARK[0] + (LEAF_LIGHT[0] - LEAF_DARK[0]) * tone;
        cG[idx] = LEAF_DARK[1] + (LEAF_LIGHT[1] - LEAF_DARK[1]) * tone;
        cB[idx] = LEAF_DARK[2] + (LEAF_LIGHT[2] - LEAF_DARK[2]) * tone;
      }
    }
    const nrm = computeSheetNormals(grid, N, V);
    for (let i = 0; i < N * V; i++) {
      const o = i * 3;
      pushPt(it, grid[o], grid[o + 1], grid[o + 2], 0, 0, 0, 0, 0, 0, nrm[o], nrm[o + 1], nrm[o + 2], nrm[o], nrm[o + 1], nrm[o + 2], cR[i], cG[i], cB[i], LEAF_M);
    }
  }

  // 5) 40 nhành hoa phụ (_spray)
  for (let k = 0; k < SPRAY_COUNT; k++) {
    const az = TAU * k * 0.618;
    const reach = 1.85 * Math.sqrt((k + 0.5) / SPRAY_COUNT);
    let x = reach * Math.sin(az);
    const z = reach * Math.cos(az) * (Math.cos(az) > 0 ? 0.55 : 0.85);
    if (z > 0) x *= 0.82;
    const lift = z < -0.3 ? 0.75 + 0.35 * rng.random() : 0.30 * rng.random() + 0.42;
    const it = newItem(BLOSSOM_M);
    const path = addStem(it, x, domeHeight(x, z) + lift, z, 0.014, TWIG_COLOR);
    const col = BLOSSOM_COLORS[rng.integers(BLOSSOM_COLORS.length)];
    const ballCount = Math.max(22, Math.min(48, Math.floor(0.10 / (spacing * spacing))));
    const nPts = path.length / 3;

    for (let j = 0; j < BLOSSOMS_PER_SPRAY; j++) {
      const rIdx = Math.min(nPts - 1, Math.floor(nPts * rng.uniform(0.80, 0.99)));
      const rx = path[rIdx * 3];
      const ry = path[rIdx * 3 + 1];
      const rz = path[rIdx * 3 + 2];
      const d = norm3(rng.normal(), rng.normal() + 0.9, rng.normal());
      const len = rng.uniform(0.16, 0.44);
      const ex = rx + d[0] * len;
      const ey = ry + d[1] * len;
      const ez = rz + d[2] * len;
      const twN = Math.max(4, Math.floor(0.5 / spacing));
      for (let ti = 0; ti < twN; ti++) {
        const f = twN > 1 ? ti / (twN - 1) : 0;
        pushPt(
          it,
          rx + (ex - rx) * f, ry + (ey - ry) * f, rz + (ez - rz) * f,
          0, 0, 0, 0, 0, 0,
          0, 0.5, 0.8, 0, 0.5, 0.8,
          TWIG_COLOR[0] * 0.9, TWIG_COLOR[1] * 0.9, TWIG_COLOR[2] * 0.9,
          STEM_M
        );
      }
      const br = rng.uniform(0.032, 0.054);
      const ct = rng.uniform(0.85, 1.05);
      for (let bi = 0; bi < ballCount; bi++) {
        const bn = norm3(grain.normal(), grain.normal(), grain.normal());
        pushPt(
          it,
          ex + bn[0] * br, ey + bn[1] * br, ez + bn[2] * br,
          0, 0, 0, 0, 0, 0,
          bn[0], bn[1], bn[2], bn[0], bn[1], bn[2],
          col[0] * ct, col[1] * ct, col[2] * ct,
          BLOSSOM_M
        );
      }
    }
  }

  // Đóng gói vào TypedArray phẳng để render 0 rác bộ nhớ
  const N = matArr.length;
  const offX = new Float32Array(N);
  const offY = new Float32Array(N);
  const offZ = new Float32Array(N);
  const locX = new Float32Array(N);
  const locY = new Float32Array(N);
  const locZ = new Float32Array(N);
  const opnX = new Float32Array(N);
  const opnY = new Float32Array(N);
  const opnZ = new Float32Array(N);
  const nrmX = new Float32Array(N);
  const nrmY = new Float32Array(N);
  const nrmZ = new Float32Array(N);
  const nrmOpnX = new Float32Array(N);
  const nrmOpnY = new Float32Array(N);
  const nrmOpnZ = new Float32Array(N);
  const colR = new Float32Array(N);
  const colG = new Float32Array(N);
  const colB = new Float32Array(N);
  const mat = new Uint8Array(N);
  const item = new Uint16Array(N);
  const bend = new Float32Array(N);

  const itemCount = itemKinds.length;
  const itemAngle = new Float32Array(itemCount);
  const itemOpenMax = new Float32Array(itemCount);
  const itemLeanX = new Float32Array(itemCount);
  const itemLeanZ = new Float32Array(itemCount);
  for (let i = 0; i < itemCount; i++) {
    const ang = rng.uniform(0, TAU);
    itemAngle[i] = ang;
    itemOpenMax[i] = 1.0 - BREATH * (0.5 - 0.5 * Math.cos(LEAN + ang * 0.3));
    itemLeanX[i] = SWAY * Math.sin(2 * LEAN + ang);
    itemLeanZ[i] = SWAY * Math.cos(LEAN + ang);
  }

  for (let i = 0; i < N; i++) {
    const o = i * 3;
    offX[i] = offArr[o];
    offY[i] = offArr[o + 1];
    offZ[i] = offArr[o + 2];
    locX[i] = locArr[o];
    locY[i] = locArr[o + 1];
    locZ[i] = locArr[o + 2];
    opnX[i] = opnArr[o];
    opnY[i] = opnArr[o + 1];
    opnZ[i] = opnArr[o + 2];
    nrmX[i] = nrmArr[o];
    nrmY[i] = nrmArr[o + 1];
    nrmZ[i] = nrmArr[o + 2];
    nrmOpnX[i] = nrmOpnArr[o];
    nrmOpnY[i] = nrmOpnArr[o + 1];
    nrmOpnZ[i] = nrmOpnArr[o + 2];
    colR[i] = colArr[o];
    colG[i] = colArr[o + 1];
    colB[i] = colArr[o + 2];
    const m = matArr[i];
    mat[i] = m;
    item[i] = itemArr[i];
    if (m === TULIP_M || m === STEM_M || m === LEAF_M || m === BLOSSOM_M) {
      const bf = clamp(offY[i] / 4.0, 0, 1.3);
      bend[i] = bf * bf;
    }
  }

  return {
    count: N,
    offX, offY, offZ,
    locX, locY, locZ,
    opnX, opnY, opnZ,
    nrmX, nrmY, nrmZ,
    nrmOpnX, nrmOpnY, nrmOpnZ,
    colR, colG, colB,
    mat, item, bend,
    itemCount, itemKinds: new Uint8Array(itemKinds),
    itemAngle, itemOpenMax, itemLeanX, itemLeanZ,
  };
}

// ============================================================================
// 30 CÁNH HOA BAY RƠI & XOAY 3D (1:1 Petals từ tulip_bouquet.py)
// ============================================================================
function buildPetals() {
  const rng = makeRng(SEED + 3);
  const PR = 13;
  const PC = 10;
  const shapeLen = PR * PC;
  const grid = new Float32Array(shapeLen * 3);
  const toneR = new Float32Array(shapeLen);
  const toneG = new Float32Array(shapeLen);
  const toneB = new Float32Array(shapeLen);

  for (let ir = 0; ir < PR; ir++) {
    const s = ir / (PR - 1);
    const width = 0.40 * Math.pow(Math.sin(Math.PI * (0.10 + 0.82 * s)), 0.7);
    const tBase = smoothstep(0.0, 0.35, s);
    for (let ic = 0; ic < PC; ic++) {
      const u = -1 + (2 * ic) / (PC - 1);
      const idx = ir * PC + ic;
      grid[idx * 3] = width * u;
      grid[idx * 3 + 1] = 0.16 * u * u + 0.22 * (s - 0.5) * (s - 0.5);
      grid[idx * 3 + 2] = s - 0.5;

      let rr = PETAL_BASE[0] + (PETAL_PINK[0] - PETAL_BASE[0]) * tBase;
      let gg = PETAL_BASE[1] + (PETAL_PINK[1] - PETAL_BASE[1]) * tBase;
      let bb = PETAL_BASE[2] + (PETAL_PINK[2] - PETAL_BASE[2]) * tBase;
      const pm = 0.7 * u * u;
      rr += (PETAL_PALE[0] - rr) * pm;
      gg += (PETAL_PALE[1] - gg) * pm;
      bb += (PETAL_PALE[2] - bb) * pm;
      toneR[idx] = rr;
      toneG[idx] = gg;
      toneB[idx] = bb;
    }
  }
  const normal = computeSheetNormals(grid, PR, PC);

  const petals = [];
  for (let i = 0; i < PETAL_COUNT; i++) {
    const size = rng.uniform(PETAL_SIZE_LO, PETAL_SIZE_HI);
    const ax = norm3(rng.normal(), rng.normal(), rng.normal());
    const angle = rng.uniform(0, TAU);
    const level = (i * 0.618) % 1.0;
    const side = i % 2 === 0 ? 1.0 : -1.0;
    const home = side * Math.pow(rng.uniform(0.2, 1.0), 0.6) * VIEW_WIDTH * 0.52;
    const depth = i % 4 === 0 ? 2.7 : -3.2;
    const mul = rng.uniform(0.82, 1.05);
    petals.push({
      size, ax, angle, baseLevel: level, home, depth, mul,
      orbitAngle: (i / PETAL_COUNT) * TAU,
      orbitRadius: 1.45 + (i % 5) * 0.28,
      fallSpeed: 0.045 + (i % 4) * 0.012,
      spinSpeed: 0.55 + (i % 5) * 0.16,
    });
  }
  return { shape: grid, normal, toneR, toneG, toneB, shapeLen, petals };
}

// ============================================================================
// PRECOMPUTE GLYPH ATLAS & TIA NẮNG HOÀNG HÔN
// ============================================================================
function buildGlyphAtlas(cellW, cellH, fontSpec) {
  const charSet = new Set();
  for (const grp of TOKENS) {
    for (const s of grp) {
      for (const ch of s) charSet.add(ch);
    }
  }
  const chars = Array.from(charSet).sort();
  const blankIdx = chars.indexOf(" ");
  const atlas = new Uint8Array(chars.length * cellW * cellH);

  const tmp = document.createElement("canvas");
  tmp.width = cellW;
  tmp.height = cellH;
  const tctx = tmp.getContext("2d", { willReadFrequently: true });
  tctx.font = fontSpec;
  tctx.textAlign = "left";
  tctx.textBaseline = "middle";

  for (let i = 0; i < chars.length; i++) {
    tctx.fillStyle = "#000";
    tctx.fillRect(0, 0, cellW, cellH);
    tctx.fillStyle = "#fff";
    tctx.fillText(chars[i], 0, cellH * 0.52);
    const d = tctx.getImageData(0, 0, cellW, cellH).data;
    const base = i * cellW * cellH;
    for (let p = 0; p < cellW * cellH; p++) {
      const ink = d[p * 4] / 255;
      atlas[base + p] = Math.round(255 * (CELL_FILL + (1 - CELL_FILL) * ink));
    }
  }

  const tokenIds = [];
  for (const grp of TOKENS) {
    for (const str of grp) {
      tokenIds.push(Array.from(str).map((ch) => chars.indexOf(ch)));
    }
  }
  return { atlas, tokenIds, blankIdx, cellW, cellH };
}

function buildRayBackgroundBuffers() {
  const rng = makeRng(SEED + 1);
  const sw = 108;
  const sh = 192;
  const smallR = new Uint8Array(sw * sh);
  const smallG = new Uint8Array(sw * sh);
  const smallB = new Uint8Array(sw * sh);

  for (let y = 0; y < sh; y++) {
    const ny = (y / (sh - 1)) * (HEIGHT / WIDTH);
    for (let x = 0; x < sw; x++) {
      const nx = x / (sw - 1);
      const ang = Math.atan2(ny + 0.20, nx + 0.25);
      const fade = smoothstep(2.0, 0.25, Math.hypot(nx + 0.25, ny + 0.20));
      const halo = Math.exp(-(((nx - 0.5) * (nx - 0.5)) / 0.16 + ((ny - 0.72) * (ny - 0.72)) / 0.30));
      const shafts = 0.5 + 0.28 * Math.sin(ang * 23 - 0.891) + 0.22 * Math.sin(ang * 41 + 0.851);
      const beams = Math.pow(clamp(shafts, 0, 1), 2) * fade;
      const glow = RAY_LIGHT * (0.75 * beams + 0.55 * halo);
      const gr = rng.random();
      const idx = y * sw + x;
      smallR[idx] = clamp(Math.round(Math.max(glow * RAY_COLOR[0], BACKGROUND[0]) + gr), 0, 255);
      smallG[idx] = clamp(Math.round(Math.max(glow * RAY_COLOR[1], BACKGROUND[1]) + gr), 0, 255);
      smallB[idx] = clamp(Math.round(Math.max(glow * RAY_COLOR[2], BACKGROUND[2]) + gr), 0, 255);
    }
  }

  // Nội suy mượt lên kích thước WIDTH x HEIGHT 1 lần duy nhất
  const fullR = new Uint8Array(WIDTH * HEIGHT);
  const fullG = new Uint8Array(WIDTH * HEIGHT);
  const fullB = new Uint8Array(WIDTH * HEIGHT);
  for (let y = 0; y < HEIGHT; y++) {
    const fy = (y / (HEIGHT - 1)) * (sh - 1);
    const y0 = Math.floor(fy);
    const y1 = Math.min(sh - 1, y0 + 1);
    const wy = fy - y0;
    for (let x = 0; x < WIDTH; x++) {
      const fx = (x / (WIDTH - 1)) * (sw - 1);
      const x0 = Math.floor(fx);
      const x1 = Math.min(sw - 1, x0 + 1);
      const wx = fx - x0;
      const i00 = y0 * sw + x0;
      const i10 = y0 * sw + x1;
      const i01 = y1 * sw + x0;
      const i11 = y1 * sw + x1;
      const o = y * WIDTH + x;

      const r0 = smallR[i00] + (smallR[i10] - smallR[i00]) * wx;
      const r1 = smallR[i01] + (smallR[i11] - smallR[i01]) * wx;
      fullR[o] = Math.round(r0 + (r1 - r0) * wy);

      const g0 = smallG[i00] + (smallG[i10] - smallG[i00]) * wx;
      const g1 = smallG[i01] + (smallG[i11] - smallG[i01]) * wx;
      fullG[o] = Math.round(g0 + (g1 - g0) * wy);

      const b0 = smallB[i00] + (smallB[i10] - smallB[i00]) * wx;
      const b1 = smallB[i01] + (smallB[i11] - smallB[i01]) * wx;
      fullB[o] = Math.round(b0 + (b1 - b0) * wy);
    }
  }
  return { fullR, fullG, fullB };
}

function boxBlurField(src, rows, cols, radius, axis, tmp) {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let sum = 0;
      let cnt = 0;
      if (axis === 1) {
        const cStart = Math.max(0, c - radius);
        const cEnd = Math.min(cols - 1, c + radius);
        const rowOff = r * cols;
        for (let k = cStart; k <= cEnd; k++) {
          sum += src[rowOff + k];
          cnt++;
        }
      } else {
        const rStart = Math.max(0, r - radius);
        const rEnd = Math.min(rows - 1, r + radius);
        for (let k = rStart; k <= rEnd; k++) {
          sum += src[k * cols + c];
          cnt++;
        }
      }
      tmp[r * cols + c] = sum / cnt;
    }
  }
}

// ============================================================================
// HÀM MOUNT CHÍNH
// ============================================================================
export function mountTulipBouquet({
  canvas,
  finaleEl,
  dragHintEl,
  brandText = "For Bé Ỉn",
  finaleMessage = "I love you",
  onFinale,
}) {
  const ctx = canvas.getContext("2d", { alpha: false });
  canvas.width = WIDTH;
  canvas.height = HEIGHT;

  if (finaleEl) {
    finaleEl.textContent = finaleMessage;
    finaleEl.classList.add("hidden");
    finaleEl.classList.remove("visible");
  }
  if (dragHintEl) {
    dragHintEl.textContent = "Kéo để xoay 3D ✨";
    dragHintEl.classList.remove("hidden");
  }

  const fontSize = 7;
  const fontSpec = `bold ${fontSize}px ${FONT_FAMILY}`;
  ctx.font = fontSpec;
  const cellW = Math.max(4, Math.round(ctx.measureText("0").width));
  const cellH = Math.max(5, Math.round(fontSize * 0.95));
  const cols = Math.ceil(WIDTH / cellW);
  const rows = Math.ceil(HEIGHT / cellH);
  const totalCells = cols * rows;

  const cx = WIDTH * 0.5;
  const cy = HEIGHT * 0.5;
  const focal = (WIDTH * CAMERA_DISTANCE) / VIEW_WIDTH;
  const spacing = (1.05 * cellW) / focal * CAMERA_DISTANCE;

  const bouquet = buildBouquet(spacing);
  const petalsData = buildPetals();
  const atlasInfo = buildGlyphAtlas(cellW, cellH, fontSpec);
  const rayBuf = buildRayBackgroundBuffers();

  // Bộ đệm bụi vàng lấp lánh (1:1 với DUST_COUNT)
  const dustRng = makeRng(SEED + 1);
  const dustList = [];
  for (let i = 0; i < DUST_COUNT; i++) {
    const x = dustRng.random();
    const y = dustRng.random();
    const shade = dustRng.random();
    const glow = dustRng.random();
    dustList.push({
      x,
      y,
      shade,
      glyph: [".", "+", "*"][Math.min(2, Math.floor(glow * 3))],
    });
  }

  // Scratch buffers dùng lại mỗi frame (0 GC churn)
  const bN = bouquet.count;
  const projX = new Float32Array(bN);
  const projY = new Float32Array(bN);
  const projZ = new Float32Array(bN);
  const projD = new Float32Array(bN);
  const projCell = new Int32Array(bN);
  const projEdgeGlow = new Float32Array(bN);

  const pMax = PETAL_COUNT * petalsData.shapeLen;
  const pProjX = new Float32Array(pMax);
  const pProjY = new Float32Array(pMax);
  const pProjZ = new Float32Array(pMax);
  const pProjD = new Float32Array(pMax);
  const pProjCell = new Int32Array(pMax);
  const pNrmX = new Float32Array(pMax);
  const pNrmY = new Float32Array(pMax);
  const pNrmZ = new Float32Array(pMax);
  const pColR = new Float32Array(pMax);
  const pColG = new Float32Array(pMax);
  const pColB = new Float32Array(pMax);

  const near = new Float32Array(totalCells);
  const sumR = new Float32Array(totalCells);
  const sumG = new Float32Array(totalCells);
  const sumB = new Float32Array(totalCells);
  const cnt = new Uint16Array(totalCells);
  const cellMat = new Uint8Array(totalCells);
  const filledBuf = new Float32Array(totalCells);
  const depthBuf = new Float32Array(totalCells);
  const blurTmp = new Float32Array(totalCells);
  const aroundBuf = new Float32Array(totalCells);
  const outR = new Uint8Array(totalCells);
  const outG = new Uint8Array(totalCells);
  const outB = new Uint8Array(totalCells);
  const outChar = new Int16Array(totalCells);

  const imgData = ctx.createImageData(WIDTH, HEIGHT);
  const pixels = imgData.data;

  // Ma trận camera 3D: tương tác kéo chuột/vuốt tay 360°
  let dragYaw = 0;
  let dragPitch = 0;
  let targetDragYaw = 0;
  let targetDragPitch = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  const onPointerDown = (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const onPointerMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    targetDragYaw += dx * 0.009;
    targetDragPitch = clamp(targetDragPitch + dy * 0.006, -0.45, 0.45);
  };
  const onPointerUp = () => {
    dragging = false;
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);

  let startTime = performance.now();
  let finaleShown = false;
  let rafId = 0;
  let disposed = false;

  const aoRadiusH = Math.max(2, Math.round((0.16 / VIEW_WIDTH) * cols));
  const aoRadiusV = Math.max(1, Math.round((aoRadiusH * cellW) / cellH));
  const tulipItemCount = (() => {
    let c = 0;
    for (let i = 0; i < bouquet.itemCount; i++) if (bouquet.itemKinds[i] === TULIP_M) c++;
    return c || 1;
  })();

  function renderFrame(now) {
    if (disposed) return;
    rafId = requestAnimationFrame(renderFrame);

    const t = Math.max(0, (now - startTime) * 0.001);

    // Kịch bản 4 giai đoạn bám sát video TikTok:
    //  1) 0.0s - 1.8s: Giấy kraft dệt từ hạt mầm đáy lên đỉnh + vòng cánh hoa xoắn quanh eo
    //  2) 1.4s - 3.6s: Cành xanh + 12 nụ tulip khép + lá + hoa phụ đáp xuống; nơ hồng tụ thắt giữa eo
    //  3) 2.9s - 5.6s: Tia nắng hoàng hôn rọi chéo + 12 bông hoa nở bung mượt (0% -> ~96%)
    //  4) 5.6s+:       Bó hoa đung đưa 3D nhịp nhàng + gió lay + cánh hoa rơi + "I love you"
    const paperReveal = easeOutCubic(clamp(t / 1.8, 0, 1));
    const weaveY = -2.2 + 5.1 * paperReveal;
    const floralEnter = easeOutCubic(clamp((t - 1.35) / 2.25, 0, 1));
    const floralLiftY = (1 - floralEnter) * 5.8;
    const ribbonIn = easeInOutCubic(clamp((t - 2.25) / 1.15, 0, 1));
    const bloomFrac = easeInOutCubic(clamp((t - 2.85) / 2.75, 0, 1));
    const rayIntensity = smoothstep(2.4, 4.4, t);
    const orbitBlend = smoothstep(2.2, 3.8, t);

    if (t >= 5.6 && !finaleShown) {
      finaleShown = true;
      if (finaleEl) {
        finaleEl.classList.remove("hidden");
        requestAnimationFrame(() => {
          if (!disposed && finaleEl) finaleEl.classList.add("visible");
        });
      }
      if (onFinale) onFinale();
    }

    // Góc nhìn 3D: TURN_ANGLE gốc + đung đưa con lắc như TikTok + xoay tay 360°
    dragYaw += (targetDragYaw - dragYaw) * 0.14;
    dragPitch += (targetDragPitch - dragPitch) * 0.14;
    const pendulum = t > 2.6 ? Math.sin((t - 2.6) * 0.92) * 0.16 : Math.sin(t * 0.5) * 0.04;
    const yawRad = (TURN_ANGLE * Math.PI) / 180 + pendulum + dragYaw;
    const pitchRad = (CAMERA_TILT * Math.PI) / 180 + Math.sin(t * 0.58) * 0.04 + dragPitch;

    const cyA = Math.cos(yawRad);
    const syA = Math.sin(yawRad);
    const cxA = Math.cos(pitchRad);
    const sxA = Math.sin(pitchRad);

    // Ma trận pitch @ yaw (áp dụng cho vector hàng giống pos @ turn trong Python)
    const m00 = cyA;
    const m01 = sxA * syA;
    const m02 = -cxA * syA;
    const m10 = 0;
    const m11 = cxA;
    const m12 = sxA;
    const m20 = syA;
    const m21 = -sxA * cyA;
    const m22 = cxA * cyA;

    const wind = t > 3.2 ? Math.sin(t * 1.15) * 0.45 + 0.55 : 0.25;
    let avgBloom = 0;
    for (let i = 0; i < bouquet.itemCount; i++) {
      if (bouquet.itemKinds[i] === TULIP_M) avgBloom += bouquet.itemOpenMax[i] * bloomFrac;
    }
    avgBloom /= tulipItemCount;

    near.fill(1e9);
    sumR.fill(0);
    sumG.fill(0);
    sumB.fill(0);
    cnt.fill(0);
    cellMat.fill(EMPTY_M);

    // === PASS 1: Z-BUFFER BÓ HOA ===
    const {
      offX, offY, offZ,
      locX, locY, locZ,
      opnX, opnY, opnZ,
      nrmX, nrmY, nrmZ,
      nrmOpnX, nrmOpnY, nrmOpnZ,
      colR, colG, colB,
      mat, item, bend,
      itemOpenMax, itemLeanX, itemLeanZ,
    } = bouquet;

    const ribScale = 0.25 + 0.75 * ribbonIn;
    const ribSpin = (1 - ribbonIn) * Math.PI * 1.4;
    const cosRS = Math.cos(ribSpin);
    const sinRS = Math.sin(ribSpin);

    for (let i = 0; i < bN; i++) {
      const m = mat[i];
      let wx;
      let wy;
      let wz;
      let edgeGlow = 0;

      if (m === PAPER_M) {
        if (paperReveal < 0.005 || offY[i] > weaveY) {
          projCell[i] = -1;
          continue;
        }
        const dist = weaveY - offY[i];
        if (paperReveal < 0.99 && dist < 0.34) {
          edgeGlow = (1 - dist / 0.34) * 1.15;
        }
        wx = KNOT_X + offX[i];
        wy = KNOT_Y + offY[i];
        wz = KNOT_Z + offZ[i];
      } else if (m === RIBBON_M) {
        if (ribbonIn < 0.02) {
          projCell[i] = -1;
          continue;
        }
        const lx = locX[i] * ribScale;
        const lz = locZ[i] * ribScale;
        wx = KNOT_X + (lx * cosRS + lz * sinRS);
        wy = KNOT_Y + locY[i] * (0.45 + 0.55 * ribbonIn);
        wz = KNOT_Z + (-lx * sinRS + lz * cosRS);
      } else {
        if (floralEnter < 0.005) {
          projCell[i] = -1;
          continue;
        }
        const it = item[i];
        const op = itemOpenMax[it] * bloomFrac;
        const bd = bend[i] * wind;
        wx = KNOT_X + offX[i] + locX[i] + opnX[i] * op + itemLeanX[it] * bd;
        wy = KNOT_Y + offY[i] + locY[i] + opnY[i] * op + floralLiftY;
        wz = KNOT_Z + offZ[i] + locZ[i] + opnZ[i] * op + itemLeanZ[it] * bd;
      }

      const px = wx * m00 + wy * m10 + wz * m20;
      const py = wx * m01 + wy * m11 + wz * m21;
      const pz = wx * m02 + wy * m12 + wz * m22;
      const depth = CAMERA_DISTANCE - pz;
      if (depth <= 1.0) {
        projCell[i] = -1;
        continue;
      }

      const sc = focal / depth;
      const col = Math.floor((cx + sc * px) / cellW);
      const row = Math.floor((cy - sc * (py - CENTER_HEIGHT)) / cellH);
      if (col < 0 || col >= cols || row < 0 || row >= rows) {
        projCell[i] = -1;
        continue;
      }

      const cell = row * cols + col;
      projX[i] = px;
      projY[i] = py;
      projZ[i] = pz;
      projD[i] = depth;
      projCell[i] = cell;
      projEdgeGlow[i] = edgeGlow;
      if (depth < near[cell]) near[cell] = depth;
    }

    // === PASS 1B: Z-BUFFER 30 CÁNH HOA BAY ===
    let pCount = 0;
    const shape = petalsData.shape;
    const sNrm = petalsData.normal;
    const sLen = petalsData.shapeLen;

    for (let ip = 0; ip < PETAL_COUNT; ip++) {
      const p = petalsData.petals[ip];
      const fallingLevel = (p.baseLevel + t * p.fallSpeed) % 1.0;

      // Pha 1-2: xoắn tròn quanh eo; Pha 3-4: rơi chầm chậm như video gốc
      const orbAng = p.orbitAngle + t * 2.1;
      const orbR = p.orbitRadius * (1 - smoothstep(1.9, 3.3, t) * 0.65);
      const ox = Math.cos(orbAng) * orbR;
      const oy = -2.2 + Math.sin(orbAng * 0.7 + ip) * 0.55;
      const oz = Math.sin(orbAng) * orbR * 0.85;

      const fx = p.home + Math.sin(t * 0.7 + ip) * 0.14;
      const fy = 5.7 - 11.6 * fallingLevel;
      const fz = p.depth;

      const posX = ox + (fx - ox) * orbitBlend;
      const posY = oy + (fy - oy) * orbitBlend;
      const posZ = oz + (fz - oz) * orbitBlend;

      const fade =
        orbitBlend > 0.2
          ? smoothstep(0.0, 0.04, fallingLevel) * smoothstep(1.0, 0.96, fallingLevel) * (1 - smoothstep(0.2, -0.5, posX) * smoothstep(-4.0, -4.7, posY))
          : smoothstep(0.0, 0.4, t);
      const sz = p.size * (orbitBlend > 0.2 ? fade : 0.72 * fade);
      if (sz <= 0.01) continue;

      const ang = p.angle + t * p.spinSpeed;
      const cA = Math.cos(ang);
      const sA = Math.sin(ang);
      const oneC = 1 - cA;
      const [ax, ay, az] = p.ax;

      const r00 = cA + ax * ax * oneC;
      const r01 = ax * ay * oneC - az * sA;
      const r02 = ax * az * oneC + ay * sA;
      const r10 = ay * ax * oneC + az * sA;
      const r11 = cA + ay * ay * oneC;
      const r12 = ay * az * oneC - ax * sA;
      const r20 = az * ax * oneC - ay * sA;
      const r21 = az * ay * oneC + ax * sA;
      const r22 = cA + az * az * oneC;

      for (let s = 0; s < sLen; s++) {
        const so = s * 3;
        const sx = shape[so];
        const sy = shape[so + 1];
        const sz0 = shape[so + 2];

        const wx = (sx * r00 + sy * r01 + sz0 * r02) * sz + posX;
        const wy = (sx * r10 + sy * r11 + sz0 * r12) * sz + posY;
        const wz = (sx * r20 + sy * r21 + sz0 * r22) * sz + posZ;

        const depth = CAMERA_DISTANCE - wz;
        if (depth <= 1.0) continue;
        const sc = focal / depth;
        const col = Math.floor((cx + sc * wx) / cellW);
        const row = Math.floor((cy - sc * (wy - CENTER_HEIGHT)) / cellH);
        if (col < 0 || col >= cols || row < 0 || row >= rows) continue;
        const cell = row * cols + col;
        if (depth < near[cell]) near[cell] = depth;

        const nx = sNrm[so];
        const ny = sNrm[so + 1];
        const nz = sNrm[so + 2];
        pProjX[pCount] = wx;
        pProjY[pCount] = wy;
        pProjZ[pCount] = wz;
        pProjD[pCount] = depth;
        pProjCell[pCount] = cell;
        pNrmX[pCount] = nx * r00 + ny * r01 + nz * r02;
        pNrmY[pCount] = nx * r10 + ny * r11 + nz * r12;
        pNrmZ[pCount] = nx * r20 + ny * r21 + nz * r22;
        pColR[pCount] = petalsData.toneR[s] * p.mul;
        pColG[pCount] = petalsData.toneG[s] * p.mul;
        pColB[pCount] = petalsData.toneB[s] * p.mul;
        pCount++;
      }
    }

    // === PASS 2: SHADING CHỈ TRÊN CÁC ĐIỂM MẶT TRƯỚC (~10% tổng điểm) ===
    function shadeAndAccumulate(cell, px, py, pz, rnx, rny, rnz, cr, cg, cb, m, extraGlow, isNearest) {
      let vx = -px;
      let vy = -py;
      let vz = CAMERA_DISTANCE - pz;
      const vl = Math.hypot(vx, vy, vz) || 1e-9;
      vx /= vl;
      vy /= vl;
      vz /= vl;

      const facing = rnx * vx + rny * vy + rnz * vz;
      if (facing < 0) {
        rnx = -rnx;
        rny = -rny;
        rnz = -rnz;
      }

      const ndotl = rnx * KEY_LX + rny * KEY_LY + rnz * KEY_LZ;
      const diffuse = ndotl > -0.30 ? (ndotl + 0.30) / 1.30 : 0.0;
      let hx = KEY_LX + vx;
      let hy = KEY_LY + vy;
      let hz = KEY_LZ + vz;
      const hl = Math.hypot(hx, hy, hz) || 1e-9;
      const md = rnx * (hx / hl) + rny * (hy / hl) + rnz * (hz / hl);
      const specBase = md > 0 ? Math.pow(md, 20) : 0;

      const shine = MAT_SHINE[m];
      const ambient = MAT_AMBIENT[m];
      const across = px * 0.80 + py * 0.60 - pz * 0.25 + SUN_SHIFT;
      const sun = smoothstep(-0.35, 0.35, Math.sin(across * 1.55 + 0.9) + 0.45);
      const through = m === TULIP_M || m === PETAL_M || m === LEAF_M ? Math.max(0, -ndotl) : 0;
      const light = (ambient + (1.12 - ambient) * diffuse + TRANSLUCENCY * through) * (1.0 - SUN_SHADOW * (1.0 - sun)) + extraGlow;

      const sR = (SHADE_COLOR[0] + (SUN_COLOR[0] - SHADE_COLOR[0]) * sun) / 255.0;
      const sG = (SHADE_COLOR[1] + (SUN_COLOR[1] - SHADE_COLOR[1]) * sun) / 255.0;
      const sB = (SHADE_COLOR[2] + (SUN_COLOR[2] - SHADE_COLOR[2]) * sun) / 255.0;
      const spec = 255.0 * shine * sun * specBase;

      let rr = cr * light * sR + spec;
      let gg = cg * light * sG + spec;
      let bb = cb * light * sB + spec;
      if (extraGlow > 0) {
        rr += (255 - rr) * Math.min(0.75, extraGlow * 0.55);
        gg += (226 - gg) * Math.min(0.7, extraGlow * 0.5);
        bb += (148 - bb) * Math.min(0.6, extraGlow * 0.42);
      }
      sumR[cell] += rr;
      sumG[cell] += gg;
      sumB[cell] += bb;
      cnt[cell]++;
      if (isNearest) cellMat[cell] = m;
    }

    for (let i = 0; i < bN; i++) {
      const cell = projCell[i];
      if (cell < 0) continue;
      const depth = projD[i];
      if (depth > near[cell] + 0.045) continue;
      const it = item[i];
      const op = itemOpenMax[it] * bloomFrac;
      const lx = nrmX[i] + (nrmOpnX[i] - nrmX[i]) * op;
      const ly = nrmY[i] + (nrmOpnY[i] - nrmY[i]) * op;
      const lz = nrmZ[i] + (nrmOpnZ[i] - nrmZ[i]) * op;
      let rnx = lx * m00 + ly * m10 + lz * m20;
      let rny = lx * m01 + ly * m11 + lz * m21;
      let rnz = lx * m02 + ly * m12 + lz * m22;
      const nl = Math.hypot(rnx, rny, rnz) || 1e-9;
      shadeAndAccumulate(
        cell,
        projX[i], projY[i], projZ[i],
        rnx / nl, rny / nl, rnz / nl,
        colR[i], colG[i], colB[i],
        mat[i],
        projEdgeGlow[i],
        depth === near[cell]
      );
    }

    for (let i = 0; i < pCount; i++) {
      const cell = pProjCell[i];
      const depth = pProjD[i];
      if (depth > near[cell] + 0.045) continue;
      shadeAndAccumulate(
        cell,
        pProjX[i], pProjY[i], pProjZ[i],
        pNrmX[i], pNrmY[i], pNrmZ[i],
        pColR[i], pColG[i], pColB[i],
        PETAL_M,
        0,
        depth === near[cell]
      );
    }

    // === CONTACT AO + DEPTH-EDGE OUTLINE (1:1 _contact từ tulip_bouquet.py) ===
    for (let i = 0; i < totalCells; i++) {
      const d = near[i];
      const isLoose = cellMat[i] === PETAL_M;
      const f = Number.isFinite(d) && d < 1e8 && !isLoose ? d : 99.0;
      filledBuf[i] = f;
      depthBuf[i] = f < CAMERA_DISTANCE + 3.0 ? f : CAMERA_DISTANCE + 3.0;
    }
    boxBlurField(depthBuf, rows, cols, aoRadiusH, 1, blurTmp);
    boxBlurField(blurTmp, rows, cols, aoRadiusV, 0, aroundBuf);

    const tokenIds = atlasInfo.tokenIds;
    const blankIdx = atlasInfo.blankIdx;
    let letters = 0;

    for (let r = 0; r < rows; r++) {
      const rOff = r * cols;
      for (let c = 0; c < cols; c++) {
        const i = rOff + c;
        const nC = cnt[i];
        if (nC === 0) {
          outChar[i] = -1;
          continue;
        }
        const m = cellMat[i];
        let contact = 1.0;
        if (m !== PETAL_M) {
          const filled = filledBuf[i];
          const soft = 1.0 - OCCLUSION * smoothstep(0.02, 0.85, depthBuf[i] - aroundBuf[i]);
          let closest = 99.0;
          if (r > 0 && filledBuf[i - cols] < closest) closest = filledBuf[i - cols];
          if (r < rows - 1 && filledBuf[i + cols] < closest) closest = filledBuf[i + cols];
          if (c > 0 && filledBuf[i - 1] < closest) closest = filledBuf[i - 1];
          if (c < cols - 1 && filledBuf[i + 1] < closest) closest = filledBuf[i + 1];
          contact = soft * (1.0 - OUTLINE * smoothstep(0.06, 0.35, filled - closest));
        }

        const scale = (contact * BRIGHTNESS) / nC;
        let rr = sumR[i] * scale;
        let gg = sumG[i] * scale;
        let bb = sumB[i] * scale;
        const mx = Math.max(rr, gg, bb, 255.0);
        const norm = 255.0 / mx;
        rr = clamp(rr * norm, 0, 255);
        gg = clamp(gg * norm, 0, 255);
        bb = clamp(bb * norm, 0, 255);

        outR[i] = rr;
        outG[i] = gg;
        outB[i] = bb;

        const lum = rr * 0.30 + gg * 0.59 + bb * 0.11;
        if (lum < 6) {
          outChar[i] = blankIdx;
        } else {
          const tIdx = m * 3 + (lum > 52 ? 1 : 0) + (lum > 118 ? 1 : 0);
          const pool = tokenIds[tIdx];
          outChar[i] = pool[(c + 5 * r) % pool.length];
          letters++;
        }
      }
    }

    // === BLIT NỀN TIA NẮNG + GLYPH ATLAS (BLEND_RGB_MAX) VÀO IMAGEDATA ===
    const bgR = rayBuf.fullR;
    const bgG = rayBuf.fullG;
    const bgB = rayBuf.fullB;
    const totalPx = WIDTH * HEIGHT;
    for (let p = 0; p < totalPx; p++) {
      const o = p * 4;
      pixels[o] = 5 + (bgR[p] - 5) * rayIntensity;
      pixels[o + 1] = 5 + (bgG[p] - 5) * rayIntensity;
      pixels[o + 2] = 5 + (bgB[p] - 5) * rayIntensity;
      pixels[o + 3] = 255;
    }

    const atlas = atlasInfo.atlas;
    const cellArea = cellW * cellH;
    for (let r = 0; r < rows; r++) {
      const py0 = r * cellH;
      const rOff = r * cols;
      for (let c = 0; c < cols; c++) {
        const i = rOff + c;
        const chIdx = outChar[i];
        if (chIdx < 0 || chIdx === blankIdx) continue;
        const cr = outR[i];
        const cg = outG[i];
        const cb = outB[i];
        const px0 = c * cellW;
        const aBase = chIdx * cellArea;
        for (let dy = 0; dy < cellH; dy++) {
          const y = py0 + dy;
          if (y >= HEIGHT) break;
          const rowBase = y * WIDTH;
          const aRow = aBase + dy * cellW;
          for (let dx = 0; dx < cellW; dx++) {
            const x = px0 + dx;
            if (x >= WIDTH) break;
            const av = atlas[aRow + dx];
            const o = (rowBase + x) * 4;
            const vr = (av * cr) >> 8;
            const vg = (av * cg) >> 8;
            const vb = (av * cb) >> 8;
            if (vr > pixels[o]) pixels[o] = vr;
            if (vg > pixels[o + 1]) pixels[o + 1] = vg;
            if (vb > pixels[o + 2]) pixels[o + 2] = vb;
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);

    // === BỤI VÀNG LẤP LÁNH (. + *) ===
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${DUST_SIZE}px ${FONT_FAMILY}`;
    for (let i = 0; i < dustList.length; i++) {
      const d = dustList[i];
      const px = d.x * WIDTH;
      const py = d.y * HEIGHT;
      const dr = Math.floor(py / cellH);
      const dc = Math.floor(px / cellW);
      if (dr < 0 || dr >= rows || dc < 0 || dc >= cols || cellMat[dr * cols + dc] !== EMPTY_M) continue;
      const shine = Math.pow(0.5 + 0.5 * Math.sin(TAU * (d.shade + t * 0.18)), 2) * Math.sin(Math.PI * d.y) * smoothstep(0.5, 2.5, t);
      if (shine < 0.04) continue;
      ctx.fillStyle = `rgba(${DUST_COLOR[0]},${DUST_COLOR[1]},${DUST_COLOR[2]},${shine.toFixed(3)})`;
      ctx.fillText(d.glyph, px, py);
    }
    ctx.restore();

    // === HUD GÓC DƯỚI TRÁI (1:1 với tulip_bouquet.py) ===
    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.font = `13px ${FONT_FAMILY}`;
    const margin = 26;
    const lineH = 18;
    const bloomPct = `${Math.round(avgBloom * 100)}%`.padStart(4, " ");
    ctx.fillStyle = HUD_COLOR;
    ctx.fillText(brandText, margin, HEIGHT - margin - lineH * 2);
    ctx.fillStyle = HUD_DIM;
    ctx.fillText(`tulips ${TULIPS.length}   bloom ${bloomPct}`, margin, HEIGHT - margin - lineH);
    ctx.fillText(`letters ${letters.toLocaleString("en-US")}`, margin, HEIGHT - margin);
    ctx.restore();
  }

  rafId = requestAnimationFrame(renderFrame);

  return {
    restart() {
      startTime = performance.now();
      finaleShown = false;
      targetDragYaw = 0;
      targetDragPitch = 0;
      if (finaleEl) {
        finaleEl.classList.remove("visible");
        finaleEl.classList.add("hidden");
      }
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    },
  };
}
