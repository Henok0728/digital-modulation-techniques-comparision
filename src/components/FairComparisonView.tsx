import React, { useMemo, useState } from 'react';
import { MODULATION_ORDER, MODULATIONS, ModulationId } from '../lib/modulation';
import {
  bandwidthMetrics,
  solveRequiredEbN0ForBer,
  theoreticalMetrics,
} from '../lib/math';
import { RefreshCw } from 'lucide-react';
import { runSimulation } from '../lib/simulator';
import { ConstellationCanvas } from './ConstellationCanvas';
import { MathTex } from './MathTex';

type CaseMode = 'head-to-head' | 'same-ebn0' | 'same-bandwidth' | 'same-ber';

interface FairComparisonViewProps {
  ebN0Db: number;
  bitRateMbps: number;
  rollOffAlpha: number;
  isGray: boolean;
  initialMode?: CaseMode;
  onModeChange?: (mode: CaseMode) => void;
  onSelectModulation: (mod: ModulationId) => void;
}

const TARGET_BER_OPTIONS = [1e-2, 1e-3, 1e-4, 1e-5, 1e-6];

export const FairComparisonView: React.FC<FairComparisonViewProps> = ({
  ebN0Db,
  bitRateMbps,
  rollOffAlpha,
  isGray,
  initialMode = 'head-to-head',
  onModeChange,
  onSelectModulation,
}) => {
  const [mode, setMode] = useState<CaseMode>(initialMode);
  const [fixedEbN0, setFixedEbN0] = useState<number>(ebN0Db);
  const [fixedBwMHz, setFixedBwMHz] = useState<number>(20);
  const [channelSnrDb, setChannelSnrDb] = useState<number>(14);
  const [targetBer, setTargetBer] = useState<number>(1e-4);

  // Head-to-head 16-QAM vs 64-QAM live simulation state
  const [h2hMetric, setH2hMetric] = useState<'ebn0' | 'esn0'>('ebn0');
  const [h2hLevelDb, setH2hLevelDb] = useState<number>(12.5);
  const [h2hGray, setH2hGray] = useState<boolean>(isGray);
  const [h2hShowLabels, setH2hShowLabels] = useState<boolean>(false);
  const [h2hSeed, setH2hSeed] = useState<number>(4242026);
  const [h2hBits, setH2hBits] = useState<number>(24000);

  const selectMode = (next: CaseMode) => {
    setMode(next);
    onModeChange?.(next);
  };

  const h2h16EbN0 = h2hMetric === 'ebn0' ? h2hLevelDb : h2hLevelDb - 10 * Math.log10(4);
  const h2h64EbN0 = h2hMetric === 'ebn0' ? h2hLevelDb : h2hLevelDb - 10 * Math.log10(6);

  const h2hSim16 = useMemo(
    () =>
      runSimulation({
        modulation: '16-QAM',
        ebN0Db: h2h16EbN0,
        bitCount: h2hBits,
        bitRateMbps,
        rollOffAlpha,
        isGray: h2hGray,
        seed: h2hSeed,
        maxPlotPoints: 700,
      }),
    [h2h16EbN0, h2hBits, bitRateMbps, rollOffAlpha, h2hGray, h2hSeed]
  );

  const h2hSim64 = useMemo(
    () =>
      runSimulation({
        modulation: '64-QAM',
        ebN0Db: h2h64EbN0,
        bitCount: h2hBits,
        bitRateMbps,
        rollOffAlpha,
        isGray: h2hGray,
        seed: h2hSeed,
        maxPlotPoints: 700,
      }),
    [h2h64EbN0, h2hBits, bitRateMbps, rollOffAlpha, h2hGray, h2hSeed]
  );

  const h2hBw16 = useMemo(
    () => bandwidthMetrics('16-QAM', bitRateMbps, rollOffAlpha),
    [bitRateMbps, rollOffAlpha]
  );
  const h2hBw64 = useMemo(
    () => bandwidthMetrics('64-QAM', bitRateMbps, rollOffAlpha),
    [bitRateMbps, rollOffAlpha]
  );
  const h2hReq16 = useMemo(
    () => solveRequiredEbN0ForBer('16-QAM', 1e-4, h2hGray),
    [h2hGray]
  );
  const h2hReq64 = useMemo(
    () => solveRequiredEbN0ForBer('64-QAM', 1e-4, h2hGray),
    [h2hGray]
  );

  const sameEbN0Rows = useMemo(() => {
    return MODULATION_ORDER.map((id) => {
      const spec = MODULATIONS[id];
      const theo = theoreticalMetrics(id, fixedEbN0, isGray);
      const bw = bandwidthMetrics(id, bitRateMbps, rollOffAlpha);
      const esN0Db = fixedEbN0 + 10 * Math.log10(spec.k);
      return {
        id,
        k: spec.k,
        ber: theo.ber,
        ser: theo.ser,
        esN0Db,
        bwMHz: bw.bandwidthMHz,
        rsMBaud: bw.symbolRateMBaud,
        eta: bw.spectralEfficiency,
      };
    });
  }, [fixedEbN0, bitRateMbps, rollOffAlpha, isGray]);

  const sameBwRows = useMemo(() => {
    const rsMBaud = fixedBwMHz / (1 + rollOffAlpha);
    return MODULATION_ORDER.map((id) => {
      const spec = MODULATIONS[id];
      const achievedRb = rsMBaud * spec.k;
      const effectiveEbN0Db = channelSnrDb - 10 * Math.log10(spec.k);
      const theo = theoreticalMetrics(id, effectiveEbN0Db, isGray);
      const eta = spec.k / (1 + rollOffAlpha);
      return {
        id,
        k: spec.k,
        rsMBaud,
        achievedRb,
        effectiveEbN0Db,
        ber: theo.ber,
        ser: theo.ser,
        eta,
      };
    });
  }, [fixedBwMHz, rollOffAlpha, channelSnrDb, isGray]);

  const sameBerRows = useMemo(() => {
    const bpskReq = solveRequiredEbN0ForBer('BPSK', targetBer, isGray);
    return MODULATION_ORDER.map((id) => {
      const spec = MODULATIONS[id];
      const reqEbN0 = solveRequiredEbN0ForBer(id, targetBer, isGray);
      const reqEsN0 = reqEbN0 + 10 * Math.log10(spec.k);
      const bw = bandwidthMetrics(id, bitRateMbps, rollOffAlpha);
      return {
        id,
        k: spec.k,
        reqEbN0,
        reqEsN0,
        penaltyVsBpsk: reqEbN0 - bpskReq,
        bwMHz: bw.bandwidthMHz,
        eta: bw.spectralEfficiency,
      };
    });
  }, [targetBer, bitRateMbps, rollOffAlpha, isGray]);

  const maxBwSameEbN0 = Math.max(...sameEbN0Rows.map((r) => r.bwMHz));
  const minBwSameEbN0 = sameEbN0Rows.reduce((b, r) => (r.bwMHz < b.bwMHz ? r : b), sameEbN0Rows[0]);
  const bestBerSameEbN0 = sameEbN0Rows.reduce((b, r) => (r.ber < b.ber ? r : b), sameEbN0Rows[0]);

  const maxRbSameBw = Math.max(...sameBwRows.map((r) => r.achievedRb));
  const topRbRow = sameBwRows.reduce((b, r) => (r.achievedRb > b.achievedRb ? r : b), sameBwRows[0]);
  const bestBerSameBw = sameBwRows.reduce((b, r) => (r.ber < b.ber ? r : b), sameBwRows[0]);

  const maxReqEb = Math.max(...sameBerRows.map((r) => r.reqEbN0));
  const lowestEbRow = sameBerRows.reduce((b, r) => (r.reqEbN0 < b.reqEbN0 ? r : b), sameBerRows[0]);
  const narrowestBerRow = sameBerRows.reduce((b, r) => (r.bwMHz < b.bwMHz ? r : b), sameBerRows[0]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#1D4ED8]">Fair Comparison Analysis</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0A0A0A] sm:text-3xl">
            Controlled Modulation Comparisons
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#334155]">
            Comparing modulations honestly requires stating which system constraint is held constant
            and which resource changes in return. Active mapping:{' '}
            <span className="font-semibold text-[#0A0A0A]">
              {isGray ? 'Gray' : 'Natural Binary'}
            </span>
            {' · '}Roll-off <MathTex tex="\alpha" /> ={' '}
            <span className="font-mono">{rollOffAlpha.toFixed(2)}</span>
          </p>
        </div>

        {/* Interactive Case Switcher */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'head-to-head', label: '16-QAM vs 64-QAM' },
              { id: 'same-ebn0', label: '(i) Same Eb/N0' },
              { id: 'same-bandwidth', label: '(ii) Same Bandwidth' },
              { id: 'same-ber', label: '(iii) Same Target BER' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => selectMode(tab.id)}
              className={`px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border cursor-pointer ${
                mode === tab.id
                  ? tab.id === 'head-to-head'
                    ? 'bg-[#DC2626] text-white border-[#DC2626]'
                    : 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                  : 'bg-white text-[#0A0A0A] border-slate-300 hover:border-[#1D4ED8] hover:text-[#1D4ED8]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Group Study: Live Side-by-Side 16-QAM vs 64-QAM */}
      {mode === 'head-to-head' && (
        <div className="grid gap-6 xl:grid-cols-[270px_1fr] items-stretch">
          {/* Vertical Larger KPI Stack */}
          <div className="flex flex-col border border-slate-200 bg-white divide-y divide-slate-200">
            <div className="flex-1 flex flex-col justify-center p-4 sm:p-5 space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">
                  Shared {h2hMetric === 'ebn0' ? 'Eb/N0' : 'Es/N0 (SNR)'}
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">01</span>
              </div>
              <div className="font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#1D4ED8]">
                {h2hLevelDb.toFixed(1)} <span className="text-sm font-medium text-[#475569]">dB</span>
              </div>
              <input
                id="h2h-snr"
                type="range"
                min={h2hMetric === 'ebn0' ? 0 : 6}
                max={h2hMetric === 'ebn0' ? 24 : 30}
                step={0.5}
                value={h2hLevelDb}
                onChange={(e) => setH2hLevelDb(Number(e.target.value))}
                aria-label="Shared SNR level"
                className="sim-slider"
              />
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    { id: 'ebn0', label: 'Same Eb/N0' },
                    { id: 'esn0', label: 'Same Es/N0' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      if (opt.id === h2hMetric) return;
                      setH2hMetric(opt.id);
                      setH2hLevelDb((v) =>
                        opt.id === 'esn0'
                          ? Math.min(30, Math.round((v + 6) * 2) / 2)
                          : Math.max(0, Math.round((v - 6) * 2) / 2)
                      );
                    }}
                    className={`py-1 text-[11px] font-semibold border cursor-pointer ${
                      h2hMetric === opt.id
                        ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                        : 'bg-white text-[#0A0A0A] border-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">Power Penalty @ 10⁻⁴</span>
                <span className="font-mono text-[11px] font-semibold text-[#DC2626]">02</span>
              </div>
              <div className="mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#DC2626]">
                +{(h2hReq64 - h2hReq16).toFixed(2)}{' '}
                <span className="text-sm font-medium text-[#475569]">dB</span>
              </div>
              <div className="mt-1 text-xs text-[#334155]">
                {h2hReq16.toFixed(2)} vs {h2hReq64.toFixed(2)} dB ({h2hGray ? 'Gray' : 'Binary'})
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">Bandwidth Saved</span>
                <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">03</span>
              </div>
              <div className="mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#1D4ED8]">
                −33.3<span className="text-sm font-medium text-[#475569]">%</span>
              </div>
              <div className="mt-1 text-xs text-[#334155]">
                {h2hBw16.bandwidthMHz.toFixed(2)} → {h2hBw64.bandwidthMHz.toFixed(2)} MHz
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-center p-4 sm:p-5 space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">Live Batch Controls</span>
                <span className="font-mono text-[11px] font-semibold text-[#0A0A0A]">04</span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setH2hGray(true)}
                  className={`py-1 text-[11px] font-semibold border cursor-pointer ${
                    h2hGray
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                      : 'bg-white text-[#0A0A0A] border-slate-300'
                  }`}
                >
                  Gray
                </button>
                <button
                  type="button"
                  onClick={() => setH2hGray(false)}
                  className={`py-1 text-[11px] font-semibold border cursor-pointer ${
                    !h2hGray
                      ? 'bg-[#DC2626] text-white border-[#DC2626]'
                      : 'bg-white text-[#0A0A0A] border-slate-300'
                  }`}
                >
                  Binary
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {[12000, 24000, 120000].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setH2hBits(n)}
                    className={`py-1 text-[10px] font-mono border cursor-pointer ${
                      h2hBits === n
                        ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                        : 'bg-white text-[#0A0A0A] border-slate-300'
                    }`}
                  >
                    {n / 1000}k
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-[11px] text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={h2hShowLabels}
                  onChange={(e) => setH2hShowLabels(e.target.checked)}
                  className="accent-[#1D4ED8]"
                />
                Show bit labels on dots
              </label>
              <button
                type="button"
                onClick={() => setH2hSeed((prev) => (prev * 1664525 + 1013904223) >>> 0)}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Re-run Both
              </button>
            </div>
          </div>

          {/* Right Stage: Dual Live Constellations + Delta Table */}
          <div className="space-y-6 min-w-0">
            <div className="border border-slate-200 bg-[#F6F8FA] p-4 text-xs leading-relaxed text-[#334155]">
              <strong className="text-[#0A0A0A]">Real side-by-side AWGN test:</strong>{' '}
              {h2hMetric === 'ebn0' ? (
                <>
                  Both transmitters spend the exact same energy per bit (
                  <MathTex tex={`E_b/N_0 = ${h2hLevelDb.toFixed(1)}\\text{ dB}`} />). Because{' '}
                  <strong>64-QAM</strong> packs 6 bits per symbol instead of 4, its decision cells
                  shrink to less than half the width (<MathTex tex="d_{\min}: 0.6325 \to 0.3086" />),
                  causing dramatically more bit errors at the same bit energy.
                </>
              ) : (
                <>
                  Both receivers see the exact same in-band channel SNR (
                  <MathTex tex={`E_s/N_0 = ${h2hLevelDb.toFixed(1)}\\text{ dB}`} />), so noise cloud
                  radius <MathTex tex="\sigma" /> is identical—you can visually watch the 8×8 grid of{' '}
                  <strong>64-QAM</strong> overflow its tighter boundaries while <strong>16-QAM</strong>{' '}
                  stays cleanly separated.
                </>
              )}
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              {(
                [
                  {
                    id: '16-QAM' as const,
                    sim: h2hSim16,
                    bw: h2hBw16,
                    req: h2hReq16,
                    accent: 'text-[#1D4ED8]',
                    border: 'border-[#1D4ED8]/40',
                  },
                  {
                    id: '64-QAM' as const,
                    sim: h2hSim64,
                    bw: h2hBw64,
                    req: h2hReq64,
                    accent: 'text-[#DC2626]',
                    border: 'border-[#DC2626]/40',
                  },
                ]
              ).map(({ id, sim, bw, req, accent, border }) => {
                const spec = MODULATIONS[id];
                return (
                  <div key={id} className={`border ${border} bg-white p-4 space-y-3`}>
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <h2 className={`text-base font-bold ${accent}`}>{id}</h2>
                        <p className="text-[11px] font-mono tabular-nums text-[#475569]">
                          k = {spec.k} · dmin = {spec.dMin.toFixed(4)} · σ = {sim.noiseSigma.toFixed(4)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectModulation(id)}
                        className="px-2.5 py-1 text-[11px] font-semibold border border-slate-300 text-[#0A0A0A] hover:border-[#1D4ED8] hover:text-[#1D4ED8] cursor-pointer"
                      >
                        Open Solo
                      </button>
                    </div>

                    <ConstellationCanvas
                      modulation={id}
                      isGray={h2hGray}
                      samples={sim.plottedSamples}
                      showDecisionBoundaries={true}
                      showNoisySamples={true}
                      showErrorVectors={false}
                      showBitLabels={h2hShowLabels}
                      showDetectedRings={false}
                      perSymbolDetectedCounts={sim.perSymbolDetectedCounts}
                      size={360}
                    />

                    <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-3 font-mono text-[11px] tabular-nums">
                      <div>
                        <div className="font-sans text-[#475569]">Measured BER</div>
                        <div className={`font-bold text-sm ${accent}`}>
                          {sim.bitErrors === 0
                            ? `< ${sim.berBounds.ruleOfThreeUpper.toExponential(1)}*`
                            : sim.measuredBer.toExponential(3)}
                        </div>
                        <div className="text-[#475569]">
                          {sim.bitErrors.toLocaleString()} / {sim.bitsTransmitted.toLocaleString()} err
                        </div>
                      </div>
                      <div>
                        <div className="font-sans text-[#475569]">Theory BER / SER</div>
                        <div className="font-semibold text-[#0A0A0A]">
                          {sim.theoreticalBer < 1e-8 ? '<1e-8' : sim.theoreticalBer.toExponential(2)}
                        </div>
                        <div className="text-[#475569]">
                          SER {sim.theoreticalSer < 1e-8 ? '<1e-8' : sim.theoreticalSer.toExponential(2)}
                        </div>
                      </div>
                      <div>
                        <div className="font-sans text-[#475569]">Bandwidth (Rb={bitRateMbps})</div>
                        <div className="font-semibold text-[#0A0A0A]">
                          {bw.bandwidthMHz.toFixed(2)} MHz
                        </div>
                      </div>
                      <div>
                        <div className="font-sans text-[#475569]">Req. Eb/N0 @ 10⁻⁴</div>
                        <div className="font-semibold text-[#0A0A0A]">{req.toFixed(2)} dB</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="overflow-x-auto border border-slate-200 bg-white p-4">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b-2 border-[#0A0A0A] text-[#0A0A0A]">
                    <th className="py-2 pr-3 font-semibold">Metric</th>
                    <th className="py-2 px-3 text-right font-semibold text-[#1D4ED8]">16-QAM</th>
                    <th className="py-2 px-3 text-right font-semibold text-[#DC2626]">64-QAM</th>
                    <th className="py-2 pl-3 font-semibold">Engineering Impact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                  <tr>
                    <td className="py-2 pr-3 font-sans font-medium">Bits per Symbol (k)</td>
                    <td className="py-2 px-3 text-right">4</td>
                    <td className="py-2 px-3 text-right">6</td>
                    <td className="py-2 pl-3 font-sans text-[#334155]">+50% data speed in the same bandwidth</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 font-sans font-medium">Min Distance (dmin, Es=1)</td>
                    <td className="py-2 px-3 text-right">{MODULATIONS['16-QAM'].dMin.toFixed(4)}</td>
                    <td className="py-2 px-3 text-right">{MODULATIONS['64-QAM'].dMin.toFixed(4)}</td>
                    <td className="py-2 pl-3 font-sans text-[#334155]">51% smaller noise margin per axis</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 font-sans font-medium">Active Operating Eb/N0</td>
                    <td className="py-2 px-3 text-right">{h2h16EbN0.toFixed(2)} dB</td>
                    <td className="py-2 px-3 text-right">{h2h64EbN0.toFixed(2)} dB</td>
                    <td className="py-2 pl-3 font-sans text-[#334155]">
                      {h2hMetric === 'ebn0' ? 'Held identical (equal bit energy)' : '64-QAM shares less energy per bit'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 font-sans font-medium">Occupied Bandwidth (B)</td>
                    <td className="py-2 px-3 text-right">{h2hBw16.bandwidthMHz.toFixed(2)} MHz</td>
                    <td className="py-2 px-3 text-right">{h2hBw64.bandwidthMHz.toFixed(2)} MHz</td>
                    <td className="py-2 pl-3 font-sans text-[#334155]">−33.3% narrower RF channel (η: {h2hBw16.spectralEfficiency.toFixed(2)} → {h2hBw64.spectralEfficiency.toFixed(2)})</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 font-sans font-medium">Constellation PAPR / Backoff*</td>
                    <td className="py-2 px-3 text-right">2.55 / 4.5 dB</td>
                    <td className="py-2 px-3 text-right">3.68 / 6.2 dB</td>
                    <td className="py-2 pl-3 font-sans text-[#334155]">64-QAM demands costlier linear PA &amp; higher-ENOB ADC</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 font-sans font-medium">Measured Bit Errors</td>
                    <td className="py-2 px-3 text-right">{h2hSim16.bitErrors.toLocaleString()}</td>
                    <td className="py-2 px-3 text-right">{h2hSim64.bitErrors.toLocaleString()}</td>
                    <td className="py-2 pl-3 font-sans text-[#334155]">
                      Over {h2hBits.toLocaleString()} bits ({h2hGray ? 'Gray' : 'Binary'})
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Case (i): Same Eb/N0 */}
      {mode === 'same-ebn0' && (
        <div className="grid gap-6 xl:grid-cols-[270px_1fr] items-stretch">
          {/* Vertical Larger KPI Stack */}
          <div className="flex flex-col border border-slate-200 bg-white divide-y divide-slate-200">
            <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">
                  Fixed <MathTex tex="E_b/N_0" />
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">01</span>
              </div>
              <div className="mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#1D4ED8]">
                {fixedEbN0.toFixed(1)} <span className="text-sm font-medium text-[#475569]">dB</span>
              </div>
              <input
                id="cmp-ebn0"
                type="range"
                min={0}
                max={24}
                step={0.5}
                value={fixedEbN0}
                onChange={(e) => setFixedEbN0(Number(e.target.value))}
                aria-label="Fixed Eb/N0"
                className="sim-slider mt-3"
              />
            </div>

            <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">Lowest BER</span>
                <span className="font-mono text-[11px] font-semibold text-[#DC2626]">02</span>
              </div>
              <div className="mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#0A0A0A]">
                {bestBerSameEbN0.id}
              </div>
              <div className="mt-1 font-mono text-xs tabular-nums text-[#DC2626]">
                {bestBerSameEbN0.ber < 1e-9 ? '< 1e-9' : bestBerSameEbN0.ber.toExponential(2)}
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">Narrowest Bandwidth</span>
                <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">03</span>
              </div>
              <div className="mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#1D4ED8]">
                {minBwSameEbN0.bwMHz.toFixed(2)}{' '}
                <span className="text-sm font-medium text-[#475569]">MHz</span>
              </div>
              <div className="mt-1 text-xs text-[#334155]">
                {minBwSameEbN0.id} · <MathTex tex={`\\eta = ${minBwSameEbN0.eta.toFixed(2)}`} />
              </div>
            </div>
          </div>

          {/* Right Stage */}
          <div className="space-y-6">
            <div className="border border-slate-200 bg-[#F6F8FA] p-5">
              <h2 className="text-sm font-bold text-[#0A0A0A]">
                Constraint held fixed vs. what changes
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#334155]">
                <strong className="text-[#0A0A0A]">Fixed:</strong> Energy per bit relative to noise{' '}
                (<MathTex tex={`E_b/N_0 = ${fixedEbN0.toFixed(1)}\\text{ dB}`} />) and bit rate{' '}
                (<MathTex tex={`R_b = ${bitRateMbps.toFixed(1)}\\text{ Mbps}`} />).{' '}
                <strong className="text-[#DC2626]">Changes:</strong> Symbol rate{' '}
                <MathTex tex="R_s = R_b / k" />, occupied bandwidth{' '}
                <MathTex tex="B = R_s(1 + \alpha)" />, and symbol SNR{' '}
                <MathTex tex="E_s/N_0 = E_b/N_0 + 10\log_{10}(k)" />. Moving to higher{' '}
                <MathTex tex="M" /> saves spectrum but shrinks Euclidean spacing per bit energy,
                raising BER.
              </p>
            </div>

            <div className="overflow-x-auto border border-slate-200 bg-white p-4">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b-2 border-[#0A0A0A] text-[#0A0A0A]">
                    <th className="py-2.5 pr-3 font-semibold">Modulation</th>
                    <th className="py-2.5 px-2 text-right font-semibold">k (b/sym)</th>
                    <th className="py-2.5 px-2 text-right font-semibold">Es/N0 (dB)</th>
                    <th className="py-2.5 px-2 text-right font-semibold">BER (theo)</th>
                    <th className="py-2.5 px-2 text-right font-semibold">SER (theo)</th>
                    <th className="py-2.5 px-2 text-right font-semibold">B (MHz)</th>
                    <th className="py-2.5 pl-2 text-right font-semibold">η (b/s/Hz)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                  {sameEbN0Rows.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => onSelectModulation(row.id)}
                      className="cursor-pointer hover:bg-blue-50/60 transition-colors"
                    >
                      <td className="py-2.5 pr-3 font-sans font-semibold text-[#0A0A0A]">
                        <span
                          className="mr-2 inline-block h-2.5 w-2.5"
                          style={{ backgroundColor: MODULATIONS[row.id].color }}
                        />
                        {row.id}
                      </td>
                      <td className="py-2.5 px-2 text-right">{row.k}</td>
                      <td className="py-2.5 px-2 text-right">{row.esN0Db.toFixed(2)}</td>
                      <td className="py-2.5 px-2 text-right font-semibold text-[#DC2626]">
                        {row.ber < 1e-9 ? '<1e-9' : row.ber.toExponential(2)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-[#334155]">
                        {row.ser < 1e-9 ? '<1e-9' : row.ser.toExponential(2)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-[#1D4ED8]">
                        {row.bwMHz.toFixed(2)}
                      </td>
                      <td className="py-2.5 pl-2 text-right">{row.eta.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-[#475569]">
                Click any row to load that modulation in the main Simulator.
              </p>
            </div>

            <div className="border border-slate-200 p-5 bg-white">
              <h3 className="text-xs font-semibold text-[#0A0A0A]">
                Occupied Bandwidth <MathTex tex="B" /> (MHz) at <MathTex tex={`R_b = ${bitRateMbps.toFixed(1)}\\text{ Mbps}`} />
              </h3>
              <div className="mt-4 space-y-3">
                {sameEbN0Rows.map((row) => (
                  <div key={row.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#0A0A0A]">{row.id}</span>
                      <span className="font-mono tabular-nums text-[#334155]">
                        {row.bwMHz.toFixed(2)} MHz · η = {row.eta.toFixed(2)}
                      </span>
                    </div>
                    <div className="h-3 w-full bg-slate-100">
                      <div
                        className="h-full transition-all duration-200"
                        style={{
                          width: `${(row.bwMHz / maxBwSameEbN0) * 100}%`,
                          backgroundColor: MODULATIONS[row.id].color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Case (ii): Same Bandwidth */}
      {mode === 'same-bandwidth' && (
        <div className="grid gap-6 xl:grid-cols-[270px_1fr] items-stretch">
          {/* Vertical Larger KPI Stack */}
          <div className="flex flex-col border border-slate-200 bg-white divide-y divide-slate-200">
            <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">
                  Fixed Bandwidth <MathTex tex="B" />
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">01</span>
              </div>
              <div className="mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#1D4ED8]">
                {fixedBwMHz} <span className="text-sm font-medium text-[#475569]">MHz</span>
              </div>
              <input
                id="cmp-bw"
                type="range"
                min={1}
                max={100}
                step={1}
                value={fixedBwMHz}
                onChange={(e) => setFixedBwMHz(Number(e.target.value))}
                aria-label="Fixed Bandwidth B"
                className="sim-slider mt-3"
              />
            </div>

            <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">
                  Fixed Channel SNR (<MathTex tex="E_s/N_0" />)
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#DC2626]">02</span>
              </div>
              <div className="mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#DC2626]">
                {channelSnrDb} <span className="text-sm font-medium text-[#475569]">dB</span>
              </div>
              <input
                id="cmp-snr"
                type="range"
                min={2}
                max={30}
                step={0.5}
                value={channelSnrDb}
                onChange={(e) => setChannelSnrDb(Number(e.target.value))}
                aria-label="Fixed Channel SNR"
                className="sim-slider-red mt-3"
              />
            </div>

            <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">Highest Bit Rate</span>
                <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">03</span>
              </div>
              <div className="mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#0A0A0A]">
                {topRbRow.achievedRb.toFixed(1)}{' '}
                <span className="text-sm font-medium text-[#475569]">Mbps</span>
              </div>
              <div className="mt-1 text-xs text-[#334155]">
                {topRbRow.id} · Lowest BER: {bestBerSameBw.id}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="border border-slate-200 bg-[#F6F8FA] p-5">
              <h2 className="text-sm font-bold text-[#0A0A0A]">
                Constraint held fixed vs. what changes
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#334155]">
                <strong className="text-[#0A0A0A]">Fixed:</strong> Channel bandwidth (
                <MathTex tex={`B = ${fixedBwMHz}\\text{ MHz}`} />) and in-band SNR (
                <MathTex tex={`E_s/N_0 = ${channelSnrDb}\\text{ dB}`} />).{' '}
                <strong className="text-[#DC2626]">Changes:</strong> Achievable bit rate{' '}
                <MathTex tex="R_b = k R_s" /> climbs linearly with <MathTex tex="k" />, while
                effective <MathTex tex="E_b/N_0 = E_s/N_0 - 10\log_{10}(k)" /> drops because the same
                transmit power is split across more bits.
              </p>
            </div>

            <div className="overflow-x-auto border border-slate-200 bg-white p-4">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b-2 border-[#0A0A0A] text-[#0A0A0A]">
                    <th className="py-2.5 pr-3 font-semibold">Modulation</th>
                    <th className="py-2.5 px-2 text-right font-semibold">Rs (MBaud)</th>
                    <th className="py-2.5 px-2 text-right font-semibold">Bit Rate (Mbps)</th>
                    <th className="py-2.5 px-2 text-right font-semibold">Eff. Eb/N0 (dB)</th>
                    <th className="py-2.5 pl-2 text-right font-semibold">Resulting BER</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                  {sameBwRows.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => onSelectModulation(row.id)}
                      className="cursor-pointer hover:bg-blue-50/60 transition-colors"
                    >
                      <td className="py-2.5 pr-3 font-sans font-semibold text-[#0A0A0A]">
                        <span
                          className="mr-2 inline-block h-2.5 w-2.5"
                          style={{ backgroundColor: MODULATIONS[row.id].color }}
                        />
                        {row.id}
                      </td>
                      <td className="py-2.5 px-2 text-right">{row.rsMBaud.toFixed(2)}</td>
                      <td className="py-2.5 px-2 text-right font-semibold text-[#1D4ED8]">
                        {row.achievedRb.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-2 text-right">{row.effectiveEbN0Db.toFixed(2)}</td>
                      <td className="py-2.5 pl-2 text-right font-semibold text-[#DC2626]">
                        {row.ber < 1e-9 ? '<1e-9' : row.ber.toExponential(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border border-slate-200 p-5 bg-white">
              <h3 className="text-xs font-semibold text-[#0A0A0A]">
                Achievable Bit Rate (Mbps) inside {fixedBwMHz} MHz
              </h3>
              <div className="mt-4 space-y-3">
                {sameBwRows.map((row) => (
                  <div key={row.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#0A0A0A]">{row.id}</span>
                      <span className="font-mono tabular-nums text-[#334155]">
                        {row.achievedRb.toFixed(1)} Mbps · BER {row.ber < 1e-6 ? '<1e-6' : row.ber.toExponential(1)}
                      </span>
                    </div>
                    <div className="h-3 w-full bg-slate-100">
                      <div
                        className="h-full transition-all duration-200"
                        style={{
                          width: `${(row.achievedRb / maxRbSameBw) * 100}%`,
                          backgroundColor: MODULATIONS[row.id].color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Case (iii): Same Target BER */}
      {mode === 'same-ber' && (
        <div className="grid gap-6 xl:grid-cols-[270px_1fr] items-stretch">
          {/* Vertical Larger KPI Stack */}
          <div className="flex flex-col border border-slate-200 bg-white divide-y divide-slate-200">
            <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">Target BER</span>
                <span className="font-mono text-[11px] font-semibold text-[#DC2626]">01</span>
              </div>
              <div className="mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#DC2626]">
                <MathTex tex={`10^{${Math.round(Math.log10(targetBer))}}`} />
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                {TARGET_BER_OPTIONS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTargetBer(t)}
                    className={`px-2 py-1 text-[11px] font-mono border transition-colors cursor-pointer ${
                      targetBer === t
                        ? 'bg-[#DC2626] text-white border-[#DC2626]'
                        : 'bg-white text-[#0A0A0A] border-slate-300 hover:border-[#DC2626]'
                    }`}
                  >
                    {t.toExponential(0)}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">Lowest Power Required</span>
                <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">02</span>
              </div>
              <div className="mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#0A0A0A]">
                {lowestEbRow.reqEbN0.toFixed(2)}{' '}
                <span className="text-sm font-medium text-[#475569]">dB</span>
              </div>
              <div className="mt-1 text-xs text-[#334155]">{lowestEbRow.id} (reference floor)</div>
            </div>

            <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">Narrowest Bandwidth</span>
                <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">03</span>
              </div>
              <div className="mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#1D4ED8]">
                {narrowestBerRow.bwMHz.toFixed(2)}{' '}
                <span className="text-sm font-medium text-[#475569]">MHz</span>
              </div>
              <div className="mt-1 text-xs text-[#334155]">
                {narrowestBerRow.id} (+{narrowestBerRow.penaltyVsBpsk.toFixed(2)} dB vs BPSK)
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="border border-slate-200 bg-[#F6F8FA] p-5">
              <h2 className="text-sm font-bold text-[#0A0A0A]">
                Constraint held fixed vs. what changes
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#334155]">
                <strong className="text-[#0A0A0A]">Fixed:</strong> Link reliability (
                <MathTex tex={`\\mathrm{BER} = 10^{${Math.round(Math.log10(targetBer))}}`} />) and
                payload rate (<MathTex tex={`R_b = ${bitRateMbps.toFixed(1)}\\text{ Mbps}`} />).{' '}
                <strong className="text-[#DC2626]">Changes:</strong> Required transmit energy per
                bit (<MathTex tex="E_b/N_0" />) rises sharply for dense constellations while
                occupied bandwidth <MathTex tex="B" /> contracts. This captures the fundamental
                power–bandwidth trade-off.
              </p>
            </div>

            <div className="overflow-x-auto border border-slate-200 bg-white p-4">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b-2 border-[#0A0A0A] text-[#0A0A0A]">
                    <th className="py-2.5 pr-3 font-semibold">Modulation</th>
                    <th className="py-2.5 px-2 text-right font-semibold">Req. Eb/N0 (dB)</th>
                    <th className="py-2.5 px-2 text-right font-semibold">Req. Es/N0 (dB)</th>
                    <th className="py-2.5 px-2 text-right font-semibold">Δ vs BPSK (dB)</th>
                    <th className="py-2.5 pl-2 text-right font-semibold">B (MHz)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                  {sameBerRows.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => onSelectModulation(row.id)}
                      className="cursor-pointer hover:bg-blue-50/60 transition-colors"
                    >
                      <td className="py-2.5 pr-3 font-sans font-semibold text-[#0A0A0A]">
                        <span
                          className="mr-2 inline-block h-2.5 w-2.5"
                          style={{ backgroundColor: MODULATIONS[row.id].color }}
                        />
                        {row.id}
                      </td>
                      <td className="py-2.5 px-2 text-right font-semibold text-[#DC2626]">
                        {row.reqEbN0.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-2 text-right">{row.reqEsN0.toFixed(2)}</td>
                      <td className="py-2.5 px-2 text-right text-[#334155]">
                        {row.penaltyVsBpsk > 0.01 ? `+${row.penaltyVsBpsk.toFixed(2)}` : '0.00'}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-semibold text-[#1D4ED8]">
                        {row.bwMHz.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border border-slate-200 p-5 bg-white">
              <h3 className="text-xs font-semibold text-[#0A0A0A]">
                Required <MathTex tex="E_b/N_0" /> (dB) for BER ={' '}
                <MathTex tex={`10^{${Math.round(Math.log10(targetBer))}}`} />
              </h3>
              <div className="mt-4 space-y-3">
                {sameBerRows.map((row) => (
                  <div key={row.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#0A0A0A]">{row.id}</span>
                      <span className="font-mono tabular-nums text-[#334155]">
                        {row.reqEbN0.toFixed(2)} dB ({row.penaltyVsBpsk > 0.01 ? `+${row.penaltyVsBpsk.toFixed(2)} dB` : 'ref'})
                      </span>
                    </div>
                    <div className="h-3 w-full bg-slate-100">
                      <div
                        className="h-full transition-all duration-200"
                        style={{
                          width: `${(Math.max(0, row.reqEbN0) / maxReqEb) * 100}%`,
                          backgroundColor: MODULATIONS[row.id].color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
