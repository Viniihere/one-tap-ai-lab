import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  dbClearAll,
  dbDelete,
  dbGetAll,
  dbPut,
  exportAllLabData,
  importLabBundle,
  loadPreferences,
  savePreferences
} from '../database/indexedDb';
import { buildInitialSeed } from '../database/seedData';
import { calculateDeviceConfidence, createGenericDevice } from '../engines/deviceIntelligence/presets';
import { buildHistoryEntry, sanitizeSensitivityValues } from '../engines/sensitivityOptimizer/sensitivityService';
import type {
  BrowserProbeSnapshot,
  DeviceProfile,
  LabExportBundle,
  PlaystyleClaw,
  PlayerProfile,
  SensitivityHistoryEntry,
  SensitivityProfile
} from '../types';

interface LabContextValue {
  ready: boolean;
  error: string | null;
  players: PlayerProfile[];
  devices: DeviceProfile[];
  sensitivityProfiles: SensitivityProfile[];
  sensitivityHistory: SensitivityHistoryEntry[];
  activePlayer: PlayerProfile | null;
  activeDevice: DeviceProfile | null;
  activeSensitivityProfile: SensitivityProfile | null;
  switchPlayer: (playerId: string) => void;
  createPlayerProfile: (input: {
    callsign: string;
    playstyle: PlaystyleClaw;
    brand: string;
    model: string;
    ramGb: number;
    storageGb: number;
  }) => Promise<void>;
  updateDeviceProfile: (device: DeviceProfile) => Promise<void>;
  attachBrowserProbe: (deviceId: string, snapshot: BrowserProbeSnapshot) => Promise<void>;
  setActiveSensitivityProfile: (profileId: string) => Promise<void>;
  saveSensitivityChanges: (
    profile: SensitivityProfile,
    reason: string,
    changeType?: SensitivityHistoryEntry['changeType']
  ) => Promise<void>;
  cloneSensitivityProfile: (sourceId: string, newName: string) => Promise<void>;
  deleteSensitivityProfile: (profileId: string) => Promise<void>;
  rollbackToHistoryEntry: (entryId: string) => Promise<void>;
  exportBundle: () => Promise<LabExportBundle>;
  importBundle: (bundle: LabExportBundle) => Promise<void>;
  resetLabToSeed: () => Promise<void>;
}

const LabContext = createContext<LabContextValue | null>(null);

export const LabProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [players, setPlayers] = useState<PlayerProfile[]>([]);
  const [devices, setDevices] = useState<DeviceProfile[]>([]);
  const [sensitivityProfiles, setSensitivityProfiles] = useState<SensitivityProfile[]>([]);
  const [sensitivityHistory, setSensitivityHistory] = useState<SensitivityHistoryEntry[]>([]);
  const [activePlayerId, setActivePlayerId] = useState<string>('');

  const hydrate = useCallback(async () => {
    try {
      let [p, d, sp, sh] = await Promise.all([
        dbGetAll<PlayerProfile>('players'),
        dbGetAll<DeviceProfile>('devices'),
        dbGetAll<SensitivityProfile>('sensitivityProfiles'),
        dbGetAll<SensitivityHistoryEntry>('sensitivityHistory')
      ]);

      if (p.length === 0) {
        const seed = buildInitialSeed();
        await dbPut('devices', seed.device);
        await dbPut('players', seed.player);
        for (const prof of seed.sensitivityProfiles) await dbPut('sensitivityProfiles', prof);
        for (const hist of seed.sensitivityHistory) await dbPut('sensitivityHistory', hist);
        p = [seed.player];
        d = [seed.device];
        sp = seed.sensitivityProfiles;
        sh = seed.sensitivityHistory;
      }

      const prefs = loadPreferences();
      const chosenPlayerId =
        prefs && p.some((item) => item.id === prefs.activePlayerId)
          ? prefs.activePlayerId
          : p[0].id;

      savePreferences({
        freeModeLocked: true,
        paidIntegrationsEnabled: false,
        activePlayerId: chosenPlayerId
      });

      setPlayers(p);
      setDevices(d);
      setSensitivityProfiles(sp);
      setSensitivityHistory(
        [...sh].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      );
      setActivePlayerId(chosenPlayerId);
      setReady(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed initializing local database');
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const activePlayer = players.find((p) => p.id === activePlayerId) ?? players[0] ?? null;
  const activeDevice = activePlayer
    ? devices.find((d) => d.id === activePlayer.deviceId) ?? null
    : null;
  const activeSensitivityProfile = activePlayer
    ? sensitivityProfiles.find((s) => s.id === activePlayer.activeSensitivityProfileId) ?? null
    : null;

  const switchPlayer = useCallback((playerId: string) => {
    setActivePlayerId(playerId);
    savePreferences({
      freeModeLocked: true,
      paidIntegrationsEnabled: false,
      activePlayerId: playerId
    });
  }, []);

  const createPlayerProfile = useCallback(
    async (input: {
      callsign: string;
      playstyle: PlaystyleClaw;
      brand: string;
      model: string;
      ramGb: number;
      storageGb: number;
    }) => {
      const now = new Date().toISOString();
      const deviceId = `dev_${Date.now()}`;
      const playerId = `ply_${Date.now()}`;
      const sensiId = `sen_${Date.now()}`;

      const rawDevice = createGenericDevice(
        deviceId,
        `${input.brand} ${input.model} — ${input.ramGb}GB`,
        input.brand,
        input.model
      );
      rawDevice.ramGb = { value: input.ramGb, provenance: 'USER_ENTERED' };
      rawDevice.storageGb = { value: input.storageGb, provenance: 'USER_ENTERED' };
      rawDevice.confidenceScore = calculateDeviceConfidence(rawDevice);

      const defaultSensi: SensitivityProfile = {
        id: sensiId,
        playerId,
        name: `${input.callsign} Starting Baseline`,
        tag: 'CURRENT',
        gameVersion: 'OB56',
        scaleMax: 200,
        values: {
          general: input.ramGb >= 8 ? 165 : 180,
          redDot: input.ramGb >= 8 ? 168 : 182,
          scope2x: 150,
          scope4x: 135,
          sniperScope: 80,
          freeLook: 130
        },
        additionalSettings: {
          aimPrecision: 'Default',
          leftFireButton: 'Scope Only',
          holdFireToScope: false,
          quickWeaponSwitch: true,
          quickReload: false,
          glooWallSmartThrow: true,
          fireButtonSizePercent: 44,
          graphicsQuality: input.ramGb >= 8 ? 'Ultra' : 'Smooth',
          fpsSetting: 'High',
          highResEnabled: input.ramGb >= 8,
          shadowEnabled: false
        },
        dpiSmallestWidth: null,
        dpiNotes: 'Default OS scaling.',
        verifiedByGameplay: false,
        notes: 'Initial profile created locally.',
        createdAt: now,
        updatedAt: now
      };

      const newPlayer: PlayerProfile = {
        id: playerId,
        callsign: input.callsign.trim(),
        game: 'Free Fire MAX',
        gameVersion: 'OB56 (0–200 Scale)',
        playstyle: input.playstyle,
        deviceId,
        activeSensitivityProfileId: sensiId,
        preferredNetworkMs: { min: 50, max: 75 },
        goals: ['Consistent one-tap headshots', 'Reduced overshooting'],
        fingerMapping: [
          { finger: 'RIGHT_THUMB', actions: ['Fire', 'Aim drag'] },
          { finger: 'LEFT_THUMB', actions: ['Movement', 'Medkit'] },
          { finger: 'LEFT_INDEX', actions: ['Scope', 'Gloo Wall'] }
        ],
        movementFingerprint: {
          status: 'UNMEASURED',
          sampleCount: 0,
          avgDragSpeedPxPerSec: null,
          typicalDragDistancePx: null,
          aimStabilityScore: null,
          dominantAimIssue: null,
          preferredEngagementRange: 'Mixed',
          updatedAt: null
        },
        createdAt: now,
        updatedAt: now
      };

      const hist = buildHistoryEntry({
        playerId,
        profile: defaultSensi,
        previousValues: null,
        previousFireButtonSize: null,
        reason: 'New player profile created',
        evidenceSummary: `Initial ${input.ramGb}GB RAM baseline on 0–200 scale.`,
        changeType: 'CREATED'
      });

      await dbPut('devices', rawDevice);
      await dbPut('players', newPlayer);
      await dbPut('sensitivityProfiles', defaultSensi);
      await dbPut('sensitivityHistory', hist);

      setDevices((prev) => [...prev, rawDevice]);
      setPlayers((prev) => [...prev, newPlayer]);
      setSensitivityProfiles((prev) => [...prev, defaultSensi]);
      setSensitivityHistory((prev) => [hist, ...prev]);
      switchPlayer(playerId);
    },
    [switchPlayer]
  );

  const updateDeviceProfile = useCallback(async (updated: DeviceProfile) => {
    const recomputed: DeviceProfile = {
      ...updated,
      confidenceScore: calculateDeviceConfidence(updated),
      updatedAt: new Date().toISOString()
    };
    await dbPut('devices', recomputed);
    setDevices((prev) => prev.map((d) => (d.id === recomputed.id ? recomputed : d)));
  }, []);

  const attachBrowserProbe = useCallback(
    async (deviceId: string, snapshot: BrowserProbeSnapshot) => {
      const target = devices.find((d) => d.id === deviceId);
      if (!target) return;
      const updated: DeviceProfile = {
        ...target,
        browserSnapshot: snapshot,
        refreshRateHz:
          target.refreshRateHz.provenance === 'VERIFIED_SPEC'
            ? target.refreshRateHz
            : {
                value: snapshot.estimatedRefreshRateHz,
                provenance: snapshot.estimatedRefreshRateHz ? 'BROWSER_MEASURED' : 'UNKNOWN'
              },
        updatedAt: new Date().toISOString()
      };
      updated.confidenceScore = calculateDeviceConfidence(updated);
      await dbPut('devices', updated);
      setDevices((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    },
    [devices]
  );

  const setActiveSensitivityProfile = useCallback(
    async (profileId: string) => {
      if (!activePlayer) return;
      const updatedPlayer: PlayerProfile = {
        ...activePlayer,
        activeSensitivityProfileId: profileId,
        updatedAt: new Date().toISOString()
      };
      await dbPut('players', updatedPlayer);
      setPlayers((prev) => prev.map((p) => (p.id === updatedPlayer.id ? updatedPlayer : p)));
    },
    [activePlayer]
  );

  const saveSensitivityChanges = useCallback(
    async (
      profile: SensitivityProfile,
      reason: string,
      changeType: SensitivityHistoryEntry['changeType'] = 'MANUAL_EDIT'
    ) => {
      const existing = sensitivityProfiles.find((s) => s.id === profile.id) ?? null;
      const sanitized: SensitivityProfile = {
        ...profile,
        values: sanitizeSensitivityValues(profile.values, profile.scaleMax),
        updatedAt: new Date().toISOString()
      };

      const hist = buildHistoryEntry({
        playerId: sanitized.playerId,
        profile: sanitized,
        previousValues: existing ? existing.values : null,
        previousFireButtonSize: existing ? existing.additionalSettings.fireButtonSizePercent : null,
        reason,
        evidenceSummary: sanitized.verifiedByGameplay
          ? 'Verified against uploaded gameplay'
          : 'Pending virtual simulator & gameplay verification',
        changeType
      });

      await dbPut('sensitivityProfiles', sanitized);
      await dbPut('sensitivityHistory', hist);

      setSensitivityProfiles((prev) => {
        const exists = prev.some((s) => s.id === sanitized.id);
        return exists
          ? prev.map((s) => (s.id === sanitized.id ? sanitized : s))
          : [...prev, sanitized];
      });
      setSensitivityHistory((prev) => [hist, ...prev]);
    },
    [sensitivityProfiles]
  );

  const cloneSensitivityProfile = useCallback(
    async (sourceId: string, newName: string) => {
      const source = sensitivityProfiles.find((s) => s.id === sourceId);
      if (!source) return;
      const now = new Date().toISOString();
      const cloned: SensitivityProfile = {
        ...source,
        id: `sen_${Date.now()}`,
        name: newName.trim() || `${source.name} (Copy)`,
        tag: 'CUSTOM',
        verifiedByGameplay: false,
        createdAt: now,
        updatedAt: now
      };
      const hist = buildHistoryEntry({
        playerId: cloned.playerId,
        profile: cloned,
        previousValues: source.values,
        previousFireButtonSize: source.additionalSettings.fireButtonSizePercent,
        reason: `Cloned from "${source.name}"`,
        evidenceSummary: 'Snapshot created before testing adjustments.',
        changeType: 'CREATED'
      });

      await dbPut('sensitivityProfiles', cloned);
      await dbPut('sensitivityHistory', hist);
      setSensitivityProfiles((prev) => [...prev, cloned]);
      setSensitivityHistory((prev) => [hist, ...prev]);
      await setActiveSensitivityProfile(cloned.id);
    },
    [sensitivityProfiles, setActiveSensitivityProfile]
  );

  const deleteSensitivityProfile = useCallback(
    async (profileId: string) => {
      if (!activePlayer) return;
      const playerProfiles = sensitivityProfiles.filter((s) => s.playerId === activePlayer.id);
      if (playerProfiles.length <= 1) return;

      await dbDelete('sensitivityProfiles', profileId);
      const remaining = sensitivityProfiles.filter((s) => s.id !== profileId);
      setSensitivityProfiles(remaining);

      if (activePlayer.activeSensitivityProfileId === profileId) {
        const nextProfile = remaining.find((s) => s.playerId === activePlayer.id);
        if (nextProfile) await setActiveSensitivityProfile(nextProfile.id);
      }
    },
    [activePlayer, sensitivityProfiles, setActiveSensitivityProfile]
  );

  const rollbackToHistoryEntry = useCallback(
    async (entryId: string) => {
      const entry = sensitivityHistory.find((h) => h.id === entryId);
      if (!entry) return;
      const targetProfile = sensitivityProfiles.find((s) => s.id === entry.profileId);
      if (!targetProfile) return;

      const restored: SensitivityProfile = {
        ...targetProfile,
        values: { ...entry.newValues },
        additionalSettings: {
          ...targetProfile.additionalSettings,
          fireButtonSizePercent: entry.newFireButtonSize
        },
        updatedAt: new Date().toISOString()
      };

      await saveSensitivityChanges(
        restored,
        `Rollback to snapshot from ${new Date(entry.createdAt).toLocaleString()}`,
        'ROLLBACK'
      );
      await setActiveSensitivityProfile(restored.id);
    },
    [sensitivityHistory, sensitivityProfiles, saveSensitivityChanges, setActiveSensitivityProfile]
  );

  const exportBundle = useCallback(() => exportAllLabData(), []);
  const importBundle = useCallback(
    async (bundle: LabExportBundle) => {
      await importLabBundle(bundle);
      await hydrate();
    },
    [hydrate]
  );
  const resetLabToSeed = useCallback(async () => {
    await dbClearAll();
    localStorage.clear();
    await hydrate();
  }, [hydrate]);

  return (
    <LabContext.Provider
      value={{
        ready,
        error,
        players,
        devices,
        sensitivityProfiles,
        sensitivityHistory,
        activePlayer,
        activeDevice,
        activeSensitivityProfile,
        switchPlayer,
        createPlayerProfile,
        updateDeviceProfile,
        attachBrowserProbe,
        setActiveSensitivityProfile,
        saveSensitivityChanges,
        cloneSensitivityProfile,
        deleteSensitivityProfile,
        rollbackToHistoryEntry,
        exportBundle,
        importBundle,
        resetLabToSeed
      }}
    >
      {children}
    </LabContext.Provider>
  );
};

export function useLabStore(): LabContextValue {
  const ctx = useContext(LabContext);
  if (!ctx) throw new Error('useLabStore must be used inside LabProvider');
  return ctx;
}
