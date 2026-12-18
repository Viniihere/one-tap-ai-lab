import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Columns2,
  Crosshair,
  Play,
  Repeat,
  Save,
  ShieldAlert,
  Shuffle,
  Square,
  Trash2,
  Wifi
} from 'lucide-react';
import { ThreeRangeCanvas } from '../components/simulator/ThreeRangeCanvas';
import {
  compareSimulationRuns,
  resolveMovementReference,
  runDeterministicBenchmark,
  summarizeSimulationTrials
} from '../engines/virtualTesting/simulationEngine';
import { SIM_WEAPONS } from '../engines/virtualTesting/weaponSimPresets';
import { useLabStore } from '../hooks/useLabStore';
import type {
  SensitivityValues,
  SimDistanceBand,
  SimScenarioConfig,
  SimulationRun,
  SimulationTrialMetric,
  TargetMovementMode
} from '../types';

const LATENCY_PRESETS = [50, 60, 70, 75];

const MOVEMENT_MODES: { value: TargetMovementMode; label: string }[] = [
  { value: 'MIXED_COMBAT', label: 'Mixed Combat (Strafe + Depth + Jump)' },
  { value: 'STRAFE_LEFT_RIGHT', label: 'Strafe Left & Right' },
  { value: 'APPROACH_RETREAT', label: 'Moving Toward & Away' },
  { value: 'ELEVATION_JUMP_CROUCH', label: 'Jumping, Crouching & Elevated' },
  { value: 'STATIONARY', label: 'Stationary Targets' }
];

export const SimulatorPage: React.FC = () => {
  const {
    activePlayer,
    sensitivityProfiles,
    activeSensitivityProfile,
    gameplayReports,
    simulationRuns,
    saveSimulationRun,
    deleteSimulationRun
  } = useLabStore();

  const [weaponId, setWeaponId] = useState(SIM_WEAPONS[0].id);
  const [selectedSensId, setSelectedSensId] = useState('');
  const [scopeKey, setScopeKey] = useState<keyof SensitivityValues>('general');
  const [refReportId, setRefReportId] = useState('AUTO_FINGERPRINT');
  const [running, setRunning] = useState(true);

  const [scenario, setScenario] = useState<SimScenarioConfig>({
    seed: 202604,
    targetCount: 2,
    targetSpeedMultiplier: 1.0,
    distanceBand: 'Mid',
    movementMode: 'MIXED_COMBAT',
    playerMoving: false,
    network: { latencyMs: 60, jitterMs: 8, packetLossPct: 0 }
  });

  const [manualTrials, setManualTrials] = useState<SimulationTrialMetric[]>([]);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState('');
  const [compareMode, setCompareMode] = useState(false);
  const [compareIdA, setCompareIdA] = useState('');
  const [compareIdB, setCompareIdB] = useState('');

  useEffect(() => {
    if (activeSensitivityProfile && !selectedSensId) {
      setSelectedSensId(activeSensitivityProfile.id);
    }
  }, [activeSensitivityProfile, selectedSensId]);

  if (!activePlayer || !activeSensitivityProfile) {
    return <div className="p-6 text-sm text-lab-muted">Loading simulator profile...</div>;
  }

  const playerSensitivities = sensitivityProfiles.filter((s) => s.playerId === activePlayer.id);
  const chosenSens =
    playerSensitivities.find((s) => s.id === selectedSensId) ?? activeSensitivityProfile;
  const weapon = SIM_WEAPONS.find((w) => w.id === weaponId) ?? SIM_WEAPONS[0];
  const playerReports = gameplayReports.filter((r) => r.playerId === activePlayer.id);
  const refReport =
    refReportId === 'AUTO_FINGERPRINT'
      ? null
      : playerReports.find((r) => r.id === refReportId) ?? null;

  const movementModel = resolveMovementReference({
    fingerprint: activePlayer.movementFingerprint,
    gameplayReport: refReport
  });

  const playerRuns = simulationRuns.filter((r) => r.playerId === activePlayer.id);
  const activeRun =
    playerRuns.find((r) => r.id === activeRunId) ?? playerRuns[0] ?? null;

  const handleRunFingerprintBenchmark = async () => {
    const run = runDeterministicBenchmark({
      playerId: activePlayer.id,
      weapon,
      sensitivityProfile: chosenSens,
      movementModel,
      scenario,
      trialCount: 12
    });
    await saveSimulationRun(run);
    setActiveRunId(run.id);
    setSavedNotice(
      `Benchmark completed (${chosenSens.name} on seed #${scenario.seed}) — Head alignment: ${run.metrics.headAlignmentPct}%`
    );
    setTimeout(() => setSavedNotice(''), 4000);
  };

  const handleSaveManualRun = async () => {
    if (manualTrials.length === 0) return;
    const run: SimulationRun = {
      id: `sim_live_${Date.now()}`,
      playerId: activePlayer.id,
      mode: 'MANUAL_LIVE_PLAY',
      weaponId: weapon.id,
      weaponName: weapon.name,
      sensitivityProfileId: chosenSens.id,
      sensitivityProfileName: chosenSens.name,
      sensitivitySnapshot: { ...chosenSens.values },
      movementReferenceLabel: 'Live Touch/Mouse Practice',
      usedRealPlayerData: true,
      scenario: { ...scenario, network: { ...scenario.network } },
      trials: manualTrials,
      metrics: summarizeSimulationTrials(manualTrials, movementModel.stabilityScore),
      createdAt: new Date().toISOString()
    };
    await saveSimulationRun(run);
    setActiveRunId(run.id);
    setManualTrials([]);
    setSavedNotice(`Saved ${run.trials.length} live range shots!`);
    setTimeout(() => setSavedNotice(''), 3500);
  };

  const runA = playerRuns.find((r) => r.id === compareIdA) ?? playerRuns[0] ?? null;
  const runB = playerRuns.find((r) => r.id === compareIdB) ?? playerRuns[1] ?? null;
  const compDiff = runA && runB ? compareSimulationRuns(runA, runB) : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-lab-border bg-lab-surface p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Crosshair className="h-5 w-5 text-lab-red" />
            <h1 className="text-xl font-bold text-white">Engine 3: Virtual One-Tap Simulator (Three.js)</h1>
          </div>
          <p className="mt-1 text-xs text-lab-muted">
            Seeded 3D aiming lab reproducing your movement habits across weapons & 50–75 ms simulated latency.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRunning((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-lab-border bg-lab-card px-3 py-2 font-mono text-xs text-white"
          >
            {running ? <Square className="h-3.5 w-3.5 text-lab-red" /> : <Play className="h-3.5 w-3.5 text-emerald-400" />}
            {running ? 'Pause Targets' : 'Resume Targets'}
          </button>
          {playerRuns.length >= 2 && (
            <button
              type="button"
              onClick={() => setCompareMode((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-lab-cyan/40 bg-lab-cyan/10 px-3 py-2 font-mono text-xs text-lab-cyan"
            >
              <Columns2 className="h-3.5 w-3.5" /> {compareMode ? 'Hide Compare' : 'Compare Runs'}
            </button>
          )}
        </div>
      </div>

      {/* Honesty Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <div>
          <strong>Independent Simulator Notice:</strong> Network delay, recoil kick, and weapon behavior here are controlled approximations. Virtual simulation results are <strong>NOT</strong> actual Free Fire MAX results, do not reproduce Garena servers, and do not guarantee real in-game headshots.
        </div>
      </div>

      {/* Interactive 3D Canvas */}
      <ThreeRangeCanvas
        running={running}
        scenario={scenario}
        sensitivityProfile={chosenSens}
        scopeKey={scopeKey}
        weapon={weapon}
        onManualTrial={(t) => setManualTrials((prev) => [t, ...prev])}
      />

      {manualTrials.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-lab-cyan/40 bg-lab-cyan/10 px-4 py-3 text-xs">
          <span className="font-mono text-white">
            Live Practice Buffer: <strong>{manualTrials.length}</strong> shots (Last deviation:{' '}
            {manualTrials[0].aimDeviationDeg}°)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handleSaveManualRun()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-lab-red px-3 py-1.5 font-mono text-xs font-semibold text-white"
            >
              <Save className="h-3.5 w-3.5" /> Save Live Shots
            </button>
            <button
              type="button"
              onClick={() => setManualTrials([])}
              className="rounded-lg border border-lab-border px-3 py-1.5 text-xs text-zinc-300"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Scenario & Reference Controls */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-lab-border bg-lab-surface p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
            Weapon, Sensitivity & Movement Reference
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-zinc-300">
              Weapon ({weapon.category})
              <select
                value={weaponId}
                onChange={(e) => {
                  const next = SIM_WEAPONS.find((w) => w.id === e.target.value);
                  setWeaponId(e.target.value);
                  if (next) setScopeKey(next.recommendedScopeKey);
                }}
                className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
              >
                {SIM_WEAPONS.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.category} • {w.effectiveRange})
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs text-zinc-300">
              Active Sensitivity Profile
              <select
                value={chosenSens.id}
                onChange={(e) => setSelectedSensId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
              >
                {playerSensitivities.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.values.general}/{s.values.redDot})
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs text-zinc-300">
              Scope / Camera Scale
              <select
                value={scopeKey}
                onChange={(e) => setScopeKey(e.target.value as keyof SensitivityValues)}
                className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
              >
                <option value="general">General ({chosenSens.values.general})</option>
                <option value="redDot">Red Dot ({chosenSens.values.redDot})</option>
                <option value="scope2x">2X Scope ({chosenSens.values.scope2x})</option>
                <option value="scope4x">4X Scope ({chosenSens.values.scope4x})</option>
                <option value="sniperScope">Sniper Scope ({chosenSens.values.sniperScope})</option>
              </select>
            </label>

            <label className="text-xs text-zinc-300">
              Movement Reference
              <select
                value={refReportId}
                onChange={(e) => setRefReportId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
              >
                <option value="AUTO_FINGERPRINT">
                  Touch Fingerprint ({activePlayer.movementFingerprint.status})
                </option>
                {playerReports.map((r) => (
                  <option key={r.id} value={r.id}>
                    Video: {r.weaponName} ({new Date(r.createdAt).toLocaleDateString()})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="rounded-xl border border-lab-border bg-lab-card p-3 text-[11px] text-zinc-300">
            <div>
              <strong className="text-lab-cyan">Weapon Note ({weapon.confidenceLevel}):</strong>{' '}
              {weapon.firingCharacteristic} {weapon.aimingStyle}
            </div>
            <div className="mt-1">
              <strong className="text-white">Movement Source:</strong> {movementModel.label} (Speed ~
              {movementModel.dragSpeedPxPerSec} px/s, Dist ~{movementModel.dragDistancePx} px)
            </div>
          </div>
        </div>

        {/* Scenario & Network */}
        <div className="space-y-4 rounded-2xl border border-lab-border bg-lab-surface p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
            Scenario, Seed & Network Simulation
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-zinc-300">
              Target Movement
              <select
                value={scenario.movementMode}
                onChange={(e) =>
                  setScenario({ ...scenario, movementMode: e.target.value as TargetMovementMode })
                }
                className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
              >
                {MOVEMENT_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs text-zinc-300">
              Distance Band
              <select
                value={scenario.distanceBand}
                onChange={(e) =>
                  setScenario({ ...scenario, distanceBand: e.target.value as SimDistanceBand })
                }
                className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
              >
                <option value="Close">Close (8–12m)</option>
                <option value="Mid">Mid (18–24m)</option>
                <option value="Long">Long (32–42m)</option>
                <option value="Mixed">Mixed Distances</option>
              </select>
            </label>

            <label className="text-xs text-zinc-300">
              Simultaneous Targets: {scenario.targetCount}
              <input
                type="range"
                min={1}
                max={4}
                value={scenario.targetCount}
                onChange={(e) => setScenario({ ...scenario, targetCount: Number(e.target.value) })}
                className="mt-2 w-full"
              />
            </label>

            <label className="text-xs text-zinc-300">
              Target Speed: {scenario.targetSpeedMultiplier.toFixed(1)}x
              <input
                type="range"
                min={0.5}
                max={2.2}
                step={0.1}
                value={scenario.targetSpeedMultiplier}
                onChange={(e) =>
                  setScenario({ ...scenario, targetSpeedMultiplier: Number(e.target.value) })
                }
                className="mt-2 w-full"
              />
            </label>
          </div>

          {/* Network Presets */}
          <div className="space-y-2 rounded-xl border border-lab-border bg-lab-card p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-lab-cyan">
                <Wifi className="h-3.5 w-3.5" /> Simulated Ping: {scenario.network.latencyMs} ms
              </span>
              <div className="flex gap-1.5">
                {LATENCY_PRESETS.map((ms) => (
                  <button
                    key={ms}
                    type="button"
                    onClick={() =>
                      setScenario({
                        ...scenario,
                        network: { ...scenario.network, latencyMs: ms }
                      })
                    }
                    className={`rounded px-2 py-1 font-mono text-[11px] ${
                      scenario.network.latencyMs === ms
                        ? 'bg-lab-red text-white'
                        : 'border border-lab-border bg-lab-bg text-zinc-300'
                    }`}
                  >
                    {ms}ms
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-[11px] text-zinc-300">
              <label>
                Jitter: ±{scenario.network.jitterMs} ms
                <input
                  type="range"
                  min={0}
                  max={40}
                  value={scenario.network.jitterMs}
                  onChange={(e) =>
                    setScenario({
                      ...scenario,
                      network: { ...scenario.network, jitterMs: Number(e.target.value) }
                    })
                  }
                  className="mt-1 w-full"
                />
              </label>
              <label>
                Packet Loss: {scenario.network.packetLossPct}%
                <input
                  type="range"
                  min={0}
                  max={15}
                  value={scenario.network.packetLossPct}
                  onChange={(e) =>
                    setScenario({
                      ...scenario,
                      network: { ...scenario.network, packetLossPct: Number(e.target.value) }
                    })
                  }
                  className="mt-1 w-full"
                />
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={scenario.playerMoving}
                onChange={(e) => setScenario({ ...scenario, playerMoving: e.target.checked })}
              />
              Moving Player Strafe
            </label>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-mono text-lab-muted">Seed:</span>
              <input
                type="number"
                value={scenario.seed}
                onChange={(e) => setScenario({ ...scenario, seed: Number(e.target.value) })}
                className="w-24 rounded border border-lab-border bg-lab-bg px-2 py-1 font-mono text-xs text-white"
              />
              <button
                type="button"
                onClick={() =>
                  setScenario({ ...scenario, seed: Math.floor(100000 + Math.random() * 899999) })
                }
                className="rounded border border-lab-border p-1.5 text-zinc-300"
                title="Randomize Seed"
              >
                <Shuffle className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleRunFingerprintBenchmark()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-lab-red px-4 py-2.5 font-mono text-xs font-semibold text-white hover:bg-lab-red/90"
          >
            <Repeat className="h-4 w-4" />
            Run Seeded 12-Shot Movement Benchmark ({chosenSens.name})
          </button>

          {savedNotice && (
            <div className="flex items-center gap-1.5 text-xs text-emerald-400">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}
        </div>
      </div>

      {/* Latest / Selected Run Metrics */}
      {activeRun && (
        <div className="rounded-2xl border border-lab-border bg-lab-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-lab-cyan" />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
                Simulation Metrics: {activeRun.sensitivityProfileName} ({activeRun.weaponName})
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={activeRun.id}
                onChange={(e) => setActiveRunId(e.target.value)}
                className="rounded-lg border border-lab-border bg-lab-card px-2.5 py-1.5 font-mono text-xs text-white"
              >
                {playerRuns.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.sensitivityProfileName} • {r.weaponName} (Seed #{r.scenario.seed})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void deleteSimulationRun(activeRun.id)}
                className="rounded-lg border border-red-500/40 bg-red-500/10 p-1.5 text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <p className="mt-1 text-[11px] text-lab-muted">
            Reference: {activeRun.movementReferenceLabel} • Ping: {activeRun.scenario.network.latencyMs}ms ±{' '}
            {activeRun.scenario.network.jitterMs}ms • Seed #{activeRun.scenario.seed}
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ['Head Alignment', `${activeRun.metrics.headAlignmentPct}%`, 'text-emerald-400'],
              ['First-Shot Acc', `${activeRun.metrics.firstShotAccuracyPct}%`, 'text-lab-cyan'],
              ['Latency-Adj Acc', `${activeRun.metrics.latencyAdjustedAccuracyPct}%`, 'text-white'],
              ['Avg Acquisition', `${activeRun.metrics.avgAcquisitionMs} ms`, 'text-white'],
              ['Consistency', `${activeRun.metrics.consistencyAcrossTrialsPct}%`, 'text-emerald-300'],
              ['Aim Deviation', `${activeRun.metrics.avgAimDeviationDeg}°`, 'text-zinc-200'],
              ['Overshoot Avg', `${activeRun.metrics.avgOvershootDeg}°`, 'text-lab-red'],
              ['Undershoot Avg', `${activeRun.metrics.avgUndershootDeg}°`, 'text-amber-300'],
              ['Corrections/Shot', `${activeRun.metrics.avgCorrectionFrequency}`, 'text-zinc-200'],
              ['Stability Score', `${activeRun.metrics.movementStabilityScore}/100`, 'text-lab-cyan']
            ].map(([label, val, colorClass]) => (
              <div key={String(label)} className="rounded-xl border border-lab-border bg-lab-card p-3">
                <div className="text-[10px] text-lab-muted">{label}</div>
                <div className={`mt-1 font-mono text-lg font-bold ${colorClass}`}>{val}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* A/B Comparison */}
      {compareMode && playerRuns.length >= 2 && (
        <div className="rounded-2xl border border-lab-cyan/40 bg-lab-surface p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-lab-cyan">
            Compare Simulation Runs (A vs. B)
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <select
              value={runA?.id ?? ''}
              onChange={(e) => setCompareIdA(e.target.value)}
              className="rounded-lg border border-lab-border bg-lab-card px-3 py-2 text-xs text-white"
            >
              {playerRuns.map((r) => (
                <option key={r.id} value={r.id}>
                  Run A: {r.sensitivityProfileName} • {r.weaponName} (#{r.scenario.seed})
                </option>
              ))}
            </select>
            <select
              value={runB?.id ?? ''}
              onChange={(e) => setCompareIdB(e.target.value)}
              className="rounded-lg border border-lab-border bg-lab-card px-3 py-2 text-xs text-white"
            >
              {playerRuns.map((r) => (
                <option key={r.id} value={r.id}>
                  Run B: {r.sensitivityProfileName} • {r.weaponName} (#{r.scenario.seed})
                </option>
              ))}
            </select>
          </div>
          {runA && runB && compDiff && (
            <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                ['Head Alignment Δ', `${compDiff.headAlignmentDeltaPct > 0 ? '+' : ''}${compDiff.headAlignmentDeltaPct}%`],
                ['First-Shot Δ', `${compDiff.firstShotDeltaPct > 0 ? '+' : ''}${compDiff.firstShotDeltaPct}%`],
                ['Acquisition Δ', `${compDiff.acquisitionDeltaMs > 0 ? '+' : ''}${compDiff.acquisitionDeltaMs} ms`],
                ['Overshoot Δ', `${compDiff.overshootDeltaDeg > 0 ? '+' : ''}${compDiff.overshootDeltaDeg}°`],
                ['Undershoot Δ', `${compDiff.undershootDeltaDeg > 0 ? '+' : ''}${compDiff.undershootDeltaDeg}°`],
                ['Consistency Δ', `${compDiff.consistencyDeltaPct > 0 ? '+' : ''}${compDiff.consistencyDeltaPct}%`]
              ].map(([lbl, val]) => (
                <div key={String(lbl)} className="rounded-lg border border-lab-border bg-lab-card p-3 text-xs">
                  <div className="text-[10px] text-lab-muted">{lbl}</div>
                  <div className="mt-1 font-mono text-base font-bold text-white">{val}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
