import React, { useState } from 'react';
import { AlertTriangle, BookOpen, CheckCircle2, Plus, RefreshCw, ShieldAlert } from 'lucide-react';
import { useLabStore } from '../hooks/useLabStore';
import type { GamePatchRecord } from '../types';

export const GameKnowledgeCenterPage: React.FC = () => {
  const {
    gamePatches,
    outdatedAudit,
    logGamePatchUpdate,
    markPatchReviewed
  } = useLabStore();

  const [showAdminForm, setShowAdminForm] = useState(false);
  const [version, setVersion] = useState('');
  const [releaseDate, setReleaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [scaleMax, setScaleMax] = useState<100 | 200>(200);
  const [weaponChanges, setWeaponChanges] = useState('');
  const [sensitivityChanges, setSensitivityChanges] = useState('');
  const [controlChanges, setControlChanges] = useState('');
  const [mechanicChanges, setMechanicChanges] = useState('');
  const [affectedWeapons, setAffectedWeapons] = useState('');
  const [affectsSensi, setAffectsSensi] = useState(false);
  const [dataSource, setDataSource] = useState('Official Garena Free Fire Patch Notes');
  const [notice, setNotice] = useState('');

  const handleSubmitPatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!version.trim()) return;

    const splitLines = (s: string) =>
      s
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);

    const newPatch: GamePatchRecord = {
      id: `patch_${Date.now()}`,
      version: version.trim().toUpperCase(),
      releaseDate,
      sensitivityScaleMax: scaleMax,
      weaponChanges: splitLines(weaponChanges),
      sensitivityChanges: splitLines(sensitivityChanges),
      controlChanges: splitLines(controlChanges),
      mechanicChanges: splitLines(mechanicChanges),
      affectedWeaponNames: affectedWeapons
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
      affectsSensitivityRecommendations: affectsSensi,
      lastVerificationDate: new Date().toISOString().slice(0, 10),
      dataSource: dataSource.trim() || 'Manual Admin Update',
      confidenceLevel: 'ADMIN_MANUAL',
      verifiedReviewed: false
    };

    await logGamePatchUpdate(newPatch);
    setVersion('');
    setWeaponChanges('');
    setSensitivityChanges('');
    setControlChanges('');
    setMechanicChanges('');
    setAffectedWeapons('');
    setAffectsSensi(false);
    setShowAdminForm(false);
    setNotice(
      `Patch ${newPatch.version} logged! Affected weapon records & recommendations are now flagged for verification.`
    );
    setTimeout(() => setNotice(''), 5000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-lab-border bg-lab-surface p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-lab-cyan" />
            <h1 className="text-xl font-bold text-white">Game Knowledge Center & Patch Guard</h1>
          </div>
          <p className="mt-1 text-xs text-lab-muted">
            Current Tracked Version: <strong className="text-lab-cyan">{outdatedAudit.latestVersion}</strong> • Scale: 0–200
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdminForm((v) => !v)}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-lab-red px-4 py-2 font-mono text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" /> Log New OB Update (Manual Admin)
        </button>
      </div>

      {/* Honest Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-xl border border-lab-cyan/30 bg-lab-cyan/10 p-3.5 text-xs text-zinc-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-lab-cyan" />
        <div>
          <strong>No Fake Live Game Integration:</strong> ONE TAP AI LAB does NOT claim live official Garena API hooks or automatic remote patch fetching. Updates are tracked from verified public patch notes and manual admin entries, flagging outdated weapon/sensitivity records until reviewed.
        </div>
      </div>

      {/* Outdated Alert */}
      {outdatedAudit.alertMessage && (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          <span>{outdatedAudit.alertMessage}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}

      {/* Manual Admin Patch Form */}
      {showAdminForm && (
        <form
          onSubmit={(e) => void handleSubmitPatch(e)}
          className="space-y-4 rounded-2xl border border-lab-cyan/40 bg-lab-card p-5"
        >
          <h2 className="text-sm font-semibold text-white">Manual Admin Update & Impact Flagger</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-xs text-zinc-300">
              Free Fire MAX Patch Version
              <input
                required
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="e.g. OB57"
                className="mt-1 w-full rounded border border-lab-border bg-lab-bg px-3 py-2 font-mono text-xs text-white"
              />
            </label>
            <label className="text-xs text-zinc-300">
              Release Date
              <input
                type="date"
                value={releaseDate}
                onChange={(e) => setReleaseDate(e.target.value)}
                className="mt-1 w-full rounded border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
              />
            </label>
            <label className="text-xs text-zinc-300">
              Sensitivity Slider Max
              <select
                value={scaleMax}
                onChange={(e) => setScaleMax(Number(e.target.value) as 100 | 200)}
                className="mt-1 w-full rounded border border-lab-border bg-lab-bg px-3 py-2 font-mono text-xs text-white"
              >
                <option value={200}>0–200 Scale</option>
                <option value={100}>0–100 Scale</option>
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-zinc-300">
              Weapon Changes (one per line)
              <textarea
                rows={2}
                value={weaponChanges}
                onChange={(e) => setWeaponChanges(e.target.value)}
                placeholder="e.g. M1887 effective range adjusted"
                className="mt-1 w-full rounded border border-lab-border bg-lab-bg p-2 text-xs text-white"
              />
            </label>
            <label className="text-xs text-zinc-300">
              Sensitivity / Aim Changes (one per line)
              <textarea
                rows={2}
                value={sensitivityChanges}
                onChange={(e) => setSensitivityChanges(e.target.value)}
                placeholder="e.g. Aim assist transition tuned"
                className="mt-1 w-full rounded border border-lab-border bg-lab-bg p-2 text-xs text-white"
              />
            </label>
            <label className="text-xs text-zinc-300">
              Control / HUD Changes (one per line)
              <textarea
                rows={2}
                value={controlChanges}
                onChange={(e) => setControlChanges(e.target.value)}
                className="mt-1 w-full rounded border border-lab-border bg-lab-bg p-2 text-xs text-white"
              />
            </label>
            <label className="text-xs text-zinc-300">
              Game Mechanic Changes (one per line)
              <textarea
                rows={2}
                value={mechanicChanges}
                onChange={(e) => setMechanicChanges(e.target.value)}
                className="mt-1 w-full rounded border border-lab-border bg-lab-bg p-2 text-xs text-white"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-zinc-300">
              Affected Weapon Names (comma-separated, or &ldquo;all&rdquo;)
              <input
                value={affectedWeapons}
                onChange={(e) => setAffectedWeapons(e.target.value)}
                placeholder="e.g. M1887, Woodpecker, Desert Eagle"
                className="mt-1 w-full rounded border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
              />
            </label>
            <label className="text-xs text-zinc-300">
              Public Source
              <input
                value={dataSource}
                onChange={(e) => setDataSource(e.target.value)}
                className="mt-1 w-full rounded border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
              />
            </label>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-amber-300">
            <input
              type="checkbox"
              checked={affectsSensi}
              onChange={(e) => setAffectsSensi(e.target.checked)}
            />
            Flag existing sensitivity recommendations for re-verification
          </label>

          <div>
            <button
              type="submit"
              className="rounded-lg bg-lab-red px-4 py-2 font-mono text-xs font-semibold text-white"
            >
              Publish Patch & Flag Affected Records
            </button>
          </div>
        </form>
      )}

      {/* Patch Timeline */}
      <div className="space-y-4">
        {gamePatches.map((patch) => (
          <div key={patch.id} className="rounded-2xl border border-lab-border bg-lab-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-lab-red/20 px-2.5 py-0.5 font-mono text-sm font-bold text-lab-red">
                  {patch.version}
                </span>
                <span className="font-mono text-xs text-zinc-300">{patch.releaseDate}</span>
                <span className="rounded bg-lab-cyan/10 px-2 py-0.5 font-mono text-[10px] text-lab-cyan">
                  0–{patch.sensitivityScaleMax} SCALE
                </span>
                <span className="rounded bg-zinc-800 px-2 py-0.5 font-mono text-[10px] text-zinc-300">
                  {patch.confidenceLevel}
                </span>
              </div>

              {!patch.verifiedReviewed ? (
                <button
                  type="button"
                  onClick={() => void markPatchReviewed(patch.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 font-mono text-xs font-semibold text-white"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Mark Patch Reviewed
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 font-mono text-xs text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Verified {patch.lastVerificationDate}
                </span>
              )}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 text-xs">
              {patch.weaponChanges.length > 0 && (
                <div className="rounded-xl border border-lab-border bg-lab-card p-3">
                  <div className="font-semibold text-white">Weapon Changes</div>
                  <ul className="mt-1 space-y-1 text-zinc-300">
                    {patch.weaponChanges.map((x) => <li key={x}>• {x}</li>)}
                  </ul>
                </div>
              )}
              {patch.sensitivityChanges.length > 0 && (
                <div className="rounded-xl border border-lab-border bg-lab-card p-3">
                  <div className="font-semibold text-white">Sensitivity Changes</div>
                  <ul className="mt-1 space-y-1 text-zinc-300">
                    {patch.sensitivityChanges.map((x) => <li key={x}>• {x}</li>)}
                  </ul>
                </div>
              )}
              {patch.controlChanges.length > 0 && (
                <div className="rounded-xl border border-lab-border bg-lab-card p-3">
                  <div className="font-semibold text-white">Control & HUD Changes</div>
                  <ul className="mt-1 space-y-1 text-zinc-300">
                    {patch.controlChanges.map((x) => <li key={x}>• {x}</li>)}
                  </ul>
                </div>
              )}
              {patch.mechanicChanges.length > 0 && (
                <div className="rounded-xl border border-lab-border bg-lab-card p-3">
                  <div className="font-semibold text-white">Mechanic Changes</div>
                  <ul className="mt-1 space-y-1 text-zinc-300">
                    {patch.mechanicChanges.map((x) => <li key={x}>• {x}</li>)}
                  </ul>
                </div>
              )}
            </div>

            <div className="mt-3 text-[11px] text-lab-muted">
              <strong>Source:</strong> {patch.dataSource}
              {patch.affectedWeaponNames.length > 0 && (
                <span> • <strong>Affected:</strong> {patch.affectedWeaponNames.join(', ')}</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
