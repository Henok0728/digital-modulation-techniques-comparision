import {
  MODULATIONS,
  ModulationId,
  ConstellationPoint,
  getPoints,
} from './modulation';
import {
  berConfidenceBounds,
  createRng,
  dbToLinear,
  gaussianPair,
  theoreticalMetrics,
} from './math';

export interface SimulationConfig {
  modulation: ModulationId;
  ebN0Db: number;
  bitCount: number;
  bitRateMbps: number;
  rollOffAlpha: number;
  isGray: boolean;
  seed: number;
  maxPlotPoints?: number;
}

export interface PlottedSample {
  txIdx: number;
  rxIdx: number;
  txI: number;
  txQ: number;
  rxI: number;
  rxQ: number;
  isSymbolError: boolean;
  bitErrors: number;
}

export interface SampleInspectorRow {
  symbolNumber: number;
  txBits: string;
  rxBits: string;
  txI: number;
  txQ: number;
  noiseI: number;
  noiseQ: number;
  rxI: number;
  rxQ: number;
  distance: number;
  bitErrors: number;
  isSymbolError: boolean;
}

export interface SimulationResult {
  config: SimulationConfig;
  symbolsTransmitted: number;
  bitsTransmitted: number;
  symbolErrors: number;
  bitErrors: number;
  measuredBer: number;
  measuredSer: number;
  theoreticalBer: number;
  theoreticalSer: number;
  esN0Db: number;
  noiseSigma: number;
  empiricalEs: number;
  empiricalNoiseVarI: number;
  empiricalNoiseVarQ: number;
  berBounds: ReturnType<typeof berConfidenceBounds>;
  plottedSamples: PlottedSample[];
  inspectorRows: SampleInspectorRow[];
  perSymbolDetectedCounts: number[];
}

export interface SweepPoint {
  ebN0Db: number;
  measuredBer: number;
  measuredSer: number;
  theoreticalBer: number;
  theoreticalSer: number;
  bitErrors: number;
  bitsTransmitted: number;
  symbolErrors: number;
  symbolsTransmitted: number;
}

const SQRT10 = Math.sqrt(10);
const SQRT42 = Math.sqrt(42);

/**
 * Exact Maximum Likelihood (minimum Euclidean distance) symbol detection in AWGN.
 * Uses fast separable I/Q slicing for square 16-QAM and 64-QAM (mathematically identical to brute force).
 */
function detectNearestSymbol(
  rxI: number,
  rxQ: number,
  points: ConstellationPoint[],
  modulation: ModulationId
): { index: number; distance: number } {
  if (modulation === 'BPSK') {
    const idx = rxI >= 0 ? 1 : 0;
    return {
      index: idx,
      distance: Math.hypot(rxI - points[idx].i, rxQ - points[idx].q),
    };
  }

  if (modulation === '16-QAM') {
    const xi = Math.max(0, Math.min(3, Math.floor((rxI * SQRT10 + 4) / 2)));
    const yi = Math.max(0, Math.min(3, Math.floor((rxQ * SQRT10 + 4) / 2)));
    const idx = yi * 4 + xi;
    return {
      index: idx,
      distance: Math.hypot(rxI - points[idx].i, rxQ - points[idx].q),
    };
  }

  if (modulation === '64-QAM') {
    const xi = Math.max(0, Math.min(7, Math.floor((rxI * SQRT42 + 8) / 2)));
    const yi = Math.max(0, Math.min(7, Math.floor((rxQ * SQRT42 + 8) / 2)));
    const idx = yi * 8 + xi;
    return {
      index: idx,
      distance: Math.hypot(rxI - points[idx].i, rxQ - points[idx].q),
    };
  }

  let bestIdx = 0;
  let bestDistSq = Infinity;
  for (let m = 0; m < points.length; m++) {
    const di = rxI - points[m].i;
    const dq = rxQ - points[m].q;
    const dSq = di * di + dq * dq;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestIdx = m;
    }
  }
  return { index: bestIdx, distance: Math.sqrt(bestDistSq) };
}

/**
 * Real Monte Carlo baseband simulation.
 */
export function runSimulation(config: SimulationConfig): SimulationResult {
  const spec = MODULATIONS[config.modulation];
  const points = getPoints(config.modulation, config.isGray);
  const k = spec.k;
  const M = spec.M;

  const symbolsTransmitted = Math.max(1, Math.round(config.bitCount / k));
  const bitsTransmitted = symbolsTransmitted * k;

  const ebN0Lin = dbToLinear(config.ebN0Db);
  const esN0Lin = k * ebN0Lin;
  const esN0Db = config.ebN0Db + 10 * Math.log10(k);
  const n0 = 1 / esN0Lin;
  const noiseSigma = Math.sqrt(n0 / 2);

  // Precompute bit-difference lookup table (M x M)
  const bitDiffLut = new Uint8Array(M * M);
  for (let a = 0; a < M; a++) {
    for (let b = 0; b < M; b++) {
      let diff = 0;
      for (let j = 0; j < k; j++) {
        if (points[a].bitValues[j] !== points[b].bitValues[j]) diff++;
      }
      bitDiffLut[a * M + b] = diff;
    }
  }

  const rng = createRng(config.seed);
  const maxPlot = config.maxPlotPoints ?? 1200;
  const plotStep = Math.max(1, Math.floor(symbolsTransmitted / maxPlot));

  const plottedSamples: PlottedSample[] = [];
  const inspectorRows: SampleInspectorRow[] = [];
  const perSymbolDetectedCounts = new Array<number>(M).fill(0);

  let symbolErrors = 0;
  let bitErrors = 0;
  let sumEs = 0;
  let sumNI = 0;
  let sumNQ = 0;
  let sumNI2 = 0;
  let sumNQ2 = 0;

  for (let n = 0; n < symbolsTransmitted; n++) {
    const txIdx = Math.floor(rng() * M);
    const txPt = points[txIdx];

    const [g1, g2] = gaussianPair(rng);
    const noiseI = g1 * noiseSigma;
    const noiseQ = g2 * noiseSigma;

    const rxI = txPt.i + noiseI;
    const rxQ = txPt.q + noiseQ;

    sumEs += txPt.i * txPt.i + txPt.q * txPt.q;
    sumNI += noiseI;
    sumNQ += noiseQ;
    sumNI2 += noiseI * noiseI;
    sumNQ2 += noiseQ * noiseQ;

    const detected = detectNearestSymbol(rxI, rxQ, points, config.modulation);
    const rxIdx = detected.index;
    const rxPt = points[rxIdx];

    perSymbolDetectedCounts[rxIdx]++;

    const isSymErr = rxIdx !== txIdx;
    const bErr = bitDiffLut[txIdx * M + rxIdx];
    if (isSymErr) symbolErrors++;
    bitErrors += bErr;

    if (
      plottedSamples.length < maxPlot &&
      (n % plotStep === 0 || (isSymErr && plottedSamples.length < maxPlot))
    ) {
      plottedSamples.push({
        txIdx,
        rxIdx,
        txI: txPt.i,
        txQ: txPt.q,
        rxI,
        rxQ,
        isSymbolError: isSymErr,
        bitErrors: bErr,
      });
    }

    if (inspectorRows.length < 24) {
      inspectorRows.push({
        symbolNumber: n + 1,
        txBits: txPt.bits,
        rxBits: rxPt.bits,
        txI: txPt.i,
        txQ: txPt.q,
        noiseI,
        noiseQ,
        rxI,
        rxQ,
        distance: detected.distance,
        bitErrors: bErr,
        isSymbolError: isSymErr,
      });
    }
  }

  const empiricalEs = sumEs / symbolsTransmitted;
  const meanNI = sumNI / symbolsTransmitted;
  const meanNQ = sumNQ / symbolsTransmitted;
  const empiricalNoiseVarI = sumNI2 / symbolsTransmitted - meanNI * meanNI;
  const empiricalNoiseVarQ = sumNQ2 / symbolsTransmitted - meanNQ * meanNQ;

  const theo = theoreticalMetrics(config.modulation, config.ebN0Db, config.isGray);

  return {
    config: { ...config, bitCount: bitsTransmitted },
    symbolsTransmitted,
    bitsTransmitted,
    symbolErrors,
    bitErrors,
    measuredBer: bitErrors / bitsTransmitted,
    measuredSer: symbolErrors / symbolsTransmitted,
    theoreticalBer: theo.ber,
    theoreticalSer: theo.ser,
    esN0Db,
    noiseSigma,
    empiricalEs,
    empiricalNoiseVarI,
    empiricalNoiseVarQ,
    berBounds: berConfidenceBounds(bitErrors, bitsTransmitted),
    plottedSamples,
    inspectorRows,
    perSymbolDetectedCounts,
  };
}

/**
 * Run a live multi-point Monte Carlo Eb/N0 sweep for the active modulation.
 */
export function runEbN0Sweep(
  modulation: ModulationId,
  isGray: boolean,
  bitsPerPoint: number,
  seedBase: number,
  dbValues: number[] = [-2, 0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20]
): SweepPoint[] {
  return dbValues.map((ebN0Db, idx) => {
    const res = runSimulation({
      modulation,
      ebN0Db,
      bitCount: bitsPerPoint,
      bitRateMbps: 10,
      rollOffAlpha: 0.25,
      isGray,
      seed: seedBase + idx * 7919,
      maxPlotPoints: 0,
    });
    return {
      ebN0Db,
      measuredBer: res.measuredBer,
      measuredSer: res.measuredSer,
      theoreticalBer: res.theoreticalBer,
      theoreticalSer: res.theoreticalSer,
      bitErrors: res.bitErrors,
      bitsTransmitted: res.bitsTransmitted,
      symbolErrors: res.symbolErrors,
      symbolsTransmitted: res.symbolsTransmitted,
    };
  });
}
