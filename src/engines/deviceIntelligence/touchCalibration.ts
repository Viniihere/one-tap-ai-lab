import type {
  FingerId,
  MovementFingerprint,
  TouchCalibrationSummary,
  TouchCalibrationTrial,
  TouchExerciseType
} from '../../types';

export interface SwipePoint {
  x: number;
  y: number;
  t: number;
}

export function computeTrialMetrics(params: {
  points: SwipePoint[];
  exerciseType: TouchExerciseType;
  finger: FingerId;
}): TouchCalibrationTrial | null {
  const { points, exerciseType, finger } = params;
  if (points.length < 2) return null;

  const first = points[0];
  const last = points[points.length - 1];
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const distancePx = Math.round(Math.hypot(dx, dy));

  if (distancePx < 10) return null;

  let pathLength = 0;
  for (let i = 1; i < points.length; i += 1) {
    pathLength += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }

  const durationMs = Math.max(16, Math.round(last.t - first.t));
  const speedPxPerSec = Math.round((distancePx / durationMs) * 1000);
  const angleDeg = Math.round((Math.atan2(-dy, dx) * 180) / Math.PI);
  const straightnessRatio = Number(
    Math.min(1, distancePx / Math.max(distancePx, pathLength)).toFixed(2)
  );

  return {
    id: `trial_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    exerciseType,
    finger,
    distancePx,
    durationMs,
    speedPxPerSec,
    angleDeg,
    straightnessRatio,
    createdAt: new Date().toISOString()
  };
}

function avg(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
}

function computeConsistencyPct(nums: number[]): number | null {
  if (nums.length < 2) return null;
  const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
  if (mean <= 0) return null;
  const variance = nums.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / nums.length;
  const cv = (Math.sqrt(variance) / mean) * 100;
  return Math.max(0, Math.min(100, Math.round(100 - cv)));
}

export function summarizeCalibrationTrials(
  trials: TouchCalibrationTrial[]
): TouchCalibrationSummary {
  const shortDist = trials
    .filter((t) => t.exerciseType === 'SHORT_VERTICAL')
    .map((t) => t.distancePx);
  const longDist = trials
    .filter((t) => t.exerciseType === 'LONG_VERTICAL')
    .map((t) => t.distancePx);
  const vertSpeeds = trials
    .filter((t) => t.exerciseType === 'SHORT_VERTICAL' || t.exerciseType === 'LONG_VERTICAL')
    .map((t) => t.speedPxPerSec);
  const horizSpeeds = trials
    .filter((t) => t.exerciseType === 'HORIZONTAL')
    .map((t) => t.speedPxPerSec);
  const diagSpeeds = trials
    .filter((t) => t.exerciseType === 'DIAGONAL_ONE_TAP')
    .map((t) => t.speedPxPerSec);

  const thumbSpeeds = trials
    .filter((t) => t.finger === 'RIGHT_THUMB' || t.finger === 'LEFT_THUMB')
    .map((t) => t.speedPxPerSec);
  const indexSpeeds = trials
    .filter((t) => t.finger === 'LEFT_INDEX' || t.finger === 'RIGHT_INDEX')
    .map((t) => t.speedPxPerSec);

  return {
    totalTrials: trials.length,
    avgShortDistancePx: avg(shortDist),
    avgLongDistancePx: avg(longDist),
    avgVerticalSpeedPxPerSec: avg(vertSpeeds),
    avgHorizontalSpeedPxPerSec: avg(horizSpeeds),
    avgDiagonalSpeedPxPerSec: avg(diagSpeeds),
    thumbConsistencyPct: computeConsistencyPct(thumbSpeeds),
    indexConsistencyPct: computeConsistencyPct(indexSpeeds),
    overallConsistencyPct: computeConsistencyPct(trials.map((t) => t.speedPxPerSec))
  };
}

export function mergeCalibrationIntoFingerprint(
  prev: MovementFingerprint,
  trials: TouchCalibrationTrial[],
  summary: TouchCalibrationSummary
): MovementFingerprint {
  const allSpeeds = trials.map((t) => t.speedPxPerSec);
  const allDists = trials.map((t) => t.distancePx);
  const avgStraightness =
    trials.length > 0
      ? trials.reduce((acc, t) => acc + t.straightnessRatio, 0) / trials.length
      : null;

  const avgSpeed = avg(allSpeeds);
  const avgDist = avg(allDists);

  const stabilityScore =
    summary.overallConsistencyPct !== null && avgStraightness !== null
      ? Math.round(summary.overallConsistencyPct * 0.65 + avgStraightness * 100 * 0.35)
      : prev.aimStabilityScore;

  return {
    ...prev,
    status: trials.length >= 6 ? 'CALIBRATING' : prev.status === 'ACTIVE' ? 'ACTIVE' : 'CALIBRATING',
    sampleCount: trials.length,
    avgDragSpeedPxPerSec: avgSpeed ?? prev.avgDragSpeedPxPerSec,
    typicalDragDistancePx: avgDist ?? prev.typicalDragDistancePx,
    shortSwipeAvgPx: summary.avgShortDistancePx ?? prev.shortSwipeAvgPx ?? null,
    longSwipeAvgPx: summary.avgLongDistancePx ?? prev.longSwipeAvgPx ?? null,
    verticalSwipeSpeedPxPerSec:
      summary.avgVerticalSpeedPxPerSec ?? prev.verticalSwipeSpeedPxPerSec ?? null,
    horizontalSwipeSpeedPxPerSec:
      summary.avgHorizontalSpeedPxPerSec ?? prev.horizontalSwipeSpeedPxPerSec ?? null,
    diagonalSwipeSpeedPxPerSec:
      summary.avgDiagonalSpeedPxPerSec ?? prev.diagonalSwipeSpeedPxPerSec ?? null,
    calibrationConsistencyPct:
      summary.overallConsistencyPct ?? prev.calibrationConsistencyPct ?? null,
    aimStabilityScore: stabilityScore,
    updatedAt: new Date().toISOString()
  };
}
