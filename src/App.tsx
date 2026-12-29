import { useCallback, useMemo, useState } from 'react';
import { RefreshCw, Play, RotateCcw, Download } from 'lucide-react';
import {
  MODULATION_ORDER,
  MODULATIONS,
  ModulationId,
  getPoints,
} from './lib/modulation';
import { bandwidthMetrics } from './lib/math';
import {
  runEbN0Sweep,
  runSimulation,
  SweepPoint,
} from './lib/simulator';
import { LinkScenario } from './lib/scenarios';
import { ConstellationCanvas } from './components/ConstellationCanvas';
import { BerCurveChart } from './components/BerCurveChart';
import { FairComparisonView } from './components/FairComparisonView';
import { EnergyCostView } from './components/EnergyCostView';
import { ValidationView } from './components/ValidationView';
import { ChallengeView } from './components/ChallengeView';
import { AboutView } from './components/AboutView';
import { SplashScreen } from './components/SplashScreen';
import { MathTex } from './components/MathTex';

type ActiveTab = 'simulator' | 'comparisons' | 'cost' | 'validation' | 'about' | 'challenge';
type InspectorTab = 'bitmap' | 'inspector' | 'sweep';

const BIT_COUNT_OPTIONS = [1000, 10000, 20000, 50000, 200000, 500000];

const DEFAULT_CONFIG = {
  modulation: '16-QAM' as ModulationId,
  ebN0Db: 10.0,
  bitCount: 20000,
  bitRateMbps: 20.0,
  rollOffAlpha: 0.25,
  isGray: true,
  seed: 20260417,
};

export default function App() {
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('about');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('bitmap');
  const [comparisonMode, setComparisonMode] = useState<
    'head-to-head' | 'same-ebn0' | 'same-bandwidth' | 'same-ber'
  >('head-to-head');

  const handleSplashComplete = useCallback(() => {
    setActiveTab('about');
    setShowSplash(false);
  }, []);

  // Simulator parameters
  const [modulation, setModulation] = useState<ModulationId>(DEFAULT_CONFIG.modulation);
  const [ebN0Db, setEbN0Db] = useState<number>(DEFAULT_CONFIG.ebN0Db);
  const [bitCount, setBitCount] = useState<number>(DEFAULT_CONFIG.bitCount);
  const [bitRateMbps, setBitRateMbps] = useState<number>(DEFAULT_CONFIG.bitRateMbps);
  const [rollOffAlpha, setRollOffAlpha] = useState<number>(DEFAULT_CONFIG.rollOffAlpha);
  const [isGray, setIsGray] = useState<boolean>(DEFAULT_CONFIG.isGray);
  const [seed, setSeed] = useState<number>(DEFAULT_CONFIG.seed);

  // Visualization toggles
  const [curveMode, setCurveMode] = useState<'BER' | 'SER'>('BER');
  const [showAllCurves, setShowAllCurves] = useState<boolean>(true);
  const [showDecisionBoundaries, setShowDecisionBoundaries] = useState<boolean>(true);
  const [showNoisySamples, setShowNoisySamples] = useState<boolean>(true);
  const [showErrorVectors, setShowErrorVectors] = useState<boolean>(true);
  const [showBitLabels, setShowBitLabels] = useState<boolean>(true);
  const [showDetectedRings, setShowDetectedRings] = useState<boolean>(false);

  // Live Monte Carlo sweep state
  const [sweepPoints, setSweepPoints] = useState<SweepPoint[]>([]);
  const [sweepMeta, setSweepMeta] = useState<{
    modulation: ModulationId;
    isGray: boolean;
    bitsPerPoint: number;
  } | null>(null);

  const result = useMemo(
    () =>
      runSimulation({
        modulation,
        ebN0Db,
        bitCount,
        bitRateMbps,
        rollOffAlpha,
        isGray,
        seed,
        maxPlotPoints: 1200,
      }),
    [modulation, ebN0Db, bitCount, bitRateMbps, rollOffAlpha, isGray, seed]
  );

  const bw = useMemo(
    () => bandwidthMetrics(modulation, bitRateMbps, rollOffAlpha),
    [modulation, bitRateMbps, rollOffAlpha]
  );

  const activeSpec = MODULATIONS[modulation];
  const constellationPoints = useMemo(
    () => getPoints(modulation, isGray),
    [modulation, isGray]
  );

  // Clear outdated sweep points when modulation or mapping changes
  const activeSweepPoints =
    sweepMeta && sweepMeta.modulation === modulation && sweepMeta.isGray === isGray
      ? sweepPoints
      : [];

  const handleRunSweep = () => {
    const bitsPerPoint = Math.min(Math.max(bitCount, 12000), 60000);
    const dbValues = [-2, 0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22];
    const pts = runEbN0Sweep(modulation, isGray, bitsPerPoint, seed + 101, dbValues);
    setSweepPoints(pts);
    setSweepMeta({ modulation, isGray, bitsPerPoint });
    setInspectorTab('sweep');
  };

  const handleExportSweepCsv = () => {
    if (activeSweepPoints.length === 0) return;
    const header =
      'Eb_N0_dB,Bits_Transmitted,Bit_Errors,Measured_BER,Theoretical_BER,Symbols_Transmitted,Symbol_Errors,Measured_SER,Theoretical_SER';
    const lines = activeSweepPoints.map((pt) =>
      [
        pt.ebN0Db.toFixed(1),
        pt.bitsTransmitted,
        pt.bitErrors,
        pt.measuredBer.toExponential(6),
        pt.theoreticalBer.toExponential(6),
        pt.symbolsTransmitted,
        pt.symbolErrors,
        pt.measuredSer.toExponential(6),
        pt.theoreticalSer.toExponential(6),
      ].join(',')
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dcp_analysis_${modulation.toLowerCase()}_${isGray ? 'gray' : 'binary'}_sweep.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setModulation(DEFAULT_CONFIG.modulation);
    setEbN0Db(DEFAULT_CONFIG.ebN0Db);
    setBitCount(DEFAULT_CONFIG.bitCount);
    setBitRateMbps(DEFAULT_CONFIG.bitRateMbps);
    setRollOffAlpha(DEFAULT_CONFIG.rollOffAlpha);
    setIsGray(DEFAULT_CONFIG.isGray);
    setSeed(DEFAULT_CONFIG.seed);
    setSweepPoints([]);
    setSweepMeta(null);
  };

  const handleNewSeed = () => {
    setSeed((prev) => (prev * 1664525 + 1013904223) >>> 0);
  };

  const handleLoadScenario = (scenario: LinkScenario) => {
    setModulation(scenario.recommended);
    setEbN0Db(scenario.ebN0Db);
    setBitCount(scenario.bitCount);
    setBitRateMbps(scenario.bitRateMbps);
    setRollOffAlpha(scenario.rollOffAlpha);
    setIsGray(scenario.isGray);
    setSeed((prev) => (prev + 9973) >>> 0);
    setSweepPoints([]);
    setSweepMeta(null);
    setActiveTab('simulator');
  };

  const avgHamming = isGray
    ? activeSpec.grayAvgBitDiff
    : activeSpec.binaryAvgBitDiff;

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'about', label: 'About' },
    { id: 'simulator', label: 'Simulator' },
    { id: 'comparisons', label: 'Comparisons' },
    { id: 'cost', label: 'Energy & Cost' },
    { id: 'validation', label: 'Validation' },
    { id: 'challenge', label: 'Choose Modulation' },
  ];

  return (
    <div className="min-h-screen bg-white text-[#0A0A0A] flex flex-col">
      {showSplash && <SplashScreen onComplete={handleSplashComplete} />}
      {/* Header with DCP Analysis logo + wordmark left and unified navigation rightmost */}
      <header className="sticky top-0 z-30 border-b-2 border-[#1D4ED8] bg-white">
        <div className="mx-auto flex h-14 sm:h-16 max-w-[1440px] items-center justify-between gap-4 lg:gap-8 px-3 sm:px-6">
          {/* Brand Logo + Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('about')}
            className="flex items-center gap-2.5 rounded-none text-left whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src="/assets/aistudio/logo_06b6cd05.jpg"
              alt="DCP Analysis antenna logo"
              className="h-8 w-8 sm:h-9 sm:w-9 rounded-md object-cover border border-slate-300 shrink-0"
            />
            <span className="flex flex-col leading-tight">
              <span className="text-base sm:text-lg font-bold tracking-tight">
                <span className="text-[#1D4ED8]">DCP</span>{' '}
                <span className="text-[#0A0A0A]">Analysis</span>
              </span>
              <span className="hidden lg:block text-[10px] font-medium text-[#475569]">
                Digital Communication Performance Analysis
              </span>
            </span>
          </button>

          {/* Rightmost Primary Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-4 lg:gap-6 text-xs lg:text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative rounded-none py-4 lg:py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[#1D4ED8] font-semibold'
                      : 'text-[#0A0A0A] hover:text-[#1D4ED8]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#DC2626]" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Mobile sub-nav strip */}
        <nav
          aria-label="Mobile navigation"
          className="flex md:hidden items-center overflow-x-auto border-t border-slate-200 bg-[#F6F8FA] px-2 gap-1 py-1"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`rounded-none px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0 border-b-2 ${
                  active
                    ? 'border-[#DC2626] text-[#1D4ED8]'
                    : 'border-transparent text-[#0A0A0A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 py-4 sm:px-6 sm:py-6">
        {activeTab === 'simulator' && (
          <div className="grid gap-6 lg:grid-cols-[310px_1fr] items-start">
            {/* LEFT CONTROL RAIL */}
            <aside className="border border-slate-200 bg-[#F6F8FA] p-4 space-y-5">
              <div>
                <h2 className="text-xs font-bold text-[#0A0A0A]">Modulation Scheme</h2>
                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {MODULATION_ORDER.map((mod) => {
                    const active = modulation === mod;
                    return (
                      <button
                        key={mod}
                        type="button"
                        onClick={() => setModulation(mod)}
                        className={`px-2 py-2 text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                            : 'bg-white text-[#0A0A0A] border-slate-300 hover:border-[#1D4ED8] hover:text-[#1D4ED8]'
                        } ${mod === '64-QAM' ? 'col-span-2' : ''}`}
                      >
                        {MODULATIONS[mod].shortLabel}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[11px] leading-snug text-[#334155]">
                  {activeSpec.description}
                  {activeSpec.isGroupSpecific && (
                    <span className="block mt-1 font-medium text-[#DC2626]">
                      {activeSpec.groupNote}
                    </span>
                  )}
                </p>
              </div>

              {/* Bit Mapping Selector */}
              <div className="border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0A0A0A]">Bit Mapping</span>
                  <span className="text-[11px] font-mono tabular-nums text-[#1D4ED8]">
                    Avg Δbits: {avgHamming.toFixed(2)}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsGray(true)}
                    className={`py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                      isGray
                        ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                        : 'bg-white text-[#0A0A0A] border-slate-300 hover:border-[#1D4ED8]'
                    }`}
                  >
                    Gray Active
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsGray(false)}
                    className={`py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                      !isGray
                        ? 'bg-[#DC2626] text-white border-[#DC2626]'
                        : 'bg-white text-[#0A0A0A] border-slate-300 hover:border-[#DC2626]'
                    }`}
                  >
                    Binary (Non-Gray)
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] leading-snug text-[#475569]">
                  {activeSpec.mappingNote}
                </p>
              </div>

              {/* Eb/N0 Control */}
              <div className="border-t border-slate-200 pt-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="ctrl-ebn0" className="font-bold text-[#0A0A0A]">
                    <MathTex tex="E_b / N_0" />
                  </label>
                  <span className="font-mono font-semibold tabular-nums text-[#1D4ED8]">
                    {ebN0Db.toFixed(1)} dB
                  </span>
                </div>
                <input
                  id="ctrl-ebn0"
                  type="range"
                  min={-2}
                  max={24}
                  step={0.5}
                  value={ebN0Db}
                  onChange={(e) => setEbN0Db(Number(e.target.value))}
                  className="sim-slider"
                />
                <div className="flex justify-between font-mono text-[10px] tabular-nums text-[#475569]">
                  <span><MathTex tex="E_s/N_0" />: {result.esN0Db.toFixed(2)} dB</span>
                  <span><MathTex tex="\sigma" /> = {result.noiseSigma.toFixed(4)}</span>
                </div>
              </div>

              {/* Bit / Symbol Count */}
              <div className="border-t border-slate-200 pt-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#0A0A0A]">Transmitted Bits</span>
                  <span className="font-mono tabular-nums text-[#475569]">
                    {result.symbolsTransmitted.toLocaleString()} syms
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {BIT_COUNT_OPTIONS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setBitCount(n)}
                      className={`py-1.5 text-[11px] font-mono tabular-nums border transition-colors cursor-pointer ${
                        Math.abs(bitCount - n) < 5
                          ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                          : 'bg-white text-[#0A0A0A] border-slate-300 hover:border-[#0A0A0A]'
                      }`}
                    >
                      {n >= 1000 ? `${n / 1000}k` : n}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bit Rate Rb */}
              <div className="border-t border-slate-200 pt-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="ctrl-rb" className="font-bold text-[#0A0A0A]">
                    Bit Rate (<MathTex tex="R_b" />)
                  </label>
                  <span className="font-mono font-semibold tabular-nums text-[#1D4ED8]">
                    {bitRateMbps.toFixed(1)} Mbps
                  </span>
                </div>
                <input
                  id="ctrl-rb"
                  type="range"
                  min={0.5}
                  max={100}
                  step={0.5}
                  value={bitRateMbps}
                  onChange={(e) => setBitRateMbps(Number(e.target.value))}
                  className="sim-slider"
                />
              </div>

              {/* Roll-off factor alpha */}
              <div className="border-t border-slate-200 pt-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="ctrl-alpha" className="font-bold text-[#0A0A0A]">
                    Roll-off Factor (<MathTex tex="\alpha" />)
                  </label>
                  <span className="font-mono font-semibold tabular-nums text-[#DC2626]">
                    {rollOffAlpha.toFixed(2)}
                  </span>
                </div>
                <input
                  id="ctrl-alpha"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={rollOffAlpha}
                  onChange={(e) => setRollOffAlpha(Number(e.target.value))}
                  className="sim-slider-red"
                />
                <div className="flex justify-between font-mono text-[10px] text-[#475569]">
                  <span>0.00 (Ideal Nyquist)</span>
                  <span>1.00 (Max excess BW)</span>
                </div>
              </div>

              {/* Simulation Actions */}
              <div className="border-t border-slate-200 pt-4 space-y-2">
                <button
                  type="button"
                  onClick={handleNewSeed}
                  className="w-full flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Re-run (New Random Seed)
                </button>
                <button
                  type="button"
                  onClick={handleRunSweep}
                  className="w-full flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] transition-colors cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Run Live Eb/N0 Sweep
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium text-[#0A0A0A] bg-white border border-slate-300 hover:border-[#0A0A0A] transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Reset Defaults
                </button>
              </div>

              {/* Constellation Overlays */}
              <div className="border-t border-slate-200 pt-4 space-y-1.5">
                <div className="text-xs font-bold text-[#0A0A0A]">Plot Layers</div>
                {[
                  { label: 'Decision boundaries', checked: showDecisionBoundaries, set: setShowDecisionBoundaries },
                  { label: 'Noisy received samples', checked: showNoisySamples, set: setShowNoisySamples },
                  { label: 'Error vectors (Tx → Rx)', checked: showErrorVectors, set: setShowErrorVectors },
                  { label: 'Bit labels on constellation', checked: showBitLabels, set: setShowBitLabels },
                  { label: 'Detected count rings', checked: showDetectedRings, set: setShowDetectedRings },
                ].map((opt) => (
                  <label
                    key={opt.label}
                    className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer select-none"
                  >
                    <input
                      type="checkbox"
                      checked={opt.checked}
                      onChange={(e) => opt.set(e.target.checked)}
                      className="accent-[#1D4ED8]"
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </aside>

            {/* RIGHT VISUALIZATION STAGE */}
            <section className="space-y-6 min-w-0">
              {/* Header line */}
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <h1 className="text-xl font-bold tracking-tight text-[#0A0A0A] sm:text-2xl">
                    {activeSpec.name} AWGN Baseband Simulator
                  </h1>
                  <p className="text-xs text-[#475569]">
                    M = {activeSpec.M} · k = {activeSpec.k} bit/symbol ·{' '}
                    {isGray ? 'Gray mapping' : 'Binary (non-Gray) mapping'} · Seed {seed}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setComparisonMode('head-to-head');
                      setActiveTab('comparisons');
                    }}
                    className="px-2.5 py-1.5 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    16-QAM vs 64-QAM
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setComparisonMode('same-ebn0');
                      setActiveTab('comparisons');
                    }}
                    className="px-2.5 py-1.5 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-[#1D4ED8] bg-white border border-[#1D4ED8] hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Fair Comparisons
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('validation')}
                    className="px-2.5 py-1.5 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-[#0A0A0A] bg-white border border-slate-300 hover:border-[#0A0A0A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Validate Math
                  </button>
                </div>
              </div>

              {/* Zero-Error Guardrail Notice */}
              {result.bitErrors === 0 && (
                <div className="border border-[#DC2626] bg-red-50/70 px-3.5 py-2.5 sm:px-4 sm:py-3 text-[11px] sm:text-xs leading-relaxed text-[#0A0A0A]">
                  <strong className="text-[#DC2626]">
                    *Zero errors observed — NOT proof that <MathTex tex="\mathrm{BER} = 0" />.
                  </strong>{' '}
                  In <span className="font-mono font-semibold">{result.bitsTransmitted.toLocaleString()}</span> bits,
                  the minimum detection limit is{' '}
                  <MathTex tex={`1/N = ${result.berBounds.detectionLimit.toExponential(2)}`} />{' '}
                  and the 95% confidence upper bound (Rule of Three) is{' '}
                  <span className="font-semibold text-[#DC2626]">
                    <MathTex tex={`\\mathrm{BER} < ${result.berBounds.exactZeroUpper95.toExponential(2)}`} />
                  </span>
                  . Lower <MathTex tex="E_b/N_0" /> or raise bit count to observe error events directly.
                </div>
              )}

              {/* Primary Stage: Tall Vertical KPI Column + Constellation Diagram */}
              <div className="grid gap-4 sm:gap-6 xl:grid-cols-[270px_1fr] items-stretch">
                {/* Vertical Larger KPI Stack */}
                <div className="flex flex-col border border-slate-200 bg-white divide-y divide-slate-200">
                  <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
                    <div className="flex items-baseline justify-between">
                      <span className="text-[11px] sm:text-xs font-semibold text-[#475569]">Measured BER</span>
                      <span className="font-mono text-[10px] sm:text-[11px] font-semibold text-[#DC2626]">01</span>
                    </div>
                    <div
                      className={`mt-1.5 sm:mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums ${
                        result.bitErrors === 0 ? 'text-[#DC2626]' : 'text-[#0A0A0A]'
                      }`}
                    >
                      {result.bitErrors === 0
                        ? `< ${result.berBounds.ruleOfThreeUpper.toExponential(2)}*`
                        : result.measuredBer.toExponential(3)}
                    </div>
                    <div className="mt-1 sm:mt-1.5 font-mono text-[10px] sm:text-[11px] tabular-nums text-[#334155]">
                      {result.bitErrors.toLocaleString()} / {result.bitsTransmitted.toLocaleString()} bits
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] sm:text-[11px] tabular-nums text-[#1D4ED8]">
                      Theory:{' '}
                      {result.theoreticalBer < 1e-8
                        ? '< 1e-8'
                        : result.theoreticalBer.toExponential(3)}
                    </div>
                  </div>

                  <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
                    <div className="flex items-baseline justify-between">
                      <span className="text-[11px] sm:text-xs font-semibold text-[#475569]">Measured SER</span>
                      <span className="font-mono text-[10px] sm:text-[11px] font-semibold text-[#1D4ED8]">02</span>
                    </div>
                    <div className="mt-1.5 sm:mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#0A0A0A]">
                      {result.symbolErrors === 0
                        ? '0 obs.'
                        : result.measuredSer.toExponential(3)}
                    </div>
                    <div className="mt-1 sm:mt-1.5 font-mono text-[10px] sm:text-[11px] tabular-nums text-[#334155]">
                      {result.symbolErrors.toLocaleString()} / {result.symbolsTransmitted.toLocaleString()} syms
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] sm:text-[11px] tabular-nums text-[#1D4ED8]">
                      Theory:{' '}
                      {result.theoreticalSer < 1e-8
                        ? '< 1e-8'
                        : result.theoreticalSer.toExponential(3)}
                    </div>
                  </div>

                  <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
                    <div className="flex items-baseline justify-between">
                      <span className="text-[11px] sm:text-xs font-semibold text-[#475569]">
                        Occupied Bandwidth (<MathTex tex="B" />)
                      </span>
                      <span className="font-mono text-[10px] sm:text-[11px] font-semibold text-[#1D4ED8]">03</span>
                    </div>
                    <div className="mt-1.5 sm:mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#1D4ED8]">
                      {bw.bandwidthMHz.toFixed(2)}{' '}
                      <span className="text-xs sm:text-sm font-medium text-[#475569]">MHz</span>
                    </div>
                    <div className="mt-1 sm:mt-1.5 font-mono text-[10px] sm:text-[11px] tabular-nums text-[#334155]">
                      <MathTex tex="R_s" /> = {bw.symbolRateMBaud.toFixed(2)} MBaud
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] sm:text-[11px] tabular-nums text-[#475569]">
                      Roll-off <MathTex tex="\alpha" /> = {rollOffAlpha.toFixed(2)}
                    </div>
                  </div>

                  <div className="flex-1 flex flex-col justify-center p-4 sm:p-5">
                    <div className="flex items-baseline justify-between">
                      <span className="text-[11px] sm:text-xs font-semibold text-[#475569]">
                        Spectral Efficiency (<MathTex tex="\eta" />)
                      </span>
                      <span className="font-mono text-[10px] sm:text-[11px] font-semibold text-[#DC2626]">04</span>
                    </div>
                    <div className="mt-1.5 sm:mt-2 font-mono text-xl sm:text-[26px] leading-tight font-bold tabular-nums text-[#0A0A0A]">
                      {bw.spectralEfficiency.toFixed(2)}{' '}
                      <span className="text-xs sm:text-sm font-medium text-[#475569]">b/s/Hz</span>
                    </div>
                    <div className="mt-1 sm:mt-1.5 font-mono text-[10px] sm:text-[11px] tabular-nums text-[#334155]">
                      Ideal (<MathTex tex="\alpha=0" />): {bw.idealSpectralEfficiency.toFixed(2)} b/s/Hz
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] sm:text-[11px] tabular-nums text-[#475569]">
                      <MathTex tex="d_{\min}" /> = {activeSpec.dMin.toFixed(3)}
                    </div>
                  </div>
                </div>

                {/* Constellation Diagram */}
                <div className="border border-slate-200 p-5 flex flex-col justify-between bg-white">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-[#0A0A0A]">Constellation &amp; Detection</h2>
                      <p className="text-[11px] text-[#475569]">
                        Hover any point to inspect transmitted bits, detected symbol, and noise vector.
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-[#475569] shrink-0">
                      <MathTex tex="E_s = 1.00" />
                    </span>
                  </div>
                  <div className="flex-1 flex items-center justify-center">
                    <ConstellationCanvas
                      modulation={modulation}
                      isGray={isGray}
                      samples={result.plottedSamples}
                      showDecisionBoundaries={showDecisionBoundaries}
                      showNoisySamples={showNoisySamples}
                      showErrorVectors={showErrorVectors}
                      showBitLabels={showBitLabels}
                      showDetectedRings={showDetectedRings}
                      perSymbolDetectedCounts={result.perSymbolDetectedCounts}
                      size={480}
                    />
                  </div>
                </div>
              </div>

              {/* Full-Width BER / SER Curve */}
              <div className="border border-slate-200 p-5 bg-white">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-[#0A0A0A]">
                      Theoretical &amp; Measured {curveMode} vs. <MathTex tex="E_b/N_0" />
                    </h2>
                    <p className="text-[11px] text-[#475569]">
                      Hover plot for exact values across all curves ({isGray ? 'Gray' : 'Binary'}).
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <div className="flex gap-1 rounded-lg border border-slate-300 p-0.5 bg-slate-50">
                      {(['BER', 'SER'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setCurveMode(m)}
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                            curveMode === m
                              ? 'bg-[#1D4ED8] text-white'
                              : 'bg-transparent text-[#0A0A0A] hover:text-[#1D4ED8]'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAllCurves((v) => !v)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold border cursor-pointer ${
                        showAllCurves
                          ? 'border-[#DC2626] text-[#DC2626] bg-red-50/50'
                          : 'border-slate-300 text-[#0A0A0A] bg-white'
                      }`}
                    >
                      {showAllCurves ? 'All 5 Curves' : 'Active Only'}
                    </button>
                  </div>
                </div>
                <BerCurveChart
                  activeModulation={modulation}
                  activeEbN0Db={ebN0Db}
                  measuredBer={result.measuredBer}
                  measuredSer={result.measuredSer}
                  bitErrors={result.bitErrors}
                  symbolErrors={result.symbolErrors}
                  isGray={isGray}
                  mode={curveMode}
                  showAllModulations={showAllCurves}
                  sweepPoints={activeSweepPoints}
                  height={330}
                  zeroErrorUpperBound={
                    result.bitErrors === 0 ? result.berBounds.exactZeroUpper95 : undefined
                  }
                />
              </div>

              {/* Lower Inspector Panel */}
              <div className="border border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#F6F8FA] px-4 py-2">
                  <div className="flex gap-1">
                    {(
                      [
                        { id: 'bitmap', label: `Bit-to-Symbol Map (${activeSpec.M})` },
                        { id: 'inspector', label: 'Symbol Inspector (First 24)' },
                        {
                          id: 'sweep',
                          label: `Live Sweep Results (${activeSweepPoints.length})`,
                        },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setInspectorTab(t.id)}
                        className={`rounded-t-md rounded-b-none px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer border-b-2 ${
                          inspectorTab === t.id
                            ? 'border-[#1D4ED8] text-[#1D4ED8] bg-white'
                            : 'border-transparent text-[#334155] hover:text-[#0A0A0A]'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-[#475569]">
                    Emp. Ês = {result.empiricalEs.toFixed(4)} · σ̂I² ={' '}
                    {result.empiricalNoiseVarI.toFixed(5)}
                  </span>
                </div>

                {/* Tab 1: Complete Bit-to-Symbol Map */}
                {inspectorTab === 'bitmap' && (
                  <div className="overflow-x-auto p-4">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b-2 border-[#0A0A0A] text-[#0A0A0A]">
                          <th className="py-2 pr-3 font-semibold">Index</th>
                          <th className="py-2 px-2 font-semibold">Bits ({isGray ? 'Gray' : 'Binary'})</th>
                          <th className="py-2 px-2 text-right font-semibold">I</th>
                          <th className="py-2 px-2 text-right font-semibold">Q</th>
                          <th className="py-2 px-2 text-right font-semibold">Amplitude |s|</th>
                          <th className="py-2 px-2 text-right font-semibold">Phase (°)</th>
                          <th className="py-2 pl-2 text-right font-semibold">Detected Count</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                        {constellationPoints.map((pt, m) => (
                          <tr key={pt.index} className="hover:bg-blue-50/40">
                            <td className="py-1.5 pr-3 text-[#475569]">{m}</td>
                            <td className="py-1.5 px-2 font-bold text-[#1D4ED8]">{pt.bits}</td>
                            <td className="py-1.5 px-2 text-right">{pt.i.toFixed(4)}</td>
                            <td className="py-1.5 px-2 text-right">{pt.q.toFixed(4)}</td>
                            <td className="py-1.5 px-2 text-right">{pt.amplitude.toFixed(4)}</td>
                            <td className="py-1.5 px-2 text-right">{pt.phaseDeg.toFixed(1)}°</td>
                            <td className="py-1.5 pl-2 text-right font-semibold text-[#0A0A0A]">
                              {(result.perSymbolDetectedCounts[m] ?? 0).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Tab 2: Live Symbol Inspector */}
                {inspectorTab === 'inspector' && (
                  <div className="overflow-x-auto p-4">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b-2 border-[#0A0A0A] text-[#0A0A0A]">
                          <th className="py-2 pr-2 font-semibold">#</th>
                          <th className="py-2 px-2 font-semibold">Tx Bits</th>
                          <th className="py-2 px-2 text-right font-semibold">Clean (I, Q)</th>
                          <th className="py-2 px-2 text-right font-semibold">AWGN (nI, nQ)</th>
                          <th className="py-2 px-2 text-right font-semibold">Rx (I, Q)</th>
                          <th className="py-2 px-2 font-semibold">Rx Bits</th>
                          <th className="py-2 pl-2 text-right font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                        {result.inspectorRows.map((row) => (
                          <tr
                            key={row.symbolNumber}
                            className={row.isSymbolError ? 'bg-red-50/70' : ''}
                          >
                            <td className="py-1.5 pr-2 text-[#475569]">{row.symbolNumber}</td>
                            <td className="py-1.5 px-2 font-semibold text-[#1D4ED8]">{row.txBits}</td>
                            <td className="py-1.5 px-2 text-right">
                              ({row.txI.toFixed(3)}, {row.txQ.toFixed(3)})
                            </td>
                            <td className="py-1.5 px-2 text-right text-[#475569]">
                              ({row.noiseI >= 0 ? '+' : ''}{row.noiseI.toFixed(3)}, {row.noiseQ >= 0 ? '+' : ''}{row.noiseQ.toFixed(3)})
                            </td>
                            <td className="py-1.5 px-2 text-right">
                              ({row.rxI.toFixed(3)}, {row.rxQ.toFixed(3)})
                            </td>
                            <td
                              className={`py-1.5 px-2 font-semibold ${
                                row.isSymbolError ? 'text-[#DC2626]' : 'text-[#0A0A0A]'
                              }`}
                            >
                              {row.rxBits}
                            </td>
                            <td
                              className={`py-1.5 pl-2 text-right font-sans font-semibold ${
                                row.isSymbolError ? 'text-[#DC2626]' : 'text-[#1D4ED8]'
                              }`}
                            >
                              {row.isSymbolError ? `Error (${row.bitErrors}b)` : 'OK'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Tab 3: Live Eb/N0 Sweep Table */}
                {inspectorTab === 'sweep' && (
                  <div className="p-4">
                    {activeSweepPoints.length === 0 ? (
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 py-3">
                        <p className="text-xs text-[#334155]">
                          No live Monte Carlo sweep run for {activeSpec.shortLabel} ({isGray ? 'Gray' : 'Binary'}) yet.
                          Click <strong>Run Live Eb/N0 Sweep</strong> to generate real error counts across −2 to 22 dB.
                        </p>
                        <button
                          type="button"
                          onClick={handleRunSweep}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Run Sweep Now
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-[#475569]">
                            {sweepMeta?.bitsPerPoint.toLocaleString()} bits/point ·{' '}
                            {activeSpec.shortLabel} ({isGray ? 'Gray' : 'Binary'})
                          </span>
                          <button
                            type="button"
                            onClick={handleExportSweepCsv}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] bg-white border border-[#1D4ED8] hover:bg-blue-50 transition-colors cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            Export CSV
                          </button>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b-2 border-[#0A0A0A] text-[#0A0A0A]">
                              <th className="py-2 pr-3 font-semibold">Eb/N0 (dB)</th>
                              <th className="py-2 px-2 text-right font-semibold">Bit Errors / N</th>
                              <th className="py-2 px-2 text-right font-semibold">Measured BER</th>
                              <th className="py-2 px-2 text-right font-semibold">Theo. BER</th>
                              <th className="py-2 px-2 text-right font-semibold">Measured SER</th>
                              <th className="py-2 pl-2 text-right font-semibold">Theo. SER</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                            {activeSweepPoints.map((pt) => (
                              <tr key={pt.ebN0Db}>
                                <td className="py-1.5 pr-3 font-semibold">{pt.ebN0Db.toFixed(1)}</td>
                                <td className="py-1.5 px-2 text-right">
                                  {pt.bitErrors.toLocaleString()} / {pt.bitsTransmitted.toLocaleString()}
                                </td>
                                <td className="py-1.5 px-2 text-right font-semibold text-[#DC2626]">
                                  {pt.bitErrors === 0
                                    ? `< ${(3 / pt.bitsTransmitted).toExponential(1)}`
                                    : pt.measuredBer.toExponential(3)}
                                </td>
                                <td className="py-1.5 px-2 text-right text-[#1D4ED8]">
                                  {pt.theoreticalBer < 1e-8
                                    ? '<1e-8'
                                    : pt.theoreticalBer.toExponential(3)}
                                </td>
                                <td className="py-1.5 px-2 text-right">
                                  {pt.symbolErrors === 0
                                    ? '0 obs.'
                                    : pt.measuredSer.toExponential(3)}
                                </td>
                                <td className="py-1.5 pl-2 text-right text-[#334155]">
                                  {pt.theoreticalSer < 1e-8
                                    ? '<1e-8'
                                    : pt.theoreticalSer.toExponential(3)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'comparisons' && (
          <FairComparisonView
            ebN0Db={ebN0Db}
            bitRateMbps={bitRateMbps}
            rollOffAlpha={rollOffAlpha}
            isGray={isGray}
            initialMode={comparisonMode}
            onModeChange={setComparisonMode}
            onSelectModulation={(mod) => {
              setModulation(mod);
              setActiveTab('simulator');
            }}
          />
        )}

        {activeTab === 'cost' && (
          <EnergyCostView
            bitRateMbps={bitRateMbps}
            rollOffAlpha={rollOffAlpha}
            isGray={isGray}
          />
        )}

        {activeTab === 'validation' && (
          <ValidationView
            result={result}
            onRerunChecks={handleNewSeed}
            onRunHighSample={() => {
              setBitCount(500000);
              handleNewSeed();
            }}
          />
        )}

        {activeTab === 'about' && (
          <AboutView
            onOpenSimulator={() => setActiveTab('simulator')}
            onOpenChallenge={() => setActiveTab('challenge')}
            onTryModulation={(mod) => {
              setModulation(mod);
              setActiveTab('simulator');
            }}
          />
        )}

        {activeTab === 'challenge' && (
          <ChallengeView onLoadScenario={handleLoadScenario} />
        )}
      </main>

      {/* Branded Footer for DCP Analysis */}
      <footer className="border-t-2 border-[#1D4ED8] bg-[#F6F8FA] mt-10">
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/logo_06b6cd05.jpg"
                alt="DCP Analysis antenna logo"
                className="h-10 w-10 rounded-md object-cover border border-slate-300 shrink-0"
              />
              <div className="leading-tight">
                <div className="text-sm font-bold text-[#0A0A0A]">
                  <span className="text-[#1D4ED8]">DCP</span> Analysis
                </div>
                <div className="text-xs text-[#475569]">
                  Digital Communication Performance Analysis
                </div>
                <div className="text-[11px] text-[#64748B] mt-0.5">
                  BPSK · QPSK · 8-PSK · 16-QAM · 64-QAM (Uncoded AWGN Baseband)
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-[#334155]">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="rounded-none hover:text-[#1D4ED8] transition-colors whitespace-nowrap cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-[11px] text-[#64748B]">
            <span>© {new Date().getFullYear()} DCP Analysis — Digital Communication Performance Analysis</span>
            <span>Real-time AWGN Monte Carlo &amp; Analytical Modulation Study</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
