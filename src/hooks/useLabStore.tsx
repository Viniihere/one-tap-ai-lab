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
import {
  mergeCalibrationIntoFingerprint,
  summarizeCalibrationTrials
} from '../engines/deviceIntelligence/touchCalibration';
import { detectHudOverlaps } from '../engines/hud/hudAnalyzer';
import { buildHistoryEntry, sanitizeSensitivityValues } from '../engines/sensitivityOptimizer/sensitivityService';
import {
  mergeGameplayIntoFingerprint,
  recomputeReportMetrics
} from '../engines/videoAnalysis/videoAnalyzer';
import {
  computeOutdatedAudit,
  INITIAL_GAME_PATCHES,
  type OutdatedAuditSummary
} from '../weapons/knowledgeCenterData';
import { INITIAL_WEAPON_CATALOG } from '../weapons/weaponDatabase';
import type {
  BrowserProbeSnapshot,
  DeviceProfile,
  FingerAssignment,
  GamePatchRecord,
  GameplayAnalysisReport,
  HudLayout,
  LabExportBundle,
  OptimizationRun,
  OptimizedRecommendationProfile,
  PlaystyleClaw,
  PlayerProfile,
  SensitivityHistoryEntry,
  SensitivityProfile,
  SimulationRun,
  TouchCalibrationSession,
  TouchCalibrationTrial,
  WeaponRecord
} from '../types';

interface LabContextValue {
  ready: boolean;
  error: string | null;
  players: PlayerProfile[];
  devices: DeviceProfile[];
  sensitivityProfiles: SensitivityProfile[];
  sensitivityHistory: SensitivityHistoryEntry[];
  touchCalibrations: TouchCalibrationSession[];
  hudLayouts: HudLayout[];
  gameplayReports: GameplayAnalysisReport[];
  simulationRuns: SimulationRun[];
  optimizationRuns: OptimizationRun[];
  weapons: WeaponRecord[];
  gamePatches: GamePatchRecord[];
  outdatedAudit: OutdatedAuditSummary;
  activePlayer: PlayerProfile | null;
  activeDevice: DeviceProfile | null;
  activeSensitivityProfile: SensitivityProfile | null;
  activeHudLayout: HudLayout | null;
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
  saveTouchCalibrationSession: (trials: TouchCalibrationTrial[]) => Promise<TouchCalibrationSession | null>;
  saveHudLayout: (layout: HudLayout) => Promise<void>;
  setActiveHudLayout: (layoutId: string) => Promise<void>;
  deleteHudLayout: (layoutId: string) => Promise<void>;
  updateFingerMapping: (mapping: FingerAssignment[], playstyle?: PlaystyleClaw) => Promise<void>;
  saveGameplayReport: (report: GameplayAnalysisReport) => Promise<GameplayAnalysisReport>;
  updateGameplayReport: (report: GameplayAnalysisReport) => Promise<GameplayAnalysisReport>;
  deleteGameplayReport: (reportId: string) => Promise<void>;
  saveSimulationRun: (run: SimulationRun) => Promise<SimulationRun>;
  deleteSimulationRun: (runId: string) => Promise<void>;
  saveOptimizationRun: (run: OptimizationRun) => Promise<OptimizationRun>;
  applyRecommendedProfile: (
    rec: OptimizedRecommendationProfile,
    baseline: SensitivityProfile
  ) => Promise<SensitivityProfile>;
  markProfileVerifiedByGameplay: (profileId: string, evidenceNote: string) => Promise<void>;
  saveWeaponRecord: (weapon: WeaponRecord) => Promise<void>;
  toggleArchiveWeapon: (weaponId: string) => Promise<void>;
  verifyWeaponForLatestPatch: (weaponId: string) => Promise<void>;
  logGamePatchUpdate: (patch: GamePatchRecord) => Promise<void>;
  markPatchReviewed: (patchId: string) => Promise<void>;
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
  const [touchCalibrations, setTouchCalibrations] = useState<TouchCalibrationSession[]>([]);
  const [hudLayouts, setHudLayouts] = useState<HudLayout[]>([]);
  const [gameplayReports, setGameplayReports] = useState<GameplayAnalysisReport[]>([]);
  const [simulationRuns, setSimulationRuns] = useState<SimulationRun[]>([]);
  const [optimizationRuns, setOptimizationRuns] = useState<OptimizationRun[]>([]);
  const [weapons, setWeapons] = useState<WeaponRecord[]>([]);
  const [gamePatches, setGamePatches] = useState<GamePatchRecord[]>([]);
  const [activePlayerId, setActivePlayerId] = useState<string>('');

  const hydrate = useCallback(async () => {
    try {
      let [p, d, sp, sh, tc, hl, gr, sr, op, wp, gp] = await Promise.all([
        dbGetAll<PlayerProfile>('players'),
        dbGetAll<DeviceProfile>('devices'),
        dbGetAll<SensitivityProfile>('sensitivityProfiles'),
        dbGetAll<SensitivityHistoryEntry>('sensitivityHistory'),
        dbGetAll<TouchCalibrationSession>('touchCalibrations'),
        dbGetAll<HudLayout>('hudLayouts'),
        dbGetAll<GameplayAnalysisReport>('gameplayReports'),
        dbGetAll<SimulationRun>('simulationRuns'),
        dbGetAll<OptimizationRun>('optimizationRuns'),
        dbGetAll<WeaponRecord>('weapons'),
        dbGetAll<GamePatchRecord>('gamePatches')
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

      if (wp.length === 0) {
        for (const w of INITIAL_WEAPON_CATALOG) await dbPut('weapons', w);
        wp = INITIAL_WEAPON_CATALOG;
      }

      if (gp.length === 0) {
        for (const patch of INITIAL_GAME_PATCHES) await dbPut('gamePatches', patch);
        gp = INITIAL_GAME_PATCHES;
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
      setTouchCalibrations(
        [...tc].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      );
      setHudLayouts(
        [...hl].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      );
      setGameplayReports(
        [...gr].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      );
      setSimulationRuns(
        [...sr].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      );
      setOptimizationRuns(
        [...op].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      );
      setWeapons([...wp].sort((a, b) => a.name.localeCompare(b.name)));
      setGamePatches([...gp].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate)));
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
  const activeHudLayout = activePlayer
    ? hudLayouts.find((h) => h.id === activePlayer.activeHudLayoutId) ??
      hudLayouts.find((h) => h.playerId === activePlayer.id) ??
      null
    : null;

  const outdatedAudit = computeOutdatedAudit(gamePatches, weapons, sensitivityProfiles);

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
        gameVersion: outdatedAudit.latestVersion,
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
        gameVersion: `${outdatedAudit.latestVersion} (0–200 Scale)`,
        playstyle: input.playstyle,
        deviceId,
        activeSensitivityProfileId: sensiId,
        activeHudLayoutId: null,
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
          shortSwipeAvgPx: null,
          longSwipeAvgPx: null,
          verticalSwipeSpeedPxPerSec: null,
          horizontalSwipeSpeedPxPerSec: null,
          diagonalSwipeSpeedPxPerSec: null,
          calibrationConsistencyPct: null,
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
    [switchPlayer, outdatedAudit.latestVersion]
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

  const saveTouchCalibrationSession = useCallback(
    async (trials: TouchCalibrationTrial[]) => {
      if (!activePlayer || !activeDevice || trials.length === 0) return null;
      const summary = summarizeCalibrationTrials(trials);
      const session: TouchCalibrationSession = {
        id: `tcal_${Date.now()}`,
        playerId: activePlayer.id,
        deviceId: activeDevice.id,
        trials,
        summary,
        createdAt: new Date().toISOString()
      };

      const allPlayerTrials = [
        ...touchCalibrations.filter((c) => c.playerId === activePlayer.id).flatMap((c) => c.trials),
        ...trials
      ].slice(-60);
      const combinedSummary = summarizeCalibrationTrials(allPlayerTrials);
      const nextFingerprint = mergeCalibrationIntoFingerprint(
        activePlayer.movementFingerprint,
        allPlayerTrials,
        combinedSummary
      );

      const updatedPlayer: PlayerProfile = {
        ...activePlayer,
        movementFingerprint: nextFingerprint,
        updatedAt: new Date().toISOString()
      };

      await dbPut('touchCalibrations', session);
      await dbPut('players', updatedPlayer);
      setTouchCalibrations((prev) => [session, ...prev]);
      setPlayers((prev) => prev.map((p) => (p.id === updatedPlayer.id ? updatedPlayer : p)));
      return session;
    },
    [activePlayer, activeDevice, touchCalibrations]
  );

  const saveHudLayout = useCallback(
    async (layout: HudLayout) => {
      const cleaned: HudLayout = {
        ...layout,
        overlaps: detectHudOverlaps(layout.buttons),
        updatedAt: new Date().toISOString()
      };
      await dbPut('hudLayouts', cleaned);
      setHudLayouts((prev) => {
        const exists = prev.some((h) => h.id === cleaned.id);
        return exists ? prev.map((h) => (h.id === cleaned.id ? cleaned : h)) : [cleaned, ...prev];
      });

      if (activePlayer && (!activePlayer.activeHudLayoutId || activePlayer.activeHudLayoutId === cleaned.id)) {
        const updatedPlayer: PlayerProfile = {
          ...activePlayer,
          activeHudLayoutId: cleaned.id,
          updatedAt: new Date().toISOString()
        };
        await dbPut('players', updatedPlayer);
        setPlayers((prev) => prev.map((p) => (p.id === updatedPlayer.id ? updatedPlayer : p)));
      }
    },
    [activePlayer]
  );

  const setActiveHudLayout = useCallback(
    async (layoutId: string) => {
      if (!activePlayer) return;
      const updatedPlayer: PlayerProfile = {
        ...activePlayer,
        activeHudLayoutId: layoutId,
        updatedAt: new Date().toISOString()
      };
      await dbPut('players', updatedPlayer);
      setPlayers((prev) => prev.map((p) => (p.id === updatedPlayer.id ? updatedPlayer : p)));
    },
    [activePlayer]
  );

  const deleteHudLayout = useCallback(
    async (layoutId: string) => {
      await dbDelete('hudLayouts', layoutId);
      const remaining = hudLayouts.filter((h) => h.id !== layoutId);
      setHudLayouts(remaining);
      if (activePlayer && activePlayer.activeHudLayoutId === layoutId) {
        const fallback = remaining.find((h) => h.playerId === activePlayer.id)?.id ?? null;
        const updatedPlayer: PlayerProfile = {
          ...activePlayer,
          activeHudLayoutId: fallback,
          updatedAt: new Date().toISOString()
        };
        await dbPut('players', updatedPlayer);
        setPlayers((prev) => prev.map((p) => (p.id === updatedPlayer.id ? updatedPlayer : p)));
      }
    },
    [hudLayouts, activePlayer]
  );

  const updateFingerMapping = useCallback(
    async (mapping: FingerAssignment[], playstyle?: PlaystyleClaw) => {
      if (!activePlayer) return;
      const updatedPlayer: PlayerProfile = {
        ...activePlayer,
        fingerMapping: mapping,
        playstyle: playstyle ?? activePlayer.playstyle,
        updatedAt: new Date().toISOString()
      };
      await dbPut('players', updatedPlayer);
      setPlayers((prev) => prev.map((p) => (p.id === updatedPlayer.id ? updatedPlayer : p)));
    },
    [activePlayer]
  );

  const saveGameplayReport = useCallback(
    async (report: GameplayAnalysisReport) => {
      const normalized = recomputeReportMetrics(report);
      await dbPut('gameplayReports', normalized);
      setGameplayReports((prev) => [normalized, ...prev.filter((r) => r.id !== normalized.id)]);

      if (activePlayer && activePlayer.id === normalized.playerId) {
        const nextFp = mergeGameplayIntoFingerprint(activePlayer.movementFingerprint, normalized);
        const updatedPlayer: PlayerProfile = {
          ...activePlayer,
          movementFingerprint: nextFp,
          updatedAt: new Date().toISOString()
        };
        await dbPut('players', updatedPlayer);
        setPlayers((prev) => prev.map((p) => (p.id === updatedPlayer.id ? updatedPlayer : p)));
      }
      return normalized;
    },
    [activePlayer]
  );

  const updateGameplayReport = useCallback(
    async (report: GameplayAnalysisReport) => saveGameplayReport(report),
    [saveGameplayReport]
  );

  const deleteGameplayReport = useCallback(async (reportId: string) => {
    await dbDelete('gameplayReports', reportId);
    setGameplayReports((prev) => prev.filter((r) => r.id !== reportId));
  }, []);

  const saveSimulationRun = useCallback(async (run: SimulationRun) => {
    await dbPut('simulationRuns', run);
    setSimulationRuns((prev) => [run, ...prev.filter((r) => r.id !== run.id)]);
    return run;
  }, []);

  const deleteSimulationRun = useCallback(async (runId: string) => {
    await dbDelete('simulationRuns', runId);
    setSimulationRuns((prev) => prev.filter((r) => r.id !== runId));
  }, []);

  const saveOptimizationRun = useCallback(async (run: OptimizationRun) => {
    await dbPut('optimizationRuns', run);
    setOptimizationRuns((prev) => [run, ...prev.filter((r) => r.id !== run.id)]);
    return run;
  }, []);

  const saveWeaponRecord = useCallback(async (weapon: WeaponRecord) => {
    const clean: WeaponRecord = { ...weapon, updatedAt: new Date().toISOString() };
    await dbPut('weapons', clean);
    setWeapons((prev) => {
      const exists = prev.some((w) => w.id === clean.id);
      const next = exists ? prev.map((w) => (w.id === clean.id ? clean : w)) : [...prev, clean];
      return next.sort((a, b) => a.name.localeCompare(b.name));
    });
  }, []);

  const toggleArchiveWeapon = useCallback(
    async (weaponId: string) => {
      const target = weapons.find((w) => w.id === weaponId);
      if (!target) return;
      await saveWeaponRecord({ ...target, archived: !target.archived });
    },
    [weapons, saveWeaponRecord]
  );

  const verifyWeaponForLatestPatch = useCallback(
    async (weaponId: string) => {
      const target = weapons.find((w) => w.id === weaponId);
      if (!target) return;
      await saveWeaponRecord({
        ...target,
        lastVerifiedVersion: outdatedAudit.latestVersion,
        needsVerification: false
      });
    },
    [weapons, outdatedAudit.latestVersion, saveWeaponRecord]
  );

  const logGamePatchUpdate = useCallback(
    async (patch: GamePatchRecord) => {
      await dbPut('gamePatches', patch);
      setGamePatches((prev) =>
        [patch, ...prev.filter((g) => g.id !== patch.id)].sort((a, b) =>
          b.releaseDate.localeCompare(a.releaseDate)
        )
      );

      // Flag affected weapons (or all weapons if sensitivity/recoil overhaul)
      const affectedLower = patch.affectedWeaponNames.map((n) => n.toLowerCase());
      const updatedWeapons: WeaponRecord[] = [];
      for (const w of weapons) {
        const hit =
          patch.affectsSensitivityRecommendations ||
          affectedLower.includes(w.name.toLowerCase()) ||
          affectedLower.includes('all');
        if (hit && !w.archived) {
          const flagged: WeaponRecord = {
            ...w,
            needsVerification: true,
            updatedAt: new Date().toISOString()
          };
          await dbPut('weapons', flagged);
          updatedWeapons.push(flagged);
        } else {
          updatedWeapons.push(w);
        }
      }
      setWeapons(updatedWeapons);
    },
    [weapons]
  );

  const markPatchReviewed = useCallback(
    async (patchId: string) => {
      const target = gamePatches.find((p) => p.id === patchId);
      if (!target) return;
      const reviewed: GamePatchRecord = {
        ...target,
        verifiedReviewed: true,
        lastVerificationDate: new Date().toISOString().slice(0, 10)
      };
      await dbPut('gamePatches', reviewed);
      setGamePatches((prev) => prev.map((p) => (p.id === reviewed.id ? reviewed : p)));
    },
    [gamePatches]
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

  const applyRecommendedProfile = useCallback(
    async (rec: OptimizedRecommendationProfile, baseline: SensitivityProfile) => {
      const now = new Date().toISOString();
      const created: SensitivityProfile = {
        ...baseline,
        id: `sen_opt_${Date.now()}`,
        name: `${rec.title} (${new Date().toLocaleDateString()})`,
        tag: rec.variant,
        gameVersion: outdatedAudit.latestVersion,
        values: sanitizeSensitivityValues(rec.values, baseline.scaleMax),
        additionalSettings: {
          ...baseline.additionalSettings,
          fireButtonSizePercent: rec.recommendedFireButtonSize
        },
        verifiedByGameplay: false,
        notes: `Generated from ${baseline.name}. Confidence: ${rec.overallConfidence}. Test in Free Fire MAX Training Grounds before verifying.`,
        createdAt: now,
        updatedAt: now
      };

      const hist = buildHistoryEntry({
        playerId: created.playerId,
        profile: created,
        previousValues: baseline.values,
        previousFireButtonSize: baseline.additionalSettings.fireButtonSizePercent,
        reason: `Created ${rec.title} candidate from optimizer`,
        evidenceSummary: `Sim Head Align: ${rec.simBenchmarkSummary.baselineHeadAlignPct}% -> ${rec.simBenchmarkSummary.candidateHeadAlignPct}%`,
        changeType: 'OPTIMIZER_CANDIDATE'
      });

      await dbPut('sensitivityProfiles', created);
      await dbPut('sensitivityHistory', hist);
      setSensitivityProfiles((prev) => [...prev, created]);
      setSensitivityHistory((prev) => [hist, ...prev]);
      await setActiveSensitivityProfile(created.id);
      return created;
    },
    [setActiveSensitivityProfile, outdatedAudit.latestVersion]
  );

  const markProfileVerifiedByGameplay = useCallback(
    async (profileId: string, evidenceNote: string) => {
      const target = sensitivityProfiles.find((s) => s.id === profileId);
      if (!target) return;
      const verifiedProfile: SensitivityProfile = {
        ...target,
        gameVersion: outdatedAudit.latestVersion,
        verifiedByGameplay: true,
        notes: `${target.notes}\n[VERIFIED]: ${evidenceNote}`,
        updatedAt: new Date().toISOString()
      };
      const hist = buildHistoryEntry({
        playerId: verifiedProfile.playerId,
        profile: verifiedProfile,
        previousValues: target.values,
        previousFireButtonSize: target.additionalSettings.fireButtonSizePercent,
        reason: 'Verified with real before/after gameplay video comparison',
        evidenceSummary: evidenceNote,
        changeType: 'MANUAL_EDIT'
      });
      await dbPut('sensitivityProfiles', verifiedProfile);
      await dbPut('sensitivityHistory', hist);
      setSensitivityProfiles((prev) =>
        prev.map((s) => (s.id === verifiedProfile.id ? verifiedProfile : s))
      );
      setSensitivityHistory((prev) => [hist, ...prev]);
    },
    [sensitivityProfiles, outdatedAudit.latestVersion]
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
        touchCalibrations,
        hudLayouts,
        gameplayReports,
        simulationRuns,
        optimizationRuns,
        weapons,
        gamePatches,
        outdatedAudit,
        activePlayer,
        activeDevice,
        activeSensitivityProfile,
        activeHudLayout,
        switchPlayer,
        createPlayerProfile,
        updateDeviceProfile,
        attachBrowserProbe,
        saveTouchCalibrationSession,
        saveHudLayout,
        setActiveHudLayout,
        deleteHudLayout,
        updateFingerMapping,
        saveGameplayReport,
        updateGameplayReport,
        deleteGameplayReport,
        saveSimulationRun,
        deleteSimulationRun,
        saveOptimizationRun,
        applyRecommendedProfile,
        markProfileVerifiedByGameplay,
        saveWeaponRecord,
        toggleArchiveWeapon,
        verifyWeaponForLatestPatch,
        logGamePatchUpdate,
        markPatchReviewed,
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
