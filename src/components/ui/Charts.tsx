import React, { useId, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { formatPKRCompact } from '../../utils/formatters';

export interface BarSeriesPoint {
  label: string;
  primary: number;
  secondary?: number;
}

export const DualBarChart: React.FC<{
  data: BarSeriesPoint[];
  primaryLabel: string;
  secondaryLabel?: string;
  primaryColor?: string;
  secondaryColor?: string;
  height?: number;
}> = ({
  data,
  primaryLabel,
  secondaryLabel,
  primaryColor = '#0284C7',
  secondaryColor = '#0B1F3B',
  height = 196,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center text-xs text-slate-400">
        No recorded transactions in this period yet.
      </div>
    );
  }

  const maxVal = Math.max(1, ...data.flatMap((d) => [d.primary, d.secondary ?? 0]));
  const plotHeight = height - 28;
  const activePoint = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="w-full relative">
      <div className="mb-3 flex items-center justify-between gap-2 text-xs text-slate-600 min-h-[20px]">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: primaryColor }} />
            <span>{primaryLabel}</span>
          </div>
          {secondaryLabel && (
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: secondaryColor }} />
              <span>{secondaryLabel}</span>
            </div>
          )}
        </div>
        {activePoint && (
          <div className="font-mono text-[11px] font-semibold text-slate-800 tabular-nums truncate">
            {activePoint.label}: {formatPKRCompact(activePoint.primary)}
            {activePoint.secondary !== undefined ? ` / ${formatPKRCompact(activePoint.secondary)}` : ''}
          </div>
        )}
      </div>

      <div className="relative flex items-end gap-2 border-b border-slate-200 pb-2" style={{ height }}>
        {/* Subtle horizontal reference lines */}
        <div className="pointer-events-none absolute inset-x-0 top-3 bottom-2 flex flex-col justify-between">
          <div className="border-b border-dashed border-slate-100" />
          <div className="border-b border-dashed border-slate-100" />
          <div className="border-b border-dashed border-slate-100" />
        </div>

        {data.map((d, idx) => {
          const h1 = Math.max(4, Math.round((d.primary / maxVal) * plotHeight));
          const h2 =
            d.secondary !== undefined
              ? Math.max(4, Math.round((d.secondary / maxVal) * plotHeight))
              : 0;
          const isHovered = hoveredIdx === idx;

          return (
            <div
              key={d.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="group relative flex flex-1 flex-col items-center justify-end gap-1 min-w-0 cursor-pointer"
            >
              {isHovered && (
                <div className="pointer-events-none absolute -top-9 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-md border border-slate-200 bg-[#0B1F3B] px-2 py-1 font-mono text-[10px] text-white shadow-md tabular-nums">
                  {formatPKRCompact(d.primary)}
                  {d.secondary !== undefined ? ` · ${formatPKRCompact(d.secondary)}` : ''}
                </div>
              )}
              <div className="relative z-10 flex w-full items-end justify-center gap-1">
                <motion.div
                  initial={prefersReducedMotion ? false : { scaleY: 0, opacity: 0.35 }}
                  animate={{ scaleY: 1, opacity: hoveredIdx !== null && !isHovered ? 0.55 : 1 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.55,
                    delay: prefersReducedMotion ? 0 : idx * 0.045,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  style={{
                    height: `${h1}px`,
                    background: `linear-gradient(180deg, ${primaryColor} 0%, ${primaryColor}CC 100%)`,
                    transformOrigin: 'bottom',
                  }}
                  className="w-full max-w-[18px] rounded-t-sm"
                />
                {d.secondary !== undefined && (
                  <motion.div
                    initial={prefersReducedMotion ? false : { scaleY: 0, opacity: 0.35 }}
                    animate={{ scaleY: 1, opacity: hoveredIdx !== null && !isHovered ? 0.55 : 1 }}
                    transition={{
                      duration: prefersReducedMotion ? 0 : 0.55,
                      delay: prefersReducedMotion ? 0 : idx * 0.045 + 0.04,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{
                      height: `${h2}px`,
                      background: `linear-gradient(180deg, ${secondaryColor} 0%, ${secondaryColor}D9 100%)`,
                      transformOrigin: 'bottom',
                    }}
                    className="w-full max-w-[18px] rounded-t-sm"
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-1.5 flex items-center gap-2">
        {data.map((d, idx) => (
          <div
            key={d.label}
            className={`flex-1 truncate text-center text-[11px] font-mono transition-colors ${
              hoveredIdx === idx ? 'font-semibold text-[#0B1F3B]' : 'text-slate-500'
            }`}
          >
            {d.label}
          </div>
        ))}
      </div>
    </div>
  );
};

export const TrendLineChart: React.FC<{
  points: Array<{ label: string; value: number }>;
  strokeColor?: string;
  height?: number;
}> = ({ points, strokeColor = '#0284C7', height = 186 }) => {
  const prefersReducedMotion = useReducedMotion();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const gradId = useId();

  if (points.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center text-xs text-slate-400">
        No trend data recorded yet.
      </div>
    );
  }

  const width = 560;
  const padX = 18;
  const padY = 20;
  const minVal = Math.min(0, ...points.map((p) => p.value));
  const maxVal = Math.max(1, ...points.map((p) => p.value));
  const range = Math.max(1, maxVal - minVal);

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y = height - padY - ((p.value - minVal) / range) * (height - padY * 2);
    return { x, y, ...p };
  });

  const pathD = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const first = coords[0];
  const last = coords[coords.length - 1];
  const areaD = `${pathD} L ${last.x.toFixed(1)} ${(height - padY).toFixed(1)} L ${first.x.toFixed(1)} ${(
    height - padY
  ).toFixed(1)} Z`;

  const activePoint = hoveredIdx !== null ? coords[hoveredIdx] : coords[coords.length - 1];

  return (
    <div className="w-full">
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="text-slate-500">
          {hoveredIdx !== null ? `Selected (${activePoint.label})` : `Latest (${activePoint.label})`}
        </span>
        <span className="font-mono font-semibold text-[#0B1F3B] tabular-nums">
          {formatPKRCompact(activePoint.value)}
        </span>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible" style={{ height }}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal dashed reference guides */}
        {[0.25, 0.55, 0.85].map((ratio) => {
          const yLine = padY + (height - padY * 2) * ratio;
          return (
            <line
              key={ratio}
              x1={padX}
              y1={yLine}
              x2={width - padX}
              y2={yLine}
              stroke="#F1F5F9"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
          );
        })}

        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="#E2E8F0"
          strokeWidth="1"
        />

        <motion.path
          d={areaD}
          fill={`url(#${gradId})`}
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.7, ease: 'easeOut' }}
        />

        <motion.path
          d={pathD}
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={prefersReducedMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.85, ease: [0.16, 1, 0.3, 1] }}
        />

        {hoveredIdx !== null && (
          <line
            x1={coords[hoveredIdx].x}
            y1={padY}
            x2={coords[hoveredIdx].x}
            y2={height - padY}
            stroke="#CBD5E1"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        )}

        {coords.map((c, idx) => {
          const active = hoveredIdx === idx;
          return (
            <g
              key={c.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <circle cx={c.x} cy={c.y} r="14" fill="transparent" />
              <motion.circle
                cx={c.x}
                cy={c.y}
                r={active ? 5 : 3.6}
                fill={active ? strokeColor : '#FFFFFF'}
                stroke={strokeColor}
                strokeWidth="2.2"
                initial={prefersReducedMotion ? false : { scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.25,
                  delay: prefersReducedMotion ? 0 : 0.35 + idx * 0.06,
                }}
              >
                <title>{`${c.label}: ${formatPKRCompact(c.value)}`}</title>
              </motion.circle>
            </g>
          );
        })}
      </svg>

      <div className="mt-1 flex items-center justify-between px-2">
        {points.map((p, idx) => (
          <span
            key={p.label}
            className={`text-[11px] font-mono truncate transition-colors ${
              hoveredIdx === idx ? 'font-semibold text-[#0B1F3B]' : 'text-slate-500'
            }`}
          >
            {p.label}
          </span>
        ))}
      </div>
    </div>
  );
};
