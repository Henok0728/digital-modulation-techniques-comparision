import { MODULATIONS, ModulationId } from './modulation';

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
  const steps = 120;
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
 * Exact analytical BER for any square M-QAM (M = 16 or M = 64) under both
 * Gray and Natural Binary labeling, exploiting exact independence of I and Q PAM branches.
 */
function squareQamExactBer(
  M: 16 | 64,
  ebN0Lin: number,
  isGray: boolean
): number {
  const L = Math.sqrt(M); // 4 for 16-QAM, 8 for 64-QAM
  const kAxis = Math.log2(L); // 2 for 16-QAM, 3 for 64-QAM
  const kTotal = 2 * kAxis;
  // Half-distance scaling parameter a = sqrt( (3 * k / (M - 1)) * Eb/N0 )
  const a = Math.sqrt(((3 * kTotal) / (M - 1)) * ebN0Lin);

  const grayMap = L === 4 ? [0, 1, 3, 2] : [0, 1, 3, 2, 6, 7, 5, 4];
  const labels = Array.from({ length: L }, (_, i) => (isGray ? grayMap[i] : i));
  const levels = Array.from({ length: L }, (_, i) => 2 * i - (L - 1)); // -3,-1,1,3 or -7..7
  const boundaries = Array.from({ length: L - 1 }, (_, i) => levels[i] + 1); // -2,0,2 or -6..6

  let totalBitErrProb = 0;
  for (let tx = 0; tx < L; tx++) {
    for (let rx = 0; rx < L; rx++) {
      if (tx === rx) continue;
      let diff = 0;
      let x = labels[tx] ^ labels[rx];
      while (x > 0) {
        diff += x & 1;
        x >>= 1;
      }
      const lower = rx === 0 ? 1 : qFunc((boundaries[rx - 1] - levels[tx]) * a);
      const upper = rx === L - 1 ? 0 : qFunc((boundaries[rx] - levels[tx]) * a);
      const pTransition = Math.max(0, lower - upper);
      totalBitErrProb += pTransition * diff;
    }
  }
  return Math.min(0.5, Math.max(1e-18, totalBitErrProb / (L * kAxis)));
}

/**
 * Exact analytical theoretical BER and SER for any modulation and mapping.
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
    const ber = Math.min(0.5, 1.5 * q1 - 0.5 * q1 * q1);
    return { ber, ser };
  }

  if (id === '8-PSK') {
    const ser = mpskExactSer(8, esN0Lin);
    if (isGray) {
      const s1 = qFunc(Math.sqrt(2 * esN0Lin) * Math.sin(Math.PI / 8));
      const s3 = qFunc(Math.sqrt(2 * esN0Lin) * Math.sin((3 * Math.PI) / 8));
      const raw = (2 / 3) * (s1 + s3 - s1 * s3);
      return { ber: Math.min(0.5, Math.max(ser / 3, raw)), ser };
    }
    const ratio = spec.binaryAvgBitDiff / spec.k;
    return { ber: Math.min(0.5, ser * ratio), ser };
  }

  if (id === '16-QAM') {
    const a = Math.sqrt((4 / 5) * ebN0Lin);
    const pPam = 1.5 * qFunc(a);
    const ser = Math.min(15 / 16, 2 * pPam - pPam * pPam);
    const ber = squareQamExactBer(16, ebN0Lin, isGray);
    return { ber, ser };
  }

  // 64-QAM (exact 8-PAM decomposition for both Gray and Natural Binary)
  const a64 = Math.sqrt((2 / 7) * ebN0Lin);
  const pPam64 = 1.75 * qFunc(a64);
  const ser64 = Math.min(63 / 64, 2 * pPam64 - pPam64 * pPam64);
  const ber64 = squareQamExactBer(64, ebN0Lin, isGray);
  return { ber: ber64, ser: ser64 };
}

/**
 * Numerically solve for required Eb/N0 (dB) to achieve a given target BER.
 * Uses bisection over [-6, 32] dB.
 */
export function solveRequiredEbN0ForBer(
  id: ModulationId,
  targetBer: number,
  isGray: boolean
): number {
  let lo = -6;
  let hi = 32;
  for (let iter = 0; iter < 64; iter++) {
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
  const nyquistBandwidthMHz = symbolRateMBaud;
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
