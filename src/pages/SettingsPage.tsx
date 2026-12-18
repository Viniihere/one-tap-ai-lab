import React, { useEffect, useRef, useState } from 'react';
import { Database, Download, ShieldAlert, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { getStorageQuotaEstimate } from '../database/indexedDb';
import { useLabStore } from '../hooks/useLabStore';
import type { LabExportBundle } from '../types';

export const SettingsPage: React.FC = () => {
  const { exportBundle, importBundle, resetLabToSeed } = useLabStore();
  const [quota, setQuota] = useState({ supported: false, usageBytes: 0, quotaBytes: 0 });
  const [feedback, setFeedback] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const refreshQuota = async () => setQuota(await getStorageQuotaEstimate());
  useEffect(() => { void refreshQuota(); }, []);

  const handleExport = async () => {
    const bundle = await exportBundle();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `one-tap-ai-lab-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setFeedback('Exported full local JSON backup.');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as LabExportBundle;
      await importBundle(parsed);
      await refreshQuota();
      setFeedback('Backup restored successfully into IndexedDB.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Invalid backup file.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleReset = async () => {
    if (!window.confirm('Reset all local profiles back to initial NP2 seed?')) return;
    await resetLabToSeed();
    await refreshQuota();
    setFeedback('Local database reset to initial Nothing Phone 2 seed.');
  };

  const formatMb = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-lab-border bg-lab-surface p-5">
        <h1 className="text-xl font-bold text-white">Settings, Storage & Cost Protection</h1>
        <p className="mt-1 text-xs text-lab-muted">Manage local IndexedDB storage, JSON backups, and ₹0 operating safeguards.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-emerald-500/30 bg-lab-surface p-5">
          <div className="flex items-center gap-2 text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
            <h2 className="text-sm font-semibold uppercase tracking-wider">Free Mode & Zero-Cost Enforcement</h2>
          </div>
          <ul className="mt-3 space-y-2 text-xs text-zinc-300">
            <li>• Total Operating Budget: <strong className="text-white">₹0</strong></li>
            <li>• Paid APIs / Subscriptions: <strong className="text-emerald-400">Disabled (0 calls)</strong></li>
            <li>• Cloud Video Uploads: <strong className="text-emerald-400">Blocked (Local-only)</strong></li>
            <li>• Database: <strong className="text-white">Browser IndexedDB + LocalStorage</strong></li>
          </ul>
        </div>

        <div className="rounded-2xl border border-lab-cyan/30 bg-lab-surface p-5">
          <div className="flex items-center gap-2 text-lab-cyan">
            <ShieldAlert className="h-5 w-5" />
            <h2 className="text-sm font-semibold uppercase tracking-wider">Game Integrity & Fair Play Policy</h2>
          </div>
          <ul className="mt-3 space-y-2 text-xs text-zinc-300">
            <li>• Does NOT modify Free Fire MAX memory, APK, or game files.</li>
            <li>• Does NOT automate live aiming, firing, or touch injection.</li>
            <li>• Does NOT claim private Garena server telemetry access.</li>
            <li>• Apply recommended sensitivities manually inside Free Fire MAX.</li>
          </ul>
        </div>
      </div>

      <div className="rounded-2xl border border-lab-border bg-lab-surface p-5">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-lab-red" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-white">Local Storage & JSON Backup</h2>
        </div>
        <div className="mt-3 rounded-xl border border-lab-border bg-lab-card p-4 text-xs text-zinc-300">
          {quota.supported ? (
            <div>Browser Origin Usage: <span className="font-mono text-white">{formatMb(quota.usageBytes)}</span> / <span className="font-mono text-lab-muted">{formatMb(quota.quotaBytes)}</span></div>
          ) : (
            <div>StorageManager quota estimation is unavailable in this browser.</div>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={() => void handleExport()} className="inline-flex items-center gap-2 rounded-lg border border-lab-cyan/40 bg-lab-cyan/10 px-4 py-2 font-mono text-xs font-semibold text-lab-cyan">
            <Download className="h-4 w-4" /> Export JSON Backup
          </button>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-lab-border bg-lab-card px-4 py-2 font-mono text-xs font-semibold text-white">
            <Upload className="h-4 w-4" /> Import JSON Backup
            <input ref={fileRef} type="file" accept="application/json" onChange={(e) => void handleImport(e)} className="hidden" />
          </label>
          <button type="button" onClick={() => void handleReset()} className="inline-flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 font-mono text-xs font-semibold text-red-400">
            <Trash2 className="h-4 w-4" /> Reset to Initial NP2 Seed
          </button>
        </div>
        {feedback && <p className="mt-3 text-xs text-emerald-400">{feedback}</p>}
      </div>
    </div>
  );
};
