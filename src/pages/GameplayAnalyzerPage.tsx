import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Columns2,
  Film,
  Play,
  Plus,
  ShieldAlert,
  Square,
  Trash2,
  Upload,
  Video
} from 'lucide-react';
import { AimTrajectoryChart } from '../components/charts/AimTrajectoryChart';
import {
  analyzeGameplayVideoLocally,
  compareGameplayReports
} from '../engines/videoAnalysis/videoAnalyzer';
import { useLabStore } from '../hooks/useLabStore';
import type {
  GameplayAnalysisReport,
  SensitivityValues,
  ShotEvent,
  ShotOutcome
} from '../types';

const WEAPONS = [
  'M1887',
  'Desert Eagle',
  'Woodpecker',
  'AC80',
  'MP40',
  'UMP',
  'Trogon',
  'M1014',
  'M590',
  'Winchester',
  'SCAR',
  'AK47',
  'Groza',
  'AWM',
  'M82B',
  'Mixed / Unknown'
];

const GAME_MODES = [
  'Training Grounds (One-Tap)',
  'Clash Squad',
  'Battle Royale (Full Map)',
  'Custom 1v1 Room'
];

const OUTCOMES: { value: ShotOutcome; label: string }[] = [
  { value: 'HEADSHOT', label: 'Headshot (One-Tap)' },
  { value: 'BODY_SHOT', label: 'Body Shot' },
  { value: 'OVERSHOOT', label: 'Overshoot (Too High)' },
  { value: 'UNDERSHOOT', label: 'Undershoot (Too Low)' },
  { value: 'MISS_RECOIL', label: 'Missed / Recoil Spread' },
  { value: 'UNCLASSIFIED', label: 'Unclassified' }
];

export const GameplayAnalyzerPage: React.FC = () => {
  const {
    activePlayer,
    activeSensitivityProfile,
    gameplayReports,
    saveGameplayReport,
    updateGameplayReport,
    deleteGameplayReport
  } = useLabStore();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [weaponName, setWeaponName] = useState('M1887');
  const [gameMode, setGameMode] = useState(GAME_MODES[0]);
  const [sensiInput, setSensiInput] = useState<SensitivityValues>({
    general: 168,
    redDot: 170,
    scope2x: 150,
    scope4x: 138,
    sniperScope: 82,
    freeLook: 135
  });
  const [notes, setNotes] = useState('');
  const [sampleFps, setSampleFps] = useState(6);
  const [maxSeconds, setMaxSeconds] = useState(45);

  const [processing, setProcessing] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const [activeReportId, setActiveReportId] = useState<string | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  const [compareIdA, setCompareIdA] = useState('');
  const [compareIdB, setCompareIdB] = useState('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (activeSensitivityProfile) {
      setSensiInput({ ...activeSensitivityProfile.values });
    }
  }, [activeSensitivityProfile]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const playerReports = activePlayer
    ? gameplayReports.filter((r) => r.playerId === activePlayer.id)
    : [];

  useEffect(() => {
    if (!activeReportId && playerReports.length > 0) {
      setActiveReportId(playerReports[0].id);
    }
    if (playerReports.length >= 2) {
      if (!compareIdA) setCompareIdA(playerReports[0].id);
      if (!compareIdB) setCompareIdB(playerReports[1].id);
    }
  }, [playerReports, activeReportId, compareIdA, compareIdB]);

  if (!activePlayer) {
    return <div className="p-6 text-sm text-lab-muted">Loading player profile...</div>;
  }

  const activeReport: GameplayAnalysisReport | null =
    playerReports.find((r) => r.id === activeReportId) ?? playerReports[0] ?? null;

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setErrorMsg('');
  };

  const handleStartAnalysis = async () => {
    if (!selectedFile) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setProcessing(true);
    setProgressPct(0);
    setErrorMsg('');
    setStatusText('Starting local chunked analysis...');

    try {
      const report = await analyzeGameplayVideoLocally({
        file: selectedFile,
        playerId: activePlayer.id,
        weaponName,
        gameMode,
        sensitivitySnapshot: sensiInput,
        sensitivityProfileId: activeSensitivityProfile?.id ?? null,
        notes,
        sampleFps,
        maxSecondsToAnalyze: maxSeconds,
        signal: controller.signal,
        onProgress: (pct, msg) => {
          setProgressPct(pct);
          setStatusText(msg);
        }
      });

      const saved = await saveGameplayReport(report);
      setActiveReportId(saved.id);
      setSavedNotice('Gameplay analysis saved locally & Movement Fingerprint updated!');
      setTimeout(() => setSavedNotice(''), 4000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Video analysis failed.');
    } finally {
      setProcessing(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const jumpToTimestamp = (sec: number) => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = Math.max(0, sec);
    videoRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleShotOutcomeChange = async (shotId: string, outcome: ShotOutcome) => {
    if (!activeReport) return;
    const updatedShots = activeReport.shots.map((s) =>
      s.id === shotId ? { ...s, outcome, source: 'USER_ANNOTATED' as const, confidence: 1 } : s
    );
    await updateGameplayReport({ ...activeReport, shots: updatedShots });
  };

  const handleDeleteShot = async (shotId: string) => {
    if (!activeReport) return;
    const updatedShots = activeReport.shots.filter((s) => s.id !== shotId);
    await updateGameplayReport({ ...activeReport, shots: updatedShots });
  };

  const handleAddManualShot = async () => {
    if (!activeReport) return;
    const t = Number((videoRef.current?.currentTime ?? 0).toFixed(2));
    const newShot: ShotEvent = {
      id: `shot_man_${Date.now()}`,
      timestampSec: t,
      outcome: 'HEADSHOT',
      source: 'USER_ANNOTATED',
      estDragDirection: 'VERTICAL',
      estPreFireDragPx: 0,
      estPostFireOvershootPx: 0,
      estPreFireDurationMs: 0,
      movingWhileShooting: false,
      confidence: 1,
      note: 'Player-marked shot event',
      annotatedFrameDataUrl: null
    };
    const nextShots = [...activeReport.shots, newShot].sort(
      (a, b) => a.timestampSec - b.timestampSec
    );
    await updateGameplayReport({ ...activeReport, shots: nextShots });
  };

  const reportA = playerReports.find((r) => r.id === compareIdA) ?? null;
  const reportB = playerReports.find((r) => r.id === compareIdB) ?? null;
  const diff = reportA && reportB ? compareGameplayReports(reportA, reportB) : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-lab-border bg-lab-surface p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Video className="h-5 w-5 text-lab-red" />
            <h1 className="text-xl font-bold text-white">Gameplay Analyzer (Local Video CV)</h1>
          </div>
          <p className="mt-1 text-xs text-lab-muted">
            Analyze MP4/MOV recordings locally on your Nothing Phone 2 — zero cloud video uploads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {playerReports.length > 0 && (
            <select
              value={activeReport?.id ?? ''}
              onChange={(e) => setActiveReportId(e.target.value)}
              className="rounded-lg border border-lab-border bg-lab-card px-3 py-2 font-mono text-xs text-white"
            >
              {playerReports.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.weaponName} • {new Date(r.createdAt).toLocaleDateString()} ({r.metrics.totalShots} shots)
                </option>
              ))}
            </select>
          )}
          {playerReports.length >= 2 && (
            <button
              type="button"
              onClick={() => setCompareMode((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-lab-cyan/40 bg-lab-cyan/10 px-3 py-2 font-mono text-xs text-lab-cyan"
            >
              <Columns2 className="h-3.5 w-3.5" /> {compareMode ? 'Hide Compare' : 'Compare 2 Clips'}
            </button>
          )}
        </div>
      </div>

      {/* Transparency Banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <div>
          <strong>Measured vs. Estimated Transparency:</strong> Normal screen recordings do NOT expose raw finger touch coordinates or Garena hitboxes. File length, timestamps, and your manual shot tags are <strong>directly measured</strong>; camera drag vectors, firing spikes, and hit-color markers are <strong>CV estimates</strong> that you can refine manually below.
        </div>
      </div>

      {/* Upload & Setup Workflow */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-lab-border bg-lab-surface p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
            1. Load Clip & Context
          </h2>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-lab-cyan/40 bg-lab-cyan/10 px-4 py-2 font-mono text-xs font-semibold text-lab-cyan">
              <Upload className="h-4 w-4" />
              Choose MP4 / MOV Video
              <input
                type="file"
                accept="video/mp4,video/quicktime,video/webm,video/*"
                onChange={handleFileSelected}
                className="hidden"
              />
            </label>
            {selectedFile && (
              <span className="font-mono text-xs text-zinc-300">
                {selectedFile.name} ({(selectedFile.size / (1024 * 1024)).toFixed(1)} MB)
              </span>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-zinc-300">
              Weapon Used
              <select
                value={weaponName}
                onChange={(e) => setWeaponName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
              >
                {WEAPONS.map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-zinc-300">
              Game Mode / Scenario
              <select
                value={gameMode}
                onChange={(e) => setGameMode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
              >
                {GAME_MODES.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-zinc-300">
              Sampling Speed (FPS)
              <select
                value={sampleFps}
                onChange={(e) => setSampleFps(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
              >
                <option value={4}>4 FPS (Fastest on mobile)</option>
                <option value={6}>6 FPS (Balanced)</option>
                <option value={10}>10 FPS (High detail)</option>
              </select>
            </label>
            <label className="text-xs text-zinc-300">
              Analyze Window
              <select
                value={maxSeconds}
                onChange={(e) => setMaxSeconds(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
              >
                <option value={20}>First 20 seconds</option>
                <option value={45}>First 45 seconds</option>
                <option value={90}>First 90 seconds</option>
                <option value={180}>Up to 3 minutes</option>
              </select>
            </label>
          </div>

          {/* Sensitivity Snapshot */}
          <div>
            <div className="mb-1.5 text-xs text-zinc-300">Sensitivity Used in Clip (0–200)</div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {(
                [
                  ['general', 'Gen'],
                  ['redDot', 'Red'],
                  ['scope2x', '2X'],
                  ['scope4x', '4X'],
                  ['sniperScope', 'Snip'],
                  ['freeLook', 'Look']
                ] as [keyof SensitivityValues, string][]
              ).map(([k, lbl]) => (
                <label key={k} className="text-[10px] text-lab-muted">
                  {lbl}
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={sensiInput[k]}
                    onChange={(e) =>
                      setSensiInput({ ...sensiInput, [k]: Number(e.target.value) })
                    }
                    className="mt-0.5 w-full rounded border border-lab-border bg-lab-bg px-2 py-1 font-mono text-xs text-white"
                  />
                </label>
              ))}
            </div>
          </div>

          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes (e.g. M1887 close-range drag feeling too high)"
            className="w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
          />

          <div className="flex flex-wrap items-center gap-3">
            {!processing ? (
              <button
                type="button"
                disabled={!selectedFile}
                onClick={() => void handleStartAnalysis()}
                className="inline-flex items-center gap-2 rounded-lg bg-lab-red px-4 py-2 font-mono text-xs font-semibold text-white disabled:opacity-40"
              >
                <Play className="h-4 w-4" /> Start Local Analysis
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center gap-2 rounded-lg border border-red-500/50 bg-red-500/20 px-4 py-2 font-mono text-xs font-semibold text-red-300"
              >
                <Square className="h-3.5 w-3.5" /> Cancel
              </button>
            )}
          </div>

          {(processing || progressPct > 0) && (
            <div className="space-y-1">
              <div className="flex justify-between font-mono text-[11px] text-lab-cyan">
                <span>{statusText}</span>
                <span>{progressPct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-lab-bg">
                <div
                  style={{ width: `${progressPct}%` }}
                  className="h-full bg-lab-red transition-all"
                />
              </div>
            </div>
          )}

          {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}
          {savedNotice && (
            <div className="flex items-center gap-1.5 text-xs text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              <span>{savedNotice}</span>
            </div>
          )}
        </div>

        {/* Video Preview */}
        <div className="flex flex-col justify-between rounded-2xl border border-lab-border bg-lab-surface p-5">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
              2. Video Preview & Timestamp Jump
            </h2>
            <p className="mt-1 text-xs text-lab-muted">
              Video plays locally from phone storage. Pause on any shot to add a manual marker.
            </p>
          </div>

          <div className="mt-3 overflow-hidden rounded-xl border border-lab-border bg-black">
            {previewUrl ? (
              <video
                ref={videoRef}
                src={previewUrl}
                controls
                playsInline
                className="max-h-64 w-full"
              />
            ) : (
              <div className="flex h-52 items-center justify-center p-4 text-center text-xs text-lab-muted">
                Load an MP4/MOV clip on the left to preview playback and jump directly to shot timestamps.
              </div>
            )}
          </div>

          {activeReport && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={!previewUrl}
                onClick={() => void handleAddManualShot()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-lab-cyan/40 bg-lab-cyan/10 px-3 py-1.5 font-mono text-xs text-lab-cyan disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" /> Mark Shot at Current Time
              </button>
              <button
                type="button"
                onClick={() => void deleteGameplayReport(activeReport.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 font-mono text-xs text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete Report
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Active Report Results */}
      {activeReport && (
        <div className="space-y-6">
          {/* Metrics */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl border border-lab-border bg-lab-card p-3.5">
              <div className="text-[11px] text-lab-muted">Headshot Rate</div>
              <div className="mt-1 font-mono text-xl font-bold text-emerald-400">
                {activeReport.metrics.headshotRatePct !== null
                  ? `${activeReport.metrics.headshotRatePct}%`
                  : '—'}
              </div>
              <div className="text-[10px] text-lab-muted">
                {activeReport.metrics.headshotCount} / {activeReport.metrics.totalShots} shots
              </div>
            </div>
            <div className="rounded-xl border border-lab-border bg-lab-card p-3.5">
              <div className="text-[11px] text-lab-muted">Body-Shot Rate</div>
              <div className="mt-1 font-mono text-xl font-bold text-amber-300">
                {activeReport.metrics.bodyShotRatePct !== null
                  ? `${activeReport.metrics.bodyShotRatePct}%`
                  : '—'}
              </div>
              <div className="text-[10px] text-lab-muted">
                {activeReport.metrics.bodyShotCount} body hits
              </div>
            </div>
            <div className="rounded-xl border border-lab-border bg-lab-card p-3.5">
              <div className="text-[11px] text-lab-muted">Overshoot / Undershoot</div>
              <div className="mt-1 font-mono text-xl font-bold text-lab-red">
                {activeReport.metrics.overshootCount} / {activeReport.metrics.undershootCount}
              </div>
              <div className="text-[10px] text-lab-muted">Estimated drag errors</div>
            </div>
            <div className="rounded-xl border border-lab-border bg-lab-card p-3.5">
              <div className="text-[11px] text-lab-muted">Est. Aim Stability</div>
              <div className="mt-1 font-mono text-xl font-bold text-lab-cyan">
                {activeReport.metrics.aimStabilityScore}/100
              </div>
              <div className="text-[10px] text-lab-muted">
                Avg Speed: {activeReport.metrics.avgEstDragSpeed}
              </div>
            </div>
            <div className="rounded-xl border border-lab-border bg-lab-card p-3.5">
              <div className="text-[11px] text-lab-muted">Moving Shots</div>
              <div className="mt-1 font-mono text-xl font-bold text-white">
                {activeReport.metrics.movingShotPct}%
              </div>
              <div className="text-[10px] text-lab-muted">
                {activeReport.videoWidth}×{activeReport.videoHeight} • {activeReport.sampleFps} FPS pass
              </div>
            </div>
          </div>

          {/* Aim Trajectory Chart */}
          <AimTrajectoryChart
            samples={activeReport.samples}
            shots={activeReport.shots}
            onSelectTimestamp={jumpToTimestamp}
          />

          {/* Diagnoses */}
          <div className="rounded-2xl border border-lab-border bg-lab-surface p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
              Recurring Aiming Diagnoses
            </h2>
            <div className="mt-3 space-y-2.5">
              {activeReport.diagnoses.map((d) => (
                <div
                  key={d.id}
                  className="rounded-xl border border-lab-border bg-lab-card p-3.5 text-xs"
                >
                  <div className="flex items-center gap-2 font-semibold text-white">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
                    <span>{d.issue}</span>
                    <span className="ml-auto rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-lab-cyan">
                      {d.severity}
                    </span>
                  </div>
                  <p className="mt-1 text-zinc-300">{d.evidence}</p>
                  <p className="mt-1 text-emerald-300">
                    <strong>Hint:</strong> {d.recommendationHint}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Annotated Frames */}
          {activeReport.shots.some((s) => s.annotatedFrameDataUrl) && (
            <div className="rounded-2xl border border-lab-border bg-lab-surface p-5">
              <div className="flex items-center gap-2">
                <Film className="h-4 w-4 text-lab-cyan" />
                <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
                  Annotated Keyframes (Red Arrow = Est. Camera Drag)
                </h2>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {activeReport.shots
                  .filter((s) => s.annotatedFrameDataUrl)
                  .map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => jumpToTimestamp(s.timestampSec)}
                      className="overflow-hidden rounded-xl border border-lab-border bg-lab-card text-left hover:border-lab-cyan"
                    >
                      <img
                        src={s.annotatedFrameDataUrl ?? ''}
                        alt={`Shot at ${s.timestampSec}s`}
                        className="w-full"
                      />
                      <div className="p-2 font-mono text-[10px] text-zinc-300">
                        {s.timestampSec}s • {s.estDragDirection} • {s.outcome}
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          )}

          {/* Shot Timeline & Manual Correction */}
          <div className="rounded-2xl border border-lab-border bg-lab-surface p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
              Shot Event Timeline & Manual Tagging ({activeReport.shots.length})
            </h2>
            <p className="mt-1 text-xs text-lab-muted">
              Verify or correct CV guesses below — totals and your Movement Fingerprint update immediately.
            </p>
            <div className="mt-3 space-y-2">
              {activeReport.shots.map((shot) => (
                <div
                  key={shot.id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-lab-border bg-lab-card p-3 text-xs sm:flex-row sm:items-center"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => jumpToTimestamp(shot.timestampSec)}
                      className="font-mono font-bold text-lab-cyan hover:underline"
                    >
                      @{shot.timestampSec.toFixed(2)}s
                    </button>
                    <span className="ml-2 rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                      {shot.source}
                    </span>
                    <span className="ml-2 text-zinc-300">
                      {shot.estDragDirection} • {shot.movingWhileShooting ? 'Moving' : 'Still'}
                    </span>
                    <div className="mt-0.5 text-[11px] text-lab-muted">{shot.note}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={shot.outcome}
                      onChange={(e) =>
                        void handleShotOutcomeChange(shot.id, e.target.value as ShotOutcome)
                      }
                      className="rounded-lg border border-lab-border bg-lab-bg px-2.5 py-1.5 font-mono text-xs text-white"
                    >
                      {OUTCOMES.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => void handleDeleteShot(shot.id)}
                      className="rounded-lg border border-red-500/40 bg-red-500/10 p-1.5 text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Side-by-Side Comparison */}
      {compareMode && playerReports.length >= 2 && (
        <div className="rounded-2xl border border-lab-cyan/40 bg-lab-surface p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-lab-cyan">
            Side-by-Side Gameplay Comparison (Before vs. After)
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <select
              value={compareIdA}
              onChange={(e) => setCompareIdA(e.target.value)}
              className="rounded-lg border border-lab-border bg-lab-card px-3 py-2 text-xs text-white"
            >
              {playerReports.map((r) => (
                <option key={r.id} value={r.id}>
                  Session A: {r.weaponName} ({new Date(r.createdAt).toLocaleString()})
                </option>
              ))}
            </select>
            <select
              value={compareIdB}
              onChange={(e) => setCompareIdB(e.target.value)}
              className="rounded-lg border border-lab-border bg-lab-card px-3 py-2 text-xs text-white"
            >
              {playerReports.map((r) => (
                <option key={r.id} value={r.id}>
                  Session B: {r.weaponName} ({new Date(r.createdAt).toLocaleString()})
                </option>
              ))}
            </select>
          </div>
          {reportA && reportB && diff && (
            <div className="mt-4 grid gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-lab-border bg-lab-card p-3 text-xs">
                <div className="text-lab-muted">Headshot % Change</div>
                <div className="mt-1 font-mono text-base font-bold text-emerald-400">
                  {diff.headshotDeltaPct !== null
                    ? `${diff.headshotDeltaPct > 0 ? '+' : ''}${diff.headshotDeltaPct}%`
                    : '—'}
                </div>
                <div className="text-[10px] text-lab-muted">
                  {reportA.metrics.headshotRatePct ?? '—'}% → {reportB.metrics.headshotRatePct ?? '—'}%
                </div>
              </div>
              <div className="rounded-lg border border-lab-border bg-lab-card p-3 text-xs">
                <div className="text-lab-muted">Body-Shot % Change</div>
                <div className="mt-1 font-mono text-base font-bold text-amber-300">
                  {diff.bodyShotDeltaPct !== null
                    ? `${diff.bodyShotDeltaPct > 0 ? '+' : ''}${diff.bodyShotDeltaPct}%`
                    : '—'}
                </div>
              </div>
              <div className="rounded-lg border border-lab-border bg-lab-card p-3 text-xs">
                <div className="text-lab-muted">Overshoot / Undershoot Δ</div>
                <div className="mt-1 font-mono text-base font-bold text-white">
                  {diff.overshootDelta} / {diff.undershootDelta}
                </div>
              </div>
              <div className="rounded-lg border border-lab-border bg-lab-card p-3 text-xs">
                <div className="text-lab-muted">Stability Delta</div>
                <div className="mt-1 font-mono text-base font-bold text-lab-cyan">
                  {diff.stabilityDelta > 0 ? `+${diff.stabilityDelta}` : diff.stabilityDelta}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
