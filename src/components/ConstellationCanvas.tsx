import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ConstellationPoint, ModulationId, MODULATIONS, getPoints } from '../lib/modulation';
import { PlottedSample } from '../lib/simulator';

interface ConstellationCanvasProps {
  modulation: ModulationId;
  isGray: boolean;
  samples: PlottedSample[];
  showDecisionBoundaries: boolean;
  showNoisySamples: boolean;
  showErrorVectors: boolean;
  showBitLabels: boolean;
  showDetectedRings: boolean;
  perSymbolDetectedCounts: number[];
  size?: number;
}

interface HoveredInfo {
  type: 'sample' | 'ideal';
  x: number;
  y: number;
  txBits: string;
  rxBits?: string;
  i: number;
  q: number;
  isError?: boolean;
  bitErrors?: number;
  distance?: number;
  detectedCount?: number;
}

export const ConstellationCanvas: React.FC<ConstellationCanvasProps> = ({
  modulation,
  isGray,
  samples,
  showDecisionBoundaries,
  showNoisySamples,
  showErrorVectors,
  showBitLabels,
  showDetectedRings,
  perSymbolDetectedCounts,
  size = 440,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hovered, setHovered] = useState<HoveredInfo | null>(null);

  const idealPoints: ConstellationPoint[] = useMemo(
    () => getPoints(modulation, isGray),
    [modulation, isGray]
  );

  // Axis range in normalized amplitude units (Es = 1)
  const axisRange = useMemo(() => {
    const maxIdeal = idealPoints.reduce(
      (acc, p) => Math.max(acc, Math.abs(p.i), Math.abs(p.q)),
      1
    );
    return Math.max(1.55, maxIdeal + 0.55);
  }, [idealPoints]);

  const pad = 42;
  const plotSpan = size - pad * 2;

  const toPxX = (val: number) => pad + ((val + axisRange) / (2 * axisRange)) * plotSpan;
  const toPxY = (val: number) => pad + ((axisRange - val) / (2 * axisRange)) * plotSpan;

  const fromPxX = (px: number) => ((px - pad) / plotSpan) * (2 * axisRange) - axisRange;
  const fromPxY = (py: number) => axisRange - ((py - pad) / plotSpan) * (2 * axisRange);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    // Pure white plot surface
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);

    // Optional Voronoi decision regions & boundaries
    if (showDecisionBoundaries) {
      if (modulation === '16-QAM' || modulation === '64-QAM') {
        const L = modulation === '16-QAM' ? 4 : 8;
        const norm = modulation === '16-QAM' ? Math.sqrt(10) : Math.sqrt(42);
        const step = 2 / norm;
        const edges: number[] = [-axisRange];
        for (let idx = 1; idx < L; idx++) {
          edges.push((-L + 2 * idx) / norm);
        }
        edges.push(axisRange);

        // Subtle alternating checkerboard fill
        ctx.fillStyle = 'rgba(239, 246, 255, 0.55)';
        for (let r = 0; r < L; r++) {
          for (let c = 0; c < L; c++) {
            if ((r + c) % 2 !== 0) continue;
            const x0 = toPxX(edges[c]);
            const x1 = toPxX(edges[c + 1]);
            const y0 = toPxY(edges[r + 1]);
            const y1 = toPxY(edges[r]);
            ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
          }
        }

        // Crisp exact boundary lines
        ctx.save();
        ctx.strokeStyle = 'rgba(29, 78, 216, 0.42)';
        ctx.lineWidth = modulation === '64-QAM' ? 0.85 : 1.05;
        for (let idx = 1; idx < L; idx++) {
          const v = edges[idx];
          const px = toPxX(v);
          const py = toPxY(v);
          ctx.beginPath();
          ctx.moveTo(px, pad);
          ctx.lineTo(px, size - pad);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(pad, py);
          ctx.lineTo(size - pad, py);
          ctx.stroke();
        }
        ctx.restore();
        void step;
      } else {
        const gridRes = 180;
        const offscreen = document.createElement('canvas');
        offscreen.width = gridRes;
        offscreen.height = gridRes;
        const octx = offscreen.getContext('2d');
        if (octx) {
          const img = octx.createImageData(gridRes, gridRes);
          const owner = new Int16Array(gridRes * gridRes);

          for (let py = 0; py < gridRes; py++) {
            const q = axisRange - (py / (gridRes - 1)) * (2 * axisRange);
            for (let px = 0; px < gridRes; px++) {
              const i = (px / (gridRes - 1)) * (2 * axisRange) - axisRange;
              let bestIdx = 0;
              if (modulation === 'BPSK') {
                bestIdx = i >= 0 ? 1 : 0;
              } else {
                let bestD = Infinity;
                for (let m = 0; m < idealPoints.length; m++) {
                  const di = i - idealPoints[m].i;
                  const dq = q - idealPoints[m].q;
                  const d = di * di + dq * dq;
                  if (d < bestD) {
                    bestD = d;
                    bestIdx = m;
                  }
                }
              }
              owner[py * gridRes + px] = bestIdx;
            }
          }

          for (let py = 0; py < gridRes; py++) {
            for (let px = 0; px < gridRes; px++) {
              const idx = py * gridRes + px;
              const o = owner[idx];
              const isEdge =
                (px > 0 && owner[idx - 1] !== o) ||
                (py > 0 && owner[idx - gridRes] !== o);
              const pOffset = idx * 4;
              if (isEdge) {
                // Crisp faint blue boundary line
                img.data[pOffset] = 29;
                img.data[pOffset + 1] = 78;
                img.data[pOffset + 2] = 216;
                img.data[pOffset + 3] = 115;
              } else if (o % 2 === 0) {
                // Subtle alternating tint for visual legibility
                img.data[pOffset] = 239;
                img.data[pOffset + 1] = 246;
                img.data[pOffset + 2] = 255;
                img.data[pOffset + 3] = 135;
              } else {
                img.data[pOffset] = 255;
                img.data[pOffset + 1] = 255;
                img.data[pOffset + 2] = 255;
                img.data[pOffset + 3] = 0;
              }
            }
          }
          octx.putImageData(img, 0, 0);
          ctx.drawImage(offscreen, pad, pad, plotSpan, plotSpan);
        }
      }
    }

    // Subtle unit circle reference for PSK
    if (modulation === 'BPSK' || modulation === 'QPSK' || modulation === '8-PSK') {
      ctx.save();
      ctx.strokeStyle = 'rgba(29, 78, 216, 0.22)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      const rPx = (1 / (2 * axisRange)) * plotSpan;
      ctx.beginPath();
      ctx.arc(toPxX(0), toPxY(0), rPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Grid lines
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    const ticks = [-1.5, -1, -0.5, 0, 0.5, 1, 1.5].filter((v) => Math.abs(v) <= axisRange + 0.01);
    for (const t of ticks) {
      const x = toPxX(t);
      const y = toPxY(t);
      ctx.beginPath();
      ctx.moveTo(x, pad);
      ctx.lineTo(x, size - pad);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(size - pad, y);
      ctx.stroke();
    }

    // Primary I & Q axes
    ctx.strokeStyle = '#0A0A0A';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(pad, toPxY(0));
    ctx.lineTo(size - pad, toPxY(0));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(toPxX(0), pad);
    ctx.lineTo(toPxX(0), size - pad);
    ctx.stroke();

    // Outer frame
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.strokeRect(pad, pad, plotSpan, plotSpan);

    // Axis ticks and labels
    ctx.fillStyle = '#0A0A0A';
    ctx.font = '500 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const t of [-1, -0.5, 0, 0.5, 1]) {
      if (Math.abs(t) > axisRange) continue;
      ctx.fillText(t.toFixed(1), toPxX(t), size - pad + 7);
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const t of [-1, -0.5, 0, 0.5, 1]) {
      if (Math.abs(t) > axisRange || t === 0) continue;
      ctx.fillText(t.toFixed(1), pad - 7, toPxY(t));
    }
    ctx.font = '600 11px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('In-Phase (I)', size / 2, size - 15);

    ctx.save();
    ctx.translate(13, size / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('Quadrature (Q)', 0, 0);
    ctx.restore();

    // Clip plotted samples inside plot box
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad, pad, plotSpan, plotSpan);
    ctx.clip();

    // Draw noisy received samples (correct first, then errors on top)
    if (showNoisySamples) {
      for (let idx = 0; idx < samples.length; idx++) {
        const s = samples[idx];
        if (s.isSymbolError) continue;
        const x = toPxX(s.rxI);
        const y = toPxY(s.rxQ);
        ctx.fillStyle = 'rgba(10, 10, 10, 0.32)';
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let idx = 0; idx < samples.length; idx++) {
        const s = samples[idx];
        if (!s.isSymbolError) continue;
        const x = toPxX(s.rxI);
        const y = toPxY(s.rxQ);

        if (showErrorVectors) {
          ctx.strokeStyle = 'rgba(220, 38, 38, 0.32)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(toPxX(s.txI), toPxY(s.txQ));
          ctx.lineTo(x, y);
          ctx.stroke();
        }

        // Crisp red X for symbol errors
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 1.6;
        const r = 3.2;
        ctx.beginPath();
        ctx.moveTo(x - r, y - r);
        ctx.lineTo(x + r, y + r);
        ctx.moveTo(x + r, y - r);
        ctx.lineTo(x - r, y + r);
        ctx.stroke();
      }
    }

    // Optional rings proportional to detected count per symbol
    if (showDetectedRings && perSymbolDetectedCounts.length > 0) {
      const maxCount = Math.max(...perSymbolDetectedCounts, 1);
      idealPoints.forEach((pt, m) => {
        const ratio = perSymbolDetectedCounts[m] / maxCount;
        const radius = 9 + ratio * 10;
        ctx.strokeStyle = 'rgba(29, 78, 216, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(toPxX(pt.i), toPxY(pt.q), radius, 0, Math.PI * 2);
        ctx.stroke();
      });
    }

    ctx.restore();

    // Clean ideal constellation points (always sharp on top)
    const isDense = modulation === '64-QAM';
    const haloR = isDense ? 4.4 : 6.2;
    const dotR = isDense ? 3.2 : 4.6;
    idealPoints.forEach((pt) => {
      const x = toPxX(pt.i);
      const y = toPxY(pt.q);

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(x, y, haloR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1D4ED8';
      ctx.beginPath();
      ctx.arc(x, y, dotR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = isDense ? 1.0 : 1.4;
      ctx.beginPath();
      ctx.arc(x, y, dotR, 0, Math.PI * 2);
      ctx.stroke();

      if (showBitLabels) {
        const offsetY = isDense ? -10 : pt.q >= 0 ? -15 : 16;
        ctx.font = isDense
          ? '600 7.5px "IBM Plex Mono", monospace'
          : '600 10px "IBM Plex Mono", monospace';
        const padW = isDense ? 3 : 6;
        const boxH = isDense ? 10 : 13;
        const w = ctx.measureText(pt.bits).width + padW;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.fillRect(x - w / 2, y + offsetY - boxH / 2, w, boxH);
        ctx.fillStyle = '#0A0A0A';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pt.bits, x, y + offsetY);
      }
    });
  }, [
    modulation,
    idealPoints,
    samples,
    showDecisionBoundaries,
    showNoisySamples,
    showErrorVectors,
    showBitLabels,
    showDetectedRings,
    perSymbolDetectedCounts,
    axisRange,
    size,
    plotSpan,
  ]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = size / rect.width;
    const scaleY = size / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;

    // Check ideal points first
    for (let m = 0; m < idealPoints.length; m++) {
      const pt = idealPoints[m];
      const dx = mx - toPxX(pt.i);
      const dy = my - toPxY(pt.q);
      if (dx * dx + dy * dy <= 100) {
        setHovered({
          type: 'ideal',
          x: mx,
          y: my,
          txBits: pt.bits,
          i: pt.i,
          q: pt.q,
          detectedCount: perSymbolDetectedCounts[m] ?? 0,
        });
        return;
      }
    }

    // Check nearest noisy sample
    if (showNoisySamples) {
      let bestDistSq = 64;
      let bestSample: PlottedSample | null = null;
      for (let idx = 0; idx < samples.length; idx++) {
        const s = samples[idx];
        const dx = mx - toPxX(s.rxI);
        const dy = my - toPxY(s.rxQ);
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestSample = s;
        }
      }
      if (bestSample) {
        setHovered({
          type: 'sample',
          x: mx,
          y: my,
          txBits: idealPoints[bestSample.txIdx]?.bits ?? '',
          rxBits: idealPoints[bestSample.rxIdx]?.bits ?? '',
          i: bestSample.rxI,
          q: bestSample.rxQ,
          isError: bestSample.isSymbolError,
          bitErrors: bestSample.bitErrors,
          distance: Math.hypot(
            bestSample.rxI - bestSample.txI,
            bestSample.rxQ - bestSample.txQ
          ),
        });
        return;
      }
    }

    // Empty area probe
    if (mx >= pad && mx <= size - pad && my >= pad && my <= size - pad) {
      setHovered({
        type: 'sample',
        x: mx,
        y: my,
        txBits: '',
        i: fromPxX(mx),
        q: fromPxY(my),
      });
      return;
    }

    setHovered(null);
  };

  const spec = MODULATIONS[modulation];

  return (
    <div className="relative flex flex-col items-center w-full">
      <div className="relative w-full max-w-[460px] aspect-square">
        <canvas
          ref={canvasRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHovered(null)}
          className="w-full h-full cursor-crosshair block"
          aria-label={`${spec.name} constellation diagram with received AWGN samples`}
        />

        {hovered && (
          <div
            className="pointer-events-none absolute z-10 border border-slate-300 bg-white/95 px-2.5 py-2 text-[11px] font-mono tabular-nums text-[#0A0A0A] shadow-sm"
            style={{
              left: hovered.x > size * 0.56 ? undefined : `${(hovered.x / size) * 100 + 3}%`,
              right: hovered.x > size * 0.56 ? `${((size - hovered.x) / size) * 100 + 3}%` : undefined,
              top: hovered.y > size * 0.68 ? undefined : `${(hovered.y / size) * 100 + 3}%`,
              bottom: hovered.y > size * 0.68 ? `${((size - hovered.y) / size) * 100 + 3}%` : undefined,
            }}
          >
            {hovered.type === 'ideal' ? (
              <>
                <div className="font-semibold text-[#1D4ED8]">
                  Ideal symbol · {hovered.txBits}
                </div>
                <div>I = {hovered.i.toFixed(3)}, Q = {hovered.q.toFixed(3)}</div>
                <div>Detected: {hovered.detectedCount?.toLocaleString()} syms</div>
              </>
            ) : hovered.txBits ? (
              <>
                <div className={hovered.isError ? 'font-semibold text-[#DC2626]' : 'font-semibold text-[#0A0A0A]'}>
                  {hovered.isError ? `Error (${hovered.bitErrors} bit)` : 'Correct detection'}
                </div>
                <div>Tx: {hovered.txBits} → Rx: {hovered.rxBits}</div>
                <div>I = {hovered.i.toFixed(3)}, Q = {hovered.q.toFixed(3)}</div>
                <div>|n| = {hovered.distance?.toFixed(3)}</div>
              </>
            ) : (
              <div>Cursor: I = {hovered.i.toFixed(2)}, Q = {hovered.q.toFixed(2)}</div>
            )}
          </div>
        )}
      </div>

      {/* Inline legend */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[#334155]">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#1D4ED8]" />
          Ideal symbol
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full bg-[#0A0A0A]/50" />
          Correct Rx
        </span>
        <span className="flex items-center gap-1.5">
          <span className="font-mono font-bold text-[#DC2626]">×</span>
          Symbol error
        </span>
        <span className="text-[#475569] font-mono tabular-nums">
          Showing {samples.length.toLocaleString()} pts
        </span>
      </div>
    </div>
  );
};
