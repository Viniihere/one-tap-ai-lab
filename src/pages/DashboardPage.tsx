import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cpu,
  Crosshair,
  Gamepad2,
  Gauge,
  Plus,
  Shield,
  Sliders,
  Smartphone,
  Sparkles,
  Video
} from 'lucide-react';
import { MetricCard } from '../components/common/MetricCard';
import { useLabStore } from '../hooks/useLabStore';
import type { NavigationTab, PlaystyleClaw } from '../types';

export const DashboardPage: React.FC<{ onNavigate: (tab: NavigationTab) => void }> = ({
  onNavigate
}) => {
  const {
    activePlayer,
    activeDevice,
    activeSensitivityProfile,
    activeHudLayout,
    gameplayReports,
    simulationRuns,
    optimizationRuns,
    sensitivityHistory,
    outdatedAudit,
    createPlayerProfile
  } = useLabStore();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [callsign, setCallsign] = useState('');
  const [playstyle, setPlaystyle] = useState<PlaystyleClaw>('4-finger-claw');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [ramGb, setRamGb] = useState(8);
  const [storageGb, setStorageGb] = useState(128);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!callsign.trim() || !brand.trim() || !model.trim()) return;
    await createPlayerProfile({ callsign, playstyle, brand, model, ramGb, storageGb });
    setCallsign(''); setBrand(''); setModel(''); setShowCreateForm(false);
  };

  if (!activePlayer || !activeDevice || !activeSensitivityProfile) {
    return <div className="p-6 text-sm text-lab-muted">Loading profile state...</div>;
  }

  const playerHistoryCount = sensitivityHistory.filter((h) => h.playerId === activePlayer.id).length;
  const playerReports = gameplayReports.filter((r) => r.playerId === activePlayer.id);
  const playerRuns = simulationRuns.filter((r) => r.playerId === activePlayer.id);
  const playerOpts = optimizationRuns.filter((o) => o.playerId === activePlayer.id);
  const latestReport = playerReports[0] ?? null;
  const latestRun = playerRuns[0] ?? null;
  const latestOpt = playerOpts[0] ?? null;
  const fp = activePlayer.movementFingerprint;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-lab-border bg-lab-surface p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
              ALL 4 ENGINES LIVE • {outdatedAudit.latestVersion} READY
            </span>
            <span className="rounded bg-lab-cyan/10 px-2 py-0.5 font-mono text-[11px] text-lab-cyan">
              {activePlayer.game} • {activePlayer.gameVersion}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">{activePlayer.callsign}</h1>
          <p className="mt-1 text-xs text-lab-muted">
            {activeDevice.label} • Playstyle: {activePlayer.playstyle} • Target Ping:{' '}
            {activePlayer.preferredNetworkMs.min}–{activePlayer.preferredNetworkMs.max} ms
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-lab-cyan/40 bg-lab-cyan/10 px-4 py-2 font-mono text-xs font-semibold text-lab-cyan hover:bg-lab-cyan/20"
        >
          <Plus className="h-4 w-4" /> New Player Profile
        </button>
      </div>

      {outdatedAudit.alertMessage && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>{outdatedAudit.alertMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('knowledge')}
            className="shrink-0 rounded-lg border border-amber-400/50 bg-black/30 px-3 py-1.5 font-mono text-[11px] text-amber-200"
          >
            Review Patch
          </button>
        </div>
      )}

      {showCreateForm && (
        <form
          onSubmit={handleCreate}
          className="grid gap-4 rounded-2xl border border-lab-cyan/40 bg-lab-card p-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          <div className="sm:col-span-2 lg:col-span-3">
            <h2 className="text-sm font-semibold text-white">Create Local Player & Device Profile</h2>
            <p className="text-xs text-lab-muted">Stored strictly in your browser IndexedDB.</p>
          </div>
          <label className="text-xs text-zinc-300">
            Player Callsign
            <input required value={callsign} onChange={(e) => setCallsign(e.target.value)} placeholder="e.g. Striker_IND" className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-sm text-white" />
          </label>
          <label className="text-xs text-zinc-300">
            Playstyle
            <select value={playstyle} onChange={(e) => setPlaystyle(e.target.value as PlaystyleClaw)} className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-sm text-white">
              <option value="2-finger">2-Finger Thumb</option>
              <option value="3-finger">3-Finger Claw</option>
              <option value="4-finger-claw">4-Finger Claw</option>
              <option value="5-finger-claw">5-Finger Claw</option>
            </select>
          </label>
          <label className="text-xs text-zinc-300">
            Phone Brand
            <input required value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="e.g. OnePlus / Samsung" className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-sm text-white" />
          </label>
          <label className="text-xs text-zinc-300">
            Phone Model
            <input required value={model} onChange={(e) => setModel(e.target.value)} placeholder="e.g. Neo 9 Pro" className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-sm text-white" />
          </label>
          <label className="text-xs text-zinc-300">
            RAM (GB)
            <input type="number" min={2} max={24} value={ramGb} onChange={(e) => setRamGb(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-sm text-white" />
          </label>
          <label className="text-xs text-zinc-300">
            Storage (GB)
            <input type="number" min={32} max={1024} value={storageGb} onChange={(e) => setStorageGb(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-sm text-white" />
          </label>
          <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
            <button type="submit" className="rounded-lg bg-lab-red px-4 py-2 font-mono text-xs font-semibold text-white">Save Profile Locally</button>
            <button type="button" onClick={() => setShowCreateForm(false)} className="rounded-lg border border-lab-border px-4 py-2 text-xs text-zinc-300">Cancel</button>
          </div>
        </form>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Device Confidence"
          value={`${activeDevice.confidenceScore}%`}
          subtitle={`${activeDevice.refreshRateHz.value ?? '?'}Hz • ${activeDevice.touchSamplingHz.value ?? '?'}Hz Touch`}
          accent="cyan"
          icon={<Smartphone className="h-4 w-4" />}
        />
        <MetricCard
          title="General / Red Dot"
          value={`${activeSensitivityProfile.values.general} / ${activeSensitivityProfile.values.redDot}`}
          subtitle={
            activeSensitivityProfile.verifiedByGameplay
              ? 'Gameplay Verified ✓'
              : `Unverified • ${playerHistoryCount} snapshots`
          }
          accent="red"
          icon={<Sliders className="h-4 w-4" />}
        />
        <MetricCard
          title="Movement Fingerprint"
          value={fp.avgDragSpeedPxPerSec ? `${fp.avgDragSpeedPxPerSec} px/s` : fp.status}
          subtitle={
            fp.calibrationConsistencyPct !== null
              ? `${fp.sampleCount} samples • ${fp.calibrationConsistencyPct}% consistency`
              : 'Calibrate in Device Intelligence'
          }
          icon={<Crosshair className="h-4 w-4" />}
        />
        <MetricCard
          title="Optimization / Sim"
          value={
            latestOpt
              ? `${latestOpt.recommendations[0].simBenchmarkSummary.candidateHeadAlignPct}% Align`
              : latestRun
                ? `${latestRun.metrics.headAlignmentPct}% Head`
                : latestReport
                  ? `${latestReport.metrics.headshotRatePct ?? 0}% HS`
                  : 'Ready'
          }
          subtitle={
            latestOpt
              ? `${latestOpt.recommendations.length} profiles generated`
              : activeHudLayout
                ? `${activeHudLayout.buttons.length} HUD buttons mapped`
                : 'Run Sensitivity Optimizer'
          }
          icon={<Gauge className="h-4 w-4" />}
        />
      </div>

      {/* Quick Action Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <button type="button" onClick={() => onNavigate('device')} className="rounded-xl border border-lab-border bg-lab-surface p-3.5 text-left hover:border-lab-cyan/50">
          <div className="flex items-center justify-between text-lab-cyan"><Smartphone className="h-4 w-4" /><ArrowRight className="h-3.5 w-3.5" /></div>
          <div className="mt-2 text-xs font-semibold text-white">1. Calibration</div>
          <div className="mt-0.5 text-[11px] text-lab-muted">Touch swipe speed</div>
        </button>
        <button type="button" onClick={() => onNavigate('hud')} className="rounded-xl border border-lab-border bg-lab-surface p-3.5 text-left hover:border-lab-red/50">
          <div className="flex items-center justify-between text-lab-red"><Gamepad2 className="h-4 w-4" /><ArrowRight className="h-3.5 w-3.5" /></div>
          <div className="mt-2 text-xs font-semibold text-white">2. HUD Studio</div>
          <div className="mt-0.5 text-[11px] text-lab-muted">OCR & 4-finger layout</div>
        </button>
        <button type="button" onClick={() => onNavigate('analyzer')} className="rounded-xl border border-lab-border bg-lab-surface p-3.5 text-left hover:border-lab-cyan/50">
          <div className="flex items-center justify-between text-lab-cyan"><Video className="h-4 w-4" /><ArrowRight className="h-3.5 w-3.5" /></div>
          <div className="mt-2 text-xs font-semibold text-white">3. Video CV</div>
          <div className="mt-0.5 text-[11px] text-lab-muted">Analyze MP4/MOV</div>
        </button>
        <button type="button" onClick={() => onNavigate('simulator')} className="rounded-xl border border-lab-border bg-lab-surface p-3.5 text-left hover:border-lab-red/50">
          <div className="flex items-center justify-between text-lab-red"><Crosshair className="h-4 w-4" /><ArrowRight className="h-3.5 w-3.5" /></div>
          <div className="mt-2 text-xs font-semibold text-white">4. 3D Lab</div>
          <div className="mt-0.5 text-[11px] text-lab-muted">Three.js 50–75ms</div>
        </button>
        <button type="button" onClick={() => onNavigate('optimizer')} className="rounded-xl border border-lab-cyan/40 bg-lab-cyan/10 p-3.5 text-left hover:bg-lab-cyan/15">
          <div className="flex items-center justify-between text-lab-cyan"><Sparkles className="h-4 w-4" /><ArrowRight className="h-3.5 w-3.5" /></div>
          <div className="mt-2 text-xs font-semibold text-white">5. Optimizer</div>
          <div className="mt-0.5 text-[11px] text-zinc-300">3 Profiles & Verify</div>
        </button>
        <button type="button" onClick={() => onNavigate('weapons')} className="rounded-xl border border-lab-border bg-lab-surface p-3.5 text-left hover:border-lab-red/50">
          <div className="flex items-center justify-between text-lab-red"><Activity className="h-4 w-4" /><ArrowRight className="h-3.5 w-3.5" /></div>
          <div className="mt-2 text-xs font-semibold text-white">6. Weapons</div>
          <div className="mt-0.5 text-[11px] text-lab-muted">All 8 FF MAX classes</div>
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-lab-border bg-lab-surface p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Active Sensitivity Configuration</h2>
              <p className="text-xs text-lab-muted">{activeSensitivityProfile.name}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('optimizer')}
              className="inline-flex items-center gap-1 font-mono text-xs text-lab-cyan hover:underline"
            >
              Optimize <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              ['General', activeSensitivityProfile.values.general],
              ['Red Dot', activeSensitivityProfile.values.redDot],
              ['2X Scope', activeSensitivityProfile.values.scope2x],
              ['4X Scope', activeSensitivityProfile.values.scope4x],
              ['Sniper Scope', activeSensitivityProfile.values.sniperScope],
              ['Free Look', activeSensitivityProfile.values.freeLook]
            ].map(([label, val]) => (
              <div key={String(label)} className="rounded-lg border border-lab-border bg-lab-card p-3">
                <div className="text-[11px] text-lab-muted">{label}</div>
                <div className="mt-1 font-mono text-lg font-bold text-white">{val}</div>
              </div>
            ))}
          </div>
          {activeSensitivityProfile.verifiedByGameplay ? (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Verified with real before/after gameplay comparison.</span>
            </div>
          ) : (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Not yet verified by before/after gameplay clips — test recommendations in Training Grounds and verify in Sensitivity Optimizer.
              </span>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-lab-border bg-lab-surface p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Latest Optimization & Patch Status</h2>
              <p className="text-xs text-lab-muted">
                {latestOpt ? `Diagnosed: ${latestOpt.diagnosedProblem}` : `Patch ${outdatedAudit.latestVersion} active`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('knowledge')}
              className="inline-flex items-center gap-1 font-mono text-xs text-lab-cyan hover:underline"
            >
              <BookOpen className="h-3.5 w-3.5" /> Knowledge Center
            </button>
          </div>
          {latestOpt ? (
            <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
              {latestOpt.recommendations.map((rec) => (
                <div key={rec.variant} className="rounded-lg border border-lab-border bg-lab-card p-2.5">
                  <div className="font-mono text-[10px] text-lab-red">{rec.title}</div>
                  <div className="mt-1 font-mono text-sm font-bold text-white">
                    {rec.values.general}/{rec.values.redDot}
                  </div>
                  <div className="text-[10px] text-emerald-400">
                    {rec.simBenchmarkSummary.candidateHeadAlignPct}% Align
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-xs text-lab-muted">
              Open Sensitivity Optimizer to generate Balanced, Fast, and Precision One-Tap profiles, or explore weapon recoil guides in Weapon Intelligence!
            </p>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-lab-border bg-lab-surface p-5">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-lab-red" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
            Fair Play & ₹0 Local Safeguards
          </h2>
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-lab-muted">
          <Shield className="h-3.5 w-3.5 text-lab-cyan" />
          <span>
            Zero paid APIs active. Offline-friendly local architecture. All recommended settings must be applied manually inside Free Fire MAX.
          </span>
        </div>
      </div>
    </div>
  );
};
