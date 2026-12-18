import React from 'react';
import type { AimTrajectorySample, ShotEvent, ShotOutcome } from '../../types';

const OUTCOME_COLOR: Record<ShotOutcome, string> = {
  HEADSHOT: '#34d399',
  BODY_SHOT: '#fbbf24',
  OVERSHOOT: '#ff2a4b',
  UNDERSHOOT: '#f97316',
  MISS_RECOIL: '#a855f7',
  UNCLASSIFIED: '#94a3b8'
};

interface AimTrajectoryChartProps {
  samples: AimTrajectorySample[];
  shots: ShotEvent[];
  onSelectTimestamp: (sec: number) => void;
}

export const AimTrajectoryChart: React.FC<AimTrajectoryChartProps> = ({
  samples,
  shots,
  onSelectTimestamp
}) => {
  if (samples.length < 2) {
    return (
      <div className="rounded-xl border border-lab-border bg-lab-card p-4 text-xs text-lab-muted">
        Not enough sampled frames to plot an aim trajectory graph.
      </div>
    );
  }

  const w = 640;
  const h = 190;
  const padX = 24;
  const padY = 20;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;

  const maxT = Math.max(0.1, samples[samples.length - 1].timestampSec);
  const maxMag = Math.max(
    8,
    ...samples.map((s) => Math.max(Math.abs(s.estDragDy), Math.abs(s.estDragDx)))
  );

  const toX = (t: number) => padX + (t / maxT) * innerW;
  const zeroY = padY + innerH * 0.55;
  const toY = (val: number) => zeroY - (val / maxMag) * (innerH * 0.45);
  const toStabY = (stab: number) => padY + innerH - (stab / 100) * innerH;

  const vertPath = samples
    .map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(s.timestampSec).toFixed(1)} ${toY(s.estDragDy).toFixed(1)}`)
    .join(' ');
  const horizPath = samples
    .map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(s.timestampSec).toFixed(1)} ${toY(s.estDragDx).toFixed(1)}`)
    .join(' ');
  const stabPath = samples
    .map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(s.timestampSec).toFixed(1)} ${toStabY(s.estStability).toFixed(1)}`)
    .join(' ');

  return (
    <div className="rounded-2xl border border-lab-border bg-lab-surface p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
          CV-Estimated Drag Trajectory & Stability (Tap Dots to Jump Video)
        </span>
        <div className="flex flex-wrap gap-3 font-mono text-[10px] text-zinc-300">
          <span className="text-lab-red">━ Vertical Drag (dy)</span>
          <span className="text-lab-cyan">━ Horizontal Pan (dx)</span>
          <span className="text-emerald-400">┄ Stability %</span>
        </div>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="h-48 w-full rounded-lg border border-lab-border bg-lab-bg">
        {/* Zero reference */}
        <line
          x1={padX}
          y1={zeroY}
          x2={w - padX}
          y2={zeroY}
          stroke="rgba(141, 150, 171, 0.28)"
          strokeDasharray="4 4"
        />
        <path d={stabPath} fill="none" stroke="rgba(52, 211, 153, 0.45)" strokeWidth="1.5" strokeDasharray="4 4" />
        <path d={horizPath} fill="none" stroke="#00e5ff" strokeWidth="1.6" />
        <path d={vertPath} fill="none" stroke="#ff2a4b" strokeWidth="2.1" />

        {shots.map((shot) => {
          const cx = toX(Math.min(maxT, shot.timestampSec));
          return (
            <g
              key={shot.id}
              className="cursor-pointer"
              onClick={() => onSelectTimestamp(shot.timestampSec)}
            >
              <line
                x1={cx}
                y1={padY}
                x2={cx}
                y2={h - padY}
                stroke={OUTCOME_COLOR[shot.outcome]}
                strokeOpacity="0.35"
                strokeWidth="1.5"
              />
              <circle
                cx={cx}
                cy={zeroY}
                r="5.5"
                fill={OUTCOME_COLOR[shot.outcome]}
                stroke="#07080b"
                strokeWidth="1.5"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
};
