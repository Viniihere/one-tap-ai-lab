import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Columns2,
  Copy,
  Gamepad2,
  ImagePlus,
  Plus,
  Save,
  ScanSearch,
  Trash2
} from 'lucide-react';
import {
  compareHudLayouts,
  compressScreenshotFile,
  createFourFingerClawTemplate,
  detectHudButtonsLocally,
  detectHudOverlaps
} from '../engines/hud/hudAnalyzer';
import { useLabStore } from '../hooks/useLabStore';
import type { FingerId, HudButton, HudControlType, HudLayout } from '../types';

const CONTROL_TYPES: { value: HudControlType; label: string }[] = [
  { value: 'FIRE', label: 'Fire (Right)' },
  { value: 'LEFT_FIRE', label: 'Left Fire' },
  { value: 'SCOPE', label: 'Scope' },
  { value: 'JOYSTICK', label: 'Movement Joystick' },
  { value: 'GLOO_WALL', label: 'One-Touch Gloo Wall' },
  { value: 'WEAPON_SWITCH', label: 'Quick Weapon Switch' },
  { value: 'PRIMARY_WEAPON', label: 'Primary / Gun Slots' },
  { value: 'SECONDARY_WEAPON', label: 'Secondary Weapon' },
  { value: 'JUMP', label: 'Jump' },
  { value: 'CROUCH', label: 'Crouch' },
  { value: 'PRONE', label: 'Prone' },
  { value: 'SPRINT', label: 'Sprint' },
  { value: 'MEDKIT', label: 'Medkit' },
  { value: 'BACKPACK', label: 'Backpack' },
  { value: 'RELOAD', label: 'Reload' },
  { value: 'GRENADE', label: 'Grenade' },
  { value: 'CUSTOM', label: 'Custom Control' }
];

const FINGER_COLORS: Record<FingerId, { ring: string; bg: string; label: string }> = {
  RIGHT_THUMB: { ring: 'border-lab-red', bg: 'bg-lab-red/30', label: 'Right Thumb' },
  LEFT_THUMB: { ring: 'border-lab-cyan', bg: 'bg-lab-cyan/30', label: 'Left Thumb' },
  LEFT_INDEX: { ring: 'border-emerald-400', bg: 'bg-emerald-500/30', label: 'Left Index' },
  LEFT_MIDDLE: { ring: 'border-amber-400', bg: 'bg-amber-500/30', label: 'Left Middle' },
  RIGHT_INDEX: { ring: 'border-purple-400', bg: 'bg-purple-500/30', label: 'Right Index' }
};

export const HudStudioPage: React.FC = () => {
  const {
    activePlayer,
    hudLayouts,
    activeHudLayout,
    saveHudLayout,
    setActiveHudLayout,
    deleteHudLayout
  } = useLabStore();

  const [draft, setDraft] = useState<HudLayout | null>(null);
  const [selectedBtnId, setSelectedBtnId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanNote, setScanNote] = useState('');
  const [saveFeedback, setSaveFeedback] = useState('');
  const [compareMode, setCompareMode] = useState(false);
  const [compareIdA, setCompareIdA] = useState('');
  const [compareIdB, setCompareIdB] = useState('');

  const canvasRef = useRef<HTMLDivElement>(null);

  const playerLayouts = activePlayer
    ? hudLayouts.filter((h) => h.playerId === activePlayer.id)
    : [];

  useEffect(() => {
    if (!activePlayer) return;
    if (activeHudLayout) {
      setDraft(structuredClone(activeHudLayout));
      setSelectedBtnId((prev) =>
        activeHudLayout.buttons.some((b) => b.id === prev)
          ? prev
          : activeHudLayout.buttons[0]?.id ?? null
      );
    } else if (!draft || draft.playerId !== activePlayer.id) {
      const starter = createFourFingerClawTemplate(activePlayer.id);
      setDraft(starter);
      setSelectedBtnId(starter.buttons[0]?.id ?? null);
    }
  }, [activePlayer, activeHudLayout]);

  useEffect(() => {
    if (playerLayouts.length >= 2) {
      if (!compareIdA) setCompareIdA(playerLayouts[0].id);
      if (!compareIdB) setCompareIdB(playerLayouts[1].id);
    }
  }, [playerLayouts, compareIdA, compareIdB]);

  if (!activePlayer || !draft) {
    return <div className="p-6 text-sm text-lab-muted">Initializing HUD Studio...</div>;
  }

  const updateButtons = (nextButtons: HudButton[]) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            buttons: nextButtons,
            overlaps: detectHudOverlaps(nextButtons)
          }
        : null
    );
  };

  const handleUploadScreenshot = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setScanNote('Compressing screenshot locally...');
      const { dataUrl } = await compressScreenshotFile(file);
      setDraft((prev) => (prev ? { ...prev, screenshotDataUrl: dataUrl } : null));
      setScanNote('Screenshot loaded locally. Tap "Scan Screenshot (CV + OCR)" or drag buttons manually.');
    } catch (err) {
      setScanNote(err instanceof Error ? err.message : 'Failed loading screenshot.');
    }
  };

  const handleRunLocalScan = async () => {
    if (!draft.screenshotDataUrl) return;
    setScanning(true);
    try {
      const result = await detectHudButtonsLocally(draft.screenshotDataUrl, (msg) =>
        setScanNote(msg)
      );
      if (result.buttons.length > 0) {
        updateButtons(result.buttons);
        setSelectedBtnId(result.buttons[0].id);
      }
      setScanNote(result.notes);
    } finally {
      setScanning(false);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingId || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const xPct = Number(
      Math.max(3, Math.min(97, ((e.clientX - rect.left) / rect.width) * 100)).toFixed(1)
    );
    const yPct = Number(
      Math.max(5, Math.min(95, ((e.clientY - rect.top) / rect.height) * 100)).toFixed(1)
    );
    updateButtons(
      draft.buttons.map((b) =>
        b.id === draggingId ? { ...b, xPercent: xPct, yPercent: yPct, detectionSource: 'MANUAL' } : b
      )
    );
  };

  const stopDragging = () => setDraggingId(null);

  const selectedButton = draft.buttons.find((b) => b.id === selectedBtnId) ?? null;

  const updateSelected = (patch: Partial<HudButton>) => {
    if (!selectedButton) return;
    updateButtons(
      draft.buttons.map((b) =>
        b.id === selectedButton.id ? { ...b, ...patch, detectionSource: 'MANUAL' } : b
      )
    );
  };

  const handleAddButton = () => {
    const newBtn: HudButton = {
      id: `btn_${Date.now()}`,
      type: 'CUSTOM',
      label: 'New Button',
      xPercent: 50,
      yPercent: 50,
      sizePercent: 42,
      opacityPercent: 60,
      assignedFinger: 'RIGHT_THUMB',
      detectionSource: 'MANUAL',
      confidence: 1
    };
    updateButtons([...draft.buttons, newBtn]);
    setSelectedBtnId(newBtn.id);
  };

  const handleDeleteSelected = () => {
    if (!selectedButton) return;
    const remaining = draft.buttons.filter((b) => b.id !== selectedButton.id);
    updateButtons(remaining);
    setSelectedBtnId(remaining[0]?.id ?? null);
  };

  const handleSave = async (asNew = false) => {
    const now = new Date().toISOString();
    const toSave: HudLayout = asNew
      ? {
          ...draft,
          id: `hud_${Date.now()}`,
          name: `${draft.name} (Variant)`,
          createdAt: now,
          updatedAt: now
        }
      : { ...draft, updatedAt: now };

    await saveHudLayout(toSave);
    await setActiveHudLayout(toSave.id);
    setSaveFeedback(asNew ? 'Saved new HUD layout variant.' : 'HUD layout saved locally.');
    setTimeout(() => setSaveFeedback(''), 3000);
  };

  const layoutA = playerLayouts.find((h) => h.id === compareIdA) ?? null;
  const layoutB = playerLayouts.find((h) => h.id === compareIdB) ?? null;
  const comparison = layoutA && layoutB ? compareHudLayouts(layoutA, layoutB) : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-lab-border bg-lab-surface p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Gamepad2 className="h-5 w-5 text-lab-red" />
            <h1 className="text-xl font-bold text-white">HUD Studio (Local OCR & Editor)</h1>
          </div>
          <p className="mt-1 text-xs text-lab-muted">
            Upload your Free Fire MAX HUD screenshot, drag/resize buttons, assign fingers & detect overlaps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {playerLayouts.length > 0 && (
            <select
              value={draft.id}
              onChange={(e) => void setActiveHudLayout(e.target.value)}
              className="rounded-lg border border-lab-border bg-lab-card px-3 py-2 font-mono text-xs text-white"
            >
              {playerLayouts.map((hl) => (
                <option key={hl.id} value={hl.id}>
                  {hl.name}
                </option>
              ))}
            </select>
          )}
          {playerLayouts.length >= 2 && (
            <button
              type="button"
              onClick={() => setCompareMode((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-lab-cyan/40 bg-lab-cyan/10 px-3 py-2 font-mono text-xs text-lab-cyan"
            >
              <Columns2 className="h-3.5 w-3.5" /> {compareMode ? 'Hide Compare' : 'Compare'}
            </button>
          )}
        </div>
      </div>

      {/* Upload & Scan Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-lab-border bg-lab-surface p-4">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-lab-cyan/40 bg-lab-cyan/10 px-3.5 py-2 font-mono text-xs font-semibold text-lab-cyan">
          <ImagePlus className="h-4 w-4" />
          Upload HUD Screenshot
          <input
            type="file"
            accept="image/*"
            onChange={(e) => void handleUploadScreenshot(e)}
            className="hidden"
          />
        </label>

        <button
          type="button"
          disabled={!draft.screenshotDataUrl || scanning}
          onClick={() => void handleRunLocalScan()}
          className="inline-flex items-center gap-2 rounded-lg bg-lab-red px-3.5 py-2 font-mono text-xs font-semibold text-white disabled:opacity-40"
        >
          <ScanSearch className="h-4 w-4" />
          {scanning ? 'Scanning Locally...' : 'Scan Screenshot (CV + OCR)'}
        </button>

        <button
          type="button"
          onClick={() => {
            const starter = createFourFingerClawTemplate(activePlayer.id, draft.name);
            setDraft({ ...starter, id: draft.id, screenshotDataUrl: draft.screenshotDataUrl });
            setSelectedBtnId(starter.buttons[0]?.id ?? null);
          }}
          className="rounded-lg border border-lab-border bg-lab-card px-3 py-2 font-mono text-xs text-zinc-300"
        >
          Load 4-Finger Starter
        </button>

        <button
          type="button"
          onClick={handleAddButton}
          className="inline-flex items-center gap-1 rounded-lg border border-lab-border bg-lab-card px-3 py-2 font-mono text-xs text-white"
        >
          <Plus className="h-3.5 w-3.5" /> Add Button
        </button>
      </div>

      {scanNote && (
        <div className="rounded-xl border border-lab-cyan/30 bg-lab-cyan/10 px-4 py-2.5 text-xs text-zinc-200">
          <strong>Local Analyzer:</strong> {scanNote}
        </div>
      )}

      {/* Interactive HUD Canvas */}
      <div className="rounded-2xl border border-lab-border bg-lab-surface p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <input
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            aria-label="HUD Layout Name"
            className="w-full max-w-xs rounded-lg border border-lab-border bg-lab-bg px-3 py-1.5 text-xs font-semibold text-white"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSave(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-lab-red px-3 py-1.5 font-mono text-xs font-semibold text-white"
            >
              <Save className="h-3.5 w-3.5" /> Save HUD
            </button>
            <button
              type="button"
              onClick={() => void handleSave(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-lab-cyan/40 bg-lab-cyan/10 px-3 py-1.5 font-mono text-xs text-lab-cyan"
            >
              <Copy className="h-3.5 w-3.5" /> Save New Variant
            </button>
            {playerLayouts.some((l) => l.id === draft.id) && playerLayouts.length > 1 && (
              <button
                type="button"
                onClick={() => void deleteHudLayout(draft.id)}
                className="rounded-lg border border-red-500/40 bg-red-500/10 p-1.5 text-red-400"
                title="Delete HUD Profile"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Drag Surface */}
        <div
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerUp={stopDragging}
          onPointerCancel={stopDragging}
          style={{ touchAction: 'none' }}
          className="relative aspect-[20/9] w-full select-none overflow-hidden rounded-xl border border-lab-border bg-lab-bg"
        >
          {draft.screenshotDataUrl ? (
            <img
              src={draft.screenshotDataUrl}
              alt="Uploaded Free Fire MAX HUD"
              className="pointer-events-none h-full w-full object-contain opacity-90"
            />
          ) : (
            <div className="pointer-events-none flex h-full w-full items-center justify-center text-xs text-lab-muted">
              No screenshot uploaded — drag controls below or upload your Free Fire MAX HUD screenshot
            </div>
          )}

          {draft.buttons.map((btn) => {
            const color = FINGER_COLORS[btn.assignedFinger];
            const isSelected = btn.id === selectedBtnId;
            const pxDiameter = Math.max(26, Math.round(btn.sizePercent * 0.85));
            return (
              <button
                key={btn.id}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelectedBtnId(btn.id);
                  setDraggingId(btn.id);
                  canvasRef.current?.setPointerCapture(e.pointerId);
                }}
                style={{
                  left: `${btn.xPercent}%`,
                  top: `${btn.yPercent}%`,
                  width: `${pxDiameter}px`,
                  height: `${pxDiameter}px`,
                  opacity: Math.max(0.25, btn.opacityPercent / 100),
                  transform: 'translate(-50%, -50%)'
                }}
                className={`absolute flex items-center justify-center rounded-full border-2 text-center font-mono text-[9px] font-bold leading-tight text-white shadow-lg transition-shadow ${color.ring} ${color.bg} ${
                  isSelected ? 'ring-2 ring-white ring-offset-1 ring-offset-black' : ''
                }`}
              >
                <span className="line-clamp-2 px-0.5">{btn.label}</span>
              </button>
            );
          })}
        </div>

        {/* Finger Responsibility Legend */}
        <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-zinc-300">
          <span className="font-mono text-lab-muted">FINGER LEGEND:</span>
          {(Object.keys(FINGER_COLORS) as FingerId[]).map((f) => (
            <span key={f} className="inline-flex items-center gap-1.5">
              <span className={`inline-block h-3 w-3 rounded-full border ${FINGER_COLORS[f].ring} ${FINGER_COLORS[f].bg}`} />
              {FINGER_COLORS[f].label}
            </span>
          ))}
        </div>

        {draft.overlaps.length > 0 && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              {draft.overlaps.length} button overlap(s) detected. Drag overlapping controls apart or reduce button size.
            </span>
          </div>
        )}

        {saveFeedback && (
          <div className="mt-3 flex items-center gap-2 text-xs text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            <span>{saveFeedback}</span>
          </div>
        )}
      </div>

      {/* Selected Control Editor */}
      {selectedButton && (
        <div className="rounded-2xl border border-lab-border bg-lab-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
              Edit Selected Button: {selectedButton.label}
            </h2>
            <button
              type="button"
              onClick={handleDeleteSelected}
              className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1 font-mono text-[11px] text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove Button
            </button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-xs text-zinc-300">
              Button Label
              <input
                value={selectedButton.label}
                onChange={(e) => updateSelected({ label: e.target.value })}
                className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
              />
            </label>
            <label className="text-xs text-zinc-300">
              Control Type
              <select
                value={selectedButton.type}
                onChange={(e) => updateSelected({ type: e.target.value as HudControlType })}
                className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
              >
                {CONTROL_TYPES.map((ct) => (
                  <option key={ct.value} value={ct.value}>
                    {ct.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-zinc-300">
              Assigned Finger
              <select
                value={selectedButton.assignedFinger}
                onChange={(e) => updateSelected({ assignedFinger: e.target.value as FingerId })}
                className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 text-xs text-white"
              >
                {(Object.keys(FINGER_COLORS) as FingerId[]).map((f) => (
                  <option key={f} value={f}>
                    {FINGER_COLORS[f].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-zinc-300">
              Size: {selectedButton.sizePercent}%
              <input
                type="range"
                min={20}
                max={100}
                value={selectedButton.sizePercent}
                onChange={(e) => updateSelected({ sizePercent: Number(e.target.value) })}
                className="mt-2 w-full"
              />
            </label>
            <label className="text-xs text-zinc-300">
              Opacity: {selectedButton.opacityPercent}%
              <input
                type="range"
                min={10}
                max={100}
                value={selectedButton.opacityPercent}
                onChange={(e) => updateSelected({ opacityPercent: Number(e.target.value) })}
                className="mt-2 w-full"
              />
            </label>
            <div className="grid grid-cols-2 gap-2 text-xs text-zinc-300">
              <label>
                X: {selectedButton.xPercent}%
                <input
                  type="range"
                  min={3}
                  max={97}
                  step={0.5}
                  value={selectedButton.xPercent}
                  onChange={(e) => updateSelected({ xPercent: Number(e.target.value) })}
                  className="mt-2 w-full"
                />
              </label>
              <label>
                Y: {selectedButton.yPercent}%
                <input
                  type="range"
                  min={5}
                  max={95}
                  step={0.5}
                  value={selectedButton.yPercent}
                  onChange={(e) => updateSelected({ yPercent: Number(e.target.value) })}
                  className="mt-2 w-full"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Side-by-Side HUD Comparison */}
      {compareMode && playerLayouts.length >= 2 && (
        <div className="rounded-2xl border border-lab-cyan/40 bg-lab-surface p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-lab-cyan">
            Side-by-Side HUD Comparison
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <select
              value={compareIdA}
              onChange={(e) => setCompareIdA(e.target.value)}
              className="rounded-lg border border-lab-border bg-lab-card px-3 py-2 text-xs text-white"
            >
              {playerLayouts.map((h) => (
                <option key={h.id} value={h.id}>
                  Layout A: {h.name}
                </option>
              ))}
            </select>
            <select
              value={compareIdB}
              onChange={(e) => setCompareIdB(e.target.value)}
              className="rounded-lg border border-lab-border bg-lab-card px-3 py-2 text-xs text-white"
            >
              {playerLayouts.map((h) => (
                <option key={h.id} value={h.id}>
                  Layout B: {h.name}
                </option>
              ))}
            </select>
          </div>

          {comparison && (
            <div className="mt-4 grid gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-lab-border bg-lab-card p-3 text-xs">
                <div className="text-lab-muted">Buttons (A vs B)</div>
                <div className="mt-1 font-mono text-base font-bold text-white">
                  {comparison.buttonCountA} vs {comparison.buttonCountB}
                </div>
              </div>
              <div className="rounded-lg border border-lab-border bg-lab-card p-3 text-xs">
                <div className="text-lab-muted">Overlaps (A vs B)</div>
                <div className="mt-1 font-mono text-base font-bold text-amber-300">
                  {comparison.overlapsA} vs {comparison.overlapsB}
                </div>
              </div>
              <div className="rounded-lg border border-lab-border bg-lab-card p-3 text-xs">
                <div className="text-lab-muted">Fire Size Delta</div>
                <div className="mt-1 font-mono text-base font-bold text-lab-cyan">
                  {comparison.fireSizeDelta !== null
                    ? `${comparison.fireSizeDelta > 0 ? '+' : ''}${comparison.fireSizeDelta}%`
                    : '—'}
                </div>
              </div>
              <div className="rounded-lg border border-lab-border bg-lab-card p-3 text-xs">
                <div className="text-lab-muted">Fire Shift Distance</div>
                <div className="mt-1 font-mono text-base font-bold text-white">
                  {comparison.fireDistanceShiftPct !== null
                    ? `${comparison.fireDistanceShiftPct}%`
                    : '—'}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
