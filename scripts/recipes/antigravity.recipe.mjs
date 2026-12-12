import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PNG } from 'pngjs';
import { assertSourcesExist, clamp, createEmpty, loadRequiredPng, smoothstep } from '../rigkit/index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const SRC_DIR = path.join(REPO_ROOT, 'assets-src', 'antigravity');
const OUT_DIR = path.join(REPO_ROOT, 'public', 'characters', 'antigravity');
const PARTS_DIR = path.join(OUT_DIR, 'parts');
const SCRATCH_DIR = path.join(REPO_ROOT, 'exports', 'antigravity-qa');

const REQUIRED_SHEETS = [
  'master_front_raw.png',
  '01_face_torso_layer_864x1152.png',
  '03_front_hair_ears_864x1152.png',
  '05_happy_smile_expression_864x1152.png',
  '06_starry_blush_expression_864x1152.png',
  '07_open_eyeballs_layer_864x1152.png',
  '08_eyelashes_brows_layer_864x1152.png',
  '09_front_bangs_layer_864x1152.png',
  '10_side_hair_buns_layer_864x1152.png',
  '12_back_hair_only_864x1152.png',
  '13_cat_tail_only_864x1152.png',
  '14_sleeves_arms_hands_864x1152.png',
  '15_skirt_coattails_layer_864x1152.png',
  '16_dangling_star_ribbons_864x1152.png',
  '17_happy_face_parts_864x1152.png',
];

assertSourcesExist(SRC_DIR, REQUIRED_SHEETS);
fs.mkdirSync(PARTS_DIR, { recursive: true });
fs.mkdirSync(SCRATCH_DIR, { recursive: true });

const W = 864;
const H = 1152;
const master   = loadRequiredPng(SRC_DIR, 'master_front_raw.png', W, H);
const sheet1   = loadRequiredPng(SRC_DIR, '01_face_torso_layer_864x1152.png', W, H);
const sheet3   = loadRequiredPng(SRC_DIR, '03_front_hair_ears_864x1152.png', W, H);
const expr5    = loadRequiredPng(SRC_DIR, '05_happy_smile_expression_864x1152.png', W, H);
const expr6Raw = loadRequiredPng(SRC_DIR, '06_starry_blush_expression_864x1152.png', W, H);
const s07Eyes  = loadRequiredPng(SRC_DIR, '07_open_eyeballs_layer_864x1152.png', W, H);
const s08Lash  = loadRequiredPng(SRC_DIR, '08_eyelashes_brows_layer_864x1152.png', W, H);
const s09Bangs = loadRequiredPng(SRC_DIR, '09_front_bangs_layer_864x1152.png', W, H);
const s10Buns  = loadRequiredPng(SRC_DIR, '10_side_hair_buns_layer_864x1152.png', W, H);
const s12Back  = loadRequiredPng(SRC_DIR, '12_back_hair_only_864x1152.png', W, H);
const s13Tail  = loadRequiredPng(SRC_DIR, '13_cat_tail_only_864x1152.png', W, H);
const s14Arms  = loadRequiredPng(SRC_DIR, '14_sleeves_arms_hands_864x1152.png', W, H);
const s15Skirt = loadRequiredPng(SRC_DIR, '15_skirt_coattails_layer_864x1152.png', W, H);
const s16Ribs  = loadRequiredPng(SRC_DIR, '16_dangling_star_ribbons_864x1152.png', W, H);
const s17Happy = loadRequiredPng(SRC_DIR, '17_happy_face_parts_864x1152.png', W, H);

// Shift expr6 by -2px vertically (chinY 287 -> 285) so it aligns 0.0px with master/sheet1
const expr6 = createEmpty(W, H);
for (let y = 0; y < H - 2; y++) {
  for (let x = 0; x < W; x++) {
    const si = ((y + 2) * W + x) * 4;
    const di = (y * W + x) * 4;
    expr6.data[di] = expr6Raw.data[si];
    expr6.data[di + 1] = expr6Raw.data[si + 1];
    expr6.data[di + 2] = expr6Raw.data[si + 2];
    expr6.data[di + 3] = expr6Raw.data[si + 3];
  }
}

// ---------- Helpers ----------
function getPx(png, x, y) {
  const xi = clamp(Math.round(x), 0, png.width - 1);
  const yi = clamp(Math.round(y), 0, png.height - 1);
  const i = (yi * png.width + xi) * 4;
  return [png.data[i], png.data[i + 1], png.data[i + 2], png.data[i + 3]];
}

function setPx(png, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  const i = (y * png.width + x) * 4;
  png.data[i] = clamp(Math.round(r), 0, 255);
  png.data[i + 1] = clamp(Math.round(g), 0, 255);
  png.data[i + 2] = clamp(Math.round(b), 0, 255);
  png.data[i + 3] = clamp(Math.round(a), 0, 255);
}

function blendPx(png, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height || a <= 0) return;
  const i = (y * png.width + x) * 4;
  const sa = a / 255;
  const da = png.data[i + 3] / 255;
  const oa = sa + da * (1 - sa);
  if (oa <= 1e-6) return;
  png.data[i] = clamp(Math.round((r * sa + png.data[i] * da * (1 - sa)) / oa), 0, 255);
  png.data[i + 1] = clamp(Math.round((g * sa + png.data[i + 1] * da * (1 - sa)) / oa), 0, 255);
  png.data[i + 2] = clamp(Math.round((b * sa + png.data[i + 2] * da * (1 - sa)) / oa), 0, 255);
  png.data[i + 3] = clamp(Math.round(oa * 255), 0, 255);
}

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-9) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1) : 0;
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function signedPolyDist(x, y, poly) {
  let minD = 1e9;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const d = distToSegment(x, y, poly[j][0], poly[j][1], poly[i][0], poly[i][1]);
    if (d < minD) minD = d;
  }
  return pointInPoly(x, y, poly) ? minD : -minD;
}

function isHairBlueLavender(r, g, b) {
  return (b > r + 10 && b > 90) || (b > 130 && r > 110 && (b - g) > 16 && (r - g) > 8);
}

function copyRegion(src, maskFn) {
  const out = createEmpty(W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const sa = src.data[i + 3];
      if (sa === 0) continue;
      const m = maskFn(x, y, src.data[i], src.data[i + 1], src.data[i + 2], sa);
      if (m <= 0) continue;
      out.data[i] = src.data[i];
      out.data[i + 1] = src.data[i + 1];
      out.data[i + 2] = src.data[i + 2];
      out.data[i + 3] = clamp(Math.round(sa * clamp(m, 0, 1)), 0, 255);
    }
  }
  return out;
}

function compositeOver(dst, src, maskFn = null) {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const sa = src.data[i + 3];
      if (sa === 0) continue;
      const m = maskFn ? maskFn(x, y) : 1;
      if (m <= 0) continue;
      blendPx(dst, x, y, src.data[i], src.data[i + 1], src.data[i + 2], sa * clamp(m, 0, 1));
    }
  }
}

function drawFilledEllipse(png, cx, cy, rx, ry, colorFn, feather = 1.5) {
  const x0 = Math.max(0, Math.floor(cx - rx - feather - 2));
  const x1 = Math.min(W - 1, Math.ceil(cx + rx + feather + 2));
  const y0 = Math.max(0, Math.floor(cy - ry - feather - 2));
  const y1 = Math.min(H - 1, Math.ceil(cy + ry + feather + 2));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      const d = Math.hypot(nx, ny);
      const edgePx = (1 - d) * Math.min(rx, ry);
      if (edgePx <= -feather) continue;
      const cov = smoothstep(-feather, feather, edgePx);
      const [r, g, b, a] = colorFn(x, y, nx, ny);
      blendPx(png, x, y, r, g, b, a * cov);
    }
  }
}

function harmonicInpaint(png, maskBuf, x0, y0, x1, y1, iterations = 60) {
  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;
  const R = new Float32Array(bw * bh);
  const G = new Float32Array(bw * bh);
  const B = new Float32Array(bw * bh);
  const M = new Uint8Array(bw * bh);
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      const gx = x0 + x, gy = y0 + y;
      const gi = (gy * W + gx) * 4;
      const li = y * bw + x;
      M[li] = maskBuf[gy * W + gx];
      R[li] = png.data[gi]; G[li] = png.data[gi + 1]; B[li] = png.data[gi + 2];
    }
  }
  for (let it = 0; it < iterations; it++) {
    for (let y = 1; y < bh - 1; y++) {
      for (let x = 1; x < bw - 1; x++) {
        const li = y * bw + x;
        if (M[li] !== 1) continue;
        R[li] = 0.25 * (R[li - 1] + R[li + 1] + R[li - bw] + R[li + bw]);
        G[li] = 0.25 * (G[li - 1] + G[li + 1] + G[li - bw] + G[li + bw]);
        B[li] = 0.25 * (B[li - 1] + B[li + 1] + B[li - bw] + B[li + bw]);
      }
    }
  }
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      const li = y * bw + x;
      if (M[li] !== 1) continue;
      const gx = x0 + x, gy = y0 + y;
      const gi = (gy * W + gx) * 4;
      png.data[gi] = clamp(Math.round(R[li]), 0, 255);
      png.data[gi + 1] = clamp(Math.round(G[li]), 0, 255);
      png.data[gi + 2] = clamp(Math.round(B[li]), 0, 255);
      png.data[gi + 3] = 255;
    }
  }
}

function peelAgainstBase(srcPng, basePng, x0, y0, x1, y1, regionFn, diffLo = 10, diffHi = 38) {
  const out = createEmpty(W, H);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const w = regionFn(x, y);
      if (w <= 0) continue;
      const i = (y * W + x) * 4;
      const mr = srcPng.data[i], mg = srcPng.data[i + 1], mb = srcPng.data[i + 2], ma = srcPng.data[i + 3];
      if (ma < 10) continue;
      const br = basePng.data[i], bg = basePng.data[i + 1], bb = basePng.data[i + 2], ba = basePng.data[i + 3];
      if (ba < 10) {
        setPx(out, x, y, mr, mg, mb, Math.round(ma * clamp(w, 0, 1)));
        continue;
      }
      const diff = Math.hypot(mr - br, mg - bg, mb - bb);
      if (diff <= diffLo) continue;
      const a = smoothstep(diffLo, diffHi, diff) * clamp(w, 0, 1);
      const af = Math.max(0.32, a);
      const fr = clamp((mr - br * (1 - af)) / af, 0, 255);
      const fg = clamp((mg - bg * (1 - af)) / af, 0, 255);
      const fb = clamp((mb - bb * (1 - af)) / af, 0, 255);
      setPx(out, x, y, fr, fg, fb, Math.round(a * 255));
    }
  }
  return out;
}

// ---------- Key Landmarks ----------
const CX = 439;
const EYE_R = { cx: 401.5, cy: 213 }; // Viewer's left (ruby-magenta)
const EYE_L = { cx: 479.5, cy: 213 }; // Viewer's right (golden-amber)
const MOUTH = { cx: 439, cy: 254 };
const NOSE  = { cx: 439, cy: 234 };

// =========================================================================
// 1. ZERO-LOSS ISOLATED BACK HAIR & CAT TAIL (12_ & 13_)
// =========================================================================
const part_whale_tail = copyRegion(s13Tail, () => 1);
const part_back_hair  = copyRegion(s12Back, (x, y) => (y < 1005 ? 1 : 0)); // trims 1px faint stray line below hair

// =========================================================================
// 2. ZERO-LOSS ISOLATED RIBBONS, SLEEVES & SKIRT (16_, 14_, 15_)
// =========================================================================
const part_ribbon_R = copyRegion(s16Ribs, (x) => (x < CX ? 1 : 0));
const part_ribbon_L = copyRegion(s16Ribs, (x) => (x >= CX ? 1 : 0));

const part_arm_R = copyRegion(s14Arms, (x) => (x < CX ? 1 : 0));
const part_arm_L = copyRegion(s14Arms, (x) => (x >= CX ? 1 : 0));

// Skirt from 15_skirt_coattails (exclude outer dangling ribbon tails already swinging independently in 16_ribbons!)
const part_skirt_pleated = copyRegion(s15Skirt, (x, y) => {
  if (y > 855 && (x < 192 || x > 686)) return 0;
  return 1;
});

// =========================================================================
// 3. ZERO-LOSS BARE FACE, HUMAN EARS & BODY INNER (01_)
// =========================================================================
const earRPoly = [[354, 196], [377, 196], [381, 245], [354, 245]];
const earLPoly = [[501, 196], [524, 196], [524, 245], [497, 245]];
const part_ear_R = copyRegion(sheet1, (x, y) => smoothstep(-1.5, 1.5, signedPolyDist(x, y, earRPoly)));
const part_ear_L = copyRegion(sheet1, (x, y) => smoothstep(-1.5, 1.5, signedPolyDist(x, y, earLPoly)));

const headOnlyPoly = [
  [355, 76], [523, 76], [524, 196], [503, 200], [500, 248],
  [478, 272], [439, 287], [400, 272], [378, 248], [375, 200], [354, 196]
];
const part_face_base = copyRegion(sheet1, (x, y) => smoothstep(-1.5, 1.5, signedPolyDist(x, y, headOnlyPoly)));

// Body inner: torso + legs + thigh strap (exclude bare arms since 14_sleeves_arms_hands now includes clean shoulders + sleeves!)
const bareArmR = [[160, 320], [340, 320], [326, 540], [240, 745], [160, 745]];
const bareArmL = [[538, 320], [720, 320], [720, 745], [640, 745], [552, 540]];
const part_body_inner = copyRegion(sheet1, (x, y) => {
  if (y < 274) return 0;
  if (signedPolyDist(x, y, bareArmR) > 0) return 0;
  if (signedPolyDist(x, y, bareArmL) > 0) return 0;
  if (x < 312 && y > 690 && y < 960) return 0;
  return 1;
});
// Extend neck +24px upward behind chin
const neckSample = getPx(sheet1, CX, 287);
for (let y = 260; y <= 286; y++) {
  for (let x = 423; x <= 455; x++) {
    const hw = 14.5 + (y - 260) * 0.04;
    const dx = Math.abs(x - CX);
    if (dx > hw + 1.5) continue;
    const cov = smoothstep(hw + 1.2, hw - 1.0, dx);
    if (getPx(part_body_inner, x, y)[3] < 240) {
      blendPx(part_body_inner, x, y, neckSample[0], neckSample[1], neckSample[2], 255 * cov);
    }
  }
}

const part_neck_shadow = createEmpty(W, H);
drawFilledEllipse(part_neck_shadow, CX, 286, 24, 10, (x, y, nx) => [172, 122, 134, 115 * (1 - Math.abs(nx) * 0.3)], 3.0);

// =========================================================================
// 4. ZERO-LOSS FRONT BANGS (09_), SIDE LOCKS + TWIN BUNS (09_ + 10_), HEAD ACCESSORIES (03_)
// =========================================================================
const ahogePoly   = [[412, 14], [484, 14], [484, 72], [452, 74], [428, 72], [412, 62]];
const catEarRPoly = [[310, 48], [398, 62], [386, 108], [348, 152], [312, 128]];
const catEarLPoly = [[480, 62], [570, 48], [568, 128], [532, 152], [494, 108]];
const starClipPoly = [
  [538, 104], [556, 142], [580, 166], [552, 190], [546, 276],
  [526, 276], [526, 212], [502, 198], [502, 160], [524, 144]
];

const part_ahoge = copyRegion(sheet3, (x, y) => smoothstep(-1.5, 1.5, signedPolyDist(x, y, ahogePoly)));
const part_cat_ear_R = copyRegion(sheet3, (x, y) => smoothstep(-2, 2, signedPolyDist(x, y, catEarRPoly)));
const part_cat_ear_L = copyRegion(sheet3, (x, y) => smoothstep(-2, 2, signedPolyDist(x, y, catEarLPoly)));
const part_headdress_star_L = copyRegion(sheet3, (x, y) => smoothstep(-1.5, 1.5, signedPolyDist(x, y, starClipPoly)));

// Pure native RGBA front bangs straight from 09_front_bangs_layer (ZERO color keying, ZERO jaggies!)
const part_hair_bangs = copyRegion(s09Bangs, (x, y) => {
  // Smoothly hand off the long lower twin chest strands below y=225 to hair_side_R/L so they swing independently!
  if (y > 240) return 0;
  if (y > 218 && (x < 395 || x > 483)) return smoothstep(238, 218, y);
  return 1;
});

// Pure native RGBA side hair locks (from 09_ lower twin locks + 10_ clean twin buns!)
const bunRPoly = [[282, 118], [362, 118], [368, 222], [282, 222]];
const bunLPoly = [[516, 118], [596, 118], [596, 222], [510, 222]];

const part_hair_side_R = createEmpty(W, H);
compositeOver(part_hair_side_R, s10Buns, (x, y) => smoothstep(-2, 2, signedPolyDist(x, y, bunRPoly)));
compositeOver(part_hair_side_R, s09Bangs, (x, y) => (x < CX && y >= 216 ? smoothstep(216, 236, y) : 0));

const part_hair_side_L = createEmpty(W, H);
compositeOver(part_hair_side_L, s10Buns, (x, y) => smoothstep(-2, 2, signedPolyDist(x, y, bunLPoly)));
compositeOver(part_hair_side_L, s09Bangs, (x, y) => (x >= CX && y >= 216 ? smoothstep(216, 236, y) : 0));

// =========================================================================
// 5. ZERO-LOSS ISOLATED EYES (07_), LASHES & BROWS (08_), EXPRESSIONS (05_, 06_)
// =========================================================================

// Dynamic Shy/Happy Cheek Blush + Hatch Lines peeled from expr6 vs sheet1
const part_blush = peelAgainstBase(expr6, sheet1, 376, 222, 502, 256, (x, y) => {
  const [er, eg, eb] = getPx(expr6, x, y);
  if (isHairBlueLavender(er, eg, eb)) return 0;
  const blR = smoothstep(1.0, 0.55, Math.hypot((x - 398) / 24, (y - 238) / 14));
  const blL = smoothstep(1.0, 0.55, Math.hypot((x - 480) / 24, (y - 238) / 14));
  return Math.max(blR, blL);
}, 5, 22);

// Nose (real painted nose from master vs sheet1)
const part_nose = peelAgainstBase(master, sheet1, 434, 229, 444, 239, (x, y) =>
  smoothstep(5.5, 2.5, Math.hypot(x - NOSE.cx, y - NOSE.cy)), 4, 20);

// Pure native RGBA brows directly from 08_eyelashes_brows_layer (ZERO unmixing!)
const part_brow_R = copyRegion(s08Lash, (x, y) => (x < CX && x >= 372 && y >= 165 && y <= 187 ? 1 : 0));
const part_brow_L = copyRegion(s08Lash, (x, y) => (x >= CX && x <= 506 && y >= 165 && y <= 187 ? 1 : 0));

function buildIsolatedEye(eye, side) {
  const { cx, cy } = eye;
  const s = side === 'R' ? -1 : 1;
  const xLo = side === 'R' ? 370 : 448;
  const xHi = side === 'R' ? 432 : 510;
  const icx = cx + (side === 'R' ? 1.5 : -1.5);
  const icy = cy;

  // 5a. Sclera (Stencil Mask) — 100% REAL native RGBA eyeball silhouette from 07_open_eyeballs!
  const sclera = createEmpty(W, H);
  const scleraHole = new Uint8Array(W * H);
  for (let y = 194; y <= 232; y++) {
    for (let x = xLo; x <= xHi; x++) {
      const [r, g, b, a] = getPx(s07Eyes, x, y);
      if (a < 6) continue;
      // Sclera pixels are bright low-saturation white/lilac; iris pixels are colored/dark
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      const isIris = sat > 28 || (r + g + b) < 580;
      if (isIris) {
        scleraHole[y * W + x] = 1;
        setPx(sclera, x, y, 246, 236, 246, a);
      } else {
        setPx(sclera, x, y, r, g, b, a);
      }
    }
  }
  harmonicInpaint(sclera, scleraHole, xLo, 194, xHi, 232, 60);
  // Preserve exact native anti-aliased eyeball silhouette alpha from 07_open_eyeballs!
  for (let y = 194; y <= 232; y++) {
    for (let x = xLo; x <= xHi; x++) {
      sclera.data[(y * W + x) * 4 + 3] = s07Eyes.data[(y * W + x) * 4 + 3];
    }
  }

  // 5b. Real Heterochromia Iris (master jewel RGB inside 07 native silhouette!) + Independent Pupil + Specular Catchlights
  const iris = createEmpty(W, H);
  const pupil = createEmpty(W, H);
  const hlMain = createEmpty(W, H);
  const hlSub = createEmpty(W, H);
  const irisRx = 12.6, irisRy = 13.0;
  const irisHole = new Uint8Array(W * H);

  for (let y = Math.floor(icy - irisRy - 3); y <= Math.ceil(icy + irisRy + 3); y++) {
    for (let x = Math.floor(icx - irisRx - 3); x <= Math.ceil(icx + irisRx + 3); x++) {
      const nx = (x - icx) / irisRx;
      const ny = (y - icy) / irisRy;
      const d = Math.hypot(nx, ny);
      if (d > 1.05) continue;
      const [er, eg, eb, ea] = getPx(s07Eyes, x, y);
      if (ea < 10) continue;
      // Blend master's ultra-vibrant jewel iris color (75%) with 07's clean isolated iris (25%) for 100% master brilliance without lash shadow!
      const [mr, mg, mb] = getPx(master, x, y);
      const useMasterColor = ny > -0.62;
      const cr = useMasterColor ? Math.round(mr * 0.78 + er * 0.22) : er;
      const cg = useMasterColor ? Math.round(mg * 0.78 + eg * 0.22) : eg;
      const cb = useMasterColor ? Math.round(mb * 0.78 + eb * 0.22) : eb;
      const cov = smoothstep(1.04, 0.90, d) * (ea / 255);
      const lum = 0.299 * cr + 0.587 * cg + 0.114 * cb;
      const isMainCatchlight = lum > 224 && cr > 234 && ny < 0.25 && d < 0.85;
      const pupilD = Math.hypot((x - icx) / 5.0, (y - (icy - 0.5)) / 5.6);
      const isPupilCore = !isMainCatchlight && pupilD < 1.0 && lum < (side === 'R' ? 115 : 145);
      if (isMainCatchlight) {
        setPx(hlMain, x, y, cr, cg, cb, Math.round(255 * cov));
        irisHole[y * W + x] = 1;
        setPx(iris, x, y, side === 'R' ? 165 : 210, side === 'R' ? 68 : 138, side === 'R' ? 128 : 42, 255);
      } else if (isPupilCore) {
        const pcov = smoothstep(1.0, 0.65, pupilD);
        setPx(pupil, x, y, cr, cg, cb, Math.round(255 * pcov));
        irisHole[y * W + x] = 1;
        setPx(iris, x, y, side === 'R' ? 165 : 210, side === 'R' ? 68 : 138, side === 'R' ? 128 : 42, 255);
      } else {
        setPx(iris, x, y, cr, cg, cb, Math.round(255 * cov));
      }
    }
  }
  harmonicInpaint(iris, irisHole, Math.floor(icx - irisRx - 1), Math.floor(icy - irisRy - 1), Math.ceil(icx + irisRx + 1), Math.ceil(icy + irisRy + 1), 50);
  let hlCount = 0;
  for (let i = 3; i < hlMain.data.length; i += 4) if (hlMain.data[i] > 20) hlCount++;
  if (hlCount < 4) drawFilledEllipse(hlMain, icx - 3.5 * s, icy - 4.5, 2.5, 2.2, () => [255, 252, 240, 230], 0.8);
  drawFilledEllipse(hlSub, icx + 1.5 * s, icy + 6.5, 4.0, 1.8, () =>
    side === 'R' ? [255, 225, 244, 100] : [255, 246, 200, 100], 1.2);

  // 5c. Real Starry Eye Overlay from expr6 vs master
  const starry = createEmpty(W, H);
  for (let y = Math.floor(icy - irisRy); y <= Math.ceil(icy + irisRy); y++) {
    for (let x = Math.floor(icx - irisRx); x <= Math.ceil(icx + irisRx); x++) {
      const d = Math.hypot((x - icx) / (irisRx * 0.92), (y - icy) / (irisRy * 0.92));
      if (d > 1.0) continue;
      const [er, eg, eb] = getPx(expr6, x, y);
      const [mr, mg, mb] = getPx(master, x, y);
      const eLum = 0.299 * er + 0.587 * eg + 0.114 * eb;
      const mLum = 0.299 * mr + 0.587 * mg + 0.114 * mb;
      const brighten = eLum - mLum;
      const diff = Math.hypot(er - mr, eg - mg, eb - mb);
      if (eLum > 175 && (brighten > 18 || diff > 32)) {
        const a = smoothstep(14, 48, Math.max(brighten, diff * 0.8)) * smoothstep(1.0, 0.82, d);
        setPx(starry, x, y, er, eg, eb, Math.round(a * 255));
      }
    }
  }

  // 5d/5e/5f. PURE NATIVE RGBA Lashes & Crease straight from 08_eyelashes_brows_layer (deepen upper lash contrast to match master!)
  const crease = copyRegion(s08Lash, (x, y) => (x >= xLo && x <= xHi && y >= 188 && y <= 196 ? 1 : 0));
  const lashUp = createEmpty(W, H);
  for (let y = 197; y <= 219; y++) {
    for (let x = xLo; x <= xHi; x++) {
      const [r, g, b, a] = getPx(s08Lash, x, y);
      if (a < 4) continue;
      // Gently deepen espresso-plum lash richness to match master's crisp eye framing
      setPx(lashUp, x, y, r * 0.72, g * 0.65, b * 0.68, Math.min(255, Math.round(a * 1.18)));
    }
  }
  const lashLo = copyRegion(s08Lash, (x, y) => (x >= xLo && x <= xHi && y >= 220 && y <= 238 ? 1 : 0));

  // 5g. PURE NATIVE RGBA Closed Happy Eye Arcs (^ ^) straight from 17_happy_face_parts!
  const closed = copyRegion(s17Happy, (x, y) => (x >= xLo && x <= xHi && y >= 194 && y <= 232 ? 1 : 0));

  return { sclera, iris, pupil, hlMain, hlSub, starry, lashUp, lashLo, crease, closed };
}

const eyeR = buildIsolatedEye(EYE_R, 'R');
const eyeL = buildIsolatedEye(EYE_L, 'L');

// =========================================================================
// 6. REAL AIUEO MOUTH KIT (Closed from master, Open from expr5, Pout from expr6)
// =========================================================================
const part_mouth_closed = peelAgainstBase(master, sheet1, 423, 247, 455, 261, (x, y) =>
  smoothstep(1.0, 0.72, Math.hypot((x - MOUTH.cx) / 16, (y - MOUTH.cy) / 6.5)), 6, 26);

// Pure native RGBA open mouth directly from 17_happy_face_parts!
const part_mouth_cavity = createEmpty(W, H);
const part_mouth_teeth  = createEmpty(W, H);
const part_mouth_tongue = createEmpty(W, H);
const part_mouth_lip_open = createEmpty(W, H);

for (let y = 242; y <= 274; y++) {
  for (let x = 418; x <= 462; x++) {
    const [r, g, b, a] = getPx(s17Happy, x, y);
    if (a < 6) continue;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    setPx(part_mouth_cavity, x, y, Math.min(r, 175), Math.min(g, 82), Math.min(b, 92), a);
    if (lum > 195 && y < 257) setPx(part_mouth_teeth, x, y, r, g, b, a);
    if (r > 180 && g > 92 && y >= 253) setPx(part_mouth_tongue, x, y, r, g, b, a);
    if (lum < 135) setPx(part_mouth_lip_open, x, y, r, g, b, a);
  }
}
let teethPx = 0;
for (let i = 3; i < part_mouth_teeth.data.length; i += 4) if (part_mouth_teeth.data[i] > 20) teethPx++;
if (teethPx < 6) drawFilledEllipse(part_mouth_teeth, MOUTH.cx, MOUTH.cy - 2.5, 9.0, 2.5, () => [255, 250, 252, 245], 0.8);

const part_mouth_pout = peelAgainstBase(expr6, sheet1, 424, 244, 454, 268, (x, y) =>
  smoothstep(1.0, 0.72, Math.hypot((x - MOUTH.cx) / 14, (y - (MOUTH.cy + 2)) / 12)), 10, 32);

// =========================================================================
// 7. EMIT ALL 49 ZERO-LOSS PARTS + RIG.JSON + VISUAL QA COMPARISONS
// =========================================================================
const PART_SPECS = [
  { id: 'whale_tail', name: 'Cosmic Cat Tail', nameZh: '星空蓬松猫尾', group: 'accessory', zIndex: 0, pivot: [432, 700], meshCols: 16, meshRows: 14, png: part_whale_tail },
  { id: 'back_hair', name: 'Back Hair (3-Step)', nameZh: '后发（三段摆锤）', group: 'hair', zIndex: 1, pivot: [439, 185], meshCols: 16, meshRows: 14, png: part_back_hair },
  { id: 'ribbon_R', name: 'Right Star Ribbon', nameZh: '右垂坠星芒飘带', group: 'accessory', zIndex: 2, pivot: [290, 500], meshCols: 6, meshRows: 12, png: part_ribbon_R },
  { id: 'ribbon_L', name: 'Left Star Ribbon', nameZh: '左垂坠星芒飘带', group: 'accessory', zIndex: 3, pivot: [588, 500], meshCols: 6, meshRows: 12, png: part_ribbon_L },
  { id: 'arm_R', name: 'Right Arm & Flared Sleeve', nameZh: '右臂与星芒广袖', group: 'body', zIndex: 4, pivot: [345, 360], meshCols: 10, meshRows: 14, png: part_arm_R },
  { id: 'arm_L', name: 'Left Arm & Flared Sleeve', nameZh: '左臂与星芒广袖', group: 'body', zIndex: 5, pivot: [533, 360], meshCols: 10, meshRows: 14, png: part_arm_L },
  { id: 'body_inner', name: 'Halter Crop, Neck & Legs', nameZh: '星辰上衣、延伸颈与腿部', group: 'body', zIndex: 6, pivot: [439, 315], meshCols: 16, meshRows: 36, png: part_body_inner },
  { id: 'neck_shadow', name: 'Dynamic Chin Shadow', nameZh: '动态下颌颈影', group: 'body', zIndex: 7, pivot: [439, 286], meshCols: 6, meshRows: 4, clipBy: 'body_inner', png: part_neck_shadow },
  { id: 'skirt_pleated', name: 'Starry Pleated Skirt', nameZh: '星轨不对称百褶裙', group: 'body', zIndex: 8, pivot: [439, 575], meshCols: 16, meshRows: 14, png: part_skirt_pleated },
  { id: 'cat_ear_R', name: 'Right Cat Ear', nameZh: '右蓬松猫耳', group: 'accessory', zIndex: 9, pivot: [375, 115], meshCols: 6, meshRows: 6, png: part_cat_ear_R },
  { id: 'cat_ear_L', name: 'Left Cat Ear', nameZh: '左蓬松猫耳', group: 'accessory', zIndex: 10, pivot: [503, 115], meshCols: 6, meshRows: 6, png: part_cat_ear_L },
  { id: 'ear_R', name: 'Right Ear', nameZh: '右耳（反视差）', group: 'head', zIndex: 11, pivot: [374, 222], meshCols: 4, meshRows: 4, png: part_ear_R },
  { id: 'ear_L', name: 'Left Ear', nameZh: '左耳（反视差）', group: 'head', zIndex: 12, pivot: [504, 222], meshCols: 4, meshRows: 4, png: part_ear_L },
  { id: 'face_base', name: 'Face Base', nameZh: '无遮挡裸脸基底', group: 'head', zIndex: 13, pivot: [439, 240], meshCols: 14, meshRows: 14, png: part_face_base },
  { id: 'blush', name: 'Dynamic Shy Blush', nameZh: '动态害羞腮红', group: 'face', zIndex: 14, pivot: [439, 238], meshCols: 10, meshRows: 4, png: part_blush },
  { id: 'nose', name: 'Nose', nameZh: '鼻尖', group: 'face', zIndex: 15, pivot: [NOSE.cx, NOSE.cy], meshCols: 2, meshRows: 2, png: part_nose },
  { id: 'eye_R_sclera', name: 'Right Sclera (Mask)', nameZh: '右眼白（蒙版）', group: 'face', zIndex: 16, pivot: [EYE_R.cx, EYE_R.cy], meshCols: 8, meshRows: 4, png: eyeR.sclera },
  { id: 'eye_L_sclera', name: 'Left Sclera (Mask)', nameZh: '左眼白（蒙版）', group: 'face', zIndex: 17, pivot: [EYE_L.cx, EYE_L.cy], meshCols: 8, meshRows: 4, png: eyeL.sclera },
  { id: 'eye_R_iris', name: 'Right Ruby Iris', nameZh: '右绯红虹膜', group: 'face', zIndex: 18, pivot: [EYE_R.cx, EYE_R.cy], meshCols: 6, meshRows: 6, clipBy: 'eye_R_sclera', png: eyeR.iris },
  { id: 'eye_L_iris', name: 'Left Golden Iris', nameZh: '左琥珀金虹膜', group: 'face', zIndex: 19, pivot: [EYE_L.cx, EYE_L.cy], meshCols: 6, meshRows: 6, clipBy: 'eye_L_sclera', png: eyeL.iris },
  { id: 'eye_R_pupil', name: 'Right Pupil (Parallax)', nameZh: '右独立瞳孔（景深）', group: 'face', zIndex: 20, pivot: [EYE_R.cx, EYE_R.cy], meshCols: 4, meshRows: 4, clipBy: 'eye_R_sclera', png: eyeR.pupil },
  { id: 'eye_L_pupil', name: 'Left Pupil (Parallax)', nameZh: '左独立瞳孔（景深）', group: 'face', zIndex: 21, pivot: [EYE_L.cx, EYE_L.cy], meshCols: 4, meshRows: 4, clipBy: 'eye_L_sclera', png: eyeL.pupil },
  { id: 'eye_R_highlight_sub', name: 'Right Sub Highlight', nameZh: '右眼辅高光', group: 'face', zIndex: 22, pivot: [EYE_R.cx, EYE_R.cy], meshCols: 4, meshRows: 4, clipBy: 'eye_R_sclera', png: eyeR.hlSub },
  { id: 'eye_L_highlight_sub', name: 'Left Sub Highlight', nameZh: '左眼辅高光', group: 'face', zIndex: 23, pivot: [EYE_L.cx, EYE_L.cy], meshCols: 4, meshRows: 4, clipBy: 'eye_L_sclera', png: eyeL.hlSub },
  { id: 'eye_R_highlight_main', name: 'Right Main Highlight', nameZh: '右眼主高光', group: 'face', zIndex: 24, pivot: [EYE_R.cx, EYE_R.cy], meshCols: 4, meshRows: 4, clipBy: 'eye_R_sclera', png: eyeR.hlMain },
  { id: 'eye_L_highlight_main', name: 'Left Main Highlight', nameZh: '左眼主高光', group: 'face', zIndex: 25, pivot: [EYE_L.cx, EYE_L.cy], meshCols: 4, meshRows: 4, clipBy: 'eye_L_sclera', png: eyeL.hlMain },
  { id: 'eye_R_starry', name: 'Right Starry Eye', nameZh: '右四芒星眼（原画）', group: 'face', zIndex: 26, pivot: [EYE_R.cx, EYE_R.cy], meshCols: 4, meshRows: 4, clipBy: 'eye_R_sclera', png: eyeR.starry },
  { id: 'eye_L_starry', name: 'Left Starry Eye', nameZh: '左四芒星眼（原画）', group: 'face', zIndex: 27, pivot: [EYE_L.cx, EYE_L.cy], meshCols: 4, meshRows: 4, clipBy: 'eye_L_sclera', png: eyeL.starry },
  { id: 'eye_R_lashes_lower', name: 'Right Lower Lashes', nameZh: '右下睫毛', group: 'face', zIndex: 28, pivot: [EYE_R.cx, EYE_R.cy + 12], meshCols: 6, meshRows: 2, png: eyeR.lashLo },
  { id: 'eye_L_lashes_lower', name: 'Left Lower Lashes', nameZh: '左下睫毛', group: 'face', zIndex: 29, pivot: [EYE_L.cx, EYE_L.cy + 12], meshCols: 6, meshRows: 2, png: eyeL.lashLo },
  { id: 'eye_R_lashes_upper', name: 'Right Upper Lashes', nameZh: '右上睫毛', group: 'face', zIndex: 30, pivot: [EYE_R.cx, EYE_R.cy - 10], meshCols: 8, meshRows: 4, png: eyeR.lashUp },
  { id: 'eye_L_lashes_upper', name: 'Left Upper Lashes', nameZh: '左上睫毛', group: 'face', zIndex: 31, pivot: [EYE_L.cx, EYE_L.cy - 10], meshCols: 8, meshRows: 4, png: eyeL.lashUp },
  { id: 'eye_R_crease', name: 'Right Eyelid Crease', nameZh: '右双眼皮褶', group: 'face', zIndex: 32, pivot: [EYE_R.cx, EYE_R.cy - 18], meshCols: 6, meshRows: 2, png: eyeR.crease },
  { id: 'eye_L_crease', name: 'Left Eyelid Crease', nameZh: '左双眼皮褶', group: 'face', zIndex: 33, pivot: [EYE_L.cx, EYE_L.cy - 18], meshCols: 6, meshRows: 2, png: eyeL.crease },
  { id: 'eye_R_closed', name: 'Right Happy Closed Eye', nameZh: '右笑眼闭眼', group: 'face', zIndex: 34, pivot: [EYE_R.cx, EYE_R.cy], meshCols: 8, meshRows: 4, png: eyeR.closed },
  { id: 'eye_L_closed', name: 'Left Happy Closed Eye', nameZh: '左笑眼闭眼', group: 'face', zIndex: 35, pivot: [EYE_L.cx, EYE_L.cy], meshCols: 8, meshRows: 4, png: eyeL.closed },
  { id: 'mouth_cavity', name: 'Mouth Cavity (Mask)', nameZh: '口腔内腔（蒙版）', group: 'face', zIndex: 36, pivot: [MOUTH.cx, MOUTH.cy + 2], meshCols: 8, meshRows: 6, png: part_mouth_cavity },
  { id: 'mouth_tongue', name: 'Mouth Tongue', nameZh: '舌头', group: 'face', zIndex: 37, pivot: [MOUTH.cx, MOUTH.cy + 5], meshCols: 6, meshRows: 4, clipBy: 'mouth_cavity', png: part_mouth_tongue },
  { id: 'mouth_teeth', name: 'Upper Teeth', nameZh: '上排牙', group: 'face', zIndex: 38, pivot: [MOUTH.cx, MOUTH.cy - 3], meshCols: 6, meshRows: 2, clipBy: 'mouth_cavity', png: part_mouth_teeth },
  { id: 'mouth_lip_open', name: 'Open Mouth Outline', nameZh: '张口唇线', group: 'face', zIndex: 39, pivot: [MOUTH.cx, MOUTH.cy + 2], meshCols: 8, meshRows: 6, png: part_mouth_lip_open },
  { id: 'mouth_pout', name: 'Pout / O Mouth', nameZh: '嘟嘴 / O口型（原画）', group: 'face', zIndex: 40, pivot: [MOUTH.cx, MOUTH.cy + 1], meshCols: 6, meshRows: 4, png: part_mouth_pout },
  { id: 'mouth_closed', name: 'Closed Smile Line', nameZh: '闭口微笑线', group: 'face', zIndex: 41, pivot: [MOUTH.cx, MOUTH.cy], meshCols: 8, meshRows: 4, png: part_mouth_closed },
  { id: 'brow_R', name: 'Right Eyebrow', nameZh: '右眉（透眉）', group: 'face', zIndex: 42, pivot: [399, 177], meshCols: 8, meshRows: 2, png: part_brow_R },
  { id: 'brow_L', name: 'Left Eyebrow', nameZh: '左眉（透眉）', group: 'face', zIndex: 43, pivot: [479, 177], meshCols: 8, meshRows: 2, png: part_brow_L },
  { id: 'hair_side_R', name: 'Right Side Locks & Bun', nameZh: '右侧发与丸子头', group: 'hair', zIndex: 44, pivot: [366, 175], meshCols: 10, meshRows: 14, png: part_hair_side_R },
  { id: 'hair_side_L', name: 'Left Side Locks & Bun', nameZh: '左侧发与丸子头', group: 'hair', zIndex: 45, pivot: [512, 175], meshCols: 10, meshRows: 14, png: part_hair_side_L },
  { id: 'hair_bangs', name: 'Front Bangs & Crown', nameZh: '前刘海与顶发', group: 'hair', zIndex: 46, pivot: [439, 100], meshCols: 14, meshRows: 12, png: part_hair_bangs },
  { id: 'headdress_star_L', name: 'Four-Point Star Hair Clip', nameZh: '四芒星幻彩发饰', group: 'accessory', zIndex: 47, pivot: [539, 165], meshCols: 6, meshRows: 8, png: part_headdress_star_L },
  { id: 'ahoge', name: 'Ahoge', nameZh: '高弹反重力呆毛', group: 'hair', zIndex: 48, pivot: [435, 70], meshCols: 6, meshRows: 6, png: part_ahoge },
];

const PAD = 8;
const rigParts = [];
const sanityNeutral = new PNG({ width: W, height: H });
const sanityHappy = new PNG({ width: W, height: H });
const sanityStarry = new PNG({ width: W, height: H });
for (let i = 0; i < W * H; i++) {
  sanityNeutral.data[i * 4] = 244; sanityNeutral.data[i * 4 + 1] = 246; sanityNeutral.data[i * 4 + 2] = 250; sanityNeutral.data[i * 4 + 3] = 255;
  sanityHappy.data[i * 4] = 244; sanityHappy.data[i * 4 + 1] = 246; sanityHappy.data[i * 4 + 2] = 250; sanityHappy.data[i * 4 + 3] = 255;
  sanityStarry.data[i * 4] = 244; sanityStarry.data[i * 4 + 1] = 246; sanityStarry.data[i * 4 + 2] = 250; sanityStarry.data[i * 4 + 3] = 255;
}

const SKIP_NEUTRAL = new Set(['blush', 'eye_R_closed', 'eye_L_closed', 'eye_R_starry', 'eye_L_starry', 'mouth_cavity', 'mouth_tongue', 'mouth_teeth', 'mouth_lip_open', 'mouth_pout']);
const SKIP_HAPPY = new Set([
  'eye_R_sclera', 'eye_L_sclera', 'eye_R_iris', 'eye_L_iris', 'eye_R_pupil', 'eye_L_pupil',
  'eye_R_highlight_main', 'eye_L_highlight_main', 'eye_R_highlight_sub', 'eye_L_highlight_sub',
  'eye_R_starry', 'eye_L_starry', 'eye_R_lashes_upper', 'eye_L_lashes_upper',
  'eye_R_lashes_lower', 'eye_L_lashes_lower', 'eye_R_crease', 'eye_L_crease',
  'mouth_closed', 'mouth_pout',
]);
const SKIP_STARRY = new Set(['eye_R_closed', 'eye_L_closed', 'mouth_cavity', 'mouth_tongue', 'mouth_teeth', 'mouth_lip_open', 'mouth_closed']);

for (const spec of PART_SPECS) {
  const src = spec.png;
  let minX = W, minY = H, maxX = -1, maxY = -1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (src.data[(y * W + x) * 4 + 3] > 2) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX) throw new Error(`Part "${spec.id}" is empty!`);
  const bx = Math.max(0, minX - PAD);
  const by = Math.max(0, minY - PAD);
  const bw = Math.min(W, maxX + PAD + 1) - bx;
  const bh = Math.min(H, maxY + PAD + 1) - by;
  const crop = createEmpty(bw, bh);
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      const si = ((by + y) * W + (bx + x)) * 4;
      const di = (y * bw + x) * 4;
      crop.data[di] = src.data[si];
      crop.data[di + 1] = src.data[si + 1];
      crop.data[di + 2] = src.data[si + 2];
      crop.data[di + 3] = src.data[si + 3];
      if (src.data[si + 3] > 0) {
        if (!SKIP_NEUTRAL.has(spec.id)) blendPx(sanityNeutral, bx + x, by + y, src.data[si], src.data[si + 1], src.data[si + 2], src.data[si + 3]);
        if (!SKIP_HAPPY.has(spec.id)) blendPx(sanityHappy, bx + x, by + y, src.data[si], src.data[si + 1], src.data[si + 2], src.data[si + 3]);
        if (!SKIP_STARRY.has(spec.id)) blendPx(sanityStarry, bx + x, by + y, src.data[si], src.data[si + 1], src.data[si + 2], src.data[si + 3]);
      }
    }
  }
  const filename = `${spec.id}.png`;
  fs.writeFileSync(path.join(PARTS_DIR, filename), PNG.sync.write(crop));
  const meta = {
    id: spec.id,
    name: spec.name,
    nameZh: spec.nameZh,
    group: spec.group,
    zIndex: spec.zIndex,
    pivot: spec.pivot,
    meshCols: spec.meshCols,
    meshRows: spec.meshRows,
    src: `./characters/antigravity/parts/${filename}`,
    bounds: { x: bx, y: by, w: bw, h: bh },
    visible: true,
    opacity: 1,
  };
  if (spec.clipBy) meta.clipBy = spec.clipBy;
  rigParts.push(meta);
}

const rig = {
  schema: 2,
  modelName: 'Antigravity · Cosmic Cat-Girl Live2D (Zero-Loss v3)',
  version: '3.0.0-nb3-zeroloss',
  canvasWidth: W,
  canvasHeight: H,
  headPivot: [CX, 286],
  neckPivot: [CX, 315],
  eyeLCenter: [EYE_L.cx, EYE_L.cy],
  eyeRCenter: [EYE_R.cx, EYE_R.cy],
  mouthCenter: [MOUTH.cx, MOUTH.cy],
  bust: { left: [484, 422], right: [394, 422], radius: [46, 38], amount: 0.75 },
  parts: rigParts,
};

fs.writeFileSync(path.join(OUT_DIR, 'rig.json'), JSON.stringify(rig, null, 2));
fs.writeFileSync(path.join(SCRATCH_DIR, 'sanity_composite.png'), PNG.sync.write(sanityNeutral));

function writeFaceCompare(refPng, compPng, outName) {
  const fx0 = 340, fy0 = 150, fw = 200, fh = 150, S = 2;
  const cmp = new PNG({ width: fw * S * 2 + 8, height: fh * S });
  for (let i = 0; i < cmp.width * cmp.height; i++) {
    cmp.data[i * 4] = 244; cmp.data[i * 4 + 1] = 246; cmp.data[i * 4 + 2] = 250; cmp.data[i * 4 + 3] = 255;
  }
  for (let y = 0; y < fh; y++) {
    for (let x = 0; x < fw; x++) {
      const mi = ((fy0 + y) * W + (fx0 + x)) * 4;
      const ma = refPng.data[mi + 3] / 255;
      const mr = Math.round(244 * (1 - ma) + refPng.data[mi] * ma);
      const mg = Math.round(246 * (1 - ma) + refPng.data[mi + 1] * ma);
      const mb = Math.round(250 * (1 - ma) + refPng.data[mi + 2] * ma);
      const sr = compPng.data[mi], sg = compPng.data[mi + 1], sb = compPng.data[mi + 2];
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const li = ((y * S + sy) * cmp.width + (x * S + sx)) * 4;
          cmp.data[li] = mr; cmp.data[li + 1] = mg; cmp.data[li + 2] = mb; cmp.data[li + 3] = 255;
          const ri = ((y * S + sy) * cmp.width + (fw * S + 8 + x * S + sx)) * 4;
          cmp.data[ri] = sr; cmp.data[ri + 1] = sg; cmp.data[ri + 2] = sb; cmp.data[ri + 3] = 255;
        }
      }
    }
  }
  fs.writeFileSync(path.join(SCRATCH_DIR, outName), PNG.sync.write(cmp));
}

writeFaceCompare(master, sanityNeutral, 'face_compare.png');
writeFaceCompare(expr5, sanityHappy, 'expr_compare.png');
writeFaceCompare(expr6, sanityStarry, 'starry_compare.png');
console.log(`SUCCESS: Emitted ${rigParts.length} ZERO-LOSS v3.0 NB3 parts + rig.json + QA comparisons`);
