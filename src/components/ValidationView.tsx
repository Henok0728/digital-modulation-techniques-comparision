import React, { useMemo } from 'react';
import { SimulationResult } from '../lib/simulator';
import { bandwidthMetrics, dbToLinear, qFunc, qFuncSimpson, solveRequiredEbN0ForBer, theoreticalMetrics } from '../lib/math';
import { getPoints, MODULATIONS } from '../lib/modulation';
import { MathTex } from './MathTex';

interface ValidationViewProps {
  result: SimulationResult;
  onRunHighSample: () => void;
  onRerunChecks: () => void;
}

interface ValidationCheck {
  id: string;
  title: string;
  method: string;
  primaryValue: string;
  independentValue: string;
  delta: string;
  status: 'PASS' | 'NOTE' | 'WARN';
  explanation: string;
}

export const ValidationView: React.FC<ValidationViewProps> = ({
  result,
  onRunHighSample,
  onRerunChecks,
}) => {
  const { config } = result;
  const spec = MODULATIONS[config.modulation];

  const checks: ValidationCheck[] = useMemo(() => {
    const ebN0Lin = dbToLinear(config.ebN0Db);
    const xArg = Math.sqrt(2 * ebN0Lin);

    const qAnalytical = qFunc(xArg);
    const qNum = qFuncSimpson(xArg, Math.max(12, xArg + 6), 400);
    const qRelErr = qNum > 1e-12 ? Math.abs(qAnalytical - qNum) / qNum : Math.abs(qAnalytical - qNum);

    const bpskBer = theoreticalMetrics('BPSK', config.ebN0Db, true).ber;
    const qpskGrayBer = theoreticalMetrics('QPSK', config.ebN0Db, true).ber;
    const equivDiff = Math.abs(bpskBer - qpskGrayBer);

    const theoSigma2 = 1 / (2 * spec.k * ebN0Lin);
    const empSigma2Avg = 0.5 * (result.empiricalNoiseVarI + result.empiricalNoiseVarQ);
    const varRelErrPct = (Math.abs(empSigma2Avg - theoSigma2) / theoSigma2) * 100;
    const esErr = Math.abs(result.empiricalEs - 1.0);

    const bw = bandwidthMetrics(config.modulation, config.bitRateMbps, config.rollOffAlpha);
    const indBw = (config.bitRateMbps / spec.k) * (1 + config.rollOffAlpha);
    const indEta = config.bitRateMbps / indBw;
    const etaDiff = Math.abs(bw.spectralEfficiency - indEta);

    const isZeroErr = result.bitErrors === 0;
    const ratioToTheo =
      result.theoreticalBer > 0 && !isZeroErr
        ? Math.abs(result.measuredBer - result.theoreticalBer) / result.theoreticalBer
        : 0;
    const hasEnoughErrors = result.bitErrors >= 20;

    const pts16 = getPoints('16-QAM', true);
    const pts64 = getPoints('64-QAM', true);
    const es16 = pts16.reduce((acc, p) => acc + p.i * p.i + p.q * p.q, 0) / pts16.length;
    const es64 = pts64.reduce((acc, p) => acc + p.i * p.i + p.q * p.q, 0) / pts64.length;
    const dMin16Theo = 2 / Math.sqrt(10);
    const dMin64Theo = 2 / Math.sqrt(42);
    const qam16Ber = theoreticalMetrics('16-QAM', config.ebN0Db, config.isGray).ber;
    const qam64Ber = theoreticalMetrics('64-QAM', config.ebN0Db, config.isGray).ber;
    const qam16Req = solveRequiredEbN0ForBer('16-QAM', 1e-4, config.isGray);
    const qam64Req = solveRequiredEbN0ForBer('64-QAM', 1e-4, config.isGray);
    const qamCheckOk =
      Math.abs(es16 - 1) < 1e-9 &&
      Math.abs(es64 - 1) < 1e-9 &&
      Math.abs(MODULATIONS['16-QAM'].dMin - dMin16Theo) < 1e-4 &&
      Math.abs(MODULATIONS['64-QAM'].dMin - dMin64Theo) < 1e-4 &&
      qam64Ber >= qam16Ber;

    return [
      {
        id: 'qfunc',
        title: '1. Gaussian Q-Function Cross-Check',
        method: 'Analytical erfc approximation vs. 400-panel Simpson numerical integration',
        primaryValue: `Q(${xArg.toFixed(3)}) = ${qAnalytical.toExponential(6)}`,
        independentValue: `Simpson = ${qNum.toExponential(6)}`,
        delta: `Rel err = ${(qRelErr * 100).toFixed(5)}%`,
        status: qRelErr < 1e-3 ? 'PASS' : 'WARN',
        explanation:
          'Independently confirms the core tail-probability function driving BPSK, QPSK, 8-PSK, 16-QAM, and 64-QAM curves.',
      },
      {
        id: 'orthogonality',
        title: '2. BPSK / QPSK Gray Orthogonality Identity',
        method: 'Theoretical BER identity at identical Eb/N0',
        primaryValue: `BPSK: ${bpskBer.toExponential(5)}`,
        independentValue: `QPSK (Gray): ${qpskGrayBer.toExponential(5)}`,
        delta: `|Δ| = ${equivDiff.toExponential(2)}`,
        status: equivDiff < 1e-12 ? 'PASS' : 'WARN',
        explanation:
          'Because I and Q branches are orthogonal with Gray labeling, QPSK must achieve the exact same BER vs. Eb/N0 as BPSK.',
      },
      {
        id: 'moments',
        title: '3. Signal Energy & AWGN Variance Verification',
        method: 'Empirical sample moments across all transmitted symbols vs. analytical Es = 1, σ² = N0/2',
        primaryValue: `Ês = ${result.empiricalEs.toFixed(4)}, σ̂² = ${empSigma2Avg.toFixed(5)}`,
        independentValue: `Es = 1.0000, σ² = ${theoSigma2.toFixed(5)}`,
        delta: `Δσ² = ${varRelErrPct.toFixed(2)}%`,
        status: varRelErrPct < 6 && esErr < 0.05 ? 'PASS' : 'NOTE',
        explanation: `Checked over ${result.symbolsTransmitted.toLocaleString()} simulated symbols. Variance converges to N0/2 as sample size increases.`,
      },
      {
        id: 'bandwidth',
        title: '4. Bandwidth & Spectral Efficiency Identity',
        method: 'Symbol-rate derivation B = Rs(1+α) vs. η = Rb / B = k / (1+α)',
        primaryValue: `B = ${bw.bandwidthMHz.toFixed(4)} MHz, η = ${bw.spectralEfficiency.toFixed(4)}`,
        independentValue: `Rb/B = ${indEta.toFixed(4)} b/s/Hz`,
        delta: `|Δη| = ${etaDiff.toExponential(1)}`,
        status: etaDiff < 1e-9 ? 'PASS' : 'WARN',
        explanation:
          'Verifies Raised-Cosine passband null-to-null bandwidth scaling with bit rate, bits/symbol k, and roll-off factor α.',
      },
      {
        id: 'stats',
        title: '5. Statistical Sample Size & Zero-Error Guardrail',
        method: 'Wilson 95% confidence interval & exact Rule-of-Three bound',
        primaryValue: isZeroErr
          ? `0 errors / ${result.bitsTransmitted.toLocaleString()} bits`
          : `${result.bitErrors.toLocaleString()} errors / ${result.bitsTransmitted.toLocaleString()} bits`,
        independentValue: isZeroErr
          ? `95% upper: < ${result.berBounds.exactZeroUpper95.toExponential(2)}`
          : `95% CI: [${result.berBounds.lower95.toExponential(2)}, ${result.berBounds.upper95.toExponential(2)}]`,
        delta: `Limit 1/N = ${result.berBounds.detectionLimit.toExponential(2)}`,
        status: isZeroErr ? 'NOTE' : hasEnoughErrors ? 'PASS' : 'NOTE',
        explanation: isZeroErr
          ? `Zero observed errors does NOT prove BER = 0. With N = ${result.bitsTransmitted.toLocaleString()} bits, the detection limit is 1/N = ${result.berBounds.detectionLimit.toExponential(2)} and the true BER can still be up to ~3/N = ${result.berBounds.ruleOfThreeUpper.toExponential(2)} (95% confidence).`
          : hasEnoughErrors
          ? `Sufficient error events (${result.bitErrors}) observed; measured BER differs from theory by ${(ratioToTheo * 100).toFixed(1)}%.`
          : `Fewer than 20 bit errors (${result.bitErrors}) recorded — statistical variance is wide. Increase bit count to tighten confidence bounds.`,
      },
      {
        id: 'qam-check',
        title: '6. 16-QAM vs 64-QAM Lattice & Penalty Cross-Check',
        method: 'Exact symbol energy Es = 1, closed-form dmin = 2/√10 vs. 2/√42, and BER monotonicity',
        primaryValue: `16-QAM dmin = ${MODULATIONS['16-QAM'].dMin.toFixed(4)} (${qam16Req.toFixed(2)} dB)`,
        independentValue: `64-QAM dmin = ${MODULATIONS['64-QAM'].dMin.toFixed(4)} (${qam64Req.toFixed(2)} dB)`,
        delta: `Δ@10⁻⁴ = +${(qam64Req - qam16Req).toFixed(2)} dB`,
        status: qamCheckOk ? 'PASS' : 'WARN',
        explanation:
          'Confirms both group-study QAM constellations are unit-energy normalized (Es = 1.0000), match exact lattice spacing, and keep 64-QAM BER strictly above 16-QAM at equal Eb/N0.',
      },
    ];
  }, [result, config, spec]);

  const passCount = checks.filter((c) => c.status === 'PASS').length;
  const empSigma2Avg = 0.5 * (result.empiricalNoiseVarI + result.empiricalNoiseVarQ);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#1D4ED8]">Independent Verification</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0A0A0A] sm:text-3xl">
            Numerical Validation &amp; Statistical Limits
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#334155]">
            Six independent cross-checks validating the simulator’s math, AWGN variance, bandwidth
            identities, 16-QAM/64-QAM lattice geometry, and error-count confidence limits for{' '}
            <strong className="text-[#0A0A0A]">{config.modulation}</strong> at{' '}
            <MathTex tex={`E_b/N_0 = ${config.ebN0Db.toFixed(1)}\\text{ dB}`} />.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onRerunChecks}
            className="px-3 py-1.5 sm:px-4 sm:py-2 text-[11px] sm:text-xs font-semibold text-[#0A0A0A] bg-white border border-slate-300 hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            New Random Seed
          </button>
          <button
            type="button"
            onClick={onRunHighSample}
            className="px-3 py-1.5 sm:px-4 sm:py-2 text-[11px] sm:text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Run 500,000-Bit Proof
          </button>
        </div>
      </div>

      {/* Zero-Error Callout */}
      {result.bitErrors === 0 && (
        <div className="border border-[#DC2626] bg-red-50/70 p-4 text-sm text-[#0A0A0A]">
          <p className="font-bold text-[#DC2626]">
            Statistical Warning: Zero Errors Observed (Not Proof That <MathTex tex="\mathrm{BER} = 0" />)
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#334155]">
            Your active run transmitted{' '}
            <MathTex tex={`N = ${result.bitsTransmitted.toLocaleString()}\\text{ bits}`} /> with 0
            bit errors. Minimum measurable resolution is{' '}
            <MathTex tex={`1/N = ${result.berBounds.detectionLimit.toExponential(2)}`} />. By the
            Rule of Three (95% confidence):
          </p>
          <div className="mt-2 bg-white border border-red-200 px-3 py-1.5">
            <MathTex
              display
              tex={`\\mathrm{BER}_{95\\%\\text{ upper}} = 1 - 0.05^{1/N} = ${result.berBounds.exactZeroUpper95.toExponential(2)} \\approx \\frac{3}{N} = ${result.berBounds.ruleOfThreeUpper.toExponential(2)}`}
            />
          </div>
          <p className="mt-2 text-xs text-[#334155]">
            To confidently observe a BER of <MathTex tex="10^{-5}" />, transmit at least{' '}
            <MathTex tex="10^{6}\text{–}3\times 10^{6}" /> bits.
          </p>
        </div>
      )}

      {/* Main Split: Vertical Larger KPI Column + 5 Independent Checks */}
      <div className="grid gap-6 xl:grid-cols-[270px_1fr] items-stretch">
        {/* Vertical Larger KPI Stack */}
        <div className="flex flex-col border border-slate-200 bg-white divide-y divide-slate-200">
          <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold text-[#475569]">Checks Passing</span>
              <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">01</span>
            </div>
            <div className="mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#1D4ED8]">
              {passCount} / {checks.length}
            </div>
            <div className="mt-1 text-xs text-[#334155]">
              Independent formula &amp; moment checks
            </div>
          </div>

          <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold text-[#475569]">
                Empirical Energy <MathTex tex="\hat{E}_s" />
              </span>
              <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">02</span>
            </div>
            <div className="mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#0A0A0A]">
              {result.empiricalEs.toFixed(4)}
            </div>
            <div className="mt-1 text-xs text-[#334155]">Target normalized value: 1.0000</div>
          </div>

          <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold text-[#475569]">
                Empirical Variance <MathTex tex="\hat{\sigma}^2" />
              </span>
              <span className="font-mono text-[11px] font-semibold text-[#DC2626]">03</span>
            </div>
            <div className="mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#0A0A0A]">
              {empSigma2Avg.toFixed(4)}
            </div>
            <div className="mt-1 text-xs text-[#334155]">
              Over {result.symbolsTransmitted.toLocaleString()} symbols
            </div>
          </div>

          <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold text-[#475569]">
                Detection Limit <MathTex tex="1/N" />
              </span>
              <span className="font-mono text-[11px] font-semibold text-[#DC2626]">04</span>
            </div>
            <div className="mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#DC2626]">
              {result.berBounds.detectionLimit.toExponential(1)}
            </div>
            <div className="mt-1 text-xs text-[#334155]">
              {result.bitErrors.toLocaleString()} bit errors in {result.bitsTransmitted.toLocaleString()} bits
            </div>
          </div>
        </div>

        {/* Checks List */}
        <div className="divide-y divide-slate-200 border border-slate-200 bg-white">
          {checks.map((c) => {
            const statusColor =
              c.status === 'PASS'
                ? 'text-[#1D4ED8]'
                : c.status === 'WARN'
                ? 'text-[#DC2626]'
                : 'text-[#0A0A0A]';
            const statusGlyph = c.status === 'PASS' ? '✓' : c.status === 'WARN' ? '✕' : '▲';
            return (
              <div key={c.id} className="p-5 space-y-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`font-mono text-xs font-bold ${statusColor}`}>
                      {statusGlyph} {c.status}
                    </span>
                    <h2 className="text-sm font-bold text-[#0A0A0A]">{c.title}</h2>
                  </div>
                  <p className="mt-1 text-xs text-[#475569]">{c.method}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#334155]">{c.explanation}</p>
                </div>
                <div className="grid gap-2 sm:grid-cols-3 font-mono text-xs tabular-nums bg-[#F6F8FA] p-3 border border-slate-200">
                  <div>
                    <div className="font-sans text-[11px] font-medium text-[#475569]">Primary</div>
                    <div className="mt-0.5 text-[#0A0A0A]">{c.primaryValue}</div>
                  </div>
                  <div>
                    <div className="font-sans text-[11px] font-medium text-[#475569]">Independent Check</div>
                    <div className="mt-0.5 text-[#0A0A0A]">{c.independentValue}</div>
                  </div>
                  <div>
                    <div className="font-sans text-[11px] font-medium text-[#475569]">Difference / Limit</div>
                    <div className={`mt-0.5 font-semibold ${statusColor}`}>{c.delta}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Core Reference Equations */}
      <div className="border border-slate-200 bg-[#F6F8FA] p-5 grid gap-4 md:grid-cols-2">
        <div>
          <div className="text-xs font-bold text-[#1D4ED8]">Simpson Integration Reference</div>
          <MathTex
            display
            tex="Q(x) = \frac{1}{\sqrt{2\pi}}\int_{x}^{\infty} e^{-t^2/2}\,dt"
          />
        </div>
        <div>
          <div className="text-xs font-bold text-[#1D4ED8]">Bandwidth &amp; Noise Variance Identities</div>
          <MathTex
            display
            tex="\sigma^2 = \frac{N_0}{2} = \frac{1}{2k(E_b/N_0)}, \qquad \eta = \frac{R_b}{B} = \frac{k}{1+\alpha}"
          />
        </div>
      </div>

      {/* Rule of Thumb Table */}
      <div className="border border-slate-200 p-5 bg-white">
        <h2 className="text-sm font-bold text-[#0A0A0A]">
          Recommended Minimum Sample Size (Rule of Three &amp; 10-Error Rule)
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b-2 border-[#0A0A0A] text-[#0A0A0A]">
                <th className="py-2 pr-3 font-semibold">Target BER</th>
                <th className="py-2 px-3 text-right font-semibold">Zero-Error 95% Bound (3/BER)</th>
                <th className="py-2 px-3 text-right font-semibold">~10 Errors Expected (10/BER)</th>
                <th className="py-2 pl-3 font-semibold">Interpretation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
              <tr>
                <td className="py-2 pr-3">10⁻²</td>
                <td className="py-2 px-3 text-right">300 bits</td>
                <td className="py-2 px-3 text-right">1,000 bits</td>
                <td className="py-2 pl-3 font-sans text-[#334155]">Fast interactive preview</td>
              </tr>
              <tr>
                <td className="py-2 pr-3">10⁻³</td>
                <td className="py-2 px-3 text-right">3,000 bits</td>
                <td className="py-2 px-3 text-right">10,000 bits</td>
                <td className="py-2 pl-3 font-sans text-[#334155]">Reliable point estimate in &lt; 20 ms</td>
              </tr>
              <tr>
                <td className="py-2 pr-3">10⁻⁴</td>
                <td className="py-2 px-3 text-right">30,000 bits</td>
                <td className="py-2 px-3 text-right">100,000 bits</td>
                <td className="py-2 pl-3 font-sans text-[#334155]">Supported directly with low variance</td>
              </tr>
              <tr>
                <td className="py-2 pr-3">10⁻⁵</td>
                <td className="py-2 px-3 text-right">300,000 bits</td>
                <td className="py-2 px-3 text-right">1,000,000 bits</td>
                <td className="py-2 pl-3 font-sans text-[#334155]">95% bound supported by 500k-bit proof</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
