import React, { useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { LabProvider, useLabStore } from './hooks/useLabStore';
import { DashboardPage } from './pages/DashboardPage';
import { DeviceIntelligencePage } from './pages/DeviceIntelligencePage';
import { GameKnowledgeCenterPage } from './pages/GameKnowledgeCenterPage';
import { GameplayAnalyzerPage } from './pages/GameplayAnalyzerPage';
import { HudStudioPage } from './pages/HudStudioPage';
import { PlayerIntelligencePage } from './pages/PlayerIntelligencePage';
import { SensitivityManagerPage } from './pages/SensitivityManagerPage';
import { SettingsPage } from './pages/SettingsPage';
import { SimulatorPage } from './pages/SimulatorPage';
import { WeaponIntelligencePage } from './pages/WeaponIntelligencePage';
import type { NavigationTab } from './types';

const LabRouter: React.FC = () => {
  const { ready, error } = useLabStore();
  const [activeTab, setActiveTab] = useState<NavigationTab>('dashboard');

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-lab-bg font-mono text-sm text-lab-cyan">
        Initializing ONE TAP AI LAB local IndexedDB...
      </div>
    );
  }
  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-lab-bg p-6 text-sm text-red-400">
        Local Database Error: {error}
      </div>
    );
  }

  const renderPage = () => {
    switch (activeTab) {
      case 'dashboard': return <DashboardPage onNavigate={setActiveTab} />;
      case 'device': return <DeviceIntelligencePage />;
      case 'player': return <PlayerIntelligencePage />;
      case 'hud': return <HudStudioPage />;
      case 'analyzer': return <GameplayAnalyzerPage />;
      case 'simulator': return <SimulatorPage />;
      case 'optimizer': return <SensitivityManagerPage />;
      case 'weapons': return <WeaponIntelligencePage />;
      case 'knowledge': return <GameKnowledgeCenterPage />;
      case 'settings': return <SettingsPage />;
      default: return <DashboardPage onNavigate={setActiveTab} />;
    }
  };

  return <AppShell activeTab={activeTab} onSelectTab={setActiveTab}>{renderPage()}</AppShell>;
};

export const App: React.FC = () => (
  <LabProvider>
    <LabRouter />
  </LabProvider>
);

export default App;
