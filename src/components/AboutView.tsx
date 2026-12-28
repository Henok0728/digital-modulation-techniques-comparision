import React, { useState } from 'react';
import { ModulationId } from '../lib/modulation';
import { MathTex } from './MathTex';

interface AboutViewProps {
  onOpenSimulator: () => void;
  onOpenChallenge: () => void;
  onTryModulation: (mod: ModulationId) => void;
}

interface ModulationGuideItem {
  id: ModulationId;
  title: string;
  fullName: string;
  bitsPerSymbol: string;
  imageSrc: string;
  imageAlt: string;
  analogy: string;
  plainDescription: string;
  examples: string;
  tradeoff: string;
  accentColor: 'blue' | 'red';
}

const MODULATION_GUIDE: ModulationGuideItem[] = [
  {
    id: 'BPSK',
    title: 'BPSK',
    fullName: 'Binary Phase-Shift Keying',
    bitsPerSymbol: '1 bit per signal',
    imageSrc: '/src/assets/images/mod_bpsk_illustration_1798484111512.jpg',
    imageAlt: 'Illustration showing a wave flipping 180 degrees between two opposite points for BPSK',
    analogy: 'Like flipping a light switch strictly ON or OFF — there are only two opposite wave states.',
    plainDescription:
      'Every wave pulse carries a single 0 or 1 by keeping the wave upright or flipping it completely upside down. Because the two choices sit as far apart as possible, background static rarely tricks the receiver.',
    examples: 'Deep-space probes, remote solar-powered rural sensors, and emergency radio beacons.',
    tradeoff: 'Very reliable in weak or noisy signals, but the slowest way to send data per unit of radio spectrum.',
    accentColor: 'blue',
  },
  {
    id: 'QPSK',
    title: 'QPSK',
    fullName: 'Quadrature Phase-Shift Keying',
    bitsPerSymbol: '2 bits per signal',
    imageSrc: '/src/assets/images/mod_qpsk_illustration_1798484109457.jpg',
    imageAlt: 'Illustration showing a four-direction compass and two offset waves representing QPSK',
    analogy: 'Like a 4-way compass (Northeast, Northwest, Southwest, Southeast) sending two choices at once.',
    plainDescription:
      'Instead of flipping between 2 directions, the radio wave shifts to 4 evenly spaced angles. That doubles data speed compared to BPSK while keeping the exact same energy cost per bit when Gray labeling is used.',
    examples: 'GPS satellites, cable TV uplinks, 4G/5G control channels, and satellite internet.',
    tradeoff: 'Twice as fast as BPSK in the same airwaves with virtually no extra power required.',
    accentColor: 'blue',
  },
  {
    id: '8-PSK',
    title: '8-PSK',
    fullName: '8-Phase-Shift Keying',
    bitsPerSymbol: '3 bits per signal',
    imageSrc: '/src/assets/images/mod_8psk_illustration_1798484110673.jpg',
    imageAlt: 'Illustration showing eight evenly spaced points around a circle for 8-PSK',
    analogy: 'Like a clock face divided into 8 equal slices, where each point stands for a 3-digit code.',
    plainDescription:
      'Puts 8 distinct angles around a single constant-size circle so each wave pulse carries 3 bits (000 through 111). Keeping the circle the same radius protects simple transmitters from distortion.',
    examples: 'Satellite TV broadcasts (DVB-S2), Bluetooth Enhanced Data Rate, and microwave links.',
    tradeoff: 'Packs 50% more bits than QPSK, but the points sit closer together so it needs a cleaner signal.',
    accentColor: 'red',
  },
  {
    id: '16-QAM',
    title: '16-QAM',
    fullName: '16-Quadrature Amplitude Modulation',
    bitsPerSymbol: '4 bits per signal',
    imageSrc: '/src/assets/images/mod_16qam_illustration_1798484111279.jpg',
    imageAlt: 'Illustration showing a 4 by 4 grid of dots and varying-height waves representing 16-QAM',
    analogy: 'Like a 4×4 city map grid — you identify each spot by both its horizontal and vertical address.',
    plainDescription:
      'Changes both the wave’s angle AND its height (loudness) to build 16 unique combinations arranged in a tidy square grid. Each single pulse now delivers 4 bits of data at a time.',
    examples: 'Campus and home Wi-Fi, 4G/5G smartphones indoors, and high-speed cable modems.',
    tradeoff: 'Four times faster than BPSK in the same spectrum, but needs strong signal strength and precise amplifiers.',
    accentColor: 'blue',
  },
  {
    id: '64-QAM',
    title: '64-QAM',
    fullName: '64-Quadrature Amplitude Modulation (8×8 Grid)',
    bitsPerSymbol: '6 bits per signal',
    imageSrc: '/src/assets/images/mod_64qam_illustration_1798486101406.jpg',
    imageAlt: 'Illustration showing an 8 by 8 grid of blue dots and varying-amplitude waveform representing 64-QAM',
    analogy: 'Like an 8×8 chessboard map — packing 64 precise street addresses into the same radio lane.',
    plainDescription:
      'Works like 16-QAM but slices both wave height and angle much more finely into an 8×8 grid of 64 points. Every single pulse now carries 6 bits — 50% faster than 16-QAM in the same bandwidth — at the cost of tighter spacing between dots.',
    examples: 'High-speed home Wi-Fi, indoor 5G hotspots, digital cable/TV, and short-range microwave backhaul.',
    tradeoff: 'Cuts required bandwidth by 33% versus 16-QAM (83% versus BPSK), but demands a very clean signal and highly linear amplifiers.',
    accentColor: 'red',
  },
];

const GuideImageCard: React.FC<{ item: ModulationGuideItem }> = ({ item }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#F6F8FA] p-6 text-center">
        <div className="text-lg font-bold text-[#1D4ED8]">{item.title}</div>
        <div className="mt-1 text-xs text-[#475569]">{item.fullName}</div>
      </div>
    );
  }

  return (
    <img
      src={item.imageSrc}
      alt={item.imageAlt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-full w-full object-contain bg-white p-3"
    />
  );
};

export const AboutView: React.FC<AboutViewProps> = ({
  onOpenSimulator,
  onOpenChallenge,
  onTryModulation,
}) => {
  return (
    <div className="space-y-10">
      {/* Intro Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold text-[#1D4ED8]">About This Project</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0A0A0A] sm:text-3xl">
            How Digital Signals Carry Your Data
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#334155] sm:text-[15px]">
            Every text message, video call, and Wi-Fi download travels through the air as invisible
            radio waves made of 1s and 0s. <strong>Digital modulation</strong> is simply the rulebook
            for reshaping a wave’s timing or height to encode those bits.{' '}
            <strong>DCP Analysis</strong> (Digital Communication Performance Analysis) lets you
            actually send thousands of bits, add realistic radio static (noise), watch how often the
            receiver makes mistakes, and compare which scheme fits real-world links best.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSimulator}
            className="px-3 py-1.5 sm:px-4 sm:py-2 text-[11px] sm:text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] transition-colors whitespace-nowrap cursor-pointer"
          >
            Open Simulator
          </button>
          <button
            type="button"
            onClick={onOpenChallenge}
            className="px-3 py-1.5 sm:px-4 sm:py-2 text-[11px] sm:text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] transition-colors whitespace-nowrap cursor-pointer"
          >
            Choose the right modulation
          </button>
        </div>
      </div>

      {/* Simple 3-Step Vertical Explanation + At-a-Glance Scope */}
      <div className="grid gap-6 xl:grid-cols-[270px_1fr] items-stretch">
        {/* Vertical Larger Project Snapshot KPI Stack */}
        <div className="flex flex-col border border-slate-200 bg-white divide-y divide-slate-200">
          <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-[11px] sm:text-xs font-semibold text-[#475569]">Modulations Covered</span>
              <span className="font-mono text-[10px] sm:text-[11px] font-semibold text-[#1D4ED8]">01</span>
            </div>
            <div className="mt-1.5 sm:mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#1D4ED8]">
              5 Schemes
            </div>
            <div className="mt-1 text-[11px] sm:text-xs text-[#334155]">BPSK, QPSK, 8-PSK, 16-QAM, 64-QAM</div>
          </div>
          <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-[11px] sm:text-xs font-semibold text-[#475569]">Bits Per Pulse Range</span>
              <span className="font-mono text-[10px] sm:text-[11px] font-semibold text-[#DC2626]">02</span>
            </div>
            <div className="mt-1.5 sm:mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#0A0A0A]">
              1–6 <span className="text-xs sm:text-sm font-medium text-[#475569]">bits</span>
            </div>
            <div className="mt-1 text-[11px] sm:text-xs text-[#334155]">From ultra-safe to dense 16-QAM / 64-QAM</div>
          </div>
          <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-[11px] sm:text-xs font-semibold text-[#475569]">Max Live Batch</span>
              <span className="font-mono text-[10px] sm:text-[11px] font-semibold text-[#1D4ED8]">03</span>
            </div>
            <div className="mt-1.5 sm:mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#DC2626]">
              500k <span className="text-xs sm:text-sm font-medium text-[#475569]">bits</span>
            </div>
            <div className="mt-1 text-[11px] sm:text-xs text-[#334155]">Real random noise in your browser</div>
          </div>
        </div>

        {/* Vertical 3-Step Plain-English Guide */}
        <div className="flex flex-col border border-slate-200 bg-white divide-y divide-slate-200">
          <div className="flex-1 p-6">
            <div className="text-xs font-semibold text-[#1D4ED8]">Step 01</div>
            <h2 className="mt-1 text-lg font-bold text-[#0A0A0A]">Group Bits Into Symbols</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#334155]">
              A stream of 1s and 0s is bundled into small groups (1, 2, 3, 4, or 6 bits at a time) and
              assigned a dot on a chart called a <strong>constellation</strong>.
            </p>
          </div>
          <div className="flex-1 p-6">
            <div className="text-xs font-semibold text-[#DC2626]">Step 02</div>
            <h2 className="mt-1 text-lg font-bold text-[#0A0A0A]">Add Real Radio Static</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#334155]">
              In the real world, random interference nudges each received dot slightly off-target.
              This app simulates genuine random noise so you see dots scatter live on screen.
            </p>
          </div>
          <div className="flex-1 p-6">
            <div className="text-xs font-semibold text-[#1D4ED8]">Step 03</div>
            <h2 className="mt-1 text-lg font-bold text-[#0A0A0A]">Guess &amp; Count Errors</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#334155]">
              The receiver picks whichever ideal dot is closest. If noise pushed a dot across a
              border, that becomes an error—showing the trade-off between speed and reliability.
            </p>
          </div>
        </div>
      </div>

      {/* Plain-English Guide to the 5 Modulation Techniques with Illustrations */}
      <section className="space-y-5">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-xl font-bold tracking-tight text-[#0A0A0A]">
            The Five Modulation Techniques Explained
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            Simple visual analogies and everyday examples—click any button to test that exact
            modulation inside the live simulator.
          </p>
        </div>

        <div className="space-y-5">
          {MODULATION_GUIDE.map((item) => (
            <article
              key={item.id}
              className="grid gap-6 border border-slate-200 bg-white md:grid-cols-12 items-stretch overflow-hidden"
            >
              {/* Illustration Slot */}
              <div className="md:col-span-4 aspect-[4/3] md:aspect-auto md:min-h-[220px] border-b md:border-b-0 md:border-r border-slate-200 bg-white flex items-center justify-center">
                <GuideImageCard item={item} />
              </div>

              {/* Plain-language Copy */}
              <div className="md:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold text-[#0A0A0A]">
                        {item.title}{' '}
                        <span className="text-sm font-normal text-[#475569]">
                          · {item.fullName}
                        </span>
                      </h3>
                    </div>
                    <span
                      className={`text-xs font-semibold ${
                        item.accentColor === 'red' ? 'text-[#DC2626]' : 'text-[#1D4ED8]'
                      }`}
                    >
                      {item.bitsPerSymbol}
                    </span>
                  </div>

                  <p className="mt-2.5 text-sm leading-relaxed text-[#0A0A0A]">
                    {item.plainDescription}
                  </p>

                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2 text-xs leading-relaxed">
                    <div className="bg-[#F6F8FA] p-3 border border-slate-200">
                      <div className="font-semibold text-[#1D4ED8]">Everyday Analogy</div>
                      <div className="mt-1 text-[#334155]">{item.analogy}</div>
                    </div>
                    <div className="bg-[#F6F8FA] p-3 border border-slate-200">
                      <div className="font-semibold text-[#0A0A0A]">Where It Is Used</div>
                      <div className="mt-1 text-[#334155]">{item.examples}</div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
                  <p className="text-xs text-[#475569] max-w-xl">
                    <strong className="text-[#0A0A0A]">Trade-off:</strong> {item.tradeoff}
                  </p>
                  <button
                    type="button"
                    onClick={() => onTryModulation(item.id)}
                    className={`px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      item.accentColor === 'red'
                        ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                        : 'bg-[#1D4ED8] hover:bg-[#1E40AF]'
                    }`}
                  >
                    Try {item.title} in Simulator
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
        <p className="text-xs text-[#475569]">
          Note: The illustrations above are conceptual guides to make each idea easy to picture;
          exact normalized symbol coordinates (including the 4×4 16-QAM and 8×8 64-QAM grids) appear
          inside the live Simulator constellation canvas.
        </p>
      </section>

      {/* Core Mathematical Model (LaTeX Formulas Section) */}
      <section className="space-y-6 border-t border-slate-200 pt-8">
        <div>
          <p className="text-xs font-semibold text-[#1D4ED8]">Technical Reference</p>
          <h2 className="mt-0.5 text-xl font-bold tracking-tight text-[#0A0A0A]">
            Core Mathematical Model (LaTeX Formulas)
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            Below are the exact equations inside DCP Analysis’s engine, followed by a plain-English
            guide to every symbol so anyone can follow what each formula actually means.
          </p>
        </div>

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
              <strong>In plain English:</strong> What the receiver hears (<MathTex tex="r" />) is
              the exact dot we sent (<MathTex tex="s_m" />) plus a random static nudge (
              <MathTex tex="n" />). All constellations are normalized so average signal power is{' '}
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
              <strong>In plain English:</strong> Packing more bits into each pulse cuts the radio
              lane width (<MathTex tex="B" />) you need. Roll-off <MathTex tex="\alpha = 0" /> is
              the tightest theoretical limit (<MathTex tex="B_{\min} = R_s" />).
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
              tex="P_{s,\mathrm{64\text{-}QAM}} = 2p - p^2, \quad p = \frac{7}{4}Q\!\left(\sqrt{\frac{2}{7}\frac{E_b}{N_0}}\right)"
            />
            <MathTex
              display
              tex="P_{s,M\text{-}\mathrm{PSK}} = \frac{1}{\pi}\int_{0}^{\pi(M-1)/M} \exp\!\left(-\frac{E_s}{N_0}\frac{\sin^2(\pi/M)}{\sin^2\theta}\right) d\theta"
            />
            <p className="text-xs leading-relaxed text-[#334155]">
              <strong>In plain English:</strong> These formulas predict the exact average mistake
              rate (<MathTex tex="P_b" /> or <MathTex tex="P_s" />) you would see after sending an
              infinite number of bits—giving us a benchmark to check our live simulation against.
            </p>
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
              <strong>In plain English:</strong> Getting 0 wrong bits out of{' '}
              <MathTex tex="N" /> sent bits does <em>not</em> mean errors are impossible—it just
              means we may not have tested long enough. With 95% confidence, the real error rate is
              simply smaller than about <MathTex tex="3/N" />.
            </p>
            <p className="text-xs leading-relaxed text-[#475569] pt-1">
              Scope note: Simulations model uncoded coherent AWGN without fading, phase noise, or
              forward error correction (FEC). Hardware cost indices are reasoned estimates.
            </p>
          </div>
        </div>

        {/* Plain-English Symbol Glossary */}
        <div className="border border-slate-200 bg-white">
          <div className="border-b border-slate-200 bg-[#F6F8FA] px-5 py-3">
            <h3 className="text-sm font-bold text-[#0A0A0A]">
              Symbol Guide: What Each Letter Means in Everyday Terms
            </h3>
            <p className="mt-0.5 text-xs text-[#475569]">
              A quick dictionary of the mathematical symbols used throughout the simulator.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b-2 border-[#0A0A0A] text-[#0A0A0A]">
                  <th className="py-2.5 pl-5 pr-3 font-semibold w-28">Symbol</th>
                  <th className="py-2.5 px-3 font-semibold w-52">Full Name</th>
                  <th className="py-2.5 pl-3 pr-5 font-semibold">Simple Explanation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-[#334155]">
                <tr>
                  <td className="py-2.5 pl-5 pr-3 font-semibold text-[#1D4ED8] whitespace-nowrap">
                    <MathTex tex="r,\; s_m,\; n" />
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[#0A0A0A]">
                    Received, Sent &amp; Noise
                  </td>
                  <td className="py-2.5 pl-3 pr-5">
                    The clean dot we tried to send (<MathTex tex="s_m" />), the random static added
                    by the air or wire (<MathTex tex="n" />), and the slightly shifted dot that
                    actually arrives (<MathTex tex="r" />).
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pl-5 pr-3 font-semibold text-[#1D4ED8] whitespace-nowrap">
                    <MathTex tex="n_I,\; n_Q" />
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[#0A0A0A]">
                    In-Phase &amp; Quadrature Noise
                  </td>
                  <td className="py-2.5 pl-3 pr-5">
                    The random push left/right (<MathTex tex="I" />) and up/down (
                    <MathTex tex="Q" />) on the constellation chart. Think of wind nudging a dart
                    horizontally and vertically.
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pl-5 pr-3 font-semibold text-[#1D4ED8] whitespace-nowrap">
                    <MathTex tex="\sigma^2,\; \sigma" />
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[#0A0A0A]">
                    Noise Variance &amp; Spread
                  </td>
                  <td className="py-2.5 pl-3 pr-5">
                    Measures how violently the static scatters the dots around each target. Bigger{' '}
                    <MathTex tex="\sigma" /> means a fuzzier cloud and more mistakes.
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pl-5 pr-3 font-semibold text-[#1D4ED8] whitespace-nowrap">
                    <MathTex tex="E_b / N_0" />
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[#0A0A0A]">
                    Bit Energy to Noise Ratio
                  </td>
                  <td className="py-2.5 pl-3 pr-5">
                    How loud each individual 0 or 1 is compared to background hiss (measured in
                    decibels, dB). Higher <MathTex tex="E_b/N_0" /> means a clearer signal and fewer
                    errors.
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pl-5 pr-3 font-semibold text-[#1D4ED8] whitespace-nowrap">
                    <MathTex tex="E_s / N_0" />
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[#0A0A0A]">
                    Symbol Energy to Noise Ratio
                  </td>
                  <td className="py-2.5 pl-3 pr-5">
                    The strength of one whole wave pulse (which may carry several bits at once)
                    compared to the background noise.
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pl-5 pr-3 font-semibold text-[#1D4ED8] whitespace-nowrap">
                    <MathTex tex="M,\; k" />
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[#0A0A0A]">
                    Order &amp; Bits per Symbol
                  </td>
                  <td className="py-2.5 pl-3 pr-5">
                    <MathTex tex="M" /> is the total number of dot patterns on the chart (2, 4, 8,
                    16, or 64), and <MathTex tex="k = \log_2 M" /> is how many bits fit inside one
                    pulse (1, 2, 3, 4, or 6).
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pl-5 pr-3 font-semibold text-[#1D4ED8] whitespace-nowrap">
                    <MathTex tex="R_b,\; R_s" />
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[#0A0A0A]">
                    Bit Rate &amp; Symbol Rate
                  </td>
                  <td className="py-2.5 pl-3 pr-5">
                    <MathTex tex="R_b" /> is your internet speed in millions of bits per second
                    (Mbps); <MathTex tex="R_s" /> is how many wave pulses per second are needed to
                    carry them.
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pl-5 pr-3 font-semibold text-[#DC2626] whitespace-nowrap">
                    <MathTex tex="\alpha" />
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[#0A0A0A]">
                    Roll-off Factor
                  </td>
                  <td className="py-2.5 pl-3 pr-5">
                    A smoothness knob from 0 to 1 that adds extra breathing room around each pulse
                    so neighboring signals do not blur into each other. Higher{' '}
                    <MathTex tex="\alpha" /> uses a wider radio channel.
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pl-5 pr-3 font-semibold text-[#1D4ED8] whitespace-nowrap">
                    <MathTex tex="B,\; \eta" />
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[#0A0A0A]">
                    Bandwidth &amp; Spectral Efficiency
                  </td>
                  <td className="py-2.5 pl-3 pr-5">
                    <MathTex tex="B" /> is the width of the radio “highway lane” in MHz.{' '}
                    <MathTex tex="\eta" /> tells you how many bits per second you squeeze into each
                    slice of that lane—higher means less crowded airwaves.
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pl-5 pr-3 font-semibold text-[#1D4ED8] whitespace-nowrap">
                    <MathTex tex="Q(x),\; \operatorname{erfc}(x)" />
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[#0A0A0A]">
                    Gaussian Tail Probability
                  </td>
                  <td className="py-2.5 pl-3 pr-5">
                    A standard bell-curve helper that answers: “What are the odds that random noise
                    makes a huge jump farther than distance <MathTex tex="x" />?”
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pl-5 pr-3 font-semibold text-[#DC2626] whitespace-nowrap">
                    <MathTex tex="P_b,\; P_s" />
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[#0A0A0A]">
                    Bit &amp; Symbol Error Rates
                  </td>
                  <td className="py-2.5 pl-3 pr-5">
                    The expected fraction of wrong bits (BER, <MathTex tex="P_b" />) or wrong wave
                    pulses (SER, <MathTex tex="P_s" />). For example,{' '}
                    <MathTex tex="10^{-3}" /> means about 1 mistake per 1,000 bits.
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pl-5 pr-3 font-semibold text-[#1D4ED8] whitespace-nowrap">
                    <MathTex tex="d_{\min}" />
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[#0A0A0A]">
                    Minimum Distance
                  </td>
                  <td className="py-2.5 pl-3 pr-5">
                    The gap between the two closest dots on the chart. Larger gaps make it harder
                    for noise to confuse one symbol with its neighbor.
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pl-5 pr-3 font-semibold text-[#DC2626] whitespace-nowrap">
                    <MathTex tex="N,\; e" />
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[#0A0A0A]">
                    Sample Size &amp; Error Count
                  </td>
                  <td className="py-2.5 pl-3 pr-5">
                    <MathTex tex="N" /> is how many total bits the simulation sent and{' '}
                    <MathTex tex="e" /> is how many of them came out wrong. Larger{' '}
                    <MathTex tex="N" /> gives more trustworthy results.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
