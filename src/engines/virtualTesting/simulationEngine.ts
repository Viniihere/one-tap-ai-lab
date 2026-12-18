import type {
  GameplayAnalysisReport,
  MovementFingerprint,
  SensitivityProfile,
  SimScenarioConfig,
  SimulationRun,
  SimulationTrialMetric,
  SimWeaponSpec
} from '../../types';

/** Mulberry32 deterministic PRNG so A/B sensitivity comparisons share identical scenario conditions */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ResolvedMovementModel {
  label: string;
  usedRealPlayerData: boolean;
  dragSpeedPxPerSec: number;
  dragDistancePx: number;
  stabilityScore: number;
  overshootTendency: number; // positive = tends to drag high, negative = tends to stop low
  preferredDirectionality: number;
}

export function resolveMovementReference(params: {
  fingerprint: MovementFingerprint;
  gameplayReport: GameplayAnalysisReport | null;
}): ResolvedMovementModel {
  const { fingerprint, gameplayReport } = params;

  if (gameplayReport) {
    const hs = gameplayReport.metrics.headshotCount;
    const os = gameplayReport.metrics.overshootCount;
    const us = gameplayReport.metrics.undershootCount;
    const total = Math.max(1, gameplayReport.metrics.totalShots);
    const bias = (os - us) / total;

    return {
      label: `Gameplay Clip: ${gameplayReport.weaponName} (${new Date(gameplayReport.createdAt).toLocaleDateString()})`,
      usedRealPlayerData: true,
      dragSpeedPxPerSec: Math.max(
        220,
        gameplayReport.metrics.avgEstDragSpeed || fingerprint.avgDragSpeedPxPerSec || 520
      ),
      dragDistancePx: Math.max(
        35,
        gameplayReport.metrics.avgEstDragDistance || fingerprint.typicalDragDistancePx || 85
      ),
      stabilityScore: Math.max(
        25,
        gameplayReport.metrics.aimStabilityScore || fingerprint.aimStabilityScore || 70
      ),
      overshootTendency: Number((bias + (hs === 0 && os > 0 ? 0.15 : 0)).toFixed(2)),
      preferredDirectionality: 0.9
    };
  }

  if (fingerprint.status !== 'UNMEASURED' && fingerprint.avgDragSpeedPxPerSec) {
    return {
      label: `Touch Fingerprint (${fingerprint.sampleCount} samples)`,
      usedRealPlayerData: true,
      dragSpeedPxPerSec: fingerprint.avgDragSpeedPxPerSec,
      dragDistancePx: fingerprint.typicalDragDistancePx ?? 80,
      stabilityScore: fingerprint.aimStabilityScore ?? 72,
      overshootTendency: 0,
      preferredDirectionality: 0.92
    };
  }

  return {
    label: 'Generic Starting Baseline (No personal calibration/video yet)',
    usedRealPlayerData: false,
    dragSpeedPxPerSec: 520,
    dragDistancePx: 82,
    stabilityScore: 68,
    overshootTendency: 0,
    preferredDirectionality: 0.85
  };
}

export function getDistanceMeters(band: SimScenarioConfig['distanceBand'], rng: () => number): number {
  if (band === 'Close') return 8 + rng() * 4;
  if (band === 'Mid') return 18 + rng() * 6;
  if (band === 'Long') return 32 + rng() * 10;
  return 9 + rng() * 28;
}

export function summarizeSimulationTrials(
  trials: SimulationTrialMetric[],
  stabilityScore: number
): SimulationRun['metrics'] {
  const n = Math.max(1, trials.length);
  const avg = (vals: number[]) =>
    Number((vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length)).toFixed(2));

  const acq = trials.map((t) => t.acquisitionTimeMs);
  const dev = trials.map((t) => t.aimDeviationDeg);
  const over = trials.map((t) => t.overshootDeg);
  const under = trials.map((t) => t.undershootDeg);
  const corr = trials.map((t) => t.correctionCount);

  const firstShotPct = Math.round((trials.filter((t) => t.firstShotHit).length / n) * 100);
  const headPct = Math.round((trials.filter((t) => t.headAligned).length / n) * 100);
  const netAdjustedPct = Math.round(
    (trials.filter((t) => t.headAligned && !t.droppedByPacketLoss).length / n) * 100
  );

  // Consistency across repeated trials based on deviation variance
  const meanDev = avg(dev);
  const variance =
    dev.reduce((acc, v) => acc + Math.pow(v - meanDev, 2), 0) / Math.max(1, dev.length);
  const consistency = Math.max(0, Math.min(100, Math.round(100 - Math.sqrt(variance) * 18)));

  return {
    avgAcquisitionMs: Math.round(avg(acq)),
    avgAimDeviationDeg: avg(dev),
    avgOvershootDeg: avg(over),
    avgUndershootDeg: avg(under),
    firstShotAccuracyPct: firstShotPct,
    headAlignmentPct: headPct,
    avgCorrectionFrequency: avg(corr),
    movementStabilityScore: Math.round(stabilityScore),
    latencyAdjustedAccuracyPct: netAdjustedPct,
    consistencyAcrossTrialsPct: consistency
  };
}

export function runDeterministicBenchmark(params: {
  playerId: string;
  weapon: SimWeaponSpec;
  sensitivityProfile: SensitivityProfile;
  movementModel: ResolvedMovementModel;
  scenario: SimScenarioConfig;
  trialCount?: number;
}): SimulationRun {
  const {
    playerId,
    weapon,
    sensitivityProfile,
    movementModel,
    scenario,
    trialCount = 12
  } = params;

  const rng = createSeededRng(scenario.seed);
  const scopeVal = sensitivityProfile.values[weapon.recommendedScopeKey];
  const sensGain = scopeVal / Math.max(1, sensitivityProfile.scaleMax);
  const speedNorm = movementModel.dragSpeedPxPerSec / 650;
  const distNorm = movementModel.dragDistancePx / 90;

  // Angular drag travel driven by player movement * sensitivity
  const baseAngularTravelDeg = (0.55 + sensGain * 1.15) * (0.45 * speedNorm + 0.55 * distNorm);
  const jitterNoiseScale = (100 - movementModel.stabilityScore) / 100;

  const trials: SimulationTrialMetric[] = [];

  for (let i = 0; i < trialCount; i += 1) {
    const distanceM = getDistanceMeters(scenario.distanceBand, rng);
    const neededHeadLiftDeg = Math.max(1.1, (1.6 / distanceM) * 18); // closer target demands larger upward angle

    const targetMotionPenalty =
      scenario.movementMode === 'STATIONARY'
        ? 0
        : scenario.targetSpeedMultiplier * (0.18 + rng() * 0.25);
    const playerMovePenalty = scenario.playerMoving ? 0.22 : 0;

    const effectivePingMs = Math.max(
      0,
      Math.round(
        scenario.network.latencyMs + (rng() * 2 - 1) * scenario.network.jitterMs
      )
    );
    const droppedByPacketLoss = rng() * 100 < scenario.network.packetLossPct;

    // Simulate network timing drift when leading a moving target
    const latencyDriftDeg =
      scenario.movementMode === 'STATIONARY'
        ? 0
        : (effectivePingMs / 1000) * scenario.targetSpeedMultiplier * 1.4;

    const randomTremor = (rng() * 2 - 1) * jitterNoiseScale * 0.75;
    const simulatedDragDeg =
      baseAngularTravelDeg * (1 + movementModel.overshootTendency * 0.25) +
      randomTremor -
      targetMotionPenalty * 0.2;

    const verticalErrorDeg = simulatedDragDeg - neededHeadLiftDeg;
    const overshootDeg = verticalErrorDeg > 0 ? Number(verticalErrorDeg.toFixed(2)) : 0;
    const undershootDeg = verticalErrorDeg < 0 ? Number(Math.abs(verticalErrorDeg).toFixed(2)) : 0;

    const lateralErrorDeg = Math.abs(
      (rng() * 2 - 1) * (0.25 + jitterNoiseScale * 0.65 + playerMovePenalty) +
        latencyDriftDeg * 0.45
    );
    const totalDeviationDeg = Number(
      Math.hypot(verticalErrorDeg, lateralErrorDeg).toFixed(2)
    );

    // Head hitbox angular radius shrinks with distance
    const headRadiusDeg = Math.max(0.35, (0.22 / distanceM) * 57.3);
    const headAligned = totalDeviationDeg <= headRadiusDeg * 1.35;
    const firstShotHit = totalDeviationDeg <= headRadiusDeg * 2.5 && !droppedByPacketLoss;

    const correctionCount =
      totalDeviationDeg <= headRadiusDeg
        ? 0
        : Math.min(4, Math.ceil(totalDeviationDeg / Math.max(0.3, headRadiusDeg)));

    const acquisitionTimeMs = Math.round(
      140 + (1 - sensGain * 0.35) * 180 + correctionCount * 75 + effectivePingMs * 0.6
    );

    trials.push({
      trialIndex: i + 1,
      acquisitionTimeMs,
      aimDeviationDeg: totalDeviationDeg,
      overshootDeg,
      undershootDeg,
      correctionCount,
      headAligned,
      firstShotHit,
      droppedByPacketLoss,
      effectivePingMs
    });
  }

  return {
    id: `sim_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    playerId,
    mode: 'FINGERPRINT_REPLAY',
    weaponId: weapon.id,
    weaponName: weapon.name,
    sensitivityProfileId: sensitivityProfile.id,
    sensitivityProfileName: sensitivityProfile.name,
    sensitivitySnapshot: { ...sensitivityProfile.values },
    movementReferenceLabel: movementModel.label,
    usedRealPlayerData: movementModel.usedRealPlayerData,
    scenario: { ...scenario, network: { ...scenario.network } },
    trials,
    metrics: summarizeSimulationTrials(trials, movementModel.stabilityScore),
    createdAt: new Date().toISOString()
  };
}

export function compareSimulationRuns(a: SimulationRun, b: SimulationRun) {
  return {
    headAlignmentDeltaPct: b.metrics.headAlignmentPct - a.metrics.headAlignmentPct,
    firstShotDeltaPct: b.metrics.firstShotAccuracyPct - a.metrics.firstShotAccuracyPct,
    acquisitionDeltaMs: b.metrics.avgAcquisitionMs - a.metrics.avgAcquisitionMs,
    overshootDeltaDeg: Number((b.metrics.avgOvershootDeg - a.metrics.avgOvershootDeg).toFixed(2)),
    undershootDeltaDeg: Number((b.metrics.avgUndershootDeg - a.metrics.avgUndershootDeg).toFixed(2)),
    consistencyDeltaPct: b.metrics.consistencyAcrossTrialsPct - a.metrics.consistencyAcrossTrialsPct
  };
}
