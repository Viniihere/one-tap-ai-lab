import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Archive,
  CheckCircle2,
  Crosshair,
  Edit3,
  Plus,
  Search,
  ShieldCheck,
  X
} from 'lucide-react';
import { useLabStore } from '../hooks/useLabStore';
import type { SensitivityValues, WeaponCategory, WeaponRecord } from '../types';

const CATEGORIES: ('ALL' | WeaponCategory)[] = [
  'ALL',
  'Shotgun',
  'Pistol',
  'Marksman Rifle',
  'SMG',
  'Assault Rifle',
  'Sniper',
  'LMG',
  'Melee'
];

export const WeaponIntelligencePage: React.FC = () => {
  const {
    activePlayer,
    activeSensitivityProfile,
    weapons,
    gameplayReports,
    simulationRuns,
    outdatedAudit,
    saveWeaponRecord,
    toggleArchiveWeapon,
    verifyWeaponForLatestPatch
  } = useLabStore();

  const [category, setCategory] = useState<'ALL' | WeaponCategory>('ALL');
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(weapons[0]?.id ?? '');
  const [editing, setEditing] = useState<WeaponRecord | null>(null);
  const [statusMsg, setStatusMsg] = useState('');

  const filtered = weapons.filter((w) => {
    if (!showArchived && w.archived) return false;
    if (category !== 'ALL' && w.category !== category) return false;
    if (search.trim() && !w.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const selected =
    filtered.find((w) => w.id === selectedId) ?? filtered[0] ?? weapons[0] ?? null;

  const playerReports = activePlayer
    ? gameplayReports.filter((r) => r.playerId === activePlayer.id)
    : [];
  const playerSims = activePlayer
    ? simulationRuns.filter((r) => r.playerId === activePlayer.id)
    : [];

  const weaponClips = selected
    ? playerReports.filter((r) => r.weaponName.toLowerCase().includes(selected.name.toLowerCase()))
    : [];
  const weaponSims = selected
    ? playerSims.filter((r) => r.weaponName.toLowerCase().includes(selected.name.toLowerCase()))
    : [];

  const startAddNew = () => {
    setEditing({
      id: `wp_${Date.now()}`,
      name: '',
      category: 'Assault Rifle',
      effectiveRange: 'Mid',
      firingCharacteristics: '',
      recoilAnalysis: '',
      suggestedTechnique: '',
      scopeCompatibility: ['Red Dot', '2X Scope'],
      recommendedScopeKey: 'redDot',
      sensitivityOffsetHint: 0,
      lastVerifiedVersion: outdatedAudit.latestVersion,
      dataSource: 'Player Custom Record (Zero invented stats)',
      confidenceLevel: 'QUALITATIVE_APPROXIMATION',
      needsVerification: false,
      archived: false,
      updatedAt: new Date().toISOString()
    });
  };

  const handleSaveWeapon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim()) return;
    await saveWeaponRecord(editing);
    setSelectedId(editing.id);
    setEditing(null);
    setStatusMsg('Weapon record saved locally.');
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const getSuggestedWeaponValue = (w: WeaponRecord): number | null => {
    if (!activeSensitivityProfile) return null;
    const base = activeSensitivityProfile.values[w.recommendedScopeKey];
    return Math.max(0, Math.min(activeSensitivityProfile.scaleMax, base + w.sensitivityOffsetHint));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-lab-border bg-lab-surface p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-lab-red" />
            <h1 className="text-xl font-bold text-white">
              Weapon Intelligence Database ({weapons.filter((w) => !w.archived).length} Active)
            </h1>
          </div>
          <p className="mt-1 text-xs text-lab-muted">
            Versioned Free Fire MAX weapon explorer ({outdatedAudit.latestVersion}) — qualitative behavior only, zero invented DPS numbers.
          </p>
        </div>

        <button
          type="button"
          onClick={startAddNew}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-lab-red px-4 py-2 font-mono text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" /> Add Weapon Record
        </button>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Search & Category Tabs */}
      <div className="space-y-3 rounded-2xl border border-lab-border bg-lab-surface p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-lab-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search M1887, Desert Eagle, Woodpecker, Trogon, AWM..."
              className="w-full rounded-lg border border-lab-border bg-lab-bg py-2 pl-9 pr-3 text-xs text-white"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
            />
            Show Archived
          </label>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-lg border px-2.5 py-1.5 font-mono text-[11px] ${
                category === cat
                  ? 'border-lab-cyan bg-lab-cyan/15 text-lab-cyan'
                  : 'border-lab-border bg-lab-card text-zinc-400 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Add / Edit Modal Card */}
      {editing && (
        <form
          onSubmit={(e) => void handleSaveWeapon(e)}
          className="space-y-4 rounded-2xl border border-lab-cyan/50 bg-lab-card p-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              {weapons.some((w) => w.id === editing.id) ? `Edit ${editing.name}` : 'Add Custom / New Weapon'}
            </h2>
            <button type="button" onClick={() => setEditing(null)} className="text-zinc-400">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs text-zinc-300">
              Weapon Name
              <input
                required
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="mt-1 w-full rounded border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
              />
            </label>
            <label className="text-xs text-zinc-300">
              Category
              <select
                value={editing.category}
                onChange={(e) => setEditing({ ...editing, category: e.target.value as WeaponCategory })}
                className="mt-1 w-full rounded border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
              >
                {CATEGORIES.filter((c) => c !== 'ALL').map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-zinc-300">
              Effective Range
              <select
                value={editing.effectiveRange}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    effectiveRange: e.target.value as WeaponRecord['effectiveRange']
                  })
                }
                className="mt-1 w-full rounded border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
              >
                <option value="Close">Close</option>
                <option value="Close–Mid">Close–Mid</option>
                <option value="Mid">Mid</option>
                <option value="Long">Long</option>
              </select>
            </label>
            <label className="text-xs text-zinc-300">
              Primary Scope & Offset
              <div className="mt-1 flex gap-2">
                <select
                  value={editing.recommendedScopeKey}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      recommendedScopeKey: e.target.value as keyof SensitivityValues
                    })
                  }
                  className="flex-1 rounded border border-lab-border bg-lab-bg px-2 py-2 text-xs text-white"
                >
                  <option value="general">General</option>
                  <option value="redDot">Red Dot</option>
                  <option value="scope2x">2X Scope</option>
                  <option value="scope4x">4X Scope</option>
                  <option value="sniperScope">Sniper</option>
                </select>
                <input
                  type="number"
                  min={-25}
                  max={25}
                  value={editing.sensitivityOffsetHint}
                  onChange={(e) =>
                    setEditing({ ...editing, sensitivityOffsetHint: Number(e.target.value) })
                  }
                  className="w-16 rounded border border-lab-border bg-lab-bg px-2 py-2 font-mono text-xs text-white"
                />
              </div>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-xs text-zinc-300">
              Firing Characteristics
              <textarea
                rows={2}
                value={editing.firingCharacteristics}
                onChange={(e) => setEditing({ ...editing, firingCharacteristics: e.target.value })}
                className="mt-1 w-full rounded border border-lab-border bg-lab-bg p-2 text-xs text-white"
              />
            </label>
            <label className="text-xs text-zinc-300">
              Recoil Analysis
              <textarea
                rows={2}
                value={editing.recoilAnalysis}
                onChange={(e) => setEditing({ ...editing, recoilAnalysis: e.target.value })}
                className="mt-1 w-full rounded border border-lab-border bg-lab-bg p-2 text-xs text-white"
              />
            </label>
            <label className="text-xs text-zinc-300">
              Suggested One-Tap / Burst Technique
              <textarea
                rows={2}
                value={editing.suggestedTechnique}
                onChange={(e) => setEditing({ ...editing, suggestedTechnique: e.target.value })}
                className="mt-1 w-full rounded border border-lab-border bg-lab-bg p-2 text-xs text-white"
              />
            </label>
          </div>

          <button
            type="submit"
            className="rounded-lg bg-lab-red px-4 py-2 font-mono text-xs font-semibold text-white"
          >
            Save Weapon Record
          </button>
        </form>
      )}

      {/* Split Explorer & Weapon Detail Page */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Weapon List */}
        <div className="max-h-[600px] space-y-2 overflow-y-auto rounded-2xl border border-lab-border bg-lab-surface p-3">
          {filtered.map((w) => {
            const active = selected?.id === w.id;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => setSelectedId(w.id)}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                  active
                    ? 'border-lab-red bg-lab-red/15 text-white'
                    : 'border-lab-border bg-lab-card text-zinc-300 hover:text-white'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Crosshair className="h-3.5 w-3.5 text-lab-cyan" />
                    <span>{w.name}</span>
                    {w.archived && (
                      <span className="rounded bg-zinc-700 px-1 text-[9px] text-zinc-300">ARCHIVED</span>
                    )}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-lab-muted">
                    {w.category} • {w.effectiveRange}
                  </div>
                </div>
                <div className="text-right font-mono text-[10px]">
                  {w.needsVerification ? (
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-300">VERIFY</span>
                  ) : (
                    <span className="text-emerald-400">{w.lastVerifiedVersion}</span>
                  )}
                </div>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="p-4 text-xs text-lab-muted">No matching weapons found.</div>
          )}
        </div>

        {/* Right: Individual Weapon Information Page */}
        {selected && (
          <div className="space-y-4 rounded-2xl border border-lab-border bg-lab-surface p-5 lg:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-lab-cyan/15 px-2 py-0.5 font-mono text-[11px] text-lab-cyan">
                    {selected.category}
                  </span>
                  <span className="rounded bg-zinc-800 px-2 py-0.5 font-mono text-[11px] text-zinc-300">
                    Range: {selected.effectiveRange}
                  </span>
                  <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                    Verified: {selected.lastVerifiedVersion}
                  </span>
                </div>
                <h2 className="mt-2 text-2xl font-bold text-white">{selected.name}</h2>
              </div>

              <div className="flex flex-wrap gap-2">
                {selected.needsVerification && (
                  <button
                    type="button"
                    onClick={() => void verifyWeaponForLatestPatch(selected.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-mono text-xs text-white"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" /> Mark Verified ({outdatedAudit.latestVersion})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setEditing(structuredClone(selected))}
                  className="inline-flex items-center gap-1 rounded-lg border border-lab-cyan/40 bg-lab-cyan/10 px-3 py-1.5 font-mono text-xs text-lab-cyan"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => void toggleArchiveWeapon(selected.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-lab-border bg-lab-card px-3 py-1.5 font-mono text-xs text-zinc-300"
                >
                  <Archive className="h-3.5 w-3.5" /> {selected.archived ? 'Restore' : 'Archive'}
                </button>
              </div>
            </div>

            {selected.needsVerification && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  Flagged by Game Knowledge Center for verification against {outdatedAudit.latestVersion}.
                </span>
              </div>
            )}

            {/* Weapon-Specific Sensitivity Profile */}
            <div className="rounded-xl border border-lab-red/40 bg-lab-card p-4">
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-lab-red">
                Weapon-Specific Sensitivity Guidance
              </div>
              <div className="mt-2 grid gap-3 sm:grid-cols-3 text-xs">
                <div>
                  <div className="text-lab-muted">Primary Scale</div>
                  <div className="font-mono text-sm font-bold text-white uppercase">
                    {selected.recommendedScopeKey}
                  </div>
                </div>
                <div>
                  <div className="text-lab-muted">Relative Offset Hint</div>
                  <div className="font-mono text-sm font-bold text-lab-cyan">
                    {selected.sensitivityOffsetHint > 0
                      ? `+${selected.sensitivityOffsetHint}`
                      : selected.sensitivityOffsetHint}
                  </div>
                </div>
                <div>
                  <div className="text-lab-muted">Suggested Value (From Active)</div>
                  <div className="font-mono text-sm font-bold text-emerald-400">
                    {getSuggestedWeaponValue(selected) ?? '—'}
                  </div>
                </div>
              </div>
              <div className="mt-2 text-[11px] text-lab-muted">
                Compatible Scopes: {selected.scopeCompatibility.join(' • ')}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-xl border border-lab-border bg-lab-card p-3.5">
                <div className="font-semibold text-white">Firing Characteristics</div>
                <p className="mt-1 text-zinc-300">{selected.firingCharacteristics}</p>
              </div>
              <div className="rounded-xl border border-lab-border bg-lab-card p-3.5">
                <div className="font-semibold text-white">Recoil Analysis</div>
                <p className="mt-1 text-zinc-300">{selected.recoilAnalysis}</p>
              </div>
              <div className="rounded-xl border border-lab-border bg-lab-card p-3.5">
                <div className="font-semibold text-white">Suggested Aiming Technique</div>
                <p className="mt-1 text-emerald-300">{selected.suggestedTechnique}</p>
              </div>
            </div>

            {/* Player Performance History for this Weapon */}
            <div className="rounded-xl border border-lab-border bg-lab-card p-4 text-xs">
              <div className="font-semibold text-white">
                Your Recorded Performance History ({selected.name})
              </div>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="text-lab-muted">Analyzed Gameplay Clips ({weaponClips.length})</div>
                  {weaponClips.length > 0 ? (
                    <ul className="mt-1 space-y-1 font-mono text-[11px] text-zinc-300">
                      {weaponClips.slice(0, 4).map((c) => (
                        <li key={c.id}>
                          • {new Date(c.createdAt).toLocaleDateString()}: {c.metrics.headshotRatePct ?? 0}% HS,{' '}
                          {c.metrics.overshootCount} OS, {c.metrics.undershootCount} US
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-[11px] text-lab-muted">No gameplay clips tagged with {selected.name} yet.</p>
                  )}
                </div>
                <div>
                  <div className="text-lab-muted">3D Simulator Runs ({weaponSims.length})</div>
                  {weaponSims.length > 0 ? (
                    <ul className="mt-1 space-y-1 font-mono text-[11px] text-zinc-300">
                      {weaponSims.slice(0, 4).map((s) => (
                        <li key={s.id}>
                          • {s.sensitivityProfileName}: {s.metrics.headAlignmentPct}% Head Align,{' '}
                          {s.metrics.consistencyAcrossTrialsPct}% Consist.
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-[11px] text-lab-muted">No simulator runs saved for {selected.name} yet.</p>
                  )}
                </div>
              </div>
            </div>

            <div className="text-[11px] text-lab-muted">
              <strong>Data Source:</strong> {selected.dataSource} ({selected.confidenceLevel})
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
