import React from 'react';
import { MathTex } from './MathTex';

interface AboutViewProps {
  onOpenSimulator: () => void;
  onOpenChallenge: () => void;
}

export const AboutView: React.FC<AboutViewProps> = ({
  onOpenSimulator,
  onOpenChallenge,
}) => {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium text-[#1D4ED8]">About ModLab</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0A0A0A] sm:text-3xl">
            Digital Modulation &amp; AWGN Channel Simulator
          </h1>
          <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-[#334155]">
            ModLab is an interactive communications engineering laboratory built to run real
            baseband symbol generation, Gray and natural binary mapping, complex Gaussian noise
            injection, maximum-likelihood detection, and empirical error counting directly in your
            browser—rather than displaying pre-computed example curves.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSimulator}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] transition-colors whitespace-nowrap cursor-pointer"
          >
            Open Simulator
          </button>
          <button
            type="button"
            onClick={onOpenChallenge}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] transition-colors whitespace-nowrap cursor-pointer"
          >
            Choose the right modulation
          </button>
        </div>
      </div>

      {/* Project Summary Grid */}
      <div className="grid gap-6 md:grid-cols-3">
        <div className="border border-slate-200 p-5">
          <h2 className="text-base font-bold text-[#0A0A0A]">Real Monte Carlo Engine</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#334155]">
            Every simulation generates uniform random bit sequences from a deterministic seed
            (Mulberry32), maps <MathTex tex="k = \log_2 M" /> bits to normalized complex symbols
            (<MathTex tex="E_s = 1" />), adds independent in-phase and quadrature noise via the
            Box–Muller transform, and applies minimum Euclidean distance detection to measure actual
            BER and SER.
          </p>
        </div>

        <div className="border border-slate-200 p-5">
          <h2 className="text-base font-bold text-[#0A0A0A]">Five Supported Constellations</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#334155]">
            Includes standard <strong className="text-[#0A0A0A]">BPSK</strong>,{' '}
            <strong className="text-[#0A0A0A]">QPSK</strong>,{' '}
            <strong className="text-[#0A0A0A]">8-PSK</strong>, and{' '}
            <strong className="text-[#0A0A0A]">16-QAM</strong>, plus the group-specific{' '}
            <strong className="text-[#DC2626]">16-APSK (4+12 ring)</strong> constellation
            (<MathTex tex="\gamma = r_2 / r_1 = 2.6" />), which reduces peak-to-average power ratio
            from <MathTex tex="2.55\text{ dB}" /> to <MathTex tex="1.04\text{ dB}" /> for nonlinear
            satellite and high-efficiency power amplifiers.
          </p>
        </div>

        <div className="border border-slate-200 p-5">
          <h2 className="text-base font-bold text-[#0A0A0A]">Honest Verification &amp; Scope</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#334155]">
            Separates exact AWGN mathematics from reasoned engineering estimates. Hardware cost,
            amplifier backoff, and complexity indices are editable illustrative inputs. Zero
            observed errors are explicitly flagged with sample size <MathTex tex="N" />, detection
            limit <MathTex tex="1/N" />, and 95% confidence bounds—never treated as proof that{' '}
            <MathTex tex="\mathrm{BER} = 0" />.
          </p>
        </div>
      </div>

      {/* Core Mathematical Model in LaTeX */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-[#0A0A0A] border-b border-slate-200 pb-2">
          Core Mathematical Model
        </h2>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="border border-slate-200 bg-[#F6F8FA] p-5 space-y-2">
            <h3 className="text-sm font-bold text-[#1D4ED8]">
              1. Complex Baseband AWGN Channel
            </h3>
            <MathTex
              display
              tex="r = s_m + n, \qquad n = n_I + j n_Q, \qquad n_I, n_Q \stackrel{\text{i.i.d.}}{\sim} \mathcal{N}\!\left(0, \sigma^2\right)"
            />
            <MathTex
              display
              tex="\sigma^2 = \frac{N_0}{2} = \frac{E_s}{2\,k \cdot 10^{(E_b/N_0)_{\mathrm{dB}}/10}}, \qquad \frac{E_s}{N_0}\Big|_{\mathrm{dB}} = \frac{E_b}{N_0}\Big|_{\mathrm{dB}} + 10\log_{10}(k)"
            />
            <p className="text-xs leading-relaxed text-[#334155]">
              All constellations are energy-normalized so that{' '}
              <MathTex tex="E_s = \frac{1}{M}\sum_{m=0}^{M-1} |s_m|^2 = 1" />.
            </p>
          </div>

          <div className="border border-slate-200 bg-[#F6F8FA] p-5 space-y-2">
            <h3 className="text-sm font-bold text-[#1D4ED8]">
              2. Raised-Cosine Bandwidth &amp; Spectral Efficiency
            </h3>
            <MathTex
              display
              tex="R_s = \frac{R_b}{k}, \qquad B = R_s(1 + \alpha) = \frac{R_b(1 + \alpha)}{\log_2 M}"
            />
            <MathTex
              display
              tex="\eta = \frac{R_b}{B} = \frac{k}{1 + \alpha} \quad \left[\mathrm{bit/s/Hz}\right]"
            />
            <p className="text-xs leading-relaxed text-[#334155]">
              Setting roll-off factor <MathTex tex="\alpha = 0" /> yields the ideal Nyquist limit{' '}
              <MathTex tex="B_{\min} = R_s" /> and <MathTex tex="\eta_{\max} = k" />.
            </p>
          </div>

          <div className="border border-slate-200 bg-[#F6F8FA] p-5 space-y-2">
            <h3 className="text-sm font-bold text-[#1D4ED8]">
              3. Analytical Error Probability Curves
            </h3>
            <MathTex
              display
              tex="P_{b,\mathrm{BPSK}} = P_{b,\mathrm{QPSK(Gray)}} = Q\!\left(\sqrt{\frac{2E_b}{N_0}}\right), \qquad Q(x) = \frac{1}{2}\operatorname{erfc}\!\left(\frac{x}{\sqrt{2}}\right)"
            />
            <MathTex
              display
              tex="P_{b,\mathrm{16\text{-}QAM(Gray)}} = \frac{3}{4}Q(a) + \frac{1}{2}Q(3a) - \frac{1}{4}Q(5a), \quad a = \sqrt{\frac{4}{5}\frac{E_b}{N_0}}"
            />
            <MathTex
              display
              tex="P_{s,M\text{-}\mathrm{PSK}} = \frac{1}{\pi}\int_{0}^{\pi(M-1)/M} \exp\!\left(-\frac{E_s}{N_0}\frac{\sin^2(\pi/M)}{\sin^2\theta}\right) d\theta"
            />
          </div>

          <div className="border border-slate-200 bg-[#F6F8FA] p-5 space-y-2">
            <h3 className="text-sm font-bold text-[#DC2626]">
              4. Zero-Error Detection Limit &amp; 95% Bound
            </h3>
            <MathTex
              display
              tex="\mathrm{Detection\ Limit} = \frac{1}{N}, \qquad \mathrm{BER}_{95\%\text{ upper}}\big|_{e=0} = 1 - 0.05^{1/N} \approx \frac{3}{N}"
            />
            <p className="text-xs leading-relaxed text-[#334155]">
              Observing zero errors in <MathTex tex="N" /> transmitted bits never proves{' '}
              <MathTex tex="\mathrm{BER} = 0" />. Non-zero runs report the Wilson 95% score
              confidence interval alongside exact observed counts <MathTex tex="e / N" />.
            </p>
            <p className="text-xs leading-relaxed text-[#475569] pt-1">
              Note: All simulation runs model uncoded coherent AWGN without fading, phase noise, or
              forward error correction (FEC).
            </p>
          </div>
        </div>
      </div>

      {/* Assumptions & Tool Guide */}
      <div className="border border-slate-200 p-5">
        <h2 className="text-base font-bold text-[#0A0A0A]">How to Explore This Project</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm text-[#334155]">
          <div>
            <div className="font-bold text-[#1D4ED8]">01. Simulator</div>
            <p className="mt-1 text-xs leading-relaxed">
              Vary modulation, <MathTex tex="E_b/N_0" />, Gray/binary mapping, bit count,{' '}
              <MathTex tex="R_b" />, and <MathTex tex="\alpha" />. Run live{' '}
              <MathTex tex="E_b/N_0" /> sweeps directly against analytical curves.
            </p>
          </div>
          <div>
            <div className="font-bold text-[#1D4ED8]">02. Comparisons</div>
            <p className="mt-1 text-xs leading-relaxed">
              Fairly evaluate schemes under (i) same <MathTex tex="E_b/N_0" />, (ii) same
              bandwidth <MathTex tex="B" />, and (iii) same target BER.
            </p>
          </div>
          <div>
            <div className="font-bold text-[#1D4ED8]">03. Energy &amp; Cost</div>
            <p className="mt-1 text-xs leading-relaxed">
              Adjust spectrum, PA energy, and hardware weights to inspect how engineering priorities
              shift the lowest-cost modulation.
            </p>
          </div>
          <div>
            <div className="font-bold text-[#DC2626]">04. Validation &amp; Challenge</div>
            <p className="mt-1 text-xs leading-relaxed">
              Cross-check five independent equations/moments, then open{' '}
              <strong>Choose the right modulation</strong> to test three real-world link scenarios.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
