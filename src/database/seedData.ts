import { createNothingPhone2Device } from '../engines/deviceIntelligence/presets';
import type {
  DeviceProfile,
  PlayerProfile,
  SensitivityHistoryEntry,
  SensitivityProfile
} from '../types';

export interface SeedBundle {
  device: DeviceProfile;
  player: PlayerProfile;
  sensitivityProfiles: SensitivityProfile[];
  sensitivityHistory: SensitivityHistoryEntry[];
}

export function buildInitialSeed(): SeedBundle {
  const now = new Date().toISOString();
  const device = createNothingPhone2Device();
  const playerId = 'player_initial_claw';
  const currentSensiId = 'sensi_initial_baseline';

  const player: PlayerProfile = {
    id: playerId,
    callsign: 'OneTap_NP2_Claw',
    game: 'Free Fire MAX',
    gameVersion: 'OB56 (0–200 Scale)',
    playstyle: '4-finger-claw',
    deviceId: device.id,
    activeSensitivityProfileId: currentSensiId,
    activeHudLayoutId: null,
    preferredNetworkMs: { min: 50, max: 75 },
    goals: [
      'Fast one-tap headshots',
      'Consistent red-number headshots',
      'Accurate vertical and diagonal drag',
      'Reduced overshooting and undershooting',
      'Fewer unwanted body shots',
      'Consistent weapon-specific aiming'
    ],
    fingerMapping: [
      {
        finger: 'RIGHT_THUMB',
        actions: ['Fire', 'Switch primary & secondary weapons', 'Switch between other guns']
      },
      {
        finger: 'LEFT_THUMB',
        actions: ['Movement joystick', 'Sprint', 'Medkits', 'Backpack access']
      },
      {
        finger: 'LEFT_INDEX',
        actions: ['One-touch gloo wall', 'Scope']
      },
      {
        finger: 'LEFT_MIDDLE',
        actions: ['Quick weapon switching during combat']
      }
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

  const currentBaseline: SensitivityProfile = {
    id: currentSensiId,
    playerId,
    name: 'NP2 4-Finger Baseline (Starting Point)',
    tag: 'CURRENT',
    gameVersion: 'OB56',
    scaleMax: 200,
    values: {
      general: 168,
      redDot: 170,
      scope2x: 150,
      scope4x: 138,
      sniperScope: 82,
      freeLook: 135
    },
    additionalSettings: {
      aimPrecision: 'Default',
      leftFireButton: 'Scope Only',
      holdFireToScope: false,
      quickWeaponSwitch: true,
      quickReload: false,
      glooWallSmartThrow: true,
      fireButtonSizePercent: 43,
      graphicsQuality: 'Ultra',
      fpsSetting: 'High',
      highResEnabled: true,
      shadowEnabled: false
    },
    dpiSmallestWidth: null,
    dpiNotes: 'Stock Android display density — verify Developer Options > Smallest Width manually.',
    verifiedByGameplay: false,
    notes: 'Initial baseline for Nothing Phone (2) 120Hz / 240Hz touch sampling. Ready for Phase 2 calibration.',
    createdAt: now,
    updatedAt: now
  };

  const initialHistory: SensitivityHistoryEntry = {
    id: 'hist_initial_01',
    playerId,
    profileId: currentSensiId,
    profileName: currentBaseline.name,
    previousValues: null,
    newValues: { ...currentBaseline.values },
    previousFireButtonSize: null,
    newFireButtonSize: currentBaseline.additionalSettings.fireButtonSizePercent,
    reason: 'Initial Nothing Phone (2) 4-finger claw profile initialization.',
    evidenceSummary: 'Seeded starting baseline on 0–200 scale.',
    changeType: 'CREATED',
    createdAt: now
  };

  return {
    device,
    player,
    sensitivityProfiles: [currentBaseline],
    sensitivityHistory: [initialHistory]
  };
}
