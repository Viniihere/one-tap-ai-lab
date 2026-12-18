export type DataProvenance =
  | 'BROWSER_MEASURED'
  | 'VERIFIED_SPEC'
  | 'USER_ENTERED'
  | 'ESTIMATED'
  | 'UNKNOWN';

export type NavigationTab =
  | 'dashboard'
  | 'device'
  | 'player'
  | 'hud'
  | 'analyzer'
  | 'simulator'
  | 'optimizer'
  | 'weapons'
  | 'knowledge'
  | 'settings';

export type PlaystyleClaw = '2-finger' | '3-finger' | '4-finger-claw' | '5-finger-claw';

export type FingerId =
  | 'LEFT_THUMB'
  | 'LEFT_INDEX'
  | 'LEFT_MIDDLE'
  | 'RIGHT_THUMB'
  | 'RIGHT_INDEX';

export interface SensitivityValues {
  general: number;
  redDot: number;
  scope2x: number;
  scope4x: number;
  sniperScope: number;
  freeLook: number;
}

export interface AdditionalGameSettings {
  aimPrecision: 'Default' | 'Precise on Scope' | 'Full Control';
  leftFireButton: 'Always' | 'Scope Only';
  holdFireToScope: boolean;
  quickWeaponSwitch: boolean;
  quickReload: boolean;
  glooWallSmartThrow: boolean;
  fireButtonSizePercent: number;
  graphicsQuality: 'Smooth' | 'Standard' | 'Ultra' | 'Max';
  fpsSetting: 'Normal' | 'High';
  highResEnabled: boolean;
  shadowEnabled: boolean;
}

export interface SensitivityProfile {
  id: string;
  playerId: string;
  name: string;
  tag: 'CURRENT' | 'BALANCED_ONE_TAP' | 'FAST_ONE_TAP' | 'PRECISION_ONE_TAP' | 'CUSTOM';
  gameVersion: string;
  scaleMax: 200 | 100;
  values: SensitivityValues;
  additionalSettings: AdditionalGameSettings;
  dpiSmallestWidth: number | null;
  dpiNotes: string;
  verifiedByGameplay: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SensitivityHistoryEntry {
  id: string;
  playerId: string;
  profileId: string;
  profileName: string;
  previousValues: SensitivityValues | null;
  newValues: SensitivityValues;
  previousFireButtonSize: number | null;
  newFireButtonSize: number;
  reason: string;
  evidenceSummary: string;
  changeType: 'CREATED' | 'MANUAL_EDIT' | 'ROLLBACK' | 'OPTIMIZER_CANDIDATE';
  createdAt: string;
}

export interface DeviceHardwareField<T> {
  value: T;
  provenance: DataProvenance;
}

export interface BrowserProbeSnapshot {
  capturedAt: string;
  viewportWidthCss: number;
  viewportHeightCss: number;
  screenWidthCss: number;
  screenHeightCss: number;
  devicePixelRatio: number;
  estimatedRefreshRateHz: number | null;
  frameJitterMs: number | null;
  hardwareConcurrency: number | null;
  deviceMemoryGb: number | null;
  maxTouchPoints: number;
  userAgentSummary: string;
}

export interface DeviceProfile {
  id: string;
  label: string;
  brand: string;
  model: string;
  ramGb: DeviceHardwareField<number>;
  storageGb: DeviceHardwareField<number>;
  chipset: DeviceHardwareField<string>;
  displaySizeInches: DeviceHardwareField<number | null>;
  resolutionWidthPx: DeviceHardwareField<number | null>;
  resolutionHeightPx: DeviceHardwareField<number | null>;
  refreshRateHz: DeviceHardwareField<number | null>;
  touchSamplingHz: DeviceHardwareField<number | null>;
  androidVersion: DeviceHardwareField<string>;
  osSkin: DeviceHardwareField<string>;
  smallestWidthDpi: DeviceHardwareField<number | null>;
  thermalProfile: DeviceHardwareField<string>;
  browserSnapshot: BrowserProbeSnapshot | null;
  confidenceScore: number;
  updatedAt: string;
}

export interface FingerAssignment {
  finger: FingerId;
  actions: string[];
}

export interface MovementFingerprint {
  status: 'UNMEASURED' | 'CALIBRATING' | 'ACTIVE';
  sampleCount: number;
  avgDragSpeedPxPerSec: number | null;
  typicalDragDistancePx: number | null;
  aimStabilityScore: number | null;
  dominantAimIssue: string | null;
  preferredEngagementRange: 'Close' | 'Mid' | 'Long' | 'Mixed';
  updatedAt: string | null;
}

export interface PlayerProfile {
  id: string;
  callsign: string;
  game: 'Free Fire MAX';
  gameVersion: string;
  playstyle: PlaystyleClaw;
  deviceId: string;
  activeSensitivityProfileId: string;
  preferredNetworkMs: { min: number; max: number };
  goals: string[];
  fingerMapping: FingerAssignment[];
  movementFingerprint: MovementFingerprint;
  createdAt: string;
  updatedAt: string;
}

export interface AppPreferences {
  freeModeLocked: boolean;
  paidIntegrationsEnabled: false;
  activePlayerId: string;
}

export interface LabExportBundle {
  schemaVersion: number;
  exportedAt: string;
  appName: 'ONE TAP AI LAB';
  players: PlayerProfile[];
  devices: DeviceProfile[];
  sensitivityProfiles: SensitivityProfile[];
  sensitivityHistory: SensitivityHistoryEntry[];
}
