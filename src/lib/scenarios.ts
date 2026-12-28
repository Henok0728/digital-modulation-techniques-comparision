import { ModulationId } from './modulation';

export interface LinkScenario {
  id: 'rural' | 'campus' | 'short-range';
  title: string;
  subtitle: string;
  recommended: ModulationId;
  alternative: ModulationId;
  ebN0Db: number;
  targetBer: number;
  bitRateMbps: number;
  rollOffAlpha: number;
  isGray: boolean;
  bitCount: number;
  environmentSummary: string;
  keyConstraints: string[];
  defensePoints: string[];
  assumptions: string[];
  whyNotOthers: { modulation: ModulationId; reason: string }[];
}

export const LINK_SCENARIOS: LinkScenario[] = [
  {
    id: 'rural',
    title: 'Low-SNR Rural Link',
    subtitle: 'Remote solar-powered telemetry & long-range rural backhaul',
    recommended: 'BPSK',
    alternative: 'QPSK',
    ebN0Db: 6.8,
    targetBer: 1e-3,
    bitRateMbps: 0.5,
    rollOffAlpha: 0.35,
    isGray: true,
    bitCount: 20000,
    environmentSummary:
      'Path loss dominates over spectrum scarcity. Battery or solar power forces the transmitter to run at maximum power-amplifier efficiency with minimal linear backoff.',
    keyConstraints: [
      'Limited Eb/N0 operating point (~6.8 dB uncoded)',
      'Strict power-amplifier energy budget (constant envelope preferred)',
      'Generous narrowband spectrum relative to 0.5 Mbps payload',
    ],
    defensePoints: [
      'At BER = 10⁻³, BPSK requires Eb/N0 = 6.79 dB — matching QPSK in energy efficiency while simplifying carrier phase recovery to a single binary decision boundary.',
      '0.0 dB symbol-instant PAPR allows a saturated nonlinear amplifier without spectral distortion or expensive backoff.',
      'High-order QAM (16-QAM / 64-QAM) is unusable here without massive power increases (+3.7 to +8.0 dB).',
    ],
    assumptions: [
      'Uncoded AWGN baseline (no FEC coding gain applied)',
      'Bit rate Rb = 0.5 Mbps, Raised-Cosine α = 0.35 → B = 0.675 MHz',
      'Target BER = 10⁻³ (pre-FEC telemetry threshold)',
      'Solar / battery node prioritizes PA efficiency over RF spectrum cost',
    ],
    whyNotOthers: [
      {
        modulation: '8-PSK',
        reason: 'Needs 10.01 dB Eb/N0 for BER = 10⁻³ (+3.22 dB power penalty that drains battery/link margin).',
      },
      {
        modulation: '16-QAM',
        reason: 'Needs 10.52 dB Eb/N0 (+3.73 dB penalty) plus 2.55 dB PAPR requiring an inefficient linear PA.',
      },
      {
        modulation: '64-QAM',
        reason: 'Needs 14.77 dB Eb/N0 (+7.98 dB penalty vs BPSK) and 3.68 dB PAPR — completely unviable at rural range.',
      },
    ],
  },
  {
    id: 'campus',
    title: 'Congested Campus Wi-Fi Link',
    subtitle: 'Dense lecture-hall access point inside a fixed 20 MHz channel (16-QAM vs 64-QAM)',
    recommended: '16-QAM',
    alternative: '64-QAM',
    ebN0Db: 13.5,
    targetBer: 1e-4,
    bitRateMbps: 60,
    rollOffAlpha: 0.33,
    isGray: true,
    bitCount: 40000,
    environmentSummary:
      'Hundreds of student devices contend for scarce 20 MHz channels at moderate indoor SNR (~13.5 dB Eb/N0). Spectral efficiency matters, yet 64-QAM lacks sufficient noise margin for reliable reception.',
    keyConstraints: [
      'Fixed 20 MHz RF channel allocation (shared airtime)',
      'Moderate indoor SNR (~13.5 dB Eb/N0 at typical seat distance)',
      'Target BER = 10⁻⁴ before lightweight packet FEC',
    ],
    defensePoints: [
      '16-QAM (Gray) achieves η = 3.01 bit/s/Hz (with α = 0.33), fitting 60 Mbps inside 19.95 MHz — 4× the capacity of BPSK.',
      'At Eb/N0 = 13.5 dB, 16-QAM exceeds the 10⁻⁴ BER threshold (needs 12.20 dB → +1.30 dB safety margin).',
      '64-QAM requires 16.52 dB for BER = 10⁻⁴ — failing by more than 3 dB at typical lecture-hall distances.',
    ],
    assumptions: [
      'Single-user uncoded AWGN equivalent inside 20 MHz channel',
      'Bit rate Rb = 60 Mbps, α = 0.33 → B = 19.95 MHz',
      'Mains-powered AP; spectrum congestion dominates over PA battery draw',
      'Gray mapping mandatory to minimize bit errors per adjacent symbol error',
    ],
    whyNotOthers: [
      {
        modulation: 'BPSK',
        reason: 'Requires 79.8 MHz for 60 Mbps — nearly 4× wider than the allocated 20 MHz Wi-Fi channel.',
      },
      {
        modulation: 'QPSK',
        reason: 'Requires 39.9 MHz for 60 Mbps — still overflows a single 20 MHz channel by 2×.',
      },
      {
        modulation: '64-QAM',
        reason: 'Fits 60 Mbps into 13.3 MHz, but BER stays above 10⁻³ at 13.5 dB (needs 16.52 dB for BER = 10⁻⁴).',
      },
    ],
  },
  {
    id: 'short-range',
    title: 'High-Throughput Short-Range Link',
    subtitle: '10–50 m line-of-sight indoor bridge or desk-to-AP link (64-QAM shines)',
    recommended: '64-QAM',
    alternative: '16-QAM',
    ebN0Db: 19.5,
    targetBer: 1e-6,
    bitRateMbps: 100,
    rollOffAlpha: 0.2,
    isGray: true,
    bitCount: 100000,
    environmentSummary:
      'Short path loss yields abundant SNR margin (≥ 19.5 dB). The engineering priority shifts to maximizing throughput per MHz using dense high-order 64-QAM while maintaining ultra-low BER (10⁻⁶).',
    keyConstraints: [
      'High available Eb/N0 (≥ 19.5 dB LOS indoor link)',
      'Strict reliability floor (target BER = 10⁻⁶)',
      'High data rate Rb = 100 Mbps inside tight 20 MHz passband',
    ],
    defensePoints: [
      '64-QAM (Gray) achieves η = 5.00 bit/s/Hz (with α = 0.20), compressing 100 Mbps into exactly 20.0 MHz — cutting bandwidth by 33% compared to 16-QAM (30.0 MHz).',
      'Requires 18.78 dB Eb/N0 for BER = 10⁻⁶, so 19.5 dB provides a +0.72 dB reliability margin.',
      '16-QAM uses 4.38 dB less power (needs 14.40 dB) and lowers PAPR from 3.68 dB to 2.55 dB — making it the best fallback if range increases or PA distortion rises.',
    ],
    assumptions: [
      'Line-of-sight indoor AWGN link, Eb/N0 = 19.5 dB',
      'Bit rate Rb = 100 Mbps, tight pulse shaping α = 0.20 → B = 20.0 MHz for 64-QAM',
      'Target BER = 10⁻⁶ (verifying zero errors requires > 3×10⁶ bits for 95% confidence)',
      'Short-range hardware supports linear PA backoff (6.2 dB illustrative) and higher ENOB ADCs',
    ],
    whyNotOthers: [
      {
        modulation: 'BPSK',
        reason: 'Consumes 120 MHz for 100 Mbps — 6× wider than 64-QAM despite massive unused SNR headroom.',
      },
      {
        modulation: 'QPSK',
        reason: 'Consumes 60 MHz for 100 Mbps — 3× wider than 64-QAM.',
      },
      {
        modulation: '16-QAM',
        reason: 'Consumes 30 MHz (50% wider than 64-QAM); great power margin fallback, but wastes spectrum at high SNR.',
      },
    ],
  },
];
