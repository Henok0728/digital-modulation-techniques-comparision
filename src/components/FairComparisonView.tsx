import React, { useMemo, useState } from 'react';
import { MODULATION_ORDER, MODULATIONS, ModulationId } from '../lib/modulation';
import {
  bandwidthMetrics,
  solveRequiredEbN0ForBer,
  theoreticalMetrics,
} from '../lib/math';
import { MathTex } from './MathTex';

interface FairComparisonViewProps {
  ebN0Db: number;
  bitRateMbps: number;
  rollOffAlpha: number;
  isGray: boolean;
  onSelectModulation: (mod: ModulationId) => void;
}

type CaseMode = 'same-ebn0' | 'same-bandwidth' | 'same-ber';

const TARGET_BER_OPTIONS = [1e-2, 1e-3, 1e-4, 1e-5, 1e-6];

export const FairComparisonView: React.FC<FairComparisonViewProps> = ({
  ebN0Db,
  bitRateMbps,
  rollOffAlpha,
  isGray,
  onSelectModulation,
}) => {
  const [mode, setMode] = useState<CaseMode>('same-ebn0');
  const [fixedEbN0, setFixedEbN0] = useState<number>(ebN0Db);
  const [fixedBwMHz, setFixedBwMHz] = useState<number>(20);
  const [channelSnrDb, setChannelSnrDb] = useState<number>(14);
  const [targetBer, setTargetBer] = useState<number>(1e-4);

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
              { id: 'same-ebn0', label: '(i) Same Eb/N0' },
              { id: 'same-bandwidth', label: '(ii) Same Bandwidth' },
              { id: 'same-ber', label: '(iii) Same Target BER' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border cursor-pointer ${
                mode === tab.id
                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                  : 'bg-white text-[#0A0A0A] border-slate-300 hover:border-[#1D4ED8] hover:text-[#1D4ED8]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Case (i): Same Eb/N0 */}
      {mode === 'same-ebn0' && (
        <div className="grid gap-6 xl:grid-cols-[270px_1fr] items-stretch">
          {/* Vertical Larger KPI Stack */}
          <div className="flex flex-col border border-slate-200 bg-white divide-y divide-slate-200">
            <div className="flex-1 flex flex-col justify-center p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">
                  Fixed <MathTex tex="E_b/N_0" />
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">01</span>
              </div>
              <div className="mt-2 font-mono text-[26px] leading-tight font-bold tabular-nums text-[#1D4ED8]">
                {fixedEbN0.toFixed(1)} <span className="text-sm font-medium text-[#475569]">dB</span>
              </div>
              <input
                id="cmp-ebn0"
                type="range"
                min={0}
                max={18}
                step={0.5}
                value={fixedEbN0}
                onChange={(e) => setFixedEbN0(Number(e.target.value))}
                aria-label="Fixed Eb/N0"
                className="sim-slider mt-3"
              />
            </div>

            <div className="flex-1 flex flex-col justify-center p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">Lowest BER</span>
                <span className="font-mono text-[11px] font-semibold text-[#DC2626]">02</span>
              </div>
              <div className="mt-2 font-mono text-[26px] leading-tight font-bold tabular-nums text-[#0A0A0A]">
                {bestBerSameEbN0.id}
              </div>
              <div className="mt-1 font-mono text-xs tabular-nums text-[#DC2626]">
                {bestBerSameEbN0.ber < 1e-9 ? '< 1e-9' : bestBerSameEbN0.ber.toExponential(2)}
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-center p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">Narrowest Bandwidth</span>
                <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">03</span>
              </div>
              <div className="mt-2 font-mono text-[26px] leading-tight font-bold tabular-nums text-[#1D4ED8]">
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
            <div className="flex-1 flex flex-col justify-center p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">
                  Fixed Bandwidth <MathTex tex="B" />
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">01</span>
              </div>
              <div className="mt-2 font-mono text-[26px] leading-tight font-bold tabular-nums text-[#1D4ED8]">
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

            <div className="flex-1 flex flex-col justify-center p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">
                  Fixed Channel SNR (<MathTex tex="E_s/N_0" />)
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#DC2626]">02</span>
              </div>
              <div className="mt-2 font-mono text-[26px] leading-tight font-bold tabular-nums text-[#DC2626]">
                {channelSnrDb} <span className="text-sm font-medium text-[#475569]">dB</span>
              </div>
              <input
                id="cmp-snr"
                type="range"
                min={2}
                max={24}
                step={0.5}
                value={channelSnrDb}
                onChange={(e) => setChannelSnrDb(Number(e.target.value))}
                aria-label="Fixed Channel SNR"
                className="sim-slider-red mt-3"
              />
            </div>

            <div className="flex-1 flex flex-col justify-center p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">Highest Bit Rate</span>
                <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">03</span>
              </div>
              <div className="mt-2 font-mono text-[26px] leading-tight font-bold tabular-nums text-[#0A0A0A]">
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
            <div className="flex-1 flex flex-col justify-center p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">Target BER</span>
                <span className="font-mono text-[11px] font-semibold text-[#DC2626]">01</span>
              </div>
              <div className="mt-2 font-mono text-[26px] leading-tight font-bold tabular-nums text-[#DC2626]">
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

            <div className="flex-1 flex flex-col justify-center p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">Lowest Power Required</span>
                <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">02</span>
              </div>
              <div className="mt-2 font-mono text-[26px] leading-tight font-bold tabular-nums text-[#0A0A0A]">
                {lowestEbRow.reqEbN0.toFixed(2)}{' '}
                <span className="text-sm font-medium text-[#475569]">dB</span>
              </div>
              <div className="mt-1 text-xs text-[#334155]">{lowestEbRow.id} (reference floor)</div>
            </div>

            <div className="flex-1 flex flex-col justify-center p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[#475569]">Narrowest Bandwidth</span>
                <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">03</span>
              </div>
              <div className="mt-2 font-mono text-[26px] leading-tight font-bold tabular-nums text-[#1D4ED8]">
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
