import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  History,
  Info,
  RotateCcw,
  Save,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2
} from 'lucide-react';
import {
  buildDpiOptimizationAdvice,
  evaluateRealGameplayVerification,
  runLocalSensitivityOptimization
} from '../engines/sensitivityOptimizer/optimizerAlgorithm';
import { computeSensitivityDiff } from '../engines/sensitivityOptimizer/sensitivityService';
import { useLabStore } from '../hooks/useLabStore';
import type { AdditionalGameSettings, SensitivityProfile, SensitivityValues } from '../types';

const SLIDER_META: { key: keyof SensitivityValues; label: string; hint: string }[] = [
  { key: 'general', label: 'General', hint: 'Unscoped camera rotation & hip-fire drag' },
  { key: 'redDot', label: 'Red Dot', hint: 'Close-to-mid ADS & red-dot tracking' },
  { key: 'scope2x', label: '2X Scope', hint: 'Mid-range burst & marksman tracking' },
  { key: 'scope4x', label: '4X Scope', hint: 'Long-range AR/marksman precision' },
  { key: 'sniperScope', label: 'Sniper Scope', hint: 'AWM / M82B flick & micro-adjust' },
  { key: 'freeLook', label: 'Free Look', hint: 'Camera eye check while sprinting' }
];

type OptimizerSubTab = 'OPTIMIZER' | 'EDITOR' | 'VERIFICATION';

export const SensitivityManagerPage: React.FC = () => {
  const {
    activePlayer,
    activeDevice,
    sensitivityProfiles,
    activeSensitivityProfile,
    sensitivityHistory,
    gameplayReports,
    touchCalibrations,
    optimizationRuns,
    setActiveSensitivityProfile,
    saveSensitivityChanges,
    cloneSensitivityProfile,
    deleteSensitivityProfile,
    rollbackToHistoryEntry,
    saveOptimizationRun,
    applyRecommendedProfile,
    markProfileVerifiedByGameplay
  } = useLabStore();

  const [subTab, setSubTab] = useState<OptimizerSubTab>('OPTIMIZER');
  const [draft, setDraft] = useState<SensitivityProfile | null>(null);
  const [reason, setReason] = useState('');
  const [cloneName, setCloneName] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [expandedVariant, setExpandedVariant] = useState<string>('BALANCED_ONE_TAP');
  const [beforeClipId, setBeforeClipId] = useState('');
  const [afterClipId, setAfterClipId] = useState('');

  useEffect(() => {
    if (activeSensitivityProfile) setDraft(structuredClone(activeSensitivityProfile));
  }, [activeSensitivityProfile]);

  const playerReports = activePlayer
    ? gameplayReports.filter((r) => r.playerId === activePlayer.id)
    : [];

  useEffect(() => {
    if (playerReports.length >= 2) {
      if (!beforeClipId) setBeforeClipId(playerReports[1].id);
      if (!afterClipId) setAfterClipId(playerReports[0].id);
    }
  }, [playerReports, beforeClipId, afterClipId]);

  if (!activePlayer || !activeDevice || !draft || !activeSensitivityProfile) {
    return <div className="p-6 text-sm text-lab-muted">Loading sensitivity profiles...</div>;
  }

  const playerProfiles = sensitivityProfiles.filter((s) => s.playerId === activePlayer.id);
  const playerHistory = sensitivityHistory.filter((h) => h.playerId === activePlayer.id);
  const playerCalibs = touchCalibrations.filter((c) => c.playerId === activePlayer.id);
  const playerOpts = optimizationRuns.filter((o) => o.playerId === activePlayer.id);
  const latestOpt = playerOpts[0] ?? null;

  const pendingDiff = computeSensitivityDiff(activeSensitivityProfile.values, draft.values);
  const hasUnsavedChanges =
    pendingDiff.some((d) => d.delta !== 0) ||
    JSON.stringify(draft.additionalSettings) !==
      JSON.stringify(activeSensitivityProfile.additionalSettings) ||
    draft.name !== activeSensitivityProfile.name ||
    draft.notes !== activeSensitivityProfile.notes;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveSensitivityChanges(draft, reason.trim() || 'Manual adjustment in Sensitivity Optimizer');
    setReason('');
    setStatusMsg('Saved configuration & logged history snapshot.');
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const handleClone = async () => {
    await cloneSensitivityProfile(draft.id, cloneName.trim() || `${draft.name} v2`);
    setCloneName('');
  };

  const handleRunOptimization = async () => {
    const run = runLocalSensitivityOptimization({
      player: activePlayer,
      device: activeDevice,
      baseline: activeSensitivityProfile,
      gameplayReports: playerReports,
      touchCalibrations: playerCalibs
    });
    await saveOptimizationRun(run);
    setStatusMsg(`Generated 3 candidate profiles after evaluating ${run.candidatesEvaluatedCount} configurations.`);
    setTimeout(() => setStatusMsg(''), 4000);
  };

  const dpiAdvice = buildDpiOptimizationAdvice(activeDevice, draft);
  const clipBefore = playerReports.find((r) => r.id === beforeClipId) ?? null;
  const clipAfter = playerReports.find((r) => r.id === afterClipId) ?? null;
  const verification =
    clipBefore && clipAfter ? evaluateRealGameplayVerification(clipBefore, clipAfter) : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-lab-border bg-lab-surface p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Sliders className="h-5 w-5 text-lab-red" />
            <h1 className="text-xl font-bold text-white">
              Engine 4: Sensitivity Optimizer (0–{draft.scaleMax})
            </h1>
          </div>
          <p className="mt-1 text-xs text-lab-muted">
            Active: <strong className="text-white">{activeSensitivityProfile.name}</strong> •{' '}
            {activeSensitivityProfile.verifiedByGameplay ? (
              <span className="text-emerald-400">Verified by Gameplay</span>
            ) : (
              <span className="text-amber-300">Unverified Baseline</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeSensitivityProfile.id}
            onChange={(e) => void setActiveSensitivityProfile(e.target.value)}
            className="rounded-lg border border-lab-border bg-lab-card px-3 py-2 font-mono text-xs text-white"
          >
            {playerProfiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} {p.verifiedByGameplay ? '✓' : ''}
              </option>
            ))}
          </select>
          {playerProfiles.length > 1 && (
            <button
              type="button"
              onClick={() => void deleteSensitivityProfile(activeSensitivityProfile.id)}
              className="rounded-lg border border-red-500/40 bg-red-500/10 p-2 text-red-400"
              title="Delete active profile"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['OPTIMIZER', '1. AI Optimizer Lab (3 Profiles)'],
            ['EDITOR', '2. Sliders, Controls, DPI & History'],
            ['VERIFICATION', '3. Real Gameplay Verification']
          ] as [OptimizerSubTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`rounded-xl border px-3.5 py-2 font-mono text-xs font-semibold transition ${
              subTab === id
                ? 'border-lab-red bg-lab-red/20 text-white'
                : 'border-lab-border bg-lab-surface text-zinc-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* TAB 1: OPTIMIZER LAB */}
      {subTab === 'OPTIMIZER' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-lab-border bg-lab-surface p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-white">
                  <Sparkles className="h-4 w-4 text-lab-cyan" />
                  Explainable Controlled Coordinate Optimizer
                </h2>
                <p className="mt-1 text-xs text-lab-muted">
                  Uses deterministic coordinate steps & identical-seed Three.js benchmarks (rule & math engine — not a trained deep ML model).
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleRunOptimization()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-lab-red px-4 py-2.5 font-mono text-xs font-semibold text-white hover:bg-lab-red/90"
              >
                <Sparkles className="h-4 w-4" />
                Run Optimization on Baseline
              </button>
            </div>

            {latestOpt ? (
              <div className="mt-4 space-y-2 rounded-xl border border-lab-border bg-lab-card p-4 text-xs">
                <div>
                  <strong className="text-lab-cyan">Diagnosed Aiming Issue:</strong>{' '}
                  <span className="text-white">{latestOpt.diagnosedProblem}</span>
                </div>
                <div className="text-zinc-300">
                  <strong>Evidence Used:</strong> {latestOpt.evidenceSourcesUsed.join(' • ')}
                </div>
                <div className="font-mono text-[11px] text-lab-muted">
                  Evaluated {latestOpt.candidatesEvaluatedCount} controlled candidates around{' '}
                  {latestOpt.baselineProfileName} ({new Date(latestOpt.createdAt).toLocaleString()})
                </div>
              </div>
            ) : (
              <p className="mt-3 text-xs text-lab-muted">
                Tap &ldquo;Run Optimization on Baseline&rdquo; to evaluate controlled candidates against your current settings, touch calibration, and gameplay clips.
              </p>
            )}
          </div>

          {latestOpt && (
            <div className="space-y-4">
              <div className="grid gap-4 lg:grid-cols-3">
                {latestOpt.recommendations.map((rec) => {
                  const isExpanded = expandedVariant === rec.variant;
                  const b = rec.simBenchmarkSummary;
                  return (
                    <div
                      key={rec.variant}
                      className={`flex flex-col justify-between rounded-2xl border p-5 ${
                        isExpanded
                          ? 'border-lab-cyan bg-lab-surface'
                          : 'border-lab-border bg-lab-surface'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-lab-red">
                            {rec.title}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                              rec.overallConfidence === 'HIGH'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : rec.overallConfidence === 'MEDIUM'
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-zinc-800 text-zinc-300'
                            }`}
                          >
                            {rec.overallConfidence} CONFIDENCE
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-zinc-300">{rec.summary}</p>

                        <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs">
                          <div className="rounded bg-lab-card p-2">
                            <div className="text-[10px] text-lab-muted">Gen</div>
                            <div className="font-bold text-white">{rec.values.general}</div>
                          </div>
                          <div className="rounded bg-lab-card p-2">
                            <div className="text-[10px] text-lab-muted">Red Dot</div>
                            <div className="font-bold text-white">{rec.values.redDot}</div>
                          </div>
                          <div className="rounded bg-lab-card p-2">
                            <div className="text-[10px] text-lab-muted">2X / 4X</div>
                            <div className="font-bold text-white">
                              {rec.values.scope2x}/{rec.values.scope4x}
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 rounded-lg border border-lab-border bg-lab-card p-2.5 font-mono text-[11px] text-zinc-300">
                          Sim Head Align: {b.baselineHeadAlignPct}% →{' '}
                          <span className="text-emerald-400">{b.candidateHeadAlignPct}%</span> •
                          Overshoot: {b.baselineOvershootDeg}° → {b.candidateOvershootDeg}°
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void applyRecommendedProfile(rec, activeSensitivityProfile).then(() =>
                              setStatusMsg(`Saved & activated ${rec.title}. Test it in Training Grounds!`)
                            )
                          }
                          className="flex-1 rounded-lg bg-lab-red px-3 py-2 font-mono text-xs font-semibold text-white"
                        >
                          Save & Activate
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedVariant(rec.variant)}
                          className="rounded-lg border border-lab-cyan/40 bg-lab-cyan/10 px-3 py-2 font-mono text-xs text-lab-cyan"
                        >
                          {isExpanded ? 'Inspecting ↓' : 'Details'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Detailed Per-Slider Evidence Table */}
              {(() => {
                const chosen =
                  latestOpt.recommendations.find((r) => r.variant === expandedVariant) ??
                  latestOpt.recommendations[0];
                return (
                  <div className="rounded-2xl border border-lab-cyan/40 bg-lab-surface p-5">
                    <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-lab-cyan">
                      Per-Setting Evidence Breakdown — {chosen.title}
                    </h3>
                    <div className="mt-3 space-y-2.5">
                      {chosen.details.map((d) => (
                        <div
                          key={d.key}
                          className="rounded-xl border border-lab-border bg-lab-card p-3.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-white">{d.label}</span>
                            <div className="font-mono">
                              <span className="text-zinc-400">{d.currentValue}</span> →{' '}
                              <span className="font-bold text-lab-cyan">{d.recommendedValue}</span>{' '}
                              <span
                                className={
                                  d.difference > 0
                                    ? 'text-emerald-400'
                                    : d.difference < 0
                                      ? 'text-amber-300'
                                      : 'text-zinc-400'
                                }
                              >
                                ({d.difference > 0 ? `+${d.difference}` : d.difference})
                              </span>
                            </div>
                          </div>
                          <div className="mt-1.5 grid gap-1 text-[11px] text-zinc-300 sm:grid-cols-2">
                            <div><strong>Reason:</strong> {d.reason}</div>
                            <div><strong>Evidence:</strong> {d.evidence}</div>
                            <div><strong>Expected Benefit:</strong> {d.expectedBenefit}</div>
                            <div><strong>Potential Downside:</strong> {d.potentialDownside}</div>
                            <div className="sm:col-span-2 text-emerald-300">
                              <strong>Testing Instructions:</strong> {d.testingInstructions}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SLIDERS, CONTROLS, DPI & HISTORY */}
      {subTab === 'EDITOR' && (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 rounded-xl border border-lab-border bg-lab-surface p-4 sm:flex-row sm:items-center">
            <input
              value={cloneName}
              onChange={(e) => setCloneName(e.target.value)}
              placeholder="New variant name (e.g. Fast One-Tap M1887 Test)"
              className="flex-1 rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
            />
            <button
              type="button"
              onClick={() => void handleClone()}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-lab-cyan/40 bg-lab-cyan/10 px-4 py-2 font-mono text-xs font-semibold text-lab-cyan"
            >
              <Copy className="h-3.5 w-3.5" /> Clone Active Profile
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <form
              onSubmit={handleSave}
              className="space-y-4 rounded-2xl border border-lab-border bg-lab-surface p-5 lg:col-span-2"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs text-zinc-300">
                  Profile Name
                  <input
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
                  />
                </label>
                <label className="text-xs text-zinc-300">
                  Fire Button Size (%)
                  <input
                    type="number"
                    min={20}
                    max={100}
                    value={draft.additionalSettings.fireButtonSizePercent}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        additionalSettings: {
                          ...draft.additionalSettings,
                          fireButtonSizePercent: Number(e.target.value)
                        }
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 font-mono text-xs text-white"
                  />
                </label>
              </div>

              <div className="space-y-3 pt-1">
                {SLIDER_META.map((item) => {
                  const val = draft.values[item.key];
                  const delta = val - activeSensitivityProfile.values[item.key];
                  return (
                    <div key={item.key} className="rounded-xl border border-lab-border bg-lab-card p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-sm font-semibold text-white">{item.label}</span>
                          <span className="ml-2 hidden text-[11px] text-lab-muted sm:inline">
                            {item.hint}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {delta !== 0 && (
                            <span
                              className={`font-mono text-xs ${
                                delta > 0 ? 'text-emerald-400' : 'text-amber-400'
                              }`}
                            >
                              {delta > 0 ? `+${delta}` : delta}
                            </span>
                          )}
                          <input
                            type="number"
                            min={0}
                            max={draft.scaleMax}
                            value={val}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                values: { ...draft.values, [item.key]: Number(e.target.value) }
                              })
                            }
                            className="w-16 rounded border border-lab-border bg-lab-bg px-2 py-1 text-right font-mono text-sm font-bold text-white"
                          />
                        </div>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={draft.scaleMax}
                        value={val}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            values: { ...draft.values, [item.key]: Number(e.target.value) }
                          })
                        }
                        className="mt-2.5 w-full cursor-pointer"
                      />
                    </div>
                  );
                })}
              </div>

              {/* Additional Controls (Verified OB56) */}
              <div className="rounded-xl border border-lab-border bg-lab-card p-4">
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-lab-cyan">
                  Additional Free Fire MAX Settings ({draft.gameVersion})
                </h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="text-xs text-zinc-300">
                    Aim Precision
                    <select
                      value={draft.additionalSettings.aimPrecision}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          additionalSettings: {
                            ...draft.additionalSettings,
                            aimPrecision: e.target.value as AdditionalGameSettings['aimPrecision']
                          }
                        })
                      }
                      className="mt-1 w-full rounded border border-lab-border bg-lab-bg px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="Default">Default</option>
                      <option value="Precise on Scope">Precise on Scope</option>
                      <option value="Full Control">Full Control</option>
                    </select>
                  </label>
                  <label className="text-xs text-zinc-300">
                    Left Fire Button
                    <select
                      value={draft.additionalSettings.leftFireButton}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          additionalSettings: {
                            ...draft.additionalSettings,
                            leftFireButton: e.target.value as AdditionalGameSettings['leftFireButton']
                          }
                        })
                      }
                      className="mt-1 w-full rounded border border-lab-border bg-lab-bg px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="Scope Only">Scope Only</option>
                      <option value="Always">Always</option>
                    </select>
                  </label>
                  <label className="text-xs text-zinc-300">
                    Graphics Quality
                    <select
                      value={draft.additionalSettings.graphicsQuality}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          additionalSettings: {
                            ...draft.additionalSettings,
                            graphicsQuality: e.target.value as AdditionalGameSettings['graphicsQuality']
                          }
                        })
                      }
                      className="mt-1 w-full rounded border border-lab-border bg-lab-bg px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="Smooth">Smooth</option>
                      <option value="Standard">Standard</option>
                      <option value="Ultra">Ultra</option>
                      <option value="Max">Max</option>
                    </select>
                  </label>
                  <label className="text-xs text-zinc-300">
                    FPS Setting
                    <select
                      value={draft.additionalSettings.fpsSetting}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          additionalSettings: {
                            ...draft.additionalSettings,
                            fpsSetting: e.target.value as AdditionalGameSettings['fpsSetting']
                          }
                        })
                      }
                      className="mt-1 w-full rounded border border-lab-border bg-lab-bg px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="Normal">Normal</option>
                      <option value="High">High</option>
                    </select>
                  </label>
                </div>

                <div className="mt-3 flex flex-wrap gap-4 text-xs text-zinc-300">
                  {(
                    [
                      ['quickWeaponSwitch', 'Quick Weapon Switch'],
                      ['quickReload', 'Quick Reload'],
                      ['holdFireToScope', 'Hold Fire to Scope'],
                      ['glooWallSmartThrow', 'Gloo Wall Smart Throw'],
                      ['shadowEnabled', 'Shadows']
                    ] as [keyof AdditionalGameSettings, string][]
                  ).map(([k, lbl]) => (
                    <label key={k} className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.additionalSettings[k])}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            additionalSettings: {
                              ...draft.additionalSettings,
                              [k]: e.target.checked
                            }
                          })
                        }
                      />
                      {lbl}
                    </label>
                  ))}
                </div>
              </div>

              <label className="block text-xs text-zinc-300">
                Change Reason
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Lowered Red Dot -5 after overshooting"
                  className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
                />
              </label>

              <button
                type="submit"
                disabled={!hasUnsavedChanges}
                className="inline-flex items-center gap-2 rounded-lg bg-lab-red px-4 py-2 font-mono text-xs font-semibold text-white disabled:opacity-40"
              >
                <Save className="h-4 w-4" /> Save & Record Snapshot
              </button>
            </form>

            {/* Right column: DPI + History */}
            <div className="space-y-6">
              <div className="rounded-2xl border border-lab-border bg-lab-surface p-5 text-xs">
                <div className="flex items-center gap-2 text-lab-cyan">
                  <Info className="h-4 w-4" />
                  <h2 className="text-sm font-semibold uppercase tracking-wider">
                    DPI Scaling Advisory
                  </h2>
                </div>
                <p className="mt-2 text-zinc-300">
                  <strong>Current:</strong> {dpiAdvice.currentDpiLabel}
                </p>
                <p className="mt-1.5 text-zinc-300">{dpiAdvice.experimentalNote}</p>
                <p className="mt-1.5 text-amber-300">{dpiAdvice.scalingWarning}</p>
                <div className="mt-2.5 rounded-lg border border-lab-border bg-lab-card p-2.5 text-[11px] text-zinc-300">
                  <strong>Restore Instructions:</strong>
                  <ul className="mt-1 space-y-1">
                    {dpiAdvice.restoreSteps.map((st) => (
                      <li key={st}>• {st}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-2xl border border-lab-border bg-lab-surface p-5">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-lab-cyan" />
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
                    Configuration History
                  </h2>
                </div>
                <div className="mt-3 max-h-[420px] space-y-3 overflow-y-auto pr-1">
                  {playerHistory.map((entry) => {
                    const diffs = computeSensitivityDiff(
                      entry.previousValues,
                      entry.newValues
                    ).filter((d) => entry.previousValues === null || d.delta !== 0);
                    return (
                      <div
                        key={entry.id}
                        className="rounded-xl border border-lab-border bg-lab-card p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-lab-cyan">
                            {entry.changeType}
                          </span>
                          <span className="font-mono text-[10px] text-lab-muted">
                            {new Date(entry.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <div className="mt-1 font-medium text-white">{entry.profileName}</div>
                        <p className="mt-0.5 text-[11px] text-zinc-300">{entry.reason}</p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {diffs.slice(0, 6).map((d) => (
                            <span
                              key={d.key}
                              className="rounded border border-lab-border bg-lab-bg px-1.5 py-0.5 font-mono text-[10px] text-zinc-300"
                            >
                              {d.label}: {d.after}
                              {entry.previousValues && d.delta !== 0
                                ? ` (${d.delta > 0 ? `+${d.delta}` : d.delta})`
                                : ''}
                            </span>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => void rollbackToHistoryEntry(entry.id)}
                          className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] text-lab-cyan hover:underline"
                        >
                          <RotateCcw className="h-3 w-3" /> Restore Snapshot
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: REAL GAMEPLAY VERIFICATION */}
      {subTab === 'VERIFICATION' && (
        <div className="space-y-4 rounded-2xl border border-lab-border bg-lab-surface p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">
              Real Gameplay Verification (Before vs. After Evidence)
            </h2>
          </div>
          <p className="text-xs text-lab-muted">
            Apply a recommended profile manually inside Free Fire MAX, record new gameplay, analyze it in Gameplay Analyzer, and compare it here. Configurations are only marked verified when actual gameplay evidence improves.
          </p>

          {playerReports.length < 2 ? (
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                You currently have {playerReports.length} analyzed clip(s). Upload at least 2 clips (Before & After sensitivity change) in Gameplay Analyzer to verify improvements!
              </span>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs text-zinc-300">
                  Before Clip (Baseline)
                  <select
                    value={beforeClipId}
                    onChange={(e) => setBeforeClipId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-lab-border bg-lab-card px-3 py-2 text-xs text-white"
                  >
                    {playerReports.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.weaponName} • {new Date(r.createdAt).toLocaleString()} ({r.metrics.headshotRatePct ?? 0}% HS)
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-zinc-300">
                  After Clip (New Sensitivity)
                  <select
                    value={afterClipId}
                    onChange={(e) => setAfterClipId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-lab-border bg-lab-card px-3 py-2 text-xs text-white"
                  >
                    {playerReports.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.weaponName} • {new Date(r.createdAt).toLocaleString()} ({r.metrics.headshotRatePct ?? 0}% HS)
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {verification && (
                <div className="space-y-3 rounded-xl border border-lab-border bg-lab-card p-4">
                  <div className="grid gap-3 sm:grid-cols-5">
                    <div className="rounded bg-lab-bg p-2.5 text-xs">
                      <div className="text-[10px] text-lab-muted">Headshot Δ</div>
                      <div className="font-mono text-base font-bold text-emerald-400">
                        {verification.headshotDeltaPct !== null
                          ? `${verification.headshotDeltaPct > 0 ? '+' : ''}${verification.headshotDeltaPct}%`
                          : '—'}
                      </div>
                    </div>
                    <div className="rounded bg-lab-bg p-2.5 text-xs">
                      <div className="text-[10px] text-lab-muted">Body-Shot Δ</div>
                      <div className="font-mono text-base font-bold text-amber-300">
                        {verification.bodyShotDeltaPct !== null
                          ? `${verification.bodyShotDeltaPct > 0 ? '+' : ''}${verification.bodyShotDeltaPct}%`
                          : '—'}
                      </div>
                    </div>
                    <div className="rounded bg-lab-bg p-2.5 text-xs">
                      <div className="text-[10px] text-lab-muted">Overshoot Δ</div>
                      <div className="font-mono text-base font-bold text-white">
                        {verification.overshootDelta}
                      </div>
                    </div>
                    <div className="rounded bg-lab-bg p-2.5 text-xs">
                      <div className="text-[10px] text-lab-muted">Undershoot Δ</div>
                      <div className="font-mono text-base font-bold text-white">
                        {verification.undershootDelta}
                      </div>
                    </div>
                    <div className="rounded bg-lab-bg p-2.5 text-xs">
                      <div className="text-[10px] text-lab-muted">Stability Δ</div>
                      <div className="font-mono text-base font-bold text-lab-cyan">
                        {verification.stabilityDelta > 0
                          ? `+${verification.stabilityDelta}`
                          : verification.stabilityDelta}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-zinc-200">{verification.verdictSummary}</p>

                  <button
                    type="button"
                    disabled={!verification.verified}
                    onClick={() =>
                      void markProfileVerifiedByGameplay(
                        activeSensitivityProfile.id,
                        verification.verdictSummary
                      ).then(() => setStatusMsg('Configuration marked VERIFIED by real gameplay!'))
                    }
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 font-mono text-xs font-semibold text-white disabled:opacity-40"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Mark &ldquo;{activeSensitivityProfile.name}&rdquo; as Verified
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
