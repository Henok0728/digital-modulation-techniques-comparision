export type ModulationId = 'BPSK' | 'QPSK' | '8-PSK' | '16-QAM' | '16-APSK';

export interface ConstellationPoint {
  index: number;
  bits: string;
  bitValues: number[];
  i: number;
  q: number;
  amplitude: number;
  phaseDeg: number;
  ring?: number; // used for 16-APSK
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
  q: number,
  ring?: number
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
    ring,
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
  const gray = [
    buildPoint(0, 0, 1, -1, 0),
    buildPoint(1, 1, 1, 1, 0),
  ];
  // Binary and Gray are identical for M=2
  const binary = [
    buildPoint(0, 0, 1, -1, 0),
    buildPoint(1, 1, 1, 1, 0),
  ];
  return {
    id: 'BPSK',
    name: 'BPSK',
    shortLabel: 'BPSK',
    M: 2,
    k: 1,
    color: '#1D4ED8',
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
    [c, c],    // 45°
    [-c, c],   // 135°
    [-c, -c],  // 225°
    [c, -c],   // 315°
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
    color: '#DC2626',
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
    color: '#0369A1',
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
      channelFit: 'Bandwidth-constrained Wi-Fi, LTE/5G, short-range links',
    },
    points: { gray, binary },
    grayAvgBitDiff: computeNearestNeighborAvgBitDiff(gray),
    binaryAvgBitDiff: computeNearestNeighborAvgBitDiff(binary),
  };
}

function create16Apsk(): ModulationSpec {
  // Group-specific extension: DVB-S2 style 4+12 ring 16-APSK with radius ratio gamma = 2.6
  const gamma = 2.6;
  const r1 = 2 / Math.sqrt(1 + 3 * gamma * gamma);
  const r2 = gamma * r1;

  // Inner ring: 4 points at 45°, 135°, 225°, 315°
  // DVB-S2 inspired quasi-Gray mapping: inner ring carries prefix 11 (1100, 1101, 1111, 1110)
  // outer ring places each quadrant's closest angle matching the inner ring's 2 LSBs.
  const innerGrayBits = [0b1100, 0b1101, 0b1111, 0b1110];
  const outerGrayBits = [
    0b0100, // 15°  (Q1)
    0b0000, // 45°  (aligned with inner 1100)
    0b1000, // 75°  (Q1)
    0b1001, // 105° (Q2)
    0b0001, // 135° (aligned with inner 1101)
    0b0101, // 165° (Q2)
    0b0111, // 195° (Q3)
    0b0011, // 225° (aligned with inner 1111)
    0b1011, // 255° (Q3)
    0b1010, // 285° (Q4)
    0b0010, // 315° (aligned with inner 1110)
    0b0110, // 345° (Q4)
  ];

  const gray: ConstellationPoint[] = [];
  const binary: ConstellationPoint[] = [];
  let idx = 0;

  for (let m = 0; m < 4; m++) {
    const angle = Math.PI / 4 + (m * Math.PI) / 2;
    const i = r1 * Math.cos(angle);
    const q = r1 * Math.sin(angle);
    gray.push(buildPoint(idx, innerGrayBits[m], 4, i, q, 1));
    binary.push(buildPoint(idx, m, 4, i, q, 1));
    idx++;
  }

  for (let m = 0; m < 12; m++) {
    const angle = Math.PI / 12 + (m * Math.PI) / 6;
    const i = r2 * Math.cos(angle);
    const q = r2 * Math.sin(angle);
    gray.push(buildPoint(idx, outerGrayBits[m], 4, i, q, 2));
    binary.push(buildPoint(idx, 4 + m, 4, i, q, 2));
    idx++;
  }

  const peakPower = r2 * r2;
  const avgEnergy = computeAvgEnergy(gray);
  const paprDb = 10 * Math.log10(peakPower / avgEnergy);

  return {
    id: '16-APSK',
    name: '16-APSK (4+12)',
    shortLabel: '16-APSK',
    M: 16,
    k: 4,
    color: '#991B1B',
    isGroupSpecific: true,
    groupNote: 'Group-specific extension (DVB-S2 4+12 ring, γ = 2.6)',
    description: 'Two-ring Amplitude-Phase-Shift Keying engineered for lower PAPR than 16-QAM on nonlinear amplifiers.',
    mappingNote: 'Quasi-Gray ring labeling matches radial inner/outer angles (1-bit radial transitions).',
    dMin: computeDMin(gray),
    avgEnergy,
    hardware: {
      paprDb: Number(paprDb.toFixed(2)),
      paBackoffDb: 2.4,
      paCostIndex: 2.15,
      adcCostIndex: 2.45,
      syncCostIndex: 2.9,
      dspCostIndex: 2.85,
      complexityLabel: 'High (Nonlinear-Friendly)',
      channelFit: 'Satellite transponders / RF links with strict PA efficiency',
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
  '16-APSK': create16Apsk(),
};

export const MODULATION_ORDER: ModulationId[] = [
  'BPSK',
  'QPSK',
  '8-PSK',
  '16-QAM',
  '16-APSK',
];

export function getPoints(id: ModulationId, isGray: boolean): ConstellationPoint[] {
  return isGray ? MODULATIONS[id].points.gray : MODULATIONS[id].points.binary;
}
