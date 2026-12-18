import React, { useEffect, useState } from 'react';
import { Copy, History, RotateCcw, Save, Sliders, Trash2 } from 'lucide-react';
import { computeSensitivityDiff } from '../engines/sensitivityOptimizer/sensitivityService';
import { useLabStore } from '../hooks/useLabStore';
import type { SensitivityProfile, SensitivityValues } from '../types';

const SLIDER_META: { key: keyof SensitivityValues; label: string; hint: string }[] = [
  { key: 'general', label: 'General', hint: 'Unscoped camera rotation & hip-fire drag' },
  { key: 'redDot', label: 'Red Dot', hint: 'Close-to-mid ADS & red-dot tracking' },
  { key: 'scope2x', label: '2X Scope', hint: 'Mid-range burst & marksman tracking' },
  { key: 'scope4x', label: '4X Scope', hint: 'Long-range AR/marksman precision' },
  { key: 'sniperScope', label: 'Sniper Scope', hint: 'AWM / M82B flick & micro-adjust' },
  { key: 'freeLook', label: 'Free Look', hint: 'Camera eye check while sprinting' }
];

export const SensitivityManagerPage: React.FC = () => {
  const {
    activePlayer, sensitivityProfiles, activeSensitivityProfile, sensitivityHistory,
    setActiveSensitivityProfile, saveSensitivityChanges, cloneSensitivityProfile,
    deleteSensitivityProfile, rollbackToHistoryEntry
  } = useLabStore();

  const [draft, setDraft] = useState<SensitivityProfile | null>(null);
  const [reason, setReason] = useState('');
  const [cloneName, setCloneName] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (activeSensitivityProfile) setDraft(structuredClone(activeSensitivityProfile));
  }, [activeSensitivityProfile]);

  if (!activePlayer || !draft || !activeSensitivityProfile) {
    return <div className="p-6 text-sm text-lab-muted">Loading sensitivity profiles...</div>;
  }

  const playerProfiles = sensitivityProfiles.filter((s) => s.playerId === activePlayer.id);
  const playerHistory = sensitivityHistory.filter((h) => h.playerId === activePlayer.id);
  const pendingDiff = computeSensitivityDiff(activeSensitivityProfile.values, draft.values);
  const hasUnsavedChanges =
    pendingDiff.some((d) => d.delta !== 0) ||
    draft.additionalSettings.fireButtonSizePercent !== activeSensitivityProfile.additionalSettings.fireButtonSizePercent ||
    draft.name !== activeSensitivityProfile.name ||
    draft.notes !== activeSensitivityProfile.notes;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveSensitivityChanges(draft, reason.trim() || 'Manual adjustment in Sensitivity Manager');
    setReason('');
    setStatusMsg('Saved configuration & logged history snapshot.');
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const handleClone = async () => {
    await cloneSensitivityProfile(draft.id, cloneName.trim() || `${draft.name} v2`);
    setCloneName('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-lab-border bg-lab-surface p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Sliders className="h-5 w-5 text-lab-red" />
            <h1 className="text-xl font-bold text-white">Sensitivity Manager & History (0–{draft.scaleMax})</h1>
          </div>
          <p className="mt-1 text-xs text-lab-muted">Non-destructive editing, profile cloning, diffs & rollback. Phase 5 adds automated search.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={activeSensitivityProfile.id} onChange={(e) => void setActiveSensitivityProfile(e.target.value)} className="rounded-lg border border-lab-border bg-lab-card px-3 py-2 font-mono text-xs text-white">
            {playerProfiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {playerProfiles.length > 1 && (
            <button type="button" onClick={() => void deleteSensitivityProfile(activeSensitivityProfile.id)} className="rounded-lg border border-red-500/40 bg-red-500/10 p-2 text-red-400">
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-lab-border bg-lab-surface p-4 sm:flex-row sm:items-center">
        <input value={cloneName} onChange={(e) => setCloneName(e.target.value)} placeholder="New variant name (e.g. Fast One-Tap M1887 Test)" className="flex-1 rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white" />
        <button type="button" onClick={() => void handleClone()} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-lab-cyan/40 bg-lab-cyan/10 px-4 py-2 font-mono text-xs font-semibold text-lab-cyan">
          <Copy className="h-3.5 w-3.5" /> Clone Active Profile
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-lab-border bg-lab-surface p-5 lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-zinc-300">Profile Name
              <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white" />
            </label>
            <label className="text-xs text-zinc-300">Fire Button Size (%)
              <input type="number" min={20} max={100} value={draft.additionalSettings.fireButtonSizePercent} onChange={(e) => setDraft({ ...draft, additionalSettings: { ...draft.additionalSettings, fireButtonSizePercent: Number(e.target.value) } })} className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 font-mono text-xs text-white" />
            </label>
          </div>

          <div className="space-y-3 pt-2">
            {SLIDER_META.map((item) => {
              const val = draft.values[item.key];
              const delta = val - activeSensitivityProfile.values[item.key];
              return (
                <div key={item.key} className="rounded-xl border border-lab-border bg-lab-card p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-sm font-semibold text-white">{item.label}</span>
                      <span className="ml-2 hidden text-[11px] text-lab-muted sm:inline">{item.hint}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {delta !== 0 && <span className={`font-mono text-xs ${delta > 0 ? 'text-emerald-400' : 'text-amber-400'}`}>{delta > 0 ? `+${delta}` : delta}</span>}
                      <input type="number" min={0} max={draft.scaleMax} value={val} onChange={(e) => setDraft({ ...draft, values: { ...draft.values, [item.key]: Number(e.target.value) } })} className="w-16 rounded border border-lab-border bg-lab-bg px-2 py-1 text-right font-mono text-sm font-bold text-white" />
                    </div>
                  </div>
                  <input type="range" min={0} max={draft.scaleMax} value={val} onChange={(e) => setDraft({ ...draft, values: { ...draft.values, [item.key]: Number(e.target.value) } })} className="mt-2.5 w-full cursor-pointer" />
                </div>
              );
            })}
          </div>

          <label className="block text-xs text-zinc-300">Change Reason
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Lowered Red Dot -5 after overshooting" className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white" />
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={!hasUnsavedChanges} className="inline-flex items-center gap-2 rounded-lg bg-lab-red px-4 py-2 font-mono text-xs font-semibold text-white disabled:opacity-40">
              <Save className="h-4 w-4" /> Save & Record Snapshot
            </button>
            {statusMsg && <span className="text-xs text-emerald-400">{statusMsg}</span>}
          </div>
        </form>

        <div className="rounded-2xl border border-lab-border bg-lab-surface p-5">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-lab-cyan" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">Configuration History</h2>
          </div>
          <p className="mt-1 text-xs text-lab-muted">Roll back to any prior snapshot anytime.</p>
          <div className="mt-4 max-h-[540px] space-y-3 overflow-y-auto pr-1">
            {playerHistory.map((entry) => {
              const diffs = computeSensitivityDiff(entry.previousValues, entry.newValues).filter((d) => entry.previousValues === null || d.delta !== 0);
              return (
                <div key={entry.id} className="rounded-xl border border-lab-border bg-lab-card p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-lab-cyan">{entry.changeType}</span>
                    <span className="font-mono text-[10px] text-lab-muted">{new Date(entry.createdAt).toLocaleString()}</span>
                  </div>
                  <div className="mt-1.5 font-medium text-white">{entry.profileName}</div>
                  <p className="mt-1 text-[11px] text-zinc-300">{entry.reason}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {diffs.slice(0, 6).map((d) => (
                      <span key={d.key} className="rounded border border-lab-border bg-lab-bg px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                        {d.label}: {d.after}{entry.previousValues && d.delta !== 0 ? ` (${d.delta > 0 ? `+${d.delta}` : d.delta})` : ''}
                      </span>
                    ))}
                  </div>
                  <button type="button" onClick={() => void rollbackToHistoryEntry(entry.id)} className="mt-2.5 inline-flex items-center gap-1 font-mono text-[11px] text-lab-cyan hover:underline">
                    <RotateCcw className="h-3 w-3" /> Restore Snapshot
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
