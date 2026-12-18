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

export type TouchExerciseType =
  | 'SHORT_VERTICAL'
  | 'LONG_VERTICAL'
  | 'HORIZONTAL'
  | 'DIAGONAL_ONE_TAP';

export interface TouchCalibrationTrial {
  id: string;
  exerciseType: TouchExerciseType;
  finger: FingerId;
  distancePx: number;
  durationMs: number;
  speedPxPerSec: number;
  angleDeg: number;
  straightnessRatio: number;
  createdAt: string;
}

export interface TouchCalibrationSummary {
  totalTrials: number;
  avgShortDistancePx: number | null;
  avgLongDistancePx: number | null;
  avgVerticalSpeedPxPerSec: number | null;
  avgHorizontalSpeedPxPerSec: number | null;
  avgDiagonalSpeedPxPerSec: number | null;
  thumbConsistencyPct: number | null;
  indexConsistencyPct: number | null;
  overallConsistencyPct: number | null;
}

export interface TouchCalibrationSession {
  id: string;
  playerId: string;
  deviceId: string;
  trials: TouchCalibrationTrial[];
  summary: TouchCalibrationSummary;
  createdAt: string;
}

export type HudControlType =
  | 'FIRE'
  | 'LEFT_FIRE'
  | 'SCOPE'
  | 'JOYSTICK'
  | 'JUMP'
  | 'CROUCH'
  | 'PRONE'
  | 'GLOO_WALL'
  | 'WEAPON_SWITCH'
  | 'PRIMARY_WEAPON'
  | 'SECONDARY_WEAPON'
  | 'MEDKIT'
  | 'BACKPACK'
  | 'SPRINT'
  | 'RELOAD'
  | 'GRENADE'
  | 'CUSTOM';

export interface HudButton {
  id: string;
  type: HudControlType;
  label: string;
  xPercent: number;
  yPercent: number;
  sizePercent: number;
  opacityPercent: number;
  assignedFinger: FingerId;
  detectionSource: 'OCR_TEXT' | 'CV_HOTSPOT' | 'MANUAL';
  confidence: number;
}

export interface HudOverlap {
  aId: string;
  bId: string;
  overlapRatio: number;
}

export interface HudLayout {
  id: string;
  playerId: string;
  name: string;
  aspectRatioLabel: '20:9' | '16:9' | 'CUSTOM';
  screenshotDataUrl: string | null;
  buttons: HudButton[];
  overlaps: HudOverlap[];
  createdAt: string;
  updatedAt: string;
}

export type ShotOutcome =
  | 'HEADSHOT'
  | 'BODY_SHOT'
  | 'OVERSHOOT'
  | 'UNDERSHOOT'
  | 'MISS_RECOIL'
  | 'UNCLASSIFIED';

export interface AimTrajectorySample {
  timestampSec: number;
  estDragDx: number;
  estDragDy: number;
  estDragSpeed: number;
  estStability: number;
  flashScore: number;
  redHitScore: number;
  bodyHitScore: number;
  movementActivity: number;
}

export interface ShotEvent {
  id: string;
  timestampSec: number;
  outcome: ShotOutcome;
  source: 'CV_ESTIMATED' | 'USER_ANNOTATED';
  estDragDirection: 'VERTICAL' | 'DIAGONAL' | 'HORIZONTAL' | 'MINIMAL';
  estPreFireDragPx: number;
  estPostFireOvershootPx: number;
  estPreFireDurationMs: number;
  movingWhileShooting: boolean;
  confidence: number;
  note: string;
  annotatedFrameDataUrl: string | null;
}

export interface GameplayIssueDiagnosis {
  id: string;
  issue: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  evidence: string;
  recommendationHint: string;
}

export interface GameplayAnalysisReport {
  id: string;
  playerId: string;
  fileName: string;
  fileSizeMb: number;
  videoWidth: number;
  videoHeight: number;
  durationSec: number;
  analyzedWindowSec: { start: number; end: number };
  sampleFps: number;
  weaponName: string;
  gameMode: string;
  sensitivitySnapshot: SensitivityValues;
  sensitivityProfileId: string | null;
  notes: string;
  cvBackendLabel: string;
  samples: AimTrajectorySample[];
  shots: ShotEvent[];
  metrics: {
    totalShots: number;
    headshotCount: number;
    bodyShotCount: number;
    overshootCount: number;
    undershootCount: number;
    headshotRatePct: number | null;
    bodyShotRatePct: number | null;
    avgEstDragSpeed: number;
    avgEstDragDistance: number;
    aimStabilityScore: number;
    movingShotPct: number;
  };
  diagnoses: GameplayIssueDiagnosis[];
  createdAt: string;
  updatedAt: string;
}

export type WeaponCategory =
  | 'Assault Rifle'
  | 'SMG'
  | 'Shotgun'
  | 'Sniper'
  | 'Marksman Rifle'
  | 'Pistol'
  | 'LMG'
  | 'Melee';

export interface SimWeaponSpec {
  id: string;
  name: string;
  category: WeaponCategory;
  effectiveRange: 'Close' | 'Mid' | 'Long';
  firingCharacteristic: string;
  recoilBehavior: string;
  recoilKickFactor: number;
  spreadAngleDeg: number;
  recommendedScopeKey: keyof SensitivityValues;
  scopeCompatibility: string[];
  aimingStyle: string;
  gameVersion: string;
  dataSource: string;
  confidenceLevel: 'QUALITATIVE_APPROXIMATION' | 'PUBLIC_VERIFIED';
  isApproximation: boolean;
}

export interface WeaponRecord {
  id: string;
  name: string;
  category: WeaponCategory;
  effectiveRange: 'Close' | 'Mid' | 'Long' | 'Close–Mid';
  firingCharacteristics: string;
  recoilAnalysis: string;
  suggestedTechnique: string;
  scopeCompatibility: string[];
  recommendedScopeKey: keyof SensitivityValues;
  sensitivityOffsetHint: number;
  lastVerifiedVersion: string;
  dataSource: string;
  confidenceLevel: 'PUBLIC_VERIFIED' | 'QUALITATIVE_APPROXIMATION';
  needsVerification: boolean;
  archived: boolean;
  updatedAt: string;
}

export interface GamePatchRecord {
  id: string;
  version: string;
  releaseDate: string;
  sensitivityScaleMax: 100 | 200;
  weaponChanges: string[];
  sensitivityChanges: string[];
  controlChanges: string[];
  mechanicChanges: string[];
  affectedWeaponNames: string[];
  affectsSensitivityRecommendations: boolean;
  lastVerificationDate: string;
  dataSource: string;
  confidenceLevel: 'PUBLIC_VERIFIED' | 'ADMIN_MANUAL';
  verifiedReviewed: boolean;
}

export type TargetMovementMode =
  | 'STATIONARY'
  | 'STRAFE_LEFT_RIGHT'
  | 'APPROACH_RETREAT'
  | 'ELEVATION_JUMP_CROUCH'
  | 'MIXED_COMBAT';

export type SimDistanceBand = 'Close' | 'Mid' | 'Long' | 'Mixed';

export interface NetworkSimConfig {
  latencyMs: number;
  jitterMs: number;
  packetLossPct: number;
}

export interface SimScenarioConfig {
  seed: number;
  targetCount: number;
  targetSpeedMultiplier: number;
  distanceBand: SimDistanceBand;
  movementMode: TargetMovementMode;
  playerMoving: boolean;
  network: NetworkSimConfig;
}

export interface SimulationTrialMetric {
  trialIndex: number;
  acquisitionTimeMs: number;
  aimDeviationDeg: number;
  overshootDeg: number;
  undershootDeg: number;
  correctionCount: number;
  headAligned: boolean;
  firstShotHit: boolean;
  droppedByPacketLoss: boolean;
  effectivePingMs: number;
}

export interface SimulationRun {
  id: string;
  playerId: string;
  mode: 'FINGERPRINT_REPLAY' | 'MANUAL_LIVE_PLAY';
  weaponId: string;
  weaponName: string;
  sensitivityProfileId: string;
  sensitivityProfileName: string;
  sensitivitySnapshot: SensitivityValues;
  movementReferenceLabel: string;
  usedRealPlayerData: boolean;
  scenario: SimScenarioConfig;
  trials: SimulationTrialMetric[];
  metrics: {
    avgAcquisitionMs: number;
    avgAimDeviationDeg: number;
    avgOvershootDeg: number;
    avgUndershootDeg: number;
    firstShotAccuracyPct: number;
    headAlignmentPct: number;
    avgCorrectionFrequency: number;
    movementStabilityScore: number;
    latencyAdjustedAccuracyPct: number;
    consistencyAcrossTrialsPct: number;
  };
  createdAt: string;
}

export interface SettingRecommendationDetail {
  key: keyof SensitivityValues | 'fireButtonSizePercent';
  label: string;
  currentValue: number;
  recommendedValue: number;
  difference: number;
  reason: string;
  evidence: string;
  expectedBenefit: string;
  confidence: 'LOW' | 'MEDIUM' | 'HIGH';
  potentialDownside: string;
  testingInstructions: string;
}

export interface OptimizedRecommendationProfile {
  variant: 'BALANCED_ONE_TAP' | 'FAST_ONE_TAP' | 'PRECISION_ONE_TAP';
  title: string;
  summary: string;
  values: SensitivityValues;
  recommendedFireButtonSize: number;
  simBenchmarkSummary: {
    baselineHeadAlignPct: number;
    candidateHeadAlignPct: number;
    baselineOvershootDeg: number;
    candidateOvershootDeg: number;
    baselineUndershootDeg: number;
    candidateUndershootDeg: number;
    consistencyPct: number;
  };
  details: SettingRecommendationDetail[];
  overallConfidence: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface OptimizationRun {
  id: string;
  playerId: string;
  baselineProfileId: string;
  baselineProfileName: string;
  algorithmLabel: string;
  diagnosedProblem: string;
  evidenceSourcesUsed: string[];
  candidatesEvaluatedCount: number;
  recommendations: OptimizedRecommendationProfile[];
  createdAt: string;
}

export interface VerificationComparison {
  beforeReportId: string;
  afterReportId: string;
  headshotDeltaPct: number | null;
  bodyShotDeltaPct: number | null;
  overshootDelta: number;
  undershootDelta: number;
  stabilityDelta: number;
  verified: boolean;
  verdictSummary: string;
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
  shortSwipeAvgPx?: number | null;
  longSwipeAvgPx?: number | null;
  verticalSwipeSpeedPxPerSec?: number | null;
  horizontalSwipeSpeedPxPerSec?: number | null;
  diagonalSwipeSpeedPxPerSec?: number | null;
  calibrationConsistencyPct?: number | null;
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
  activeHudLayoutId?: string | null;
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
  touchCalibrations?: TouchCalibrationSession[];
  hudLayouts?: HudLayout[];
  gameplayReports?: GameplayAnalysisReport[];
  simulationRuns?: SimulationRun[];
  optimizationRuns?: OptimizationRun[];
  weapons?: WeaponRecord[];
  gamePatches?: GamePatchRecord[];
}
