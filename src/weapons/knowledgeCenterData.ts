import type { GamePatchRecord, SensitivityProfile, WeaponRecord } from '../types';

export const INITIAL_GAME_PATCHES: GamePatchRecord[] = [
  {
    id: 'patch_ob56',
    version: 'OB56',
    releaseDate: '2026-12-16',
    sensitivityScaleMax: 200,
    weaponChanges: [
      'Added Winterlands Frost Weapons (bonus damage & ice-sculpture knock effect in BR/CS).',
      'All melee weapons now have lower durability and can no longer block sniper rifle shots.'
    ],
    sensitivityChanges: [
      '0–200 sensitivity scale remains active across General, Red Dot, 2X, 4X, Sniper, and Free Look.'
    ],
    controlChanges: [
      'Crosshair color now shifts from red to yellow when aiming at an Arsenal or vehicle.',
      'Weapon HUD now displays during the parachuting phase.',
      'Added grenade throw Cancel button while cooking and vibration/audio revive cues.'
    ],
    mechanicChanges: [
      'Winterlands: Before Dawn seasonal Bermuda updates (Frost Castle POI, Snowy Owl flight, Duo Horse Riding, tiered War Chests, Ultra Airdrop team revives).'
    ],
    affectedWeaponNames: ['Katana', 'AWM', 'M82B', 'Kar98k'],
    affectsSensitivityRecommendations: false,
    lastVerificationDate: '2026-12-18',
    dataSource: 'Official Garena Free Fire OB56 Patch Notes (15–16 Dec 2026)',
    confidenceLevel: 'PUBLIC_VERIFIED',
    verifiedReviewed: true
  },
  {
    id: 'patch_ob55',
    version: 'OB55',
    releaseDate: '2026-09-10',
    sensitivityScaleMax: 200,
    weaponChanges: [
      'Continued weapon balance alongside tactical device split.'
    ],
    sensitivityChanges: ['0–200 sensitivity scale unchanged.'],
    controlChanges: ['Loadout UI split Tactical Devices into Active + Passive slots.'],
    mechanicChanges: ['Carry 1 Active + 1 Passive tactical device simultaneously in BR/CS.'],
    affectedWeaponNames: [],
    affectsSensitivityRecommendations: false,
    lastVerificationDate: '2026-09-15',
    dataSource: 'Official Garena Free Fire OB55 Patch Notes (10 Sep 2026)',
    confidenceLevel: 'PUBLIC_VERIFIED',
    verifiedReviewed: true
  },
  {
    id: 'patch_ob44',
    version: 'OB44',
    releaseDate: '2024-04-17',
    sensitivityScaleMax: 200,
    weaponChanges: ['Baseline firearm balancing prior to 2025/2026 updates.'],
    sensitivityChanges: [
      'Raised in-game sensitivity slider ceiling from 0–100 to 0–200 across all sensitivity sliders.'
    ],
    controlChanges: ['Extended slider precision for high-refresh smartphones.'],
    mechanicChanges: ['Major sensitivity scale migration milestone.'],
    affectedWeaponNames: [],
    affectsSensitivityRecommendations: true,
    lastVerificationDate: '2026-12-18',
    dataSource: 'Official Garena Free Fire OB44 Patch Notes',
    confidenceLevel: 'PUBLIC_VERIFIED',
    verifiedReviewed: true
  }
];

export interface OutdatedAuditSummary {
  latestVersion: string;
  hasUnreviewedPatch: boolean;
  outdatedWeaponsCount: number;
  outdatedProfilesCount: number;
  alertMessage: string | null;
}

export function computeOutdatedAudit(
  patches: GamePatchRecord[],
  weapons: WeaponRecord[],
  profiles: SensitivityProfile[]
): OutdatedAuditSummary {
  const sorted = [...patches].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  const latest = sorted[0];
  if (!latest) {
    return {
      latestVersion: 'OB56',
      hasUnreviewedPatch: false,
      outdatedWeaponsCount: 0,
      outdatedProfilesCount: 0,
      alertMessage: null
    };
  }

  const outdatedWeapons = weapons.filter(
    (w) => !w.archived && (w.needsVerification || w.lastVerifiedVersion !== latest.version)
  );
  const outdatedProfiles = profiles.filter(
    (p) =>
      p.scaleMax !== latest.sensitivityScaleMax ||
      (latest.affectsSensitivityRecommendations && p.gameVersion !== latest.version)
  );
  const unreviewed = !latest.verifiedReviewed;

  const hasWarning =
    unreviewed || outdatedWeapons.length > 0 || outdatedProfiles.length > 0;

  return {
    latestVersion: latest.version,
    hasUnreviewedPatch: unreviewed,
    outdatedWeaponsCount: outdatedWeapons.length,
    outdatedProfilesCount: outdatedProfiles.length,
    alertMessage: hasWarning
      ? `Patch ${latest.version} flags ${outdatedWeapons.length} weapon record(s) and ${outdatedProfiles.length} sensitivity profile(s) for verification.`
      : null
  };
}
