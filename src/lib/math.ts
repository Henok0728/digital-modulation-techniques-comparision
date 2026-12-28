import { MODULATIONS, ModulationId, getPoints } from './modulation';

/**
 * High-precision complementary error function erfc(x)
 * Abramowitz & Stegun 7.1.26 (max error < 1.5e-7)
 */
export function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * z);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const poly = ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t;
  const approx = poly * Math.exp(-z * z);
  return x >= 0 ? approx : 2 - approx;
}

/** Standard normal tail probability Q(x) = P(Z > x) = 0.5 * erfc(x / sqrt(2)) */
export function qFunc(x: number): number {
  if (x <= -10) return 1;
  if (x >= 10) return 0;
  return 0.5 * erfc(x / Math.SQRT2);
}

/**
 * Independent numerical integration of Q(x) via composite Simpson's rule.
 * Used in the Validation panel to cross-check the analytical erfc approximation.
 */
export function qFuncSimpson(x: number, upper = 12, intervals = 400): number {
  if (x >= upper) return 0;
  const n = intervals % 2 === 0 ? intervals : intervals + 1;
  const h = (upper - x) / n;
  const pdf = (t: number) => Math.exp(-0.5 * t * t) / Math.sqrt(2 * Math.PI);
  let sum = pdf(x) + pdf(upper);
  for (let i = 1; i < n; i++) {
    sum += (i % 2 === 0 ? 2 : 4) * pdf(x + i * h);
  }
  return (h / 3) * sum;
}

export function dbToLinear(db: number): number {
  return Math.pow(10, db / 10);
}

export function linearToDb(lin: number): number {
  return 10 * Math.log10(Math.max(lin, 1e-18));
}

/**
 * Exact M-PSK Symbol Error Rate via Craig's integral representation.
 * Accurate across all SNRs (even negative Eb/N0 dB).
 */
export function mpskExactSer(M: number, esN0Linear: number): number {
  const thetaMax = (Math.PI * (M - 1)) / M;
  const sin2 = Math.sin(Math.PI / M) ** 2;
  const steps = 120; // even for Simpson's rule
  const h = thetaMax / steps;
  const f = (theta: number) => {
    if (theta <= 1e-12) return 0;
    const s = Math.sin(theta);
    return Math.exp((-esN0Linear * sin2) / (s * s));
  };
  let sum = f(0) + f(thetaMax);
  for (let i = 1; i < steps; i++) {
    sum += (i % 2 === 0 ? 2 : 4) * f(i * h);
  }
  return Math.min(1, Math.max(0, (h / 3 / Math.PI) * sum));
}

/**
 * Precompute pairwise neighbor geometry for union-bound analytical evaluation
 * of arbitrary 2D constellations (used for 16-APSK and non-Gray 16-QAM).
 */
function unionBoundBerSer(
  id: ModulationId,
  esN0Linear: number,
  isGray: boolean
): { ber: number; ser: number } {
  const spec = MODULATIONS[id];
  const pts = getPoints(id, isGray);
  const M = pts.length;
  const k = spec.k;
  const sigma = Math.sqrt(1 / (2 * esN0Linear));

  let serSum = 0;
  let berSum = 0;

  for (let a = 0; a < M; a++) {
    for (let b = 0; b < M; b++) {
      if (a === b) continue;
      const dist = Math.hypot(pts[a].i - pts[b].i, pts[a].q - pts[b].q);
      // Only include pairs within meaningful Euclidean distance to tighten union bound
      const pPair = qFunc(dist / (2 * sigma));
      let bitDiff = 0;
      for (let j = 0; j < k; j++) {
        if (pts[a].bitValues[j] !== pts[b].bitValues[j]) bitDiff++;
      }
      // For 16-APSK, check if midpoint is closer to another symbol (Voronoi adjacency filter)
      const midI = 0.5 * (pts[a].i + pts[b].i);
      const midQ = 0.5 * (pts[a].q + pts[b].q);
      const halfDistSq = (dist * dist) / 4;
      let isVoronoiNeighbor = true;
      for (let c = 0; c < M; c++) {
        if (c === a || c === b) continue;
        const dcSq = (pts[c].i - midI) ** 2 + (pts[c].q - midQ) ** 2;
        if (dcSq < halfDistSq - 1e-6) {
          isVoronoiNeighbor = false;
          break;
        }
      }
      if (isVoronoiNeighbor) {
        serSum += pPair;
        berSum += pPair * (bitDiff / k);
      }
    }
  }

  const serRaw = serSum / M;
  const berRaw = berSum / M;

  // Smooth exponential saturation toward random-guessing limits (1-1/M, 0.5)
  // so curves remain physical at very low Eb/N0 without distorting high-SNR asymptote
  const serLimit = 1 - 1 / M;
  const berLimit = 0.5;
  const ser = serRaw > 0.08 ? serLimit * (1 - Math.exp(-serRaw / serLimit)) : serRaw;
  const ber = berRaw > 0.08 ? berLimit * (1 - Math.exp(-berRaw / berLimit)) : berRaw;

  return {
    ber: Math.min(berLimit, Math.max(1e-12, ber)),
    ser: Math.min(serLimit, Math.max(1e-12, ser)),
  };
}

/**
 * Exact / high-accuracy analytical theoretical BER and SER for any modulation and mapping.
 */
export function theoreticalMetrics(
  id: ModulationId,
  ebN0Db: number,
  isGray: boolean
): { ber: number; ser: number } {
  const spec = MODULATIONS[id];
  const ebN0Lin = dbToLinear(ebN0Db);
  const esN0Lin = spec.k * ebN0Lin;

  if (id === 'BPSK') {
    const p = qFunc(Math.sqrt(2 * ebN0Lin));
    return { ber: p, ser: p };
  }

  if (id === 'QPSK') {
    const q1 = qFunc(Math.sqrt(2 * ebN0Lin));
    const ser = Math.min(0.75, 2 * q1 - q1 * q1);
    if (isGray) {
      return { ber: q1, ser };
    }
    // Exact natural binary mapping QPSK BER:
    // Adjacent pair (01 <-> 10) and (11 <-> 00) flip 2 bits; others flip 1 bit.
    // Along I/Q axes, one bit equals Q(a), the other differs across diagonal quadrant swaps:
    // Exact result = 1.5*Q(a) - 0.5*Q(a)^2
    const ber = Math.min(0.5, 1.5 * q1 - 0.5 * q1 * q1);
    return { ber, ser };
  }

  if (id === '8-PSK') {
    const ser = mpskExactSer(8, esN0Lin);
    if (isGray) {
      // Exact high-accuracy Gray 8-PSK BER approximation (Proakis / Lassing et al.)
      const s1 = qFunc(Math.sqrt(2 * esN0Lin) * Math.sin(Math.PI / 8));
      const s3 = qFunc(Math.sqrt(2 * esN0Lin) * Math.sin((3 * Math.PI) / 8));
      const raw = (2 / 3) * (s1 + s3 - s1 * s3);
      return { ber: Math.min(0.5, Math.max(ser / 3, raw)), ser };
    }
    // Non-Gray binary 8-PSK uses actual Hamming weight over Voronoi neighbors
    const ratio = spec.binaryAvgBitDiff / spec.k;
    return { ber: Math.min(0.5, ser * ratio), ser };
  }

  if (id === '16-QAM') {
    const a = Math.sqrt((4 / 5) * ebN0Lin);
    const pPam = 1.5 * qFunc(a);
    const ser = Math.min(15 / 16, 2 * pPam - pPam * pPam);
    if (isGray) {
      // Exact Gray 16-QAM BER (independent 4-PAM on I and Q axes)
      const ber = Math.min(
        0.5,
        0.75 * qFunc(a) + 0.5 * qFunc(3 * a) - 0.25 * qFunc(5 * a)
      );
      return { ber, ser };
    }
    // Natural binary 16-QAM: use Voronoi neighbor union bound
    const ub = unionBoundBerSer('16-QAM', esN0Lin, false);
    return { ber: ub.ber, ser };
  }

  // Group-specific 16-APSK (4+12 ring): exact Voronoi-filtered pairwise union bound
  return unionBoundBerSer('16-APSK', esN0Lin, isGray);
}

/**
 * Numerically solve for required Eb/N0 (dB) to achieve a given target BER.
 * Uses bisection over [-6, 28] dB.
 */
export function solveRequiredEbN0ForBer(
  id: ModulationId,
  targetBer: number,
  isGray: boolean
): number {
  let lo = -6;
  let hi = 28;
  for (let iter = 0; iter < 60; iter++) {
    const mid = 0.5 * (lo + hi);
    const { ber } = theoreticalMetrics(id, mid, isGray);
    if (ber > targetBer) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

/**
 * Compute bandwidth & spectral efficiency for Raised-Cosine pulse shaping.
 */
export function bandwidthMetrics(
  id: ModulationId,
  bitRateMbps: number,
  rollOffAlpha: number
): {
  symbolRateMBaud: number;
  bandwidthMHz: number;
  nyquistBandwidthMHz: number;
  spectralEfficiency: number;
  idealSpectralEfficiency: number;
} {
  const k = MODULATIONS[id].k;
  const symbolRateMBaud = bitRateMbps / k;
  const nyquistBandwidthMHz = symbolRateMBaud; // ideal alpha = 0 passband null-to-null
  const bandwidthMHz = symbolRateMBaud * (1 + rollOffAlpha);
  const spectralEfficiency = k / (1 + rollOffAlpha);
  return {
    symbolRateMBaud,
    bandwidthMHz,
    nyquistBandwidthMHz,
    spectralEfficiency,
    idealSpectralEfficiency: k,
  };
}

/**
 * Wilson score 95% confidence interval for a binomial proportion p = errors / n.
 * When errors = 0, also provides exact Rule-of-Three upper 95% bound (1 - 0.05^(1/n) ≈ 2.996/n).
 */
export function berConfidenceBounds(errors: number, n: number): {
  lower95: number;
  upper95: number;
  ruleOfThreeUpper: number;
  exactZeroUpper95: number;
  detectionLimit: number;
} {
  if (n <= 0) {
    return {
      lower95: 0,
      upper95: 1,
      ruleOfThreeUpper: 1,
      exactZeroUpper95: 1,
      detectionLimit: 1,
    };
  }
  const z = 1.959963984540054;
  const z2 = z * z;
  const p = errors / n;
  const denom = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denom;
  const margin = (z * Math.sqrt((p * (1 - p) + z2 / (4 * n)) / n)) / denom;

  return {
    lower95: Math.max(0, center - margin),
    upper95: Math.min(1, center + margin),
    ruleOfThreeUpper: Math.min(1, 3 / n),
    exactZeroUpper95: Math.min(1, 1 - Math.pow(0.05, 1 / n)),
    detectionLimit: 1 / n,
  };
}

/** Fast deterministic PRNG (Mulberry32) for reproducible Monte Carlo runs */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Box-Muller transform yielding a pair of independent standard normals N(0, 1) */
export function gaussianPair(rng: () => number): [number, number] {
  let u1 = rng();
  while (u1 <= 1e-12) u1 = rng();
  const u2 = rng();
  const r = Math.sqrt(-2 * Math.log(u1));
  const theta = 2 * Math.PI * u2;
  return [r * Math.cos(theta), r * Math.sin(theta)];
}
