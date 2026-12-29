export interface CurvePoint {
  x: number;
  y: number;
  /** Tangent angle in radians along the cord direction (downwards) */
  angleRad: number;
  /** Tangent angle in degrees */
  angleDeg: number;
}

export interface WoodGrainSpec {
  seed: number;
  /** Slight organic per-bead warmth/brightness variation */
  toneShift: number;
  /** Rotation of the natural olive wood grain pattern on the bead */
  grainRotationDeg: number;
  /** Curvature and spacing of dark marbling veins */
  veins: Array<{
    yOffset: number;
    curveBow: number;
    strokeWidth: number;
    opacity: number;
    isDark: boolean;
  }>;
  /** Optional iconic olive-wood concentric dark knot ("eye") */
  knot: {
    cx: number;
    cy: number;
    rx: number;
    ry: number;
    angleDeg: number;
  } | null;
}

/**
 * Deterministic PRNG for per-bead unique olive-wood marbling
 */
function seededRandom(seed: number): () => number {
  let s = (seed * 2654435761 + 1013904223) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates unique olive-wood grain geometry for a given bead index (normalized to bead radius = 1).
 * Cached in memory so every bead preserves its exact wood grain as it slides down the cord!
 */
const grainCache = new Map<number, WoodGrainSpec>();

export function getBeadGrainSpec(beadIndex: number): WoodGrainSpec {
  const normalizedIdx = ((beadIndex % 132) + 132) % 132;
  const cached = grainCache.get(normalizedIdx);
  if (cached) return cached;

  const rng = seededRandom(normalizedIdx + 17);
  const grainRotationDeg = (rng() - 0.5) * 68;
  const toneShift = (rng() - 0.5) * 0.14;

  const veinCount = 5 + Math.floor(rng() * 3);
  const veins: WoodGrainSpec['veins'] = [];
  for (let i = 0; i < veinCount; i++) {
    const frac = (i + 0.5) / veinCount;
    const yOffset = (frac - 0.5) * 1.65 + (rng() - 0.5) * 0.14;
    veins.push({
      yOffset,
      curveBow: (rng() - 0.5) * 0.72,
      strokeWidth: 0.045 + rng() * 0.085,
      opacity: 0.35 + rng() * 0.52,
      isDark: rng() > 0.35,
    });
  }

  // Roughly 55% of olive-wood beads show a distinctive dark natural grain eye/swirl
  const hasKnot = rng() > 0.44;
  const knot = hasKnot
    ? {
        cx: (rng() - 0.5) * 0.72,
        cy: (rng() - 0.5) * 0.64,
        rx: 0.2 + rng() * 0.16,
        ry: 0.11 + rng() * 0.11,
        angleDeg: (rng() - 0.5) * 55,
      }
    : null;

  const spec: WoodGrainSpec = {
    seed: normalizedIdx,
    toneShift,
    grainRotationDeg,
    veins,
    knot,
  };
  grainCache.set(normalizedIdx, spec);
  return spec;
}

/**
 * Natural draped curve for the misbaha cord across the stage.
 * t in [0, 1] runs from top of the visible strand down to the Imamah junction.
 * Shaped like a gentle, organic C-drape held effortlessly by the thumb.
 */
export function evaluateStrandCurve(
  t: number,
  width: number,
  height: number
): CurvePoint {
  const clampedT = Math.max(-0.25, Math.min(1.25, t));

  // Control points for a graceful, authentic draped curve
  const p0x = width * 0.64;
  const p0y = -height * 0.06;

  const p1x = width * 0.58;
  const p1y = height * 0.32;

  const p2x = width * 0.44;
  const p2y = height * 0.62;

  const p3x = width * 0.5;
  const p3y = height * 0.81;

  const u = 1 - clampedT;
  const tt = clampedT * clampedT;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * clampedT;

  const x =
    uuu * p0x +
    3 * uu * clampedT * p1x +
    3 * u * tt * p2x +
    ttt * p3x;

  const y =
    uuu * p0y +
    3 * uu * clampedT * p1y +
    3 * u * tt * p2y +
    ttt * p3y;

  // Derivative for tangent orientation
  const dx =
    3 * uu * (p1x - p0x) +
    6 * u * clampedT * (p2x - p1x) +
    3 * tt * (p3x - p2x);

  const dy =
    3 * uu * (p1y - p0y) +
    6 * u * clampedT * (p2y - p1y) +
    3 * tt * (p3y - p2y);

  const angleRad = Math.atan2(dy, dx);
  const angleDeg = (angleRad * 180) / Math.PI;

  return { x, y, angleRad, angleDeg };
}

/**
 * Generates an SVG path string for the draped braided cord from tStart to tEnd.
 */
export function buildStrandSvgPath(
  width: number,
  height: number,
  tStart = -0.05,
  tEnd = 1.0,
  steps = 48
): string {
  const parts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = tStart + ((tEnd - tStart) * i) / steps;
    const pt = evaluateStrandCurve(t, width, height);
    parts.push(`${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`);
  }
  return parts.join(' ');
}
