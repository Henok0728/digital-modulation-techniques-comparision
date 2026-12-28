import React, { useMemo, useState } from 'react';
import { MODULATION_ORDER, MODULATIONS, ModulationId } from '../lib/modulation';
import { theoreticalMetrics } from '../lib/math';
import { SweepPoint } from '../lib/simulator';

interface BerCurveChartProps {
  activeModulation: ModulationId;
  activeEbN0Db: number;
  measuredBer: number;
  measuredSer: number;
  bitErrors: number;
  symbolErrors: number;
  isGray: boolean;
  mode: 'BER' | 'SER';
  showAllModulations: boolean;
  sweepPoints?: SweepPoint[];
  targetLine?: number;
  minDb?: number;
  maxDb?: number;
  height?: number;
  zeroErrorUpperBound?: number;
}

const LOG_MIN = -6; // 1e-6
const LOG_MAX = 0;  // 1e0 = 1

export const BerCurveChart: React.FC<BerCurveChartProps> = ({
  activeModulation,
  activeEbN0Db,
  measuredBer,
  measuredSer,
  bitErrors,
  symbolErrors,
  isGray,
  mode,
  showAllModulations,
  sweepPoints = [],
  targetLine,
  minDb = -2,
  maxDb = 18,
  height = 360,
  zeroErrorUpperBound,
}) => {
  const [hoverDb, setHoverDb] = useState<number | null>(null);

  const width = 660;
  const padL = 62;
  const padR = 24;
  const padT = 20;
  const padB = 46;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const xScale = (db: number) => padL + ((db - minDb) / (maxDb - minDb)) * plotW;
  const yScale = (val: number) => {
    const clamped = Math.min(1, Math.max(Math.pow(10, LOG_MIN), val));
    const lg = Math.log10(clamped);
    return padT + ((LOG_MAX - lg) / (LOG_MAX - LOG_MIN)) * plotH;
  };

  const modsToDraw = showAllModulations ? MODULATION_ORDER : [activeModulation];

  const curves = useMemo(() => {
    const steps = 100;
    return modsToDraw.map((mod) => {
      const pts: string[] = [];
      for (let i = 0; i <= steps; i++) {
        const db = minDb + (i / steps) * (maxDb - minDb);
        const m = theoreticalMetrics(mod, db, isGray);
        const val = mode === 'BER' ? m.ber : m.ser;
        if (val < Math.pow(10, LOG_MIN) * 0.4) continue;
        const x = xScale(db);
        const y = yScale(val);
        pts.push(`${pts.length === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
      }
      return {
        id: mod,
        d: pts.join(' '),
        color: MODULATIONS[mod].color,
        isActive: mod === activeModulation,
      };
    });
  }, [modsToDraw, isGray, mode, minDb, maxDb, activeModulation]);

  const xTicks = useMemo(() => {
    const step = maxDb - minDb <= 16 ? 2 : 4;
    const out: number[] = [];
    for (let v = Math.ceil(minDb / step) * step; v <= maxDb; v += step) {
      out.push(v);
    }
    return out;
  }, [minDb, maxDb]);

  const yTicks = [1, 1e-1, 1e-2, 1e-3, 1e-4, 1e-5, 1e-6];

  const activeVal = mode === 'BER' ? measuredBer : measuredSer;
  const activeErrCount = mode === 'BER' ? bitErrors : symbolErrors;
  const activeTheoVal = (() => {
    const m = theoreticalMetrics(activeModulation, activeEbN0Db, isGray);
    return mode === 'BER' ? m.ber : m.ser;
  })();

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xSvg = ((e.clientX - rect.left) / rect.width) * width;
    if (xSvg < padL || xSvg > width - padR) {
      setHoverDb(null);
      return;
    }
    const db = minDb + ((xSvg - padL) / plotW) * (maxDb - minDb);
    setHoverDb(Math.round(db * 4) / 4);
  };

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block select-none"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverDb(null)}
        role="img"
        aria-label={`Theoretical and measured ${mode} versus Eb/N0 curve`}
      >
        {/* Plot frame */}
        <rect
          x={padL}
          y={padT}
          width={plotW}
          height={plotH}
          fill="#FFFFFF"
          stroke="#CBD5E1"
          strokeWidth={1}
        />

        {/* Horizontal log grid lines */}
        {yTicks.map((t) => {
          const y = yScale(t);
          const exp = Math.round(Math.log10(t));
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke={exp === 0 ? '#94A3B8' : '#E2E8F0'}
                strokeWidth={1}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-[#0A0A0A] font-mono text-[10px]"
              >
                {exp === 0 ? '1' : `10^${exp}`}
              </text>
            </g>
          );
        })}

        {/* Vertical grid lines */}
        {xTicks.map((db) => {
          const x = xScale(db);
          return (
            <g key={db}>
              <line
                x1={x}
                y1={padT}
                x2={x}
                y2={height - padB}
                stroke="#E2E8F0"
                strokeWidth={1}
              />
              <text
                x={x}
                y={height - padB + 16}
                textAnchor="middle"
                className="fill-[#0A0A0A] font-mono text-[10px]"
              >
                {db}
              </text>
            </g>
          );
        })}

        {/* Optional target BER line */}
        {targetLine && targetLine >= 1e-6 && targetLine <= 1 && (
          <g>
            <line
              x1={padL}
              y1={yScale(targetLine)}
              x2={width - padR}
              y2={yScale(targetLine)}
              stroke="#DC2626"
              strokeWidth={1.2}
              strokeDasharray="5 4"
            />
            <text
              x={width - padR - 4}
              y={yScale(targetLine) - 5}
              textAnchor="end"
              className="fill-[#DC2626] font-mono text-[9.5px] font-medium"
            >
              Target {mode} = {targetLine.toExponential(0)}
            </text>
          </g>
        )}

        {/* Active Eb/N0 vertical guide */}
        {activeEbN0Db >= minDb && activeEbN0Db <= maxDb && (
          <line
            x1={xScale(activeEbN0Db)}
            y1={padT}
            x2={xScale(activeEbN0Db)}
            y2={height - padB}
            stroke="#1D4ED8"
            strokeOpacity={0.28}
            strokeWidth={1.2}
            strokeDasharray="3 3"
          />
        )}

        {/* Theoretical curves */}
        {curves.map((c) => (
          <path
            key={c.id}
            d={c.d}
            fill="none"
            stroke={c.color}
            strokeWidth={c.isActive ? 2.5 : 1.5}
            strokeOpacity={c.isActive || !showAllModulations ? 1 : 0.7}
            strokeDasharray={
              c.id === '16-APSK'
                ? '6 3'
                : c.id === 'QPSK' && showAllModulations && isGray
                ? '4 3'
                : undefined
            }
          />
        ))}

        {/* Live Monte Carlo sweep markers */}
        {sweepPoints
          .filter((pt) => pt.ebN0Db >= minDb && pt.ebN0Db <= maxDb)
          .map((pt) => {
            const val = mode === 'BER' ? pt.measuredBer : pt.measuredSer;
            if (val <= 0) return null;
            const cx = xScale(pt.ebN0Db);
            const cy = yScale(val);
            return (
              <polygon
                key={pt.ebN0Db}
                points={`${cx},${cy - 4.5} ${cx + 4.5},${cy} ${cx},${cy + 4.5} ${cx - 4.5},${cy}`}
                fill="#FFFFFF"
                stroke="#DC2626"
                strokeWidth={1.8}
              />
            );
          })}

        {/* Active measured operating point */}
        {activeEbN0Db >= minDb && activeEbN0Db <= maxDb && (
          <g>
            {/* Theoretical point at current Eb/N0 */}
            {activeTheoVal >= 1e-6 && (
              <circle
                cx={xScale(activeEbN0Db)}
                cy={yScale(activeTheoVal)}
                r={4.2}
                fill="#1D4ED8"
                stroke="#FFFFFF"
                strokeWidth={1.4}
              />
            )}

            {/* Measured point (or zero-error upper bound arrow) */}
            {activeErrCount > 0 ? (
              <circle
                cx={xScale(activeEbN0Db)}
                cy={yScale(activeVal)}
                r={5.5}
                fill="#DC2626"
                stroke="#FFFFFF"
                strokeWidth={1.6}
              />
            ) : zeroErrorUpperBound && zeroErrorUpperBound >= 1e-6 ? (
              <g>
                <line
                  x1={xScale(activeEbN0Db)}
                  y1={yScale(zeroErrorUpperBound)}
                  x2={xScale(activeEbN0Db)}
                  y2={Math.min(height - padB - 4, yScale(zeroErrorUpperBound) + 22)}
                  stroke="#DC2626"
                  strokeWidth={1.8}
                />
                <polygon
                  points={`${xScale(activeEbN0Db)},${Math.min(
                    height - padB,
                    yScale(zeroErrorUpperBound) + 26
                  )} ${xScale(activeEbN0Db) - 4},${Math.min(
                    height - padB - 7,
                    yScale(zeroErrorUpperBound) + 19
                  )} ${xScale(activeEbN0Db) + 4},${Math.min(
                    height - padB - 7,
                    yScale(zeroErrorUpperBound) + 19
                  )}`}
                  fill="#DC2626"
                />
                <line
                  x1={xScale(activeEbN0Db) - 6}
                  y1={yScale(zeroErrorUpperBound)}
                  x2={xScale(activeEbN0Db) + 6}
                  y2={yScale(zeroErrorUpperBound)}
                  stroke="#DC2626"
                  strokeWidth={2}
                />
              </g>
            ) : null}
          </g>
        )}

        {/* Interactive hover crosshair */}
        {hoverDb !== null && (
          <g>
            <line
              x1={xScale(hoverDb)}
              y1={padT}
              x2={xScale(hoverDb)}
              y2={height - padB}
              stroke="#0A0A0A"
              strokeWidth={1}
              strokeOpacity={0.35}
            />
            {(() => {
              const boxW = showAllModulations ? 168 : 158;
              const boxH = showAllModulations ? 108 : 54;
              const bx =
                xScale(hoverDb) > width - padR - boxW - 14
                  ? xScale(hoverDb) - boxW - 10
                  : xScale(hoverDb) + 10;
              const by = padT + 10;
              return (
                <g>
                  <rect
                    x={bx}
                    y={by}
                    width={boxW}
                    height={boxH}
                    fill="#FFFFFF"
                    stroke="#CBD5E1"
                    strokeWidth={1}
                  />
                  <text
                    x={bx + 8}
                    y={by + 16}
                    className="fill-[#0A0A0A] font-mono text-[10px] font-semibold"
                  >
                    Eb/N0 = {hoverDb.toFixed(2)} dB ({isGray ? 'Gray' : 'Binary'})
                  </text>
                  {modsToDraw.map((m, idx) => {
                    const tm = theoreticalMetrics(m, hoverDb, isGray);
                    const val = mode === 'BER' ? tm.ber : tm.ser;
                    return (
                      <text
                        key={m}
                        x={bx + 8}
                        y={by + 32 + idx * 14}
                        className="font-mono text-[10px]"
                        fill={MODULATIONS[m].color}
                      >
                        {m}: {val < 1e-9 ? '<1e-9' : val.toExponential(2)}
                      </text>
                    );
                  })}
                </g>
              );
            })()}
          </g>
        )}

        {/* Axis labels */}
        <text
          x={padL + plotW / 2}
          y={height - 12}
          textAnchor="middle"
          className="fill-[#0A0A0A] text-[11px] font-semibold"
        >
          Eb/N0 (dB)
        </text>
        <text
          x={16}
          y={padT + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90 16 ${padT + plotH / 2})`}
          className="fill-[#0A0A0A] text-[11px] font-semibold"
        >
          {mode === 'BER' ? 'Bit Error Rate (BER)' : 'Symbol Error Rate (SER)'}
        </text>
      </svg>

      {/* Legend strip */}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#334155]">
        {curves.map((c) => (
          <span
            key={c.id}
            className={`flex items-center gap-1.5 ${c.isActive ? 'font-semibold text-[#0A0A0A]' : ''}`}
          >
            <svg width="18" height="8" aria-hidden="true">
              <line
                x1="0"
                y1="4"
                x2="18"
                y2="4"
                stroke={c.color}
                strokeWidth={c.isActive ? 2.5 : 1.6}
                strokeDasharray={
                  c.id === '16-APSK'
                    ? '5 2'
                    : c.id === 'QPSK' && showAllModulations && isGray
                    ? '3 2'
                    : undefined
                }
              />
            </svg>
            {MODULATIONS[c.id].shortLabel}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#DC2626]" />
          {activeErrCount > 0 ? 'Measured run' : 'Zero-error 95% bound'}
        </span>
        {sweepPoints.length > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rotate-45 border-[1.5px] border-[#DC2626] bg-white" />
            Live sweep
          </span>
        )}
      </div>
    </div>
  );
};
