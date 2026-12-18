import type {
  SensitivityHistoryEntry,
  SensitivityProfile,
  SensitivityValues
} from '../../types';

export function clampSensitivity(value: number, scaleMax: 100 | 200): number {
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(scaleMax, Math.round(value)));
}

export function sanitizeSensitivityValues(
  values: SensitivityValues,
  scaleMax: 100 | 200
): SensitivityValues {
  return {
    general: clampSensitivity(values.general, scaleMax),
    redDot: clampSensitivity(values.redDot, scaleMax),
    scope2x: clampSensitivity(values.scope2x, scaleMax),
    scope4x: clampSensitivity(values.scope4x, scaleMax),
    sniperScope: clampSensitivity(values.sniperScope, scaleMax),
    freeLook: clampSensitivity(values.freeLook, scaleMax)
  };
}

export interface SensitivityDiffItem {
  key: keyof SensitivityValues;
  label: string;
  before: number;
  after: number;
  delta: number;
}

const SENSITIVITY_LABELS: Record<keyof SensitivityValues, string> = {
  general: 'General',
  redDot: 'Red Dot',
  scope2x: '2X Scope',
  scope4x: '4X Scope',
  sniperScope: 'Sniper Scope',
  freeLook: 'Free Look'
};

export function computeSensitivityDiff(
  before: SensitivityValues | null,
  after: SensitivityValues
): SensitivityDiffItem[] {
  const keys = Object.keys(SENSITIVITY_LABELS) as (keyof SensitivityValues)[];
  return keys.map((key) => {
    const prevVal = before ? before[key] : after[key];
    return {
      key,
      label: SENSITIVITY_LABELS[key],
      before: prevVal,
      after: after[key],
      delta: before ? after[key] - prevVal : 0
    };
  });
}

export function buildHistoryEntry(params: {
  playerId: string;
  profile: SensitivityProfile;
  previousValues: SensitivityValues | null;
  previousFireButtonSize: number | null;
  reason: string;
  evidenceSummary: string;
  changeType: SensitivityHistoryEntry['changeType'];
}): SensitivityHistoryEntry {
  return {
    id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    playerId: params.playerId,
    profileId: params.profile.id,
    profileName: params.profile.name,
    previousValues: params.previousValues ? { ...params.previousValues } : null,
    newValues: { ...params.profile.values },
    previousFireButtonSize: params.previousFireButtonSize,
    newFireButtonSize: params.profile.additionalSettings.fireButtonSizePercent,
    reason: params.reason.trim() || 'Manual configuration update',
    evidenceSummary: params.evidenceSummary.trim() || 'User-initiated adjustment',
    changeType: params.changeType,
    createdAt: new Date().toISOString()
  };
}
