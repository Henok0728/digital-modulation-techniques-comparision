import React, { useMemo, useState } from 'react';
import { MODULATION_ORDER, MODULATIONS } from '../lib/modulation';
import { bandwidthMetrics, dbToLinear, solveRequiredEbN0ForBer } from '../lib/math';
import { MathTex } from './MathTex';

interface EnergyCostViewProps {
  bitRateMbps: number;
  rollOffAlpha: number;
  isGray: boolean;
}

export const EnergyCostView: React.FC<EnergyCostViewProps> = ({
  bitRateMbps,
  rollOffAlpha,
  isGray,
}) => {
  const [targetBer, setTargetBer] = useState<number>(1e-4);
  const [spectrumWeight, setSpectrumWeight] = useState<number>(3.0);
  const [energyWeight, setEnergyWeight] = useState<number>(1.8);
  const [hardwareWeight, setHardwareWeight] = useState<number>(1.4);

  const rows = useMemo(() => {
    const bpskReqDb = solveRequiredEbN0ForBer('BPSK', targetBer, isGray);
    const bpskLin = dbToLinear(bpskReqDb);
    const bpskBw = bandwidthMetrics('BPSK', bitRateMbps, rollOffAlpha).bandwidthMHz;

    return MODULATION_ORDER.map((id) => {
      const spec = MODULATIONS[id];
      const reqEbN0Db = solveRequiredEbN0ForBer(id, targetBer, isGray);
      const reqEbN0Lin = dbToLinear(reqEbN0Db);
      const relEnergy = reqEbN0Lin / bpskLin;

      const bw = bandwidthMetrics(id, bitRateMbps, rollOffAlpha);
      const relBw = bw.bandwidthMHz / bpskBw;

      const energyCost = energyWeight * relEnergy;
      const spectrumCost = spectrumWeight * relBw;
      const hwRaw =
        spec.hardware.paCostIndex +
        spec.hardware.adcCostIndex +
        spec.hardware.syncCostIndex +
        spec.hardware.dspCostIndex;
      const hardwareCost = hardwareWeight * (hwRaw / 3.8);

      const totalCost = energyCost + spectrumCost + hardwareCost;

      return {
        id,
        k: spec.k,
        reqEbN0Db,
        deltaDb: reqEbN0Db - bpskReqDb,
        relEnergy,
        bwMHz: bw.bandwidthMHz,
        paprDb: spec.hardware.paprDb,
        paBackoffDb: spec.hardware.paBackoffDb,
        energyCost,
        spectrumCost,
        hardwareCost,
        totalCost,
        complexity: spec.hardware.complexityLabel,
        channelFit: spec.hardware.channelFit,
      };
    });
  }, [targetBer, bitRateMbps, rollOffAlpha, isGray, spectrumWeight, energyWeight, hardwareWeight]);

  const maxTotalCost = Math.max(...rows.map((r) => r.totalCost));
  const lowestCostRow = rows.reduce((best, r) => (r.totalCost < best.totalCost ? r : best), rows[0]);
  const highestEnergyRow = rows.reduce((b, r) => (r.relEnergy > b.relEnergy ? r : b), rows[0]);
  const narrowestRow = rows.reduce((b, r) => (r.bwMHz < b.bwMHz ? r : b), rows[0]);
  const qam16Row = rows.find((r) => r.id === '16-QAM')!;
  const qam64Row = rows.find((r) => r.id === '64-QAM')!;
  const qamDeltaDb = qam64Row.reqEbN0Db - qam16Row.reqEbN0Db;
  const qamEnergyMult = qam64Row.relEnergy / qam16Row.relEnergy;
  const qamBwSavedPct = ((qam16Row.bwMHz - qam64Row.bwMHz) / qam16Row.bwMHz) * 100;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="border-b border-slate-200 pb-6">
        <p className="text-xs font-semibold text-[#DC2626]">Energy &amp; Illustrative Cost Model</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0A0A0A] sm:text-3xl">
          Required Energy vs. Estimated System Cost
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-[#334155]">
          AWGN simulation yields required <MathTex tex="E_b/N_0" /> and theoretical transmit energy
          per bit. Hardware complexity, PA linearity backoff, and spectrum pricing below are{' '}
          <strong className="text-[#0A0A0A]">explicit illustrative estimates</strong> (reasoned
          engineering inputs, not outputs of AWGN math alone).
        </p>
      </div>

      {/* Main Split: Vertical Larger KPI Column + Controls/Chart */}
      <div className="grid gap-6 xl:grid-cols-[270px_1fr] items-stretch">
        {/* Vertical Larger KPI Stack */}
        <div className="flex flex-col border border-slate-200 bg-white divide-y divide-slate-200">
          <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold text-[#475569]">Lowest-Cost Choice</span>
              <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">01</span>
            </div>
            <div className="mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#1D4ED8]">
              {lowestCostRow.id}
            </div>
            <div className="mt-1 font-mono text-xs tabular-nums text-[#334155]">
              {lowestCostRow.totalCost.toFixed(2)} cost idx
            </div>
          </div>

          <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold text-[#475569]">Target BER</span>
              <span className="font-mono text-[11px] font-semibold text-[#DC2626]">02</span>
            </div>
            <div className="mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#DC2626]">
              <MathTex tex={`10^{${Math.round(Math.log10(targetBer))}}`} />
            </div>
            <div className="mt-3 flex flex-wrap gap-1">
              {[1e-3, 1e-4, 1e-5, 1e-6].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setTargetBer(val)}
                  className={`px-2 py-1 text-[11px] font-mono border transition-colors cursor-pointer ${
                    targetBer === val
                      ? 'bg-[#DC2626] text-white border-[#DC2626]'
                      : 'bg-white text-[#0A0A0A] border-slate-300 hover:border-[#DC2626]'
                  }`}
                >
                  {val.toExponential(0)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold text-[#475569]">Max Energy vs. BPSK</span>
              <span className="font-mono text-[11px] font-semibold text-[#DC2626]">03</span>
            </div>
            <div className="mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#0A0A0A]">
              {highestEnergyRow.relEnergy.toFixed(2)}×
            </div>
            <div className="mt-1 text-xs text-[#334155]">
              {highestEnergyRow.id} (+{highestEnergyRow.deltaDb.toFixed(2)} dB)
            </div>
          </div>

          <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold text-[#475569]">Best Bandwidth Savings</span>
              <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">04</span>
            </div>
            <div className="mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#1D4ED8]">
              {narrowestRow.bwMHz.toFixed(2)}{' '}
              <span className="text-sm font-medium text-[#475569]">MHz</span>
            </div>
            <div className="mt-1 text-xs text-[#334155]">
              {narrowestRow.id} (83% smaller than BPSK, 33% vs 16-QAM)
            </div>
          </div>
        </div>

        {/* Right Controls + Stacked Bar + Equation */}
        <div className="space-y-6">
          <div className="grid gap-5 border border-slate-200 bg-[#F6F8FA] p-5 md:grid-cols-3">
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-medium text-[#0A0A0A]">
                <label htmlFor="w-spec">Spectrum Weight</label>
                <span className="font-mono tabular-nums text-[#1D4ED8]">{spectrumWeight.toFixed(1)}</span>
              </div>
              <input
                id="w-spec"
                type="range"
                min={0}
                max={8}
                step={0.2}
                value={spectrumWeight}
                onChange={(e) => setSpectrumWeight(Number(e.target.value))}
                className="sim-slider"
              />
              <p className="text-[11px] text-[#475569]">Raise for scarce licensed Wi-Fi / cellular bands.</p>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-xs font-medium text-[#0A0A0A]">
                <label htmlFor="w-eng">Energy / PA Weight</label>
                <span className="font-mono tabular-nums text-[#DC2626]">{energyWeight.toFixed(1)}</span>
              </div>
              <input
                id="w-eng"
                type="range"
                min={0}
                max={6}
                step={0.2}
                value={energyWeight}
                onChange={(e) => setEnergyWeight(Number(e.target.value))}
                className="sim-slider-red"
              />
              <p className="text-[11px] text-[#475569]">Raise for battery, solar, or satellite power budgets.</p>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-xs font-medium text-[#0A0A0A]">
                <label htmlFor="w-hw">Hardware / DSP Weight</label>
                <span className="font-mono tabular-nums text-[#0A0A0A]">{hardwareWeight.toFixed(1)}</span>
              </div>
              <input
                id="w-hw"
                type="range"
                min={0}
                max={5}
                step={0.2}
                value={hardwareWeight}
                onChange={(e) => setHardwareWeight(Number(e.target.value))}
                className="sim-slider"
              />
              <p className="text-[11px] text-[#475569]">Linear PA, high-ENOB ADC/DAC, carrier sync, equalizer.</p>
            </div>
          </div>

          <div className="border border-slate-200 p-5 bg-white">
            <h2 className="text-sm font-bold text-[#0A0A0A]">
              Illustrative Relative Cost Index (lower is better)
            </h2>

            <div className="mt-5 space-y-4">
              {rows.map((r) => {
                const ePct = (r.energyCost / maxTotalCost) * 100;
                const sPct = (r.spectrumCost / maxTotalCost) * 100;
                const hPct = (r.hardwareCost / maxTotalCost) * 100;
                const isBest = r.id === lowestCostRow.id;
                return (
                  <div key={r.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-semibold ${isBest ? 'text-[#1D4ED8]' : 'text-[#0A0A0A]'}`}>
                        {r.id} {isBest ? '· Lowest total' : ''}
                      </span>
                      <span className="font-mono tabular-nums text-[#0A0A0A]">
                        {r.totalCost.toFixed(2)} idx
                      </span>
                    </div>
                    <div className="flex h-5 w-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-[#1D4ED8] transition-all duration-200"
                        style={{ width: `${sPct}%` }}
                        title={`Spectrum: ${r.spectrumCost.toFixed(2)}`}
                      />
                      <div
                        className="h-full bg-[#DC2626] transition-all duration-200"
                        style={{ width: `${ePct}%` }}
                        title={`Energy: ${r.energyCost.toFixed(2)}`}
                      />
                      <div
                        className="h-full bg-[#0A0A0A] transition-all duration-200"
                        style={{ width: `${hPct}%` }}
                        title={`Hardware: ${r.hardwareCost.toFixed(2)}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap gap-4 border-t border-slate-200 pt-3 text-xs text-[#334155]">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 bg-[#1D4ED8]" />
                Spectrum cost (∝ B)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 bg-[#DC2626]" />
                Energy cost (∝ linear Eb/N0)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 bg-[#0A0A0A]" />
                Hardware estimate (PA + ADC + DSP)
              </span>
            </div>
          </div>

          <div className="border border-slate-200 p-5 bg-white">
            <h2 className="text-sm font-bold text-[#0A0A0A]">Explicit Cost Equation</h2>
            <div className="mt-2 bg-[#F6F8FA] p-3 border border-slate-200">
              <MathTex
                display
                tex="\mathrm{Cost}(m) = w_{\mathrm{spec}}\frac{B_m}{B_{\mathrm{BPSK}}} + w_{\mathrm{energy}}\frac{E_{b,m}}{E_{b,\mathrm{BPSK}}} + w_{\mathrm{hw}}\frac{H_m}{H_{\mathrm{BPSK}}}"
              />
            </div>
            <ul className="mt-3 space-y-1.5 text-xs text-[#334155]">
              <li>
                <strong className="text-[#0A0A0A]">AWGN-derived terms:</strong>{' '}
                <MathTex tex="E_{b,m}" /> (exact target-BER inversion) and{' '}
                <MathTex tex="B_m = (R_b/k)(1+\alpha)" />.
              </li>
              <li>
                <strong className="text-[#0A0A0A]">Reasoned hardware terms:</strong>{' '}
                <MathTex tex="H_m = C_{\mathrm{PA}} + C_{\mathrm{ADC}} + C_{\mathrm{sync}} + C_{\mathrm{DSP}}" />.
                For example, 16-QAM demands higher input backoff (4.5 dB illustrative) and 64-QAM
                demands even tighter linearity (6.2 dB backoff, 3.68 dB PAPR) compared to
                constant-envelope BPSK/QPSK (0.5–1.0 dB).
              </li>
              <li>
                <strong className="text-[#DC2626]">Important limitation:</strong> Real transceiver
                cost varies strongly with silicon volume, carrier frequency, and FEC standard; this
                model illustrates relative engineering trade-offs rather than vendor BOM pricing.
              </li>
            </ul>
          </div>

          <div className="border-2 border-[#1D4ED8]/25 bg-blue-50/40 p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-bold text-[#0A0A0A]">
                Group Study Snapshot: <span className="text-[#1D4ED8]">16-QAM</span> vs.{' '}
                <span className="text-[#DC2626]">64-QAM</span> at BER ={' '}
                <MathTex tex={`10^{${Math.round(Math.log10(targetBer))}}`} />
              </h2>
              <span className="font-mono text-xs font-semibold text-[#1D4ED8]">
                {qam64Row.totalCost < qam16Row.totalCost ? '64-QAM lower total index' : '16-QAM lower total index'}
              </span>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-3 text-xs">
              <div className="border border-slate-200 bg-white p-3">
                <div className="text-[#475569]">Extra Power for 64-QAM</div>
                <div className="mt-1 font-mono text-lg font-bold text-[#DC2626]">
                  +{qamDeltaDb.toFixed(2)} dB
                </div>
                <div className="text-[11px] text-[#475569]">
                  {qamEnergyMult.toFixed(2)}× energy per bit vs 16-QAM
                </div>
              </div>
              <div className="border border-slate-200 bg-white p-3">
                <div className="text-[#475569]">Spectrum Saved by 64-QAM</div>
                <div className="mt-1 font-mono text-lg font-bold text-[#1D4ED8]">
                  −{qamBwSavedPct.toFixed(1)}%
                </div>
                <div className="text-[11px] text-[#475569]">
                  {qam16Row.bwMHz.toFixed(2)} → {qam64Row.bwMHz.toFixed(2)} MHz
                </div>
              </div>
              <div className="border border-slate-200 bg-white p-3">
                <div className="text-[#475569]">PA Linearity Jump (est.)</div>
                <div className="mt-1 font-mono text-lg font-bold text-[#0A0A0A]">
                  {qam16Row.paBackoffDb.toFixed(1)} → {qam64Row.paBackoffDb.toFixed(1)} dB
                </div>
                <div className="text-[11px] text-[#475569]">
                  PAPR {qam16Row.paprDb.toFixed(2)} → {qam64Row.paprDb.toFixed(2)} dB
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Table */}
      <div className="overflow-x-auto border border-slate-200 bg-white p-4">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b-2 border-[#0A0A0A] text-[#0A0A0A]">
              <th className="py-2.5 pr-3 font-semibold">Modulation</th>
              <th className="py-2.5 px-2 text-right font-semibold">Req. Eb/N0 (dB)</th>
              <th className="py-2.5 px-2 text-right font-semibold">Rel. Energy (×)</th>
              <th className="py-2.5 px-2 text-right font-semibold">B (MHz)</th>
              <th className="py-2.5 px-2 text-right font-semibold">PAPR (dB)*</th>
              <th className="py-2.5 px-2 text-right font-semibold">PA Backoff (dB)*</th>
              <th className="py-2.5 px-2 font-semibold">Complexity*</th>
              <th className="py-2.5 pl-2 text-right font-semibold">Cost Index</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
            {rows.map((r) => (
              <tr key={r.id} className={r.id === lowestCostRow.id ? 'bg-blue-50/50' : ''}>
                <td className="py-2.5 pr-3 font-sans font-semibold text-[#0A0A0A]">{r.id}</td>
                <td className="py-2.5 px-2 text-right">{r.reqEbN0Db.toFixed(2)}</td>
                <td className="py-2.5 px-2 text-right text-[#DC2626]">{r.relEnergy.toFixed(2)}×</td>
                <td className="py-2.5 px-2 text-right text-[#1D4ED8]">{r.bwMHz.toFixed(2)}</td>
                <td className="py-2.5 px-2 text-right">{r.paprDb.toFixed(2)}</td>
                <td className="py-2.5 px-2 text-right">{r.paBackoffDb.toFixed(1)}</td>
                <td className="py-2.5 px-2 font-sans text-[#334155]">{r.complexity}</td>
                <td className="py-2.5 pl-2 text-right font-semibold text-[#0A0A0A]">
                  {r.totalCost.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-[#475569]">
          *PAPR reports symbol-instant constellation crest factor (pulse shaping adds excess PAPR).
          PA backoff and complexity labels are illustrative estimates.
        </p>
      </div>
    </div>
  );
};
