import React from 'react';
import { Layers } from 'lucide-react';
import type { NavigationTab } from '../types';

const MODULE_SPECS: Record<
  Exclude<NavigationTab, 'dashboard' | 'device' | 'optimizer' | 'settings'>,
  { title: string; phase: string; summary: string; deliverables: string[]; honestyNote: string }
> = {
  player: {
    title: 'Engine 2: Player Intelligence & Movement Fingerprint',
    phase: 'Scheduled for Phase 2–3',
    summary: 'Aggregates finger mapping conflicts, touch swipe calibration data, and local gameplay video evidence.',
    deliverables: ['Finger conflict detector for 4-finger claw', 'Persistent drag speed & distance metrics', 'Overshoot vs. undershoot classification'],
    honestyNote: 'Phase 1 already stores your 4-finger claw layout in IndexedDB. Quantitative metrics unlock in Phase 2–3.'
  },
  hud: {
    title: 'HUD Studio (OCR + Interactive Layout Editor)',
    phase: 'Scheduled for Phase 2',
    summary: 'Upload Free Fire MAX HUD screenshots for local Tesseract.js detection, then drag, resize, and assign fingers.',
    deliverables: ['Local screenshot upload & button proposal', 'Manual bounding-box correction & opacity controls', 'Side-by-side HUD comparison'],
    honestyNote: 'No fake auto-detection buttons are shown before Phase 2.'
  },
  analyzer: {
    title: 'Gameplay Analyzer (Local MP4/MOV Computer Vision)',
    phase: 'Scheduled for Phase 3',
    summary: 'Web Worker pipeline using HTML5 Video + OpenCV.js to sample frames and flag drag errors.',
    deliverables: ['Non-blocking chunked video processing', 'Measured vs. CV-estimated metric separation', 'Side-by-side recording comparison'],
    honestyNote: 'Recordings do not expose raw touch coordinates; CV estimates include manual correction tools.'
  },
  simulator: {
    title: 'Engine 3: Virtual One-Tap Simulator (Three.js)',
    phase: 'Scheduled for Phase 4',
    summary: '3D first-person aiming lab reproducing your Movement Fingerprint under 50–75 ms simulated latency.',
    deliverables: ['Three.js 3D range with moving/jumping targets', 'Seeded reproducible A/B testing', 'Jitter & packet-loss simulation'],
    honestyNote: 'Simulator tests aiming consistency only and does not replicate Garena servers.'
  },
  weapons: {
    title: 'Weapon Intelligence Database',
    phase: 'Scheduled for Phase 6',
    summary: 'Versioned Free Fire MAX catalog (AR, SMG, Shotgun, Sniper, Marksman, Pistol, LMG, Melee).',
    deliverables: ['Individual weapon pages with edit/archive', 'Performance history linked to recordings', 'Strict no-invented-stats provenance'],
    honestyNote: 'Undocumented internal damage/recoil formulas are never invented.'
  },
  knowledge: {
    title: 'Game Knowledge Center & Version Guard',
    phase: 'Scheduled for Phase 6',
    summary: 'Tracks Free Fire MAX OB updates and flags outdated recommendations for verification.',
    deliverables: ['Manual admin patch update workflow', 'Outdated recommendation flagging', 'Public source & confidence tracking'],
    honestyNote: 'Does not claim official live Garena API integration.'
  }
};

export const EngineRoadmapPage: React.FC<{ tab: keyof typeof MODULE_SPECS }> = ({ tab }) => {
  const spec = MODULE_SPECS[tab];
  return (
    <div className="rounded-2xl border border-lab-border bg-lab-surface p-6">
      <div className="flex items-center gap-2">
        <Layers className="h-5 w-5 text-lab-cyan" />
        <span className="rounded bg-lab-cyan/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-lab-cyan">{spec.phase}</span>
      </div>
      <h1 className="mt-3 text-xl font-bold text-white">{spec.title}</h1>
      <p className="mt-2 max-w-2xl text-sm text-zinc-300">{spec.summary}</p>
      <div className="mt-5 rounded-xl border border-lab-border bg-lab-card p-4">
        <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-lab-muted">Planned Deliverables</h2>
        <ul className="mt-2.5 space-y-1.5 text-xs text-zinc-200">
          {spec.deliverables.map((d) => <li key={d}>• {d}</li>)}
        </ul>
      </div>
      <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
        <strong>Engineering Transparency:</strong> {spec.honestyNote}
      </div>
    </div>
  );
};
