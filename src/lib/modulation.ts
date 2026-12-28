export type ModulationId = 'BPSK' | 'QPSK' | '8-PSK' | '16-QAM' | '64-QAM';

export interface ConstellationPoint {
  index: number;
  bits: string;
  bitValues: number[];
  i: number;
  q: number;
  amplitude: number;
  phaseDeg: number;
}

export interface HardwareProfile {
  paprDb: number; // Symbol-instant crest factor (dB), excluding pulse-shaping excess
  paBackoffDb: number; // Illustrative PA input backoff needed for low spectral regrowth
  paCostIndex: number; // Reasoned estimate: PA linearity & power stage cost
  adcCostIndex: number; // Reasoned estimate: ADC/DAC resolution & dynamic range
  syncCostIndex: number; // Reasoned estimate: carrier/timing recovery complexity
  dspCostIndex: number; // Reasoned estimate: demapper & equalization complexity
  complexityLabel: string;
  channelFit: string;
}

export interface ModulationSpec {
  id: ModulationId;
  name: string;
  shortLabel: string;
  M: number;
  k: number; // bits per symbol
  color: string; // distinct curve/UI color
  isGroupSpecific?: boolean;
  groupNote?: string;
  description: string;
  mappingNote: string;
  dMin: number;
  avgEnergy: number;
  hardware: HardwareProfile;
  points: {
    gray: ConstellationPoint[];
    binary: ConstellationPoint[];
  };
  grayAvgBitDiff: number;
  binaryAvgBitDiff: number;
}

function toBits(val: number, k: number): string {
  return val.toString(2).padStart(k, '0');
}

function toGray(val: number): number {
  return val ^ (val >> 1);
}

function hammingDistance(a: string, b: string): number {
  let d = 0;
  for (let idx = 0; idx < a.length; idx++) {
    if (a[idx] !== b[idx]) d++;
  }
  return d;
}

function buildPoint(
  index: number,
  bitInt: number,
  k: number,
  i: number,
  q: number
): ConstellationPoint {
  const bits = toBits(bitInt, k);
  const amplitude = Math.hypot(i, q);
  let phaseDeg = (Math.atan2(q, i) * 180) / Math.PI;
  if (phaseDeg < 0) phaseDeg += 360;
  if (Math.abs(phaseDeg - 360) < 1e-9) phaseDeg = 0;
  return {
    index,
    bits,
    bitValues: bits.split('').map((c) => Number(c)),
    i,
    q,
    amplitude,
    phaseDeg,
  };
}

function computeDMin(points: ConstellationPoint[]): number {
  let dMin = Infinity;
  for (let a = 0; a < points.length; a++) {
    for (let b = a + 1; b < points.length; b++) {
      const d = Math.hypot(points[a].i - points[b].i, points[a].q - points[b].q);
      if (d < dMin) dMin = d;
    }
  }
  return dMin;
}

function computeAvgEnergy(points: ConstellationPoint[]): number {
  const total = points.reduce((acc, p) => acc + p.i * p.i + p.q * p.q, 0);
  return total / points.length;
}

function computeNearestNeighborAvgBitDiff(points: ConstellationPoint[]): number {
  const dMin = computeDMin(points);
  const tol = dMin * 1.08;
  let totalDiff = 0;
  let edgeCount = 0;
  for (let a = 0; a < points.length; a++) {
    for (let b = 0; b < points.length; b++) {
      if (a === b) continue;
      const d = Math.hypot(points[a].i - points[b].i, points[a].q - points[b].q);
      if (d <= tol) {
        totalDiff += hammingDistance(points[a].bits, points[b].bits);
        edgeCount++;
      }
    }
  }
  return edgeCount > 0 ? totalDiff / edgeCount : 1;
}

function createBpsk(): ModulationSpec {
  const gray = [buildPoint(0, 0, 1, -1, 0), buildPoint(1, 1, 1, 1, 0)];
  const binary = [buildPoint(0, 0, 1, -1, 0), buildPoint(1, 1, 1, 1, 0)];
  return {
    id: 'BPSK',
    name: 'BPSK',
    shortLabel: 'BPSK',
    M: 2,
    k: 1,
    color: '#64748B',
    description: 'Binary Phase-Shift Keying — two antipodal states on the in-phase axis.',
    mappingNote: 'For M = 2, Gray and natural binary mapping are identical (1 bit per symbol).',
    dMin: computeDMin(gray),
    avgEnergy: computeAvgEnergy(gray),
    hardware: {
      paprDb: 0.0,
      paBackoffDb: 0.5,
      paCostIndex: 1.0,
      adcCostIndex: 1.0,
      syncCostIndex: 1.0,
      dspCostIndex: 0.8,
      complexityLabel: 'Very Low',
      channelFit: 'Power-limited / deep-fade / very low SNR links',
    },
    points: { gray, binary },
    grayAvgBitDiff: computeNearestNeighborAvgBitDiff(gray),
    binaryAvgBitDiff: computeNearestNeighborAvgBitDiff(binary),
  };
}

function createQpsk(): ModulationSpec {
  const c = 1 / Math.SQRT2;
  const coords: [number, number][] = [
    [c, c],
    [-c, c],
    [-c, -c],
    [c, -c],
  ];
  const gray = coords.map(([i, q], idx) => buildPoint(idx, toGray(idx), 2, i, q));
  const binary = coords.map(([i, q], idx) => buildPoint(idx, idx, 2, i, q));

  return {
    id: 'QPSK',
    name: 'QPSK',
    shortLabel: 'QPSK',
    M: 4,
    k: 2,
    color: '#0F172A',
    description: 'Quadrature Phase-Shift Keying — two orthogonal BPSK carriers (I and Q).',
    mappingNote: 'Gray mapping assigns 1-bit transitions to every adjacent quadrant (BER equals BPSK).',
    dMin: computeDMin(gray),
    avgEnergy: computeAvgEnergy(gray),
    hardware: {
      paprDb: 0.0,
      paBackoffDb: 1.0,
      paCostIndex: 1.25,
      adcCostIndex: 1.35,
      syncCostIndex: 1.4,
      dspCostIndex: 1.1,
      complexityLabel: 'Low',
      channelFit: 'Satellite, cellular control, balanced robustness',
    },
    points: { gray, binary },
    grayAvgBitDiff: computeNearestNeighborAvgBitDiff(gray),
    binaryAvgBitDiff: computeNearestNeighborAvgBitDiff(binary),
  };
}

function create8Psk(): ModulationSpec {
  const coords: [number, number][] = Array.from({ length: 8 }, (_, idx) => {
    const angle = (2 * Math.PI * idx) / 8;
    return [Math.cos(angle), Math.sin(angle)];
  });
  const gray = coords.map(([i, q], idx) => buildPoint(idx, toGray(idx), 3, i, q));
  const binary = coords.map(([i, q], idx) => buildPoint(idx, idx, 3, i, q));

  return {
    id: '8-PSK',
    name: '8-PSK',
    shortLabel: '8-PSK',
    M: 8,
    k: 3,
    color: '#0284C7',
    description: '8-Phase-Shift Keying — constant-envelope unit circle with 45° phase spacing.',
    mappingNote: 'Gray code limits most adjacent phase errors to a single flipped bit.',
    dMin: computeDMin(gray),
    avgEnergy: computeAvgEnergy(gray),
    hardware: {
      paprDb: 0.0,
      paBackoffDb: 1.2,
      paCostIndex: 1.45,
      adcCostIndex: 1.8,
      syncCostIndex: 2.3,
      dspCostIndex: 1.8,
      complexityLabel: 'Moderate',
      channelFit: 'Nonlinear satellite links needing 3 bit/sym',
    },
    points: { gray, binary },
    grayAvgBitDiff: computeNearestNeighborAvgBitDiff(gray),
    binaryAvgBitDiff: computeNearestNeighborAvgBitDiff(binary),
  };
}

function create16Qam(): ModulationSpec {
  const norm = 1 / Math.sqrt(10);
  const levels = [-3, -1, 1, 3];
  const grayAxisMap = [0, 1, 3, 2]; // 00, 01, 11, 10
  const gray: ConstellationPoint[] = [];
  const binary: ConstellationPoint[] = [];

  let idx = 0;
  for (let yi = 0; yi < 4; yi++) {
    for (let xi = 0; xi < 4; xi++) {
      const i = levels[xi] * norm;
      const q = levels[yi] * norm;
      const gBitInt = (grayAxisMap[xi] << 2) | grayAxisMap[yi];
      const bBitInt = (xi << 2) | yi;
      gray.push(buildPoint(idx, gBitInt, 4, i, q));
      binary.push(buildPoint(idx, bBitInt, 4, i, q));
      idx++;
    }
  }

  return {
    id: '16-QAM',
    name: '16-QAM',
    shortLabel: '16-QAM',
    M: 16,
    k: 4,
    color: '#1D4ED8',
    isGroupSpecific: true,
    groupNote: 'High-order comparison pair (16-QAM vs 64-QAM)',
    description: '16-Quadrature Amplitude Modulation — 4×4 square lattice normalized to Es = 1.',
    mappingNote: 'Independent 2-bit Gray labels on I and Q guarantee 1-bit difference for all nearest neighbors.',
    dMin: computeDMin(gray),
    avgEnergy: computeAvgEnergy(gray),
    hardware: {
      paprDb: 2.55,
      paBackoffDb: 4.5,
      paCostIndex: 2.9,
      adcCostIndex: 2.7,
      syncCostIndex: 2.8,
      dspCostIndex: 2.6,
      complexityLabel: 'High',
      channelFit: 'Congested Wi-Fi, LTE/5G, moderate-SNR broadband links',
    },
    points: { gray, binary },
    grayAvgBitDiff: computeNearestNeighborAvgBitDiff(gray),
    binaryAvgBitDiff: computeNearestNeighborAvgBitDiff(binary),
  };
}

function create64Qam(): ModulationSpec {
  // High-order square 8x8 QAM lattice normalized to Es = 1 (average energy of {-7,-5,-3,-1,1,3,5,7}^2 is 21 per axis -> 42 total)
  const norm = 1 / Math.sqrt(42);
  const levels = [-7, -5, -3, -1, 1, 3, 5, 7];
  const grayAxisMap = [0, 1, 3, 2, 6, 7, 5, 4]; // 3-bit reflected Gray code
  const gray: ConstellationPoint[] = [];
  const binary: ConstellationPoint[] = [];

  let idx = 0;
  for (let yi = 0; yi < 8; yi++) {
    for (let xi = 0; xi < 8; xi++) {
      const i = levels[xi] * norm;
      const q = levels[yi] * norm;
      const gBitInt = (grayAxisMap[xi] << 3) | grayAxisMap[yi];
      const bBitInt = (xi << 3) | yi;
      gray.push(buildPoint(idx, gBitInt, 6, i, q));
      binary.push(buildPoint(idx, bBitInt, 6, i, q));
      idx++;
    }
  }

  const peakPower = (49 + 49) / 42;
  const paprDb = 10 * Math.log10(peakPower);

  return {
    id: '64-QAM',
    name: '64-QAM',
    shortLabel: '64-QAM',
    M: 64,
    k: 6,
    color: '#DC2626',
    isGroupSpecific: true,
    groupNote: 'Group-specific high-order modulation (16-QAM vs 64-QAM)',
    description: '64-Quadrature Amplitude Modulation — dense 8×8 square lattice packing 6 bits per symbol.',
    mappingNote: 'Independent 3-bit Gray labels on I and Q guarantee 1-bit transitions across every adjacent decision boundary.',
    dMin: computeDMin(gray),
    avgEnergy: computeAvgEnergy(gray),
    hardware: {
      paprDb: Number(paprDb.toFixed(2)),
      paBackoffDb: 6.2,
      paCostIndex: 4.1,
      adcCostIndex: 3.9,
      syncCostIndex: 4.2,
      dspCostIndex: 3.7,
      complexityLabel: 'Very High',
      channelFit: 'High-SNR short-range Wi-Fi, 5G indoor, cable/fiber-wireless backhaul',
    },
    points: { gray, binary },
    grayAvgBitDiff: computeNearestNeighborAvgBitDiff(gray),
    binaryAvgBitDiff: computeNearestNeighborAvgBitDiff(binary),
  };
}

export const MODULATIONS: Record<ModulationId, ModulationSpec> = {
  BPSK: createBpsk(),
  QPSK: createQpsk(),
  '8-PSK': create8Psk(),
  '16-QAM': create16Qam(),
  '64-QAM': create64Qam(),
};

export const MODULATION_ORDER: ModulationId[] = [
  'BPSK',
  'QPSK',
  '8-PSK',
  '16-QAM',
  '64-QAM',
];

export function getPoints(id: ModulationId, isGray: boolean): ConstellationPoint[] {
  return isGray ? MODULATIONS[id].points.gray : MODULATIONS[id].points.binary;
}
