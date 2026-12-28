import React, { useMemo, useState } from 'react';
import { LINK_SCENARIOS, LinkScenario } from '../lib/scenarios';
import { MODULATION_ORDER, MODULATIONS } from '../lib/modulation';
import { bandwidthMetrics, solveRequiredEbN0ForBer, theoreticalMetrics } from '../lib/math';
import { MathTex } from './MathTex';

interface ChallengeViewProps {
  onLoadScenario: (scenario: LinkScenario) => void;
}

const MiniBerChart: React.FC<{ scenario: LinkScenario }> = ({ scenario }) => {
  const width = 420;
  const height = 210;
  const padL = 48;
  const padR = 16;
  const padT = 14;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const minDb = 2;
  const maxDb = 22;
  const minLog = -6;
  const maxLog = 0;

  const xScale = (db: number) => padL + ((db - minDb) / (maxDb - minDb)) * plotW;
  const yScale = (val: number) => {
    const lg = Math.log10(Math.min(1, Math.max(Math.pow(10, minLog), val)));
    return padT + ((maxLog - lg) / (maxLog - minLog)) * plotH;
  };

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block">
      <rect
        x={padL}
        y={padT}
        width={plotW}
        height={plotH}
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth={1}
      />

      {[-6, -5, -4, -3, -2, -1, 0].map((exp) => {
        const y = yScale(Math.pow(10, exp));
        return (
          <g key={exp}>
            <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#E2E8F0" strokeWidth={1} />
            <text
              x={padL - 6}
              y={y + 3.5}
              textAnchor="end"
              className="fill-[#0A0A0A] font-mono text-[9px]"
            >
              {exp === 0 ? '1' : `10^${exp}`}
            </text>
          </g>
        );
      })}

      {[4, 8, 12, 16, 20].map((db) => (
        <g key={db}>
          <line
            x1={xScale(db)}
            y1={padT}
            x2={xScale(db)}
            y2={height - padB}
            stroke="#E2E8F0"
            strokeWidth={1}
          />
          <text
            x={xScale(db)}
            y={height - padB + 13}
            textAnchor="middle"
            className="fill-[#0A0A0A] font-mono text-[9px]"
          >
            {db}
          </text>
        </g>
      ))}

      {/* Target BER line */}
      <line
        x1={padL}
        y1={yScale(scenario.targetBer)}
        x2={width - padR}
        y2={yScale(scenario.targetBer)}
        stroke="#DC2626"
        strokeWidth={1.2}
        strokeDasharray="4 3"
      />
      <text
        x={padL + 4}
        y={yScale(scenario.targetBer) - 4}
        className="fill-[#DC2626] font-mono text-[8.5px] font-semibold"
      >
        Target {scenario.targetBer.toExponential(0)}
      </text>

      {/* Scenario operating Eb/N0 vertical line */}
      <line
        x1={xScale(scenario.ebN0Db)}
        y1={padT}
        x2={xScale(scenario.ebN0Db)}
        y2={height - padB}
        stroke="#1D4ED8"
        strokeWidth={1.2}
        strokeDasharray="3 3"
      />
      <text
        x={xScale(scenario.ebN0Db)}
        y={padT + 10}
        textAnchor="middle"
        className="fill-[#1D4ED8] font-mono text-[8.5px] font-semibold"
      >
        {scenario.ebN0Db.toFixed(1)} dB
      </text>

      {/* Curves */}
      {MODULATION_ORDER.map((mod) => {
        const pts: string[] = [];
        for (let i = 0; i <= 70; i++) {
          const db = minDb + (i / 70) * (maxDb - minDb);
          const ber = theoreticalMetrics(mod, db, true).ber;
          if (ber < 4e-7) continue;
          pts.push(`${pts.length === 0 ? 'M' : 'L'}${xScale(db).toFixed(1)},${yScale(ber).toFixed(1)}`);
        }
        const isRec = mod === scenario.recommended;
        return (
          <path
            key={mod}
            d={pts.join(' ')}
            fill="none"
            stroke={MODULATIONS[mod].color}
            strokeWidth={isRec ? 2.4 : 1.1}
            strokeOpacity={isRec ? 1 : 0.4}
          />
        );
      })}

      {/* Highlighted operating point on recommended curve */}
      {(() => {
        const ber = theoreticalMetrics(scenario.recommended, scenario.ebN0Db, true).ber;
        return (
          <circle
            cx={xScale(scenario.ebN0Db)}
            cy={yScale(ber)}
            r={4.5}
            fill="#DC2626"
            stroke="#FFFFFF"
            strokeWidth={1.5}
          />
        );
      })()}

      <text
        x={padL + plotW / 2}
        y={height - 8}
        textAnchor="middle"
        className="fill-[#0A0A0A] text-[10px] font-semibold"
      >
        Eb/N0 (dB) — {scenario.recommended} highlighted
      </text>
      <text
        x={12}
        y={padT + plotH / 2}
        textAnchor="middle"
        transform={`rotate(-90 12 ${padT + plotH / 2})`}
        className="fill-[#0A0A0A] text-[9.5px] font-semibold"
      >
        BER
      </text>
    </svg>
  );
};

export const ChallengeView: React.FC<ChallengeViewProps> = ({ onLoadScenario }) => {
  const [activeId, setActiveId] = useState<LinkScenario['id']>('campus');
  const scenario = LINK_SCENARIOS.find((s) => s.id === activeId) ?? LINK_SCENARIOS[0];

  // Interactive custom link selector
  const [customEbN0, setCustomEbN0] = useState<number>(15.0);
  const [customMaxBw, setCustomMaxBw] = useState<number>(20.0);
  const [customRb, setCustomRb] = useState<number>(60.0);
  const [customAlpha, setCustomAlpha] = useState<number>(0.25);
  const [customTargetBer, setCustomTargetBer] = useState<number>(1e-4);

  const customEval = useMemo(() => {
    const rows = MODULATION_ORDER.map((id) => {
      const bw = bandwidthMetrics(id, customRb, customAlpha).bandwidthMHz;
      const reqEb = solveRequiredEbN0ForBer(id, customTargetBer, true);
      const berAtOp = theoreticalMetrics(id, customEbN0, true).ber;
      const passesBw = bw <= customMaxBw + 1e-6;
      const passesBer = berAtOp <= customTargetBer;
      return {
        id,
        bw,
        reqEb,
        berAtOp,
        snrMargin: customEbN0 - reqEb,
        passesBw,
        passesBer,
        passesAll: passesBw && passesBer,
      };
    });
    const winners = rows.filter((r) => r.passesAll);
    const best = winners.length > 0 ? winners[0] : null;
    return { rows, best };
  }, [customEbN0, customMaxBw, customRb, customAlpha, customTargetBer]);

  const recBw = bandwidthMetrics(scenario.recommended, scenario.bitRateMbps, scenario.rollOffAlpha);
  const recReqEb = solveRequiredEbN0ForBer(scenario.recommended, scenario.targetBer, true);
  const recBerAtOp = theoreticalMetrics(scenario.recommended, scenario.ebN0Db, true).ber;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="border-b border-slate-200 pb-6">
        <p className="text-xs font-medium text-[#DC2626]">Design Challenge</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0A0A0A] sm:text-3xl">
          Choose the Right Modulation
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#334155]">
          Use the live constraint checker below to test your own link limits, or inspect the three
          defended engineering scenarios focusing on <strong>16-QAM vs. 64-QAM</strong>.
        </p>
      </div>

      {/* Live Custom Link Feasibility Checker */}
      <section className="border-2 border-[#1D4ED8]/25 bg-[#F6F8FA] p-5 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#0A0A0A]">
              Interactive Link Checker (Real-Time Rule Evaluation)
            </h2>
            <p className="text-xs text-[#475569]">
              Adjust your channel budget to see which modulations pass both bandwidth and BER constraints.
            </p>
          </div>
          <div className="text-xs font-semibold">
            {customEval.best ? (
              <span className="text-[#1D4ED8]">
                Recommended: <span className="font-mono text-sm">{customEval.best.id}</span>{' '}
                <span className="text-[#475569] font-normal">
                  (lowest power that fits {customMaxBw} MHz)
                </span>
              </span>
            ) : (
              <span className="text-[#DC2626]">
                No uncoded modulation meets both limits — add FEC, widen B, or raise Eb/N0.
              </span>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 text-xs">
          <div className="space-y-1.5">
            <div className="flex justify-between font-medium">
              <label htmlFor="chk-eb">Available Eb/N0</label>
              <span className="font-mono text-[#1D4ED8]">{customEbN0.toFixed(1)} dB</span>
            </div>
            <input
              id="chk-eb"
              type="range"
              min={2}
              max={24}
              step={0.5}
              value={customEbN0}
              onChange={(e) => setCustomEbN0(Number(e.target.value))}
              className="sim-slider"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between font-medium">
              <label htmlFor="chk-bw">Max Bandwidth B</label>
              <span className="font-mono text-[#1D4ED8]">{customMaxBw} MHz</span>
            </div>
            <input
              id="chk-bw"
              type="range"
              min={5}
              max={80}
              step={1}
              value={customMaxBw}
              onChange={(e) => setCustomMaxBw(Number(e.target.value))}
              className="sim-slider"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between font-medium">
              <label htmlFor="chk-rb">Target Bit Rate</label>
              <span className="font-mono text-[#0A0A0A]">{customRb} Mbps</span>
            </div>
            <input
              id="chk-rb"
              type="range"
              min={5}
              max={120}
              step={5}
              value={customRb}
              onChange={(e) => setCustomRb(Number(e.target.value))}
              className="sim-slider"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between font-medium">
              <label htmlFor="chk-alpha">Roll-off α</label>
              <span className="font-mono text-[#DC2626]">{customAlpha.toFixed(2)}</span>
            </div>
            <input
              id="chk-alpha"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={customAlpha}
              onChange={(e) => setCustomAlpha(Number(e.target.value))}
              className="sim-slider-red"
            />
          </div>

          <div className="space-y-1.5">
            <div className="font-medium">Target BER</div>
            <div className="flex gap-1">
              {[1e-3, 1e-4, 1e-6].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setCustomTargetBer(t)}
                  className={`flex-1 py-1 font-mono text-[10px] border cursor-pointer ${
                    customTargetBer === t
                      ? 'bg-[#DC2626] text-white border-[#DC2626]'
                      : 'bg-white text-[#0A0A0A] border-slate-300'
                  }`}
                >
                  {t.toExponential(0)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto bg-white border border-slate-200 p-3">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#0A0A0A] text-[#0A0A0A]">
                <th className="py-1.5 pr-3 font-semibold">Modulation</th>
                <th className="py-1.5 px-2 text-right font-semibold">Req. B (MHz)</th>
                <th className="py-1.5 px-2 text-right font-semibold">Req. Eb/N0</th>
                <th className="py-1.5 px-2 text-right font-semibold">SNR Margin</th>
                <th className="py-1.5 pl-2 text-right font-semibold">Verdict</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
              {customEval.rows.map((r) => {
                const isBest = customEval.best?.id === r.id;
                return (
                  <tr key={r.id} className={isBest ? 'bg-blue-50/70' : ''}>
                    <td className="py-1.5 pr-3 font-sans font-semibold text-[#0A0A0A]">
                      {r.id} {isBest ? '★' : ''}
                    </td>
                    <td className={`py-1.5 px-2 text-right ${r.passesBw ? 'text-[#1D4ED8]' : 'text-[#DC2626]'}`}>
                      {r.bw.toFixed(2)} {r.passesBw ? '✓' : '✕'}
                    </td>
                    <td className="py-1.5 px-2 text-right">{r.reqEb.toFixed(2)} dB</td>
                    <td className={`py-1.5 px-2 text-right ${r.passesBer ? 'text-[#1D4ED8]' : 'text-[#DC2626]'}`}>
                      {r.snrMargin >= 0 ? `+${r.snrMargin.toFixed(2)}` : r.snrMargin.toFixed(2)} dB
                    </td>
                    <td className="py-1.5 pl-2 text-right font-sans font-semibold">
                      {r.passesAll ? (
                        <span className="text-[#1D4ED8]">{isBest ? 'BEST FIT' : 'PASS'}</span>
                      ) : !r.passesBw && !r.passesBer ? (
                        <span className="text-[#DC2626]">Fails BW + BER</span>
                      ) : !r.passesBw ? (
                        <span className="text-[#DC2626]">Too Wide</span>
                      ) : (
                        <span className="text-[#DC2626]">Too Noisy</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Scenario Selector */}
      <div className="grid gap-3 md:grid-cols-3">
        {LINK_SCENARIOS.map((sc) => {
          const selected = sc.id === activeId;
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => setActiveId(sc.id)}
              className={`text-left p-4 border transition-colors ${
                selected
                  ? 'border-[#1D4ED8] bg-blue-50/50'
                  : 'border-slate-200 bg-white hover:border-slate-400'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-[#475569]">
                  Eb/N0 {sc.ebN0Db.toFixed(1)} dB · {sc.bitRateMbps} Mbps
                </span>
                <span
                  className={`text-xs font-semibold ${
                    selected ? 'text-[#1D4ED8]' : 'text-[#DC2626]'
                  }`}
                >
                  {sc.recommended}
                </span>
              </div>
              <div className="mt-1.5 text-sm font-bold text-[#0A0A0A]">{sc.title}</div>
              <div className="mt-1 text-xs text-[#334155]">{sc.subtitle}</div>
            </button>
          );
        })}
      </div>

      {/* Active Scenario Defense */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left Defense Narrative */}
        <div className="lg:col-span-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <p className="text-xs font-medium text-[#475569]">Recommended Choice</p>
              <h2 className="mt-0.5 text-2xl font-bold text-[#0A0A0A]">
                {scenario.recommended}{' '}
                <span className="text-base font-normal text-[#475569]">
                  (Alt: {scenario.alternative})
                </span>
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const bw = bandwidthMetrics(scenario.recommended, scenario.bitRateMbps, scenario.rollOffAlpha).bandwidthMHz;
                  setCustomEbN0(Math.min(24, Math.max(2, scenario.ebN0Db)));
                  setCustomMaxBw(Math.min(80, Math.max(5, Math.ceil(bw))));
                  setCustomRb(Math.min(120, Math.max(5, Math.round(scenario.bitRateMbps / 5) * 5)));
                  setCustomAlpha(scenario.rollOffAlpha);
                  setCustomTargetBer(scenario.targetBer);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-[11px] sm:text-xs font-semibold text-[#1D4ED8] bg-white border border-[#1D4ED8] hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Test in Checker
              </button>
              <button
                type="button"
                onClick={() => onLoadScenario(scenario)}
                className="px-3 py-1.5 sm:px-4 sm:py-2 text-[11px] sm:text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Load into Simulator
              </button>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-[#334155]">{scenario.environmentSummary}</p>

          {/* Vertical Larger KPI Stack */}
          <div className="border border-slate-200 bg-[#F6F8FA] divide-y divide-slate-200">
            <div className="flex items-baseline justify-between gap-4 p-4 sm:px-5">
              <div>
                <div className="text-xs font-semibold text-[#475569]">
                  Required <MathTex tex="E_b/N_0" />
                </div>
                <div className="text-[11px] text-[#64748B]">
                  Minimum energy-to-noise ratio to hit target BER
                </div>
              </div>
              <div className="font-mono text-xl sm:text-2xl font-bold tabular-nums text-[#0A0A0A] shrink-0">
                {recReqEb.toFixed(2)} <span className="text-xs font-medium text-[#475569]">dB</span>
              </div>
            </div>
            <div className="flex items-baseline justify-between gap-4 p-4 sm:px-5">
              <div>
                <div className="text-xs font-semibold text-[#475569]">BER at Operating Point</div>
                <div className="text-[11px] text-[#64748B]">
                  Expected bit error rate at {scenario.ebN0Db.toFixed(1)} dB
                </div>
              </div>
              <div className="font-mono text-xl sm:text-2xl font-bold tabular-nums text-[#DC2626] shrink-0">
                {recBerAtOp < 1e-8 ? '< 1e-8' : recBerAtOp.toExponential(1)}
              </div>
            </div>
            <div className="flex items-baseline justify-between gap-4 p-4 sm:px-5">
              <div>
                <div className="text-xs font-semibold text-[#475569]">
                  Occupied Bandwidth <MathTex tex="B" />
                </div>
                <div className="text-[11px] text-[#64748B]">
                  Channel width required for {scenario.bitRateMbps} Mbps
                </div>
              </div>
              <div className="font-mono text-xl sm:text-2xl font-bold tabular-nums text-[#1D4ED8] shrink-0">
                {recBw.bandwidthMHz.toFixed(2)} <span className="text-xs font-medium text-[#475569]">MHz</span>
              </div>
            </div>
            <div className="flex items-baseline justify-between gap-4 p-4 sm:px-5">
              <div>
                <div className="text-xs font-semibold text-[#475569]">
                  Spectral Efficiency <MathTex tex="\eta" />
                </div>
                <div className="text-[11px] text-[#64748B]">
                  Payload bits carried per Hz of bandwidth
                </div>
              </div>
              <div className="font-mono text-xl sm:text-2xl font-bold tabular-nums text-[#0A0A0A] shrink-0">
                {recBw.spectralEfficiency.toFixed(2)} <span className="text-xs font-medium text-[#475569]">b/s/Hz</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold text-[#0A0A0A]">Defense of Recommendation</h3>
            <ul className="mt-2 space-y-2 text-sm text-[#334155]">
              {scenario.defensePoints.map((pt, i) => (
                <li key={i} className="flex gap-2">
                  <span className="font-mono text-xs font-bold text-[#1D4ED8] mt-0.5">
                    0{i + 1}.
                  </span>
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold text-[#0A0A0A]">Why Other Modulations Lose Here</h3>
            <div className="mt-2 divide-y divide-slate-200 border border-slate-200">
              {scenario.whyNotOthers.map((item) => (
                <div key={item.modulation} className="flex gap-3 p-3 text-xs">
                  <span className="font-mono font-bold text-[#DC2626] w-16 shrink-0">
                    {item.modulation}
                  </span>
                  <span className="text-[#334155]">{item.reason}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Curve & Assumptions */}
        <div className="lg:col-span-6 space-y-6">
          <div className="border border-slate-200 p-4">
            <h3 className="text-xs font-bold text-[#0A0A0A] mb-2">
              Theoretical BER Defense Curve (Gray Mapping)
            </h3>
            <MiniBerChart scenario={scenario} />
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#475569]">
              {MODULATION_ORDER.map((m) => (
                <span key={m} className="flex items-center gap-1">
                  <span
                    className="inline-block h-1.5 w-3"
                    style={{ backgroundColor: MODULATIONS[m].color }}
                  />
                  <span className={m === scenario.recommended ? 'font-bold text-[#0A0A0A]' : ''}>
                    {m}
                  </span>
                </span>
              ))}
            </div>
          </div>

          <div className="border border-slate-200 p-4">
            <h3 className="text-xs font-bold text-[#0A0A0A]">Explicit Link Assumptions</h3>
            <p className="mt-0.5 text-[11px] text-[#64748B]">
              Assumed baseline parameters (no measured field dataset required; tweak live using the Interactive Link Checker above).
            </p>
            <ul className="mt-2.5 space-y-1.5 text-xs text-[#334155]">
              {scenario.assumptions.map((a, idx) => (
                <li key={idx} className="flex gap-2">
                  <span className="text-[#1D4ED8] font-bold">·</span>
                  <span>{a}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border border-slate-200 p-4 bg-[#F6F8FA]">
            <h3 className="text-xs font-bold text-[#0A0A0A]">Key Link Constraints</h3>
            <ul className="mt-2 space-y-1 text-xs text-[#334155]">
              {scenario.keyConstraints.map((k, idx) => (
                <li key={idx}>— {k}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Report-Ready 3-Link Summary Table */}
      <section className="border border-slate-200 bg-white p-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-bold text-[#0A0A0A]">
            Summary Across All Three Engineering Links
          </h2>
          <span className="text-[11px] text-[#475569]">
            Gray mapping · Uncoded AWGN baseline
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b-2 border-[#0A0A0A] text-[#0A0A0A]">
                <th className="py-2 pr-3 font-semibold">Scenario</th>
                <th className="py-2 px-2 font-semibold">Recommended</th>
                <th className="py-2 px-2 font-semibold">Alt</th>
                <th className="py-2 px-2 text-right font-semibold">Op. Eb/N0</th>
                <th className="py-2 px-2 text-right font-semibold">Target BER</th>
                <th className="py-2 px-2 text-right font-semibold">Req. Eb/N0</th>
                <th className="py-2 px-2 text-right font-semibold">Margin</th>
                <th className="py-2 px-2 text-right font-semibold">Rb (Mbps)</th>
                <th className="py-2 px-2 text-right font-semibold">B (MHz)</th>
                <th className="py-2 pl-2 text-right font-semibold">η (b/s/Hz)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
              {LINK_SCENARIOS.map((sc) => {
                const bw = bandwidthMetrics(sc.recommended, sc.bitRateMbps, sc.rollOffAlpha);
                const req = solveRequiredEbN0ForBer(sc.recommended, sc.targetBer, true);
                const margin = sc.ebN0Db - req;
                return (
                  <tr
                    key={sc.id}
                    onClick={() => setActiveId(sc.id)}
                    className={`cursor-pointer transition-colors ${
                      sc.id === activeId ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2 pr-3 font-sans font-semibold text-[#0A0A0A]">{sc.title}</td>
                    <td className="py-2 px-2 font-sans font-bold text-[#1D4ED8]">{sc.recommended}</td>
                    <td className="py-2 px-2 font-sans text-[#475569]">{sc.alternative}</td>
                    <td className="py-2 px-2 text-right">{sc.ebN0Db.toFixed(1)} dB</td>
                    <td className="py-2 px-2 text-right">{sc.targetBer.toExponential(0)}</td>
                    <td className="py-2 px-2 text-right">{req.toFixed(2)} dB</td>
                    <td className="py-2 px-2 text-right text-[#1D4ED8]">+{margin.toFixed(2)} dB</td>
                    <td className="py-2 px-2 text-right">{sc.bitRateMbps}</td>
                    <td className="py-2 px-2 text-right">{bw.bandwidthMHz.toFixed(2)}</td>
                    <td className="py-2 pl-2 text-right">{bw.spectralEfficiency.toFixed(2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
