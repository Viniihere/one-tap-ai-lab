import React, { useRef, useState } from 'react';
import { CheckCircle2, Crosshair, RotateCcw, Save } from 'lucide-react';
import {
  computeTrialMetrics,
  summarizeCalibrationTrials,
  type SwipePoint
} from '../../engines/deviceIntelligence/touchCalibration';
import { useLabStore } from '../../hooks/useLabStore';
import type { FingerId, TouchCalibrationTrial, TouchExerciseType } from '../../types';

interface ExercisePreset {
  id: string;
  label: string;
  exerciseType: TouchExerciseType;
  finger: FingerId;
  instruction: string;
  guidePath: string;
}

const EXERCISES: ExercisePreset[] = [
  {
    id: 'rt_short',
    label: 'Right Thumb: Short One-Tap',
    exerciseType: 'SHORT_VERTICAL',
    finger: 'RIGHT_THUMB',
    instruction: 'Use your RIGHT THUMB: quick short upward drag (close/mid headshot snap). Repeat 3+ times.',
    guidePath: 'M 160 190 L 160 120'
  },
  {
    id: 'rt_long',
    label: 'Right Thumb: Long Drag',
    exerciseType: 'LONG_VERTICAL',
    finger: 'RIGHT_THUMB',
    instruction: 'Use your RIGHT THUMB: longer fast upward drag (close-range M1887 / SMG). Repeat 3+ times.',
    guidePath: 'M 160 215 L 160 55'
  },
  {
    id: 'rt_diag',
    label: 'Right Thumb: Diagonal Flick',
    exerciseType: 'DIAGONAL_ONE_TAP',
    finger: 'RIGHT_THUMB',
    instruction: 'Use your RIGHT THUMB: diagonal up-right (or up-left) drag for moving targets. Repeat 3+ times.',
    guidePath: 'M 110 195 L 210 75'
  },
  {
    id: 'rt_horiz',
    label: 'Right Thumb: Horizontal Swipe',
    exerciseType: 'HORIZONTAL',
    finger: 'RIGHT_THUMB',
    instruction: 'Use your RIGHT THUMB: swipe cleanly left-to-right or right-to-left for camera tracking.',
    guidePath: 'M 70 130 L 250 130'
  },
  {
    id: 'li_gloo',
    label: 'Left Index: Claw Flick',
    exerciseType: 'SHORT_VERTICAL',
    finger: 'LEFT_INDEX',
    instruction: 'Use your LEFT INDEX finger (4-finger claw): fast short pull-down / tap-swipe as used for Gloo/Scope.',
    guidePath: 'M 160 70 L 160 155'
  },
  {
    id: 'lt_move',
    label: 'Left Thumb: Joystick Swipe',
    exerciseType: 'HORIZONTAL',
    finger: 'LEFT_THUMB',
    instruction: 'Use your LEFT THUMB: rapid left-right strafe swipes as used on your movement joystick.',
    guidePath: 'M 95 145 L 225 145'
  }
];

export const TouchCalibrator: React.FC = () => {
  const { saveTouchCalibrationSession } = useLabStore();
  const [selectedId, setSelectedId] = useState<string>(EXERCISES[0].id);
  const [trials, setTrials] = useState<TouchCalibrationTrial[]>([]);
  const [trail, setTrail] = useState<{ x: number; y: number }[]>([]);
  const [saveMessage, setSaveMessage] = useState('');

  const pointsRef = useRef<SwipePoint[]>([]);
  const activePointerId = useRef<number | null>(null);

  const exercise = EXERCISES.find((e) => e.id === selectedId) ?? EXERCISES[0];
  const summary = summarizeCalibrationTrials(trials);

  const getLocalCoords = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, e.clientY - rect.top)),
      t: performance.now()
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerId.current = e.pointerId;
    const pt = getLocalCoords(e);
    pointsRef.current = [pt];
    setTrail([{ x: pt.x, y: pt.y }]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    const pt = getLocalCoords(e);
    pointsRef.current.push(pt);
    setTrail((prev) => [...prev.slice(-40), { x: pt.x, y: pt.y }]);
  };

  const finishSwipe = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    activePointerId.current = null;
    const pt = getLocalCoords(e);
    pointsRef.current.push(pt);

    const measured = computeTrialMetrics({
      points: pointsRef.current,
      exerciseType: exercise.exerciseType,
      finger: exercise.finger
    });
    if (measured) {
      setTrials((prev) => [measured, ...prev]);
    }
    pointsRef.current = [];
  };

  const handleSaveSession = async () => {
    if (trials.length === 0) return;
    const saved = await saveTouchCalibrationSession(trials);
    if (saved) {
      setSaveMessage(
        `Saved ${saved.trials.length} swipes (${saved.summary.overallConsistencyPct ?? '—'}% consistency) into Movement Fingerprint!`
      );
      setTrials([]);
      setTrail([]);
      setTimeout(() => setSaveMessage(''), 4500);
    }
  };

  const trailPath =
    trail.length > 1
      ? trail.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
      : '';

  return (
    <div className="space-y-4 rounded-2xl border border-lab-border bg-lab-surface p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Crosshair className="h-4 w-4 text-lab-red" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
              Touch Swipe Calibration Lab (Thumb & Index)
            </h2>
          </div>
          <p className="mt-1 text-xs text-lab-muted">
            Swipe directly inside the dark pad below. Screen scrolling is locked inside the pad for accurate CSS-pixel measurements.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTrials([]);
              setTrail([]);
            }}
            disabled={trials.length === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-lab-border px-3 py-1.5 font-mono text-xs text-zinc-300 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Clear ({trials.length})
          </button>
          <button
            type="button"
            onClick={() => void handleSaveSession()}
            disabled={trials.length < 3}
            className="inline-flex items-center gap-1.5 rounded-lg bg-lab-red px-3.5 py-1.5 font-mono text-xs font-semibold text-white disabled:opacity-40"
          >
            <Save className="h-3.5 w-3.5" /> Save to Fingerprint
          </button>
        </div>
      </div>

      {/* Exercise Chips */}
      <div className="flex flex-wrap gap-2">
        {EXERCISES.map((ex) => {
          const active = ex.id === selectedId;
          return (
            <button
              key={ex.id}
              type="button"
              onClick={() => {
                setSelectedId(ex.id);
                setTrail([]);
              }}
              className={`rounded-lg border px-2.5 py-1.5 text-left font-mono text-[11px] transition ${
                active
                  ? 'border-lab-cyan bg-lab-cyan/15 text-lab-cyan'
                  : 'border-lab-border bg-lab-card text-zinc-400 hover:text-white'
              }`}
            >
              {ex.label}
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-lab-cyan/30 bg-lab-cyan/5 px-3.5 py-2.5 text-xs text-zinc-200">
        <strong className="text-lab-cyan">{exercise.finger.replace('_', ' ')}:</strong>{' '}
        {exercise.instruction}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Interactive Swipe Pad */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishSwipe}
          onPointerCancel={finishSwipe}
          style={{ touchAction: 'none' }}
          className="relative h-64 w-full select-none overflow-hidden rounded-xl border-2 border-dashed border-lab-red/40 bg-lab-bg"
        >
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 320 256" preserveAspectRatio="none">
            <path
              d={exercise.guidePath}
              stroke="rgba(0, 229, 255, 0.25)"
              strokeWidth="4"
              strokeDasharray="6 6"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
          {trailPath && (
            <svg className="pointer-events-none absolute inset-0 h-full w-full">
              <path
                d={trailPath}
                stroke="#ff2a4b"
                strokeWidth="4"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
          <div className="pointer-events-none absolute bottom-2 left-3 font-mono text-[10px] text-lab-muted">
            SWIPE ZONE • {exercise.exerciseType.replace('_', ' ')}
          </div>
          {trials[0] && (
            <div className="pointer-events-none absolute right-3 top-2 rounded border border-lab-border bg-lab-surface/90 px-2.5 py-1 font-mono text-[11px] text-white">
              Last: <span className="text-lab-cyan">{trials[0].speedPxPerSec} px/s</span> •{' '}
              {trials[0].distancePx}px in {trials[0].durationMs}ms
            </div>
          )}
        </div>

        {/* Live Session Metrics */}
        <div className="flex flex-col justify-between space-y-3">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <div className="rounded-lg border border-lab-border bg-lab-card p-3">
              <div className="text-[10px] text-lab-muted">Trials Recorded</div>
              <div className="mt-1 font-mono text-lg font-bold text-white">{summary.totalTrials}</div>
              <div className="text-[10px] text-lab-muted">Min 3 to save</div>
            </div>
            <div className="rounded-lg border border-lab-border bg-lab-card p-3">
              <div className="text-[10px] text-lab-muted">Vertical Speed</div>
              <div className="mt-1 font-mono text-lg font-bold text-lab-cyan">
                {summary.avgVerticalSpeedPxPerSec ? `${summary.avgVerticalSpeedPxPerSec}` : '—'}
              </div>
              <div className="text-[10px] text-lab-muted">px / sec</div>
            </div>
            <div className="rounded-lg border border-lab-border bg-lab-card p-3">
              <div className="text-[10px] text-lab-muted">Consistency</div>
              <div className="mt-1 font-mono text-lg font-bold text-emerald-400">
                {summary.overallConsistencyPct !== null ? `${summary.overallConsistencyPct}%` : '—'}
              </div>
              <div className="text-[10px] text-lab-muted">
                Thumb: {summary.thumbConsistencyPct ?? '—'}%
              </div>
            </div>
            <div className="rounded-lg border border-lab-border bg-lab-card p-3">
              <div className="text-[10px] text-lab-muted">Short Swipe</div>
              <div className="mt-1 font-mono text-sm font-bold text-white">
                {summary.avgShortDistancePx ? `${summary.avgShortDistancePx} px` : '—'}
              </div>
            </div>
            <div className="rounded-lg border border-lab-border bg-lab-card p-3">
              <div className="text-[10px] text-lab-muted">Long Swipe</div>
              <div className="mt-1 font-mono text-sm font-bold text-white">
                {summary.avgLongDistancePx ? `${summary.avgLongDistancePx} px` : '—'}
              </div>
            </div>
            <div className="rounded-lg border border-lab-border bg-lab-card p-3">
              <div className="text-[10px] text-lab-muted">Diagonal / Horiz</div>
              <div className="mt-1 font-mono text-xs font-bold text-white">
                {summary.avgDiagonalSpeedPxPerSec ?? '—'} / {summary.avgHorizontalSpeedPxPerSec ?? '—'}
              </div>
            </div>
          </div>

          <div className="max-h-28 space-y-1.5 overflow-y-auto rounded-lg border border-lab-border bg-lab-card p-2.5 text-[11px]">
            {trials.length === 0 ? (
              <div className="text-lab-muted">
                Perform at least 3 swipes across short/long/diagonal exercises, then click Save to Fingerprint.
              </div>
            ) : (
              trials.slice(0, 8).map((t) => (
                <div key={t.id} className="flex items-center justify-between font-mono text-zinc-300">
                  <span>{t.finger.replace('_', ' ')} • {t.exerciseType}</span>
                  <span>
                    {t.distancePx}px • {t.durationMs}ms •{' '}
                    <span className="text-lab-cyan">{t.speedPxPerSec}px/s</span> ({Math.round(t.straightnessRatio * 100)}% straight)
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {saveMessage && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{saveMessage}</span>
        </div>
      )}
    </div>
  );
};
