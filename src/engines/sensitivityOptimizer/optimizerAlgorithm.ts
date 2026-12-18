import { resolveMovementReference, runDeterministicBenchmark } from '../virtualTesting/simulationEngine';
import { SIM_WEAPONS } from '../virtualTesting/weaponSimPresets';
import type {
  DeviceProfile,
  GameplayAnalysisReport,
  OptimizationRun,
  OptimizedRecommendationProfile,
  PlayerProfile,
  SensitivityProfile,
  SensitivityValues,
  SettingRecommendationDetail,
  SimScenarioConfig,
  TouchCalibrationSession,
  VerificationComparison
} from '../../types';

function clampVal(v: number, maxScale: 100 | 200): number {
  return Math.max(10, Math.min(maxScale, Math.round(v)));
}

function buildScenarioPair(player: PlayerProfile): { close: SimScenarioConfig; mid: SimScenarioConfig } {
  const pingMid = Math.round((player.preferredNetworkMs.min + player.preferredNetworkMs.max) / 2);
  return {
    close: {
      seed: 505001,
      targetCount: 2,
      targetSpeedMultiplier: 1.15,
      distanceBand: 'Close',
      movementMode: 'STRAFE_LEFT_RIGHT',
      playerMoving: true,
      network: { latencyMs: pingMid, jitterMs: 8, packetLossPct: 0 }
    },
    mid: {
      seed: 505002,
      targetCount: 2,
      targetSpeedMultiplier: 1.0,
      distanceBand: 'Mid',
      movementMode: 'MIXED_COMBAT',
      playerMoving: false,
      network: { latencyMs: pingMid, jitterMs: 8, packetLossPct: 0 }
    }
  };
}

export function runLocalSensitivityOptimization(params: {
  player: PlayerProfile;
  device: DeviceProfile;
  baseline: SensitivityProfile;
  gameplayReports: GameplayAnalysisReport[];
  touchCalibrations: TouchCalibrationSession[];
}): OptimizationRun {
  const { player, device, baseline, gameplayReports, touchCalibrations } = params;
  const maxScale = baseline.scaleMax;
  const latestReport = gameplayReports[0] ?? null;

  const evidenceSources: string[] = [
    `Device: ${device.brand} ${device.model} (${device.refreshRateHz.value ?? '?'}Hz)`
  ];
  if (touchCalibrations.length > 0) {
    evidenceSources.push(
      `Touch Calibration: ${player.movementFingerprint.sampleCount} swipes (${player.movementFingerprint.calibrationConsistencyPct ?? '?'}% consistency)`
    );
  }
  if (latestReport) {
    evidenceSources.push(
      `Gameplay Clip: ${latestReport.weaponName} (${latestReport.metrics.totalShots} shots, ${latestReport.metrics.overshootCount} overshoots, ${latestReport.metrics.undershootCount} undershoots)`
    );
  }

  const confidence: 'LOW' | 'MEDIUM' | 'HIGH' =
    touchCalibrations.length > 0 && latestReport
      ? 'HIGH'
      : touchCalibrations.length > 0 || latestReport
        ? 'MEDIUM'
        : 'LOW';

  // Diagnose primary aiming issue from real evidence
  let diagnosedProblem = 'No gameplay recording analyzed yet — running controlled baseline scan.';
  let biasDirection = 0; // -1 = reduce sensi (overshoot), +1 = raise sensi (undershoot)

  if (latestReport) {
    const os = latestReport.metrics.overshootCount;
    const us = latestReport.metrics.undershootCount;
    const bs = latestReport.metrics.bodyShotCount;
    const hs = latestReport.metrics.headshotCount;
    if (os > us && os >= 1) {
      diagnosedProblem = `Overshooting detected (${os} overshoots vs ${us} undershoots) — camera drag travels past head level.`;
      biasDirection = -1;
    } else if (us > os && us >= 1) {
      diagnosedProblem = `Undershooting detected (${us} undershoots vs ${os} overshoots) — drag stops short of head level.`;
      biasDirection = 1;
    } else if (bs > hs && bs >= 2) {
      diagnosedProblem = `Upper-body lock (${bs} body hits vs ${hs} headshots) — requires slightly sharper initial head snap.`;
      biasDirection = 1;
    } else if (latestReport.metrics.aimStabilityScore < 62) {
      diagnosedProblem = `Unstable crosshair tracking (Stability ${latestReport.metrics.aimStabilityScore}/100) — refine scope stability.`;
      biasDirection = -1;
    } else {
      diagnosedProblem = 'Balanced baseline detected — fine-tuning around current values.';
    }
  } else if (player.movementFingerprint.avgDragSpeedPxPerSec) {
    if (player.movementFingerprint.avgDragSpeedPxPerSec > 760) {
      diagnosedProblem = `Very fast thumb swipe speed (${player.movementFingerprint.avgDragSpeedPxPerSec} px/s) — testing slight sensitivity control to prevent overshooting.`;
      biasDirection = -1;
    } else if (player.movementFingerprint.avgDragSpeedPxPerSec < 380) {
      diagnosedProblem = `Measured slower drag speed (${player.movementFingerprint.avgDragSpeedPxPerSec} px/s) — testing slightly higher responsiveness.`;
      biasDirection = 1;
    }
  }

  const movementModel = resolveMovementReference({
    fingerprint: player.movementFingerprint,
    gameplayReport: latestReport
  });

  const closeWeapon = SIM_WEAPONS.find((w) => w.id === 'm1887') ?? SIM_WEAPONS[0];
  const midWeapon = SIM_WEAPONS.find((w) => w.id === 'desert_eagle') ?? SIM_WEAPONS[1];
  const scenarios = buildScenarioPair(player);

  const evaluateValues = (vals: SensitivityValues, idSuffix: string) => {
    const tempProf: SensitivityProfile = {
      ...baseline,
      id: `cand_${idSuffix}`,
      values: vals
    };
    const closeRun = runDeterministicBenchmark({
      playerId: player.id,
      weapon: closeWeapon,
      sensitivityProfile: tempProf,
      movementModel,
      scenario: scenarios.close,
      trialCount: 12
    });
    const midRun = runDeterministicBenchmark({
      playerId: player.id,
      weapon: midWeapon,
      sensitivityProfile: tempProf,
      movementModel,
      scenario: scenarios.mid,
      trialCount: 12
    });

    const headAlign = Math.round(
      (closeRun.metrics.headAlignmentPct + midRun.metrics.headAlignmentPct) / 2
    );
    const overshoot = Number(
      ((closeRun.metrics.avgOvershootDeg + midRun.metrics.avgOvershootDeg) / 2).toFixed(2)
    );
    const undershoot = Number(
      ((closeRun.metrics.avgUndershootDeg + midRun.metrics.avgUndershootDeg) / 2).toFixed(2)
    );
    const consistency = Math.round(
      (closeRun.metrics.consistencyAcrossTrialsPct + midRun.metrics.consistencyAcrossTrialsPct) / 2
    );
    const acqMs = Math.round(
      (closeRun.metrics.avgAcquisitionMs + midRun.metrics.avgAcquisitionMs) / 2
    );

    const balancedScore =
      headAlign * 0.55 + consistency * 0.3 - overshoot * 9 - undershoot * 9;
    const fastScore =
      closeRun.metrics.headAlignmentPct * 0.5 +
      (100 - Math.min(100, acqMs / 4)) * 0.3 -
      undershoot * 10;
    const precisionScore =
      headAlign * 0.45 + consistency * 0.45 - overshoot * 14 - midRun.metrics.avgAimDeviationDeg * 8;

    return {
      vals,
      headAlign,
      overshoot,
      undershoot,
      consistency,
      acqMs,
      balancedScore,
      fastScore,
      precisionScore
    };
  };

  const baseEval = evaluateValues(baseline.values, 'base');

  // Controlled coordinate perturbations (never random all-at-once jumps)
  const stepDeltas = [-12, -8, -4, 0, 4, 8, 12];
  const candidates: ReturnType<typeof evaluateValues>[] = [];

  for (const d of stepDeltas) {
    const biased = d + biasDirection * 3;
    const cand: SensitivityValues = {
      general: clampVal(baseline.values.general + biased, maxScale),
      redDot: clampVal(baseline.values.redDot + Math.round(biased * 0.9), maxScale),
      scope2x: clampVal(baseline.values.scope2x + Math.round(biased * 0.65), maxScale),
      scope4x: clampVal(baseline.values.scope4x + Math.round(biased * 0.5), maxScale),
      sniperScope: clampVal(baseline.values.sniperScope + Math.round(biased * 0.35), maxScale),
      freeLook: baseline.values.freeLook
    };
    candidates.push(evaluateValues(cand, `coord_${d}`));
  }

  // Pick 3 differentiated winners
  const byBalanced = [...candidates].sort((a, b) => b.balancedScore - a.balancedScore);
  const byFast = [...candidates].sort((a, b) => b.fastScore - a.fastScore);
  const byPrec = [...candidates].sort((a, b) => b.precisionScore - a.precisionScore);

  const balancedWinner = byBalanced[0];
  const fastWinner =
    byFast.find((c) => c.vals.general >= balancedWinner.vals.general + 3) ??
    evaluateValues(
      {
        ...balancedWinner.vals,
        general: clampVal(balancedWinner.vals.general + 8, maxScale),
        redDot: clampVal(balancedWinner.vals.redDot + 6, maxScale)
      },
      'fast_adj'
    );
  const precisionWinner =
    byPrec.find((c) => c.vals.general <= balancedWinner.vals.general - 3) ??
    evaluateValues(
      {
        ...balancedWinner.vals,
        general: clampVal(balancedWinner.vals.general - 6, maxScale),
        redDot: clampVal(balancedWinner.vals.redDot - 6, maxScale),
        scope2x: clampVal(balancedWinner.vals.scope2x - 4, maxScale),
        scope4x: clampVal(balancedWinner.vals.scope4x - 4, maxScale)
      },
      'prec_adj'
    );

  const makeDetails = (
    targetVals: SensitivityValues,
    fireSizeRec: number,
    variantLabel: string
  ): SettingRecommendationDetail[] => {
    const keys: { key: keyof SensitivityValues; label: string; benefit: string; downside: string; test: string }[] = [
      {
        key: 'general',
        label: 'General',
        benefit: 'Aligns hip-fire / M1887 / Desert Eagle upward drag with head height.',
        downside: 'Too high causes camera swing past heads; too low feels heavy at close range.',
        test: 'Test 10 M1887 close-range one-taps in Training Grounds at 8–10m.'
      },
      {
        key: 'redDot',
        label: 'Red Dot',
        benefit: 'Controls ADS and mid-range red-dot vertical head tracking.',
        downside: 'Excessive change can disturb quick-scope muscle memory.',
        test: 'Test 10 Woodpecker/UMP mid-range drags at 18–22m.'
      },
      {
        key: 'scope2x',
        label: '2X Scope',
        benefit: 'Smooths mid-range AR/Marksman head tracking.',
        downside: 'Higher 2X can increase horizontal wobble while strafing.',
        test: 'Fire 2-round SCAR/AC80 bursts on moving targets.'
      },
      {
        key: 'scope4x',
        label: '4X Scope',
        benefit: 'Reduces over-correction at long range.',
        downside: 'Lower 4X requires slightly longer finger travel on fast runners.',
        test: 'Test long-range single taps at 35m+.'
      },
      {
        key: 'sniperScope',
        label: 'Sniper Scope',
        benefit: 'Preserves consistent AWM/M82B flick stopping distance.',
        downside: 'Changing sniper scope drastically disrupts quick-switch timing.',
        test: 'Practice 10 scope-in flicks with quick weapon switch.'
      },
      {
        key: 'freeLook',
        label: 'Free Look',
        benefit: 'Kept stable so sprint camera checks stay familiar.',
        downside: 'Minimal combat impact.',
        test: 'Verify comfortable 180° sprint glance.'
      }
    ];

    const list: SettingRecommendationDetail[] = keys.map((item) => {
      const cur = baseline.values[item.key];
      const rec = targetVals[item.key];
      const diff = rec - cur;
      return {
        key: item.key,
        label: item.label,
        currentValue: cur,
        recommendedValue: rec,
        difference: diff,
        reason:
          diff === 0
            ? `Kept at ${cur} to preserve baseline muscle memory for ${variantLabel}.`
            : `${diff > 0 ? 'Increased' : 'Reduced'} by ${Math.abs(diff)} to counter ${biasDirection < 0 ? 'overshoot' : biasDirection > 0 ? 'undershoot' : 'range variance'}.`,
        evidence: movementModel.label,
        expectedBenefit: item.benefit,
        confidence,
        potentialDownside: item.downside,
        testingInstructions: item.test
      };
    });

    const curFire = baseline.additionalSettings.fireButtonSizePercent;
    list.push({
      key: 'fireButtonSizePercent',
      label: 'Fire Button Size (%)',
      currentValue: curFire,
      recommendedValue: fireSizeRec,
      difference: fireSizeRec - curFire,
      reason:
        fireSizeRec === curFire
          ? 'Current button size falls inside ergonomic 38–50% range.'
          : 'Adjusted into balanced 40–46% zone to preserve drag headroom without missed taps.',
      evidence: `Active Claw: ${player.playstyle}`,
      expectedBenefit: 'Leaves sufficient vertical space below top HUD for clean upward drags.',
      confidence,
      potentialDownside: 'Smaller fire button increases miss risk if thumb placement varies.',
      testingInstructions: 'Verify comfortable initial thumb contact in Training Grounds.'
    });

    return list;
  };

  const curFire = baseline.additionalSettings.fireButtonSizePercent;
  const clampedFire = Math.max(38, Math.min(48, curFire));

  const recommendations: OptimizedRecommendationProfile[] = [
    {
      variant: 'BALANCED_ONE_TAP',
      title: 'BALANCED ONE-TAP',
      summary: 'Best overall balance between head-alignment accuracy, low overshoot, and repeatability.',
      values: balancedWinner.vals,
      recommendedFireButtonSize: clampedFire,
      simBenchmarkSummary: {
        baselineHeadAlignPct: baseEval.headAlign,
        candidateHeadAlignPct: balancedWinner.headAlign,
        baselineOvershootDeg: baseEval.overshoot,
        candidateOvershootDeg: balancedWinner.overshoot,
        baselineUndershootDeg: baseEval.undershoot,
        candidateUndershootDeg: balancedWinner.undershoot,
        consistencyPct: balancedWinner.consistency
      },
      details: makeDetails(balancedWinner.vals, clampedFire, 'Balanced One-Tap'),
      overallConfidence: confidence
    },
    {
      variant: 'FAST_ONE_TAP',
      title: 'FAST ONE-TAP',
      summary: 'Higher close-range responsiveness for rapid M1887 / MP40 flicks and tighter claw spaces.',
      values: fastWinner.vals,
      recommendedFireButtonSize: Math.max(38, clampedFire - 2),
      simBenchmarkSummary: {
        baselineHeadAlignPct: baseEval.headAlign,
        candidateHeadAlignPct: fastWinner.headAlign,
        baselineOvershootDeg: baseEval.overshoot,
        candidateOvershootDeg: fastWinner.overshoot,
        baselineUndershootDeg: baseEval.undershoot,
        candidateUndershootDeg: fastWinner.undershoot,
        consistencyPct: fastWinner.consistency
      },
      details: makeDetails(fastWinner.vals, Math.max(38, clampedFire - 2), 'Fast One-Tap'),
      overallConfidence: confidence
    },
    {
      variant: 'PRECISION_ONE_TAP',
      title: 'PRECISION ONE-TAP',
      summary: 'Prioritizes lowest overshoot and controlled head stopping for Desert Eagle, Woodpecker & AC80.',
      values: precisionWinner.vals,
      recommendedFireButtonSize: Math.min(50, clampedFire + 2),
      simBenchmarkSummary: {
        baselineHeadAlignPct: baseEval.headAlign,
        candidateHeadAlignPct: precisionWinner.headAlign,
        baselineOvershootDeg: baseEval.overshoot,
        candidateOvershootDeg: precisionWinner.overshoot,
        baselineUndershootDeg: baseEval.undershoot,
        candidateUndershootDeg: precisionWinner.undershoot,
        consistencyPct: precisionWinner.consistency
      },
      details: makeDetails(precisionWinner.vals, Math.min(50, clampedFire + 2), 'Precision One-Tap'),
      overallConfidence: confidence
    }
  ];

  return {
    id: `opt_${Date.now()}`,
    playerId: player.id,
    baselineProfileId: baseline.id,
    baselineProfileName: baseline.name,
    algorithmLabel:
      'Deterministic Coordinate Search + Identical-Seed Three.js Scenario Benchmark (Rule & Math Engine — Not Trained ML)',
    diagnosedProblem,
    evidenceSourcesUsed: evidenceSources,
    candidatesEvaluatedCount: candidates.length,
    recommendations,
    createdAt: new Date().toISOString()
  };
}

export function evaluateRealGameplayVerification(
  before: GameplayAnalysisReport,
  after: GameplayAnalysisReport
): VerificationComparison {
  const hsDelta =
    before.metrics.headshotRatePct !== null && after.metrics.headshotRatePct !== null
      ? after.metrics.headshotRatePct - before.metrics.headshotRatePct
      : null;
  const bodyDelta =
    before.metrics.bodyShotRatePct !== null && after.metrics.bodyShotRatePct !== null
      ? after.metrics.bodyShotRatePct - before.metrics.bodyShotRatePct
      : null;
  const overshootDelta = after.metrics.overshootCount - before.metrics.overshootCount;
  const undershootDelta = after.metrics.undershootCount - before.metrics.undershootCount;
  const stabilityDelta = after.metrics.aimStabilityScore - before.metrics.aimStabilityScore;

  const errorReduction =
    before.metrics.overshootCount +
    before.metrics.undershootCount -
    (after.metrics.overshootCount + after.metrics.undershootCount);

  const verified =
    after.metrics.totalShots >= 2 &&
    ((hsDelta !== null && hsDelta > 0) || (errorReduction > 0 && (hsDelta === null || hsDelta >= 0)) || stabilityDelta >= 5);

  const verdictSummary = verified
    ? `Verified by gameplay evidence: ${hsDelta !== null ? `Headshot rate ${hsDelta >= 0 ? `+${hsDelta}%` : `${hsDelta}%`}` : 'Error reduction positive'}, errors delta ${-errorReduction}, stability ${stabilityDelta >= 0 ? `+${stabilityDelta}` : stabilityDelta}.`
    : 'Not yet verified as an improvement — either sample shots are too few (<2) or metrics did not improve over the baseline clip.';

  return {
    beforeReportId: before.id,
    afterReportId: after.id,
    headshotDeltaPct: hsDelta,
    bodyShotDeltaPct: bodyDelta,
    overshootDelta,
    undershootDelta,
    stabilityDelta,
    verified,
    verdictSummary
  };
}

export function buildDpiOptimizationAdvice(device: DeviceProfile, profile: SensitivityProfile) {
  const currentDpi = device.smallestWidthDpi.value ?? profile.dpiSmallestWidth;
  return {
    currentDpiLabel: currentDpi ? `${currentDpi} dp (User recorded)` : 'Stock Default (Not entered)',
    experimentalNote:
      'If testing DPI on Nothing Phone (2), only shift in small +20 to +40 dp steps above stock (~411 dp). Higher DPI shrinks Android UI layout.',
    scalingWarning:
      'DPI changes Android logical UI density, NOT digitizer touch sensitivity, and does NOT guarantee headshots. Extreme DPI (>600 dp) can break HUD spacing and system readability.',
    restoreSteps: [
      'Open Nothing Phone (2) Settings → System → Developer options.',
      'Scroll to Drawing → Smallest width.',
      `Write down your original value (or restore ${currentDpi ?? 'stock ~411'} dp) before testing any change.`
    ]
  };
}
