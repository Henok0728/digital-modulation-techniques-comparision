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
      '0.0 dB symbol-instant PAPR allows a saturated Class-C/E nonlinear amplifier without spectral distortion or expensive backoff.',
      'If bandwidth later tightens by half, QPSK delivers 2× spectral efficiency at identical theoretical BER per Eb/N0 (with slightly harder phase synchronization).',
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
        reason: 'Needs ~10.0 dB Eb/N0 for BER = 10⁻³ (+3.2 dB power penalty that drains battery/link margin).',
      },
      {
        modulation: '16-QAM',
        reason: 'Needs ~10.5 dB Eb/N0 (+3.7 dB penalty) plus 2.55 dB PAPR requiring an inefficient linear PA.',
      },
      {
        modulation: '16-APSK',
        reason: 'Needs 10.85 dB Eb/N0 (+4.06 dB penalty vs BPSK); insufficient link budget at rural range.',
      },
    ],
  },
  {
    id: 'campus',
    title: 'Congested Campus Wi-Fi Link',
    subtitle: 'Dense lecture-hall access point inside a fixed 20 MHz channel',
    recommended: '16-QAM',
    alternative: '8-PSK',
    ebN0Db: 13.5,
    targetBer: 1e-4,
    bitRateMbps: 60,
    rollOffAlpha: 0.33,
    isGray: true,
    bitCount: 40000,
    environmentSummary:
      'Hundreds of student devices contend for scarce 20 MHz channels. Spectral efficiency directly determines airtime congestion and aggregate throughput.',
    keyConstraints: [
      'Fixed 20 MHz RF channel allocation (shared airtime)',
      'Moderate indoor SNR (~13.5 dB Eb/N0 at typical seat distance)',
      'Target BER = 10⁻⁴ before lightweight packet FEC',
    ],
    defensePoints: [
      '16-QAM (Gray) achieves η = 3.01 bit/s/Hz (with α = 0.33), compressing 60 Mbps into a single 19.95 MHz channel — 4× the capacity of BPSK in the same airtime.',
      'At Eb/N0 = 13.5 dB, Gray 16-QAM sits comfortably below the 10⁻⁴ BER threshold (~1.9×10⁻⁵ theoretical BER) with ~1.3 dB operating margin.',
      'Modern Wi-Fi chipsets absorb the linear PA and ADC/DSP cost easily over mains power while automatically falling back to QPSK for weak edge clients.',
    ],
    assumptions: [
      'Single-user uncoded AWGN equivalent inside 20 MHz channel',
      'Bit rate Rb = 60 Mbps, α = 0.33 → B = 19.95 MHz',
      'Mains-powered AP; spectrum congestion dominates over PA battery draw',
      'Gray mapping mandatory to avoid 1.5–2× bit-error multiplication',
    ],
    whyNotOthers: [
      {
        modulation: 'BPSK',
        reason: 'Requires 79.8 MHz for 60 Mbps — nearly 4× larger than the allocated 20 MHz channel.',
      },
      {
        modulation: 'QPSK',
        reason: 'Requires 39.9 MHz for 60 Mbps — still overflows a single 20 MHz Wi-Fi channel by 2×.',
      },
      {
        modulation: '16-APSK',
        reason: 'Fits 20 MHz but pays ~0.39 dB Eb/N0 penalty vs square 16-QAM at BER = 10⁻⁴ without needing satellite-grade PA saturation.',
      },
    ],
  },
  {
    id: 'short-range',
    title: 'High-Throughput Short-Range Link',
    subtitle: '10–50 m line-of-sight indoor backhaul or lab RF bridge',
    recommended: '16-QAM',
    alternative: '16-APSK',
    ebN0Db: 16.5,
    targetBer: 1e-6,
    bitRateMbps: 100,
    rollOffAlpha: 0.2,
    isGray: true,
    bitCount: 100000,
    environmentSummary:
      'Short path loss yields abundant SNR margin. The engineering priority is maximizing Gbps/Mbps throughput per MHz while sustaining ultra-low BER (10⁻⁶).',
    keyConstraints: [
      'High available Eb/N0 (≥ 16.5 dB LOS indoor link)',
      'Strict reliability floor (target BER = 10⁻⁶)',
      'High data rate Rb = 100 Mbps inside ~30 MHz passband',
    ],
    defensePoints: [
      'With Eb/N0 = 16.5 dB, Gray 16-QAM achieves BER ≈ 1.4×10⁻⁷ — nearly an order of magnitude below the 10⁻⁶ target — while occupying only 30.0 MHz for 100 Mbps (η = 3.33 bit/s/Hz).',
      'If the short-range transceiver uses a compact, power-constrained PA near compression, the group-specific 16-APSK (4+12) option cuts crest factor from 2.55 dB to 1.04 dB while keeping identical 30.0 MHz bandwidth.',
      'At even higher SNR (>20 dB), adaptive links step beyond this simulator’s constellation set to 64-QAM or 256-QAM.',
    ],
    assumptions: [
      'Line-of-sight indoor AWGN link, Eb/N0 = 16.5 dB',
      'Bit rate Rb = 100 Mbps, tight pulse shaping α = 0.20 → B = 30.0 MHz',
      'Target BER = 10⁻⁶ (note: verifying zero errors requires > 3×10⁶ bits for 95% confidence)',
      'Short-range hardware prioritizes throughput per MHz and signal fidelity',
    ],
    whyNotOthers: [
      {
        modulation: 'BPSK',
        reason: 'Consumes 120 MHz for 100 Mbps — wastes 90 MHz of scarce spectrum despite huge unused SNR margin.',
      },
      {
        modulation: 'QPSK',
        reason: 'Consumes 60 MHz for 100 Mbps — double the occupied bandwidth of 16-QAM with unnecessary SNR headroom.',
      },
      {
        modulation: '8-PSK',
        reason: 'Needs 40 MHz (33% wider than 16-QAM) while offering marginal energy benefit inside a short-range link.',
      },
    ],
  },
];
