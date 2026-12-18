import React, { useState } from 'react';
import {
  Activity, BookOpen, Cpu, Crosshair, Gamepad2, LayoutDashboard,
  Menu, Settings, ShieldCheck, Sliders, Smartphone, UserCheck, Video, X
} from 'lucide-react';
import { useLabStore } from '../../hooks/useLabStore';
import type { NavigationTab } from '../../types';

interface NavItem {
  id: NavigationTab;
  label: string;
  phase: 'P1' | 'P2' | 'P3' | 'P4' | 'P6';
  icon: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', phase: 'P1', icon: <LayoutDashboard className="h-4 w-4" /> },
  { id: 'device', label: 'Device Intelligence', phase: 'P1', icon: <Smartphone className="h-4 w-4" /> },
  { id: 'player', label: 'Player Intelligence', phase: 'P2', icon: <UserCheck className="h-4 w-4" /> },
  { id: 'hud', label: 'HUD Studio', phase: 'P2', icon: <Gamepad2 className="h-4 w-4" /> },
  { id: 'analyzer', label: 'Gameplay Analyzer', phase: 'P3', icon: <Video className="h-4 w-4" /> },
  { id: 'simulator', label: 'One-Tap Simulator', phase: 'P4', icon: <Crosshair className="h-4 w-4" /> },
  { id: 'optimizer', label: 'Sensitivity Optimizer', phase: 'P1', icon: <Sliders className="h-4 w-4" /> },
  { id: 'weapons', label: 'Weapon Intelligence', phase: 'P6', icon: <Activity className="h-4 w-4" /> },
  { id: 'knowledge', label: 'Game Knowledge', phase: 'P6', icon: <BookOpen className="h-4 w-4" /> },
  { id: 'settings', label: 'Settings & Backup', phase: 'P1', icon: <Settings className="h-4 w-4" /> }
];

export const AppShell: React.FC<{
  activeTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  children: React.ReactNode;
}> = ({ activeTab, onSelectTab, children }) => {
  const { players, activePlayer, switchPlayer } = useLabStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelect = (tab: NavigationTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-lab-bg text-white lab-grid-bg">
      <header className="sticky top-0 z-40 border-b border-lab-border bg-lab-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="rounded-lg border border-lab-border bg-lab-card p-2 text-zinc-300 lg:hidden"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-lab-red/60 bg-lab-red/15 text-lab-red shadow-[0_0_15px_rgba(255,42,75,0.25)]">
                <Cpu className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold tracking-wider text-white">ONE TAP AI LAB</span>
                  <span className="hidden rounded border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-400 sm:inline-flex">
                    FREE MODE • ₹0 LOCAL
                  </span>
                </div>
                <p className="text-[11px] text-lab-muted">Free Fire MAX Calibration & Testing Lab</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {players.length > 0 && activePlayer && (
              <select
                value={activePlayer.id}
                onChange={(e) => switchPlayer(e.target.value)}
                aria-label="Active Player Profile"
                className="rounded-lg border border-lab-border bg-lab-card px-2.5 py-1.5 font-mono text-xs text-white focus:border-lab-cyan focus:outline-none"
              >
                {players.map((p) => (
                  <option key={p.id} value={p.id}>{p.callsign} ({p.playstyle})</option>
                ))}
              </select>
            )}
            <div className="hidden items-center gap-1.5 rounded-lg border border-lab-cyan/30 bg-lab-cyan/10 px-2.5 py-1.5 font-mono text-[11px] text-lab-cyan md:flex">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>FAIR PLAY SAFE</span>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6">
        <aside className="hidden w-64 shrink-0 lg:block">
          <nav className="sticky top-20 space-y-1 rounded-xl border border-lab-border bg-lab-surface p-3">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              const isLive = item.phase === 'P1' || item.phase === 'P2' || item.phase === 'P3' || item.phase === 'P4';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition ${
                    active
                      ? 'border border-lab-red/50 bg-lab-red/15 text-white shadow-[0_0_12px_rgba(255,42,75,0.18)]'
                      : 'border border-transparent text-zinc-400 hover:bg-lab-card hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={active ? 'text-lab-red' : 'text-zinc-500'}>{item.icon}</span>
                    <span className="font-medium">{item.label}</span>
                  </span>
                  <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${isLive ? 'bg-emerald-500/15 text-emerald-400' : 'bg-zinc-800 text-zinc-400'}`}>
                    {isLive ? 'LIVE' : item.phase}
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm lg:hidden">
            <div className="h-full w-72 border-r border-lab-border bg-lab-surface p-4">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-lab-cyan">Navigation</span>
                <button type="button" onClick={() => setMobileMenuOpen(false)} className="rounded-lg border border-lab-border p-1.5 text-zinc-400">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const active = activeTab === item.id;
                  const isLive = item.phase === 'P1' || item.phase === 'P2' || item.phase === 'P3' || item.phase === 'P4';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm ${active ? 'bg-lab-red/20 text-white' : 'text-zinc-400'}`}
                    >
                      <span className="flex items-center gap-2.5">{item.icon}<span>{item.label}</span></span>
                      <span className={`font-mono text-[10px] ${isLive ? 'text-emerald-400' : 'text-zinc-400'}`}>{isLive ? 'LIVE' : item.phase}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <main className="min-w-0 flex-1 pb-16">{children}</main>
      </div>
    </div>
  );
};
