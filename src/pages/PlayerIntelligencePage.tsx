import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Fingerprint,
  Plus,
  Save,
  ShieldAlert,
  UserCheck,
  X
} from 'lucide-react';
import { analyzeControlConflicts } from '../engines/playerIntelligence/conflictDetector';
import { useLabStore } from '../hooks/useLabStore';
import type { FingerAssignment, FingerId, PlaystyleClaw } from '../types';

const ALL_FINGERS: FingerId[] = [
  'RIGHT_THUMB',
  'LEFT_THUMB',
  'LEFT_INDEX',
  'LEFT_MIDDLE',
  'RIGHT_INDEX'
];

const QUICK_ACTIONS = [
  'Fire',
  'Switch primary & secondary weapons',
  'Switch between other guns',
  'Movement joystick',
  'Sprint',
  'Medkits',
  'Backpack access',
  'One-touch gloo wall',
  'Scope',
  'Quick weapon switching during combat',
  'Jump',
  'Crouch',
  'Reload'
];

export const PlayerIntelligencePage: React.FC = () => {
  const { activePlayer, activeHudLayout, updateFingerMapping } = useLabStore();
  const [playstyle, setPlaystyle] = useState<PlaystyleClaw>('4-finger-claw');
  const [mapping, setMapping] = useState<FingerAssignment[]>([]);
  const [newActionByFinger, setNewActionByFinger] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (!activePlayer) return;
    setPlaystyle(activePlayer.playstyle);
    const merged = ALL_FINGERS.map((f) => {
      const existing = activePlayer.fingerMapping.find((m) => m.finger === f);
      return existing ? { finger: f, actions: [...existing.actions] } : { finger: f, actions: [] };
    });
    setMapping(merged);
  }, [activePlayer]);

  if (!activePlayer) return <div className="p-6 text-sm text-lab-muted">Loading player profile...</div>;

  const conflicts = analyzeControlConflicts({
    playstyle,
    fingerMapping: mapping.filter((m) => m.actions.length > 0),
    hudLayout: activeHudLayout
  });

  const addAction = (finger: FingerId, action: string) => {
    const clean = action.trim();
    if (!clean) return;
    setMapping((prev) =>
      prev.map((m) =>
        m.finger === finger && !m.actions.includes(clean)
          ? { ...m, actions: [...m.actions, clean] }
          : m
      )
    );
    setNewActionByFinger((prev) => ({ ...prev, [finger]: '' }));
  };

  const removeAction = (finger: FingerId, action: string) => {
    setMapping((prev) =>
      prev.map((m) =>
        m.finger === finger ? { ...m, actions: m.actions.filter((a) => a !== action) } : m
      )
    );
  };

  const handleSave = async () => {
    await updateFingerMapping(
      mapping.filter((m) => m.actions.length > 0),
      playstyle
    );
    setSavedNotice('Finger mapping & playstyle saved locally.');
    setTimeout(() => setSavedNotice(''), 3000);
  };

  const fp = activePlayer.movementFingerprint;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-lab-border bg-lab-surface p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-lab-cyan" />
            <h1 className="text-xl font-bold text-white">Engine 2: Player Intelligence</h1>
          </div>
          <p className="mt-1 text-xs text-lab-muted">
            Movement Fingerprint, interactive finger assignment & combat control conflict detector.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleSave()}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-lab-red px-4 py-2 font-mono text-xs font-semibold text-white hover:bg-lab-red/90"
        >
          <Save className="h-4 w-4" /> Save Finger Mapping
        </button>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Movement Fingerprint */}
      <div className="rounded-2xl border border-lab-border bg-lab-surface p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Fingerprint className="h-4 w-4 text-lab-red" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
              Player Movement Fingerprint
            </h2>
          </div>
          <span className="rounded bg-lab-cyan/15 px-2 py-0.5 font-mono text-[11px] text-lab-cyan">
            {fp.status} • {fp.sampleCount} calibration samples
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-lab-border bg-lab-card p-3">
            <div className="text-[11px] text-lab-muted">Avg Drag Speed</div>
            <div className="mt-1 font-mono text-lg font-bold text-white">
              {fp.avgDragSpeedPxPerSec ? `${fp.avgDragSpeedPxPerSec} px/s` : 'Unmeasured'}
            </div>
            <div className="text-[10px] text-lab-muted">
              Vert: {fp.verticalSwipeSpeedPxPerSec ?? '—'} • Diag: {fp.diagonalSwipeSpeedPxPerSec ?? '—'}
            </div>
          </div>
          <div className="rounded-lg border border-lab-border bg-lab-card p-3">
            <div className="text-[11px] text-lab-muted">Short / Long Swipe</div>
            <div className="mt-1 font-mono text-lg font-bold text-lab-cyan">
              {fp.shortSwipeAvgPx ?? '—'} / {fp.longSwipeAvgPx ?? '—'} px
            </div>
            <div className="text-[10px] text-lab-muted">
              Typical: {fp.typicalDragDistancePx ? `${fp.typicalDragDistancePx} px` : '—'}
            </div>
          </div>
          <div className="rounded-lg border border-lab-border bg-lab-card p-3">
            <div className="text-[11px] text-lab-muted">Touch Consistency / Stability</div>
            <div className="mt-1 font-mono text-lg font-bold text-emerald-400">
              {fp.calibrationConsistencyPct !== null ? `${fp.calibrationConsistencyPct}%` : '—'}
            </div>
            <div className="text-[10px] text-lab-muted">
              Stability Score: {fp.aimStabilityScore ?? '—'}
            </div>
          </div>
          <div className="rounded-lg border border-lab-border bg-lab-card p-3">
            <div className="text-[11px] text-lab-muted">Dominant Issue (Phase 3 Video)</div>
            <div className="mt-1 font-mono text-xs font-semibold text-zinc-200">
              {fp.dominantAimIssue ?? 'Upload gameplay in Phase 3 to classify overshoot/undershoot'}
            </div>
          </div>
        </div>
      </div>

      {/* Conflict Detector */}
      <div className="rounded-2xl border border-lab-border bg-lab-surface p-5">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
            Control & HUD Conflict Analyzer ({conflicts.length} detected)
          </h2>
        </div>

        {conflicts.length === 0 ? (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              No ergonomic finger or HUD overlap conflicts detected on your current configuration.
            </span>
          </div>
        ) : (
          <div className="mt-3 space-y-2.5">
            {conflicts.map((c) => (
              <div
                key={c.id}
                className={`rounded-xl border p-3.5 text-xs ${
                  c.severity === 'HIGH'
                    ? 'border-lab-red/50 bg-lab-red/10'
                    : 'border-amber-500/40 bg-amber-500/10'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-white">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
                  <span>{c.title}</span>
                  <span className="ml-auto rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px]">
                    {c.severity} • {c.area}
                  </span>
                </div>
                <p className="mt-1 text-zinc-200">{c.detail}</p>
                <p className="mt-1 text-lab-cyan">
                  <strong>Suggestion:</strong> {c.suggestion}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Interactive Finger Assignment Studio */}
      <div className="rounded-2xl border border-lab-border bg-lab-surface p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
              Interactive Finger Assignment System
            </h2>
            <p className="text-xs text-lab-muted">
              Customize your 4-finger claw (or switch claw style) and test conflicts instantly.
            </p>
          </div>
          <select
            value={playstyle}
            onChange={(e) => setPlaystyle(e.target.value as PlaystyleClaw)}
            className="rounded-lg border border-lab-border bg-lab-card px-3 py-2 font-mono text-xs text-white"
          >
            <option value="2-finger">2-Finger Thumb</option>
            <option value="3-finger">3-Finger Claw</option>
            <option value="4-finger-claw">4-Finger Claw</option>
            <option value="5-finger-claw">5-Finger Claw</option>
          </select>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {mapping.map((entry) => (
            <div key={entry.finger} className="rounded-xl border border-lab-border bg-lab-card p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-lab-red">
                  {entry.finger.replace('_', ' ')}
                </span>
                <span className="font-mono text-[10px] text-lab-muted">
                  {entry.actions.length} assigned
                </span>
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {entry.actions.map((action) => (
                  <span
                    key={action}
                    className="inline-flex items-center gap-1 rounded-md border border-lab-border bg-lab-bg px-2 py-1 text-xs text-zinc-200"
                  >
                    {action}
                    <button
                      type="button"
                      onClick={() => removeAction(entry.finger, action)}
                      className="text-zinc-500 hover:text-lab-red"
                      aria-label={`Remove ${action}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                {entry.actions.length === 0 && (
                  <span className="text-[11px] text-lab-muted">No actions assigned to this finger.</span>
                )}
              </div>

              <div className="mt-3 flex gap-2">
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) addAction(entry.finger, e.target.value);
                  }}
                  className="flex-1 rounded-lg border border-lab-border bg-lab-bg px-2.5 py-1.5 text-xs text-zinc-300"
                >
                  <option value="">+ Quick add Free Fire action...</option>
                  {QUICK_ACTIONS.filter((qa) => !entry.actions.includes(qa)).map((qa) => (
                    <option key={qa} value={qa}>
                      {qa}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-2 flex gap-2">
                <input
                  value={newActionByFinger[entry.finger] ?? ''}
                  onChange={(e) =>
                    setNewActionByFinger((prev) => ({ ...prev, [entry.finger]: e.target.value }))
                  }
                  placeholder="Or type custom control..."
                  className="flex-1 rounded-lg border border-lab-border bg-lab-bg px-2.5 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => addAction(entry.finger, newActionByFinger[entry.finger] ?? '')}
                  className="inline-flex items-center gap-1 rounded-lg border border-lab-cyan/40 bg-lab-cyan/10 px-2.5 py-1.5 font-mono text-xs text-lab-cyan"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
