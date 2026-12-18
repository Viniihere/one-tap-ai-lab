import React, { useState } from 'react';
import { Activity, Info, RefreshCw, Save, Smartphone } from 'lucide-react';
import { ProvenanceBadge } from '../components/common/StatusBadge';
import { runLiveBrowserProbe } from '../engines/deviceIntelligence/deviceProbe';
import { useLabStore } from '../hooks/useLabStore';
import type { DeviceProfile } from '../types';

export const DeviceIntelligencePage: React.FC = () => {
  const { activeDevice, attachBrowserProbe, updateDeviceProfile } = useLabStore();
  const [probing, setProbing] = useState(false);
  const [editingDpi, setEditingDpi] = useState('');
  const [editingRefresh, setEditingRefresh] = useState('');
  const [editingTouchHz, setEditingTouchHz] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  if (!activeDevice) return <div className="p-6 text-sm text-lab-muted">No active device loaded.</div>;

  const handleRunProbe = async () => {
    setProbing(true);
    try {
      const snap = await runLiveBrowserProbe(60);
      await attachBrowserProbe(activeDevice.id, snap);
    } finally {
      setProbing(false);
    }
  };

  const handleSaveManualOverrides = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated: DeviceProfile = { ...activeDevice };
    if (editingDpi.trim() !== '') {
      const parsed = Number(editingDpi);
      if (Number.isFinite(parsed) && parsed >= 300 && parsed <= 1200) {
        updated.smallestWidthDpi = { value: Math.round(parsed), provenance: 'USER_ENTERED' };
      }
    }
    if (editingRefresh.trim() !== '') {
      const parsed = Number(editingRefresh);
      if (Number.isFinite(parsed) && parsed >= 30 && parsed <= 240) {
        updated.refreshRateHz = { value: Math.round(parsed), provenance: 'USER_ENTERED' };
      }
    }
    if (editingTouchHz.trim() !== '') {
      const parsed = Number(editingTouchHz);
      if (Number.isFinite(parsed) && parsed >= 60 && parsed <= 1000) {
        updated.touchSamplingHz = { value: Math.round(parsed), provenance: 'USER_ENTERED' };
      }
    }
    await updateDeviceProfile(updated);
    setEditingDpi(''); setEditingRefresh(''); setEditingTouchHz('');
    setSavedMsg('Device profile saved to IndexedDB.');
    setTimeout(() => setSavedMsg(''), 3000);
  };

  const snap = activeDevice.browserSnapshot;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-lab-border bg-lab-surface p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-lab-cyan" />
            <h1 className="text-xl font-bold text-white">Engine 1: Device Intelligence</h1>
          </div>
          <p className="mt-1 text-xs text-lab-muted">
            {activeDevice.brand} {activeDevice.model} • Confidence: <span className="font-mono text-lab-cyan">{activeDevice.confidenceScore}%</span>
          </p>
        </div>
        <button type="button" disabled={probing} onClick={handleRunProbe} className="inline-flex items-center justify-center gap-2 rounded-lg bg-lab-red px-4 py-2 font-mono text-xs font-semibold text-white hover:bg-lab-red/90 disabled:opacity-60">
          <RefreshCw className={`h-4 w-4 ${probing ? 'animate-spin' : ''}`} />
          {probing ? 'Sampling 60 Frames...' : 'Run Live Browser Hardware Probe'}
        </button>
      </div>

      <div className="rounded-2xl border border-lab-border bg-lab-surface p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">Browser-Measured Telemetry Snapshot</h2>
          <ProvenanceBadge provenance={snap ? 'BROWSER_MEASURED' : 'UNKNOWN'} />
        </div>
        {snap ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-lab-border bg-lab-card p-3">
              <div className="text-[11px] text-lab-muted">Active Display Cadence</div>
              <div className="mt-1 font-mono text-lg font-bold text-lab-cyan">{snap.estimatedRefreshRateHz ? `${snap.estimatedRefreshRateHz} Hz` : 'Unavailable'}</div>
              <div className="text-[11px] text-lab-muted">Jitter: {snap.frameJitterMs ?? '—'} ms</div>
            </div>
            <div className="rounded-lg border border-lab-border bg-lab-card p-3">
              <div className="text-[11px] text-lab-muted">Viewport / DPR</div>
              <div className="mt-1 font-mono text-lg font-bold text-white">{snap.viewportWidthCss}×{snap.viewportHeightCss}</div>
              <div className="text-[11px] text-lab-muted">DPR: {snap.devicePixelRatio}x • Screen: {snap.screenWidthCss}×{snap.screenHeightCss}</div>
            </div>
            <div className="rounded-lg border border-lab-border bg-lab-card p-3">
              <div className="text-[11px] text-lab-muted">Touch & CPU Threads</div>
              <div className="mt-1 font-mono text-lg font-bold text-white">{snap.maxTouchPoints} pts / {snap.hardwareConcurrency ?? '?'} threads</div>
              <div className="text-[11px] text-lab-muted">RAM hint: {snap.deviceMemoryGb ? `${snap.deviceMemoryGb} GB` : 'Hidden'}</div>
            </div>
            <div className="rounded-lg border border-lab-border bg-lab-card p-3">
              <div className="text-[11px] text-lab-muted">Captured At</div>
              <div className="mt-1 font-mono text-xs text-zinc-200">{new Date(snap.capturedAt).toLocaleString()}</div>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-xs text-lab-muted">Tap &ldquo;Run Live Browser Hardware Probe&rdquo; on your Nothing Phone 2 to measure active refresh rate and frame jitter.</p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-lab-border bg-lab-surface p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">Hardware Specification Ledger</h2>
          <div className="mt-4 space-y-2.5">
            {[
              { label: 'Chipset / GPU', field: activeDevice.chipset },
              { label: 'RAM / Storage', field: { value: `${activeDevice.ramGb.value} GB / ${activeDevice.storageGb.value} GB`, provenance: activeDevice.ramGb.provenance } },
              { label: 'Display Panel', field: { value: activeDevice.displaySizeInches.value && activeDevice.resolutionWidthPx.value ? `${activeDevice.displaySizeInches.value}" (${activeDevice.resolutionWidthPx.value}×${activeDevice.resolutionHeightPx.value})` : 'Unknown', provenance: activeDevice.displaySizeInches.provenance } },
              { label: 'Refresh Rate', field: { value: activeDevice.refreshRateHz.value ? `${activeDevice.refreshRateHz.value} Hz` : 'Unknown', provenance: activeDevice.refreshRateHz.provenance } },
              { label: 'Touch Sampling Rate', field: { value: activeDevice.touchSamplingHz.value ? `${activeDevice.touchSamplingHz.value} Hz` : 'Unknown', provenance: activeDevice.touchSamplingHz.provenance } },
              { label: 'Android / OS Skin', field: { value: `${activeDevice.androidVersion.value} • ${activeDevice.osSkin.value}`, provenance: activeDevice.androidVersion.provenance } },
              { label: 'Smallest-Width DPI', field: { value: activeDevice.smallestWidthDpi.value ? `${activeDevice.smallestWidthDpi.value} dp` : 'Unknown (Check Developer Options)', provenance: activeDevice.smallestWidthDpi.provenance } }
            ].map((row) => (
              <div key={row.label} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-lab-border bg-lab-card px-3.5 py-2.5">
                <div>
                  <div className="text-[11px] text-lab-muted">{row.label}</div>
                  <div className="font-mono text-xs text-white">{String(row.field.value)}</div>
                </div>
                <ProvenanceBadge provenance={row.field.provenance} />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <form onSubmit={handleSaveManualOverrides} className="rounded-2xl border border-lab-border bg-lab-surface p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">Manual Hardware & DPI Update</h2>
            <p className="mt-1 text-xs text-lab-muted">Enter values browsers cannot inspect directly (like Android Smallest Width DPI).</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <label className="text-xs text-zinc-300">Smallest Width (dp)
                <input type="number" min={300} max={1200} value={editingDpi} onChange={(e) => setEditingDpi(e.target.value)} placeholder={String(activeDevice.smallestWidthDpi.value ?? '411')} className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 font-mono text-xs text-white" />
              </label>
              <label className="text-xs text-zinc-300">Refresh Rate (Hz)
                <input type="number" min={30} max={240} value={editingRefresh} onChange={(e) => setEditingRefresh(e.target.value)} placeholder={String(activeDevice.refreshRateHz.value ?? '120')} className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 font-mono text-xs text-white" />
              </label>
              <label className="text-xs text-zinc-300">Touch Sampling (Hz)
                <input type="number" min={60} max={1000} value={editingTouchHz} onChange={(e) => setEditingTouchHz(e.target.value)} placeholder={String(activeDevice.touchSamplingHz.value ?? '240')} className="mt-1 w-full rounded-lg border border-lab-border bg-lab-bg px-3 py-2 font-mono text-xs text-white" />
              </label>
            </div>
            <div className="mt-4 flex items-center gap-3">
              <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg border border-lab-cyan/40 bg-lab-cyan/10 px-4 py-2 font-mono text-xs font-semibold text-lab-cyan">
                <Save className="h-3.5 w-3.5" /> Save Device Specs
              </button>
              {savedMsg && <span className="text-xs text-emerald-400">{savedMsg}</span>}
            </div>
          </form>

          <div className="rounded-2xl border border-lab-border bg-lab-surface p-5">
            <div className="flex items-center gap-2 text-lab-cyan">
              <Info className="h-4 w-4" />
              <h2 className="text-sm font-semibold uppercase tracking-wider">DPI vs. Touch Sampling vs. Sensitivity</h2>
            </div>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-300">
              <li><strong className="text-white">Smallest-Width DPI:</strong> Scales Android UI density. <span className="text-amber-300">Changing DPI does NOT boost touch hardware sensitivity or guarantee headshots.</span></li>
              <li><strong className="text-white">Touch Sampling Rate (240 Hz on NP2):</strong> Controls digitizer polling speed.</li>
              <li><strong className="text-white">Display Refresh Rate (1–120 Hz LTPO):</strong> Controls visual frame pacing.</li>
            </ul>
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-lab-border bg-lab-card px-3 py-2 text-[11px] text-lab-muted">
              <Activity className="h-3.5 w-3.5 text-lab-red" />
              <span>Phase 2 adds interactive Thumb & Index Touch Swipe Calibration here.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
