import type {
  AimTrajectorySample,
  GameplayAnalysisReport,
  GameplayIssueDiagnosis,
  MovementFingerprint,
  SensitivityValues,
  ShotEvent,
  ShotOutcome
} from '../../types';

const FRAME_W = 160;
const FRAME_H = 90;

function extractGrayscale(rgba: Uint8ClampedArray, w: number, h: number): Float32Array {
  const gray = new Float32Array(w * h);
  for (let i = 0; i < w * h; i += 1) {
    const idx = i * 4;
    gray[i] = rgba[idx] * 0.299 + rgba[idx + 1] * 0.587 + rgba[idx + 2] * 0.114;
  }
  return gray;
}

/**
 * Estimates camera pan (dx, dy) between frames via 2D block-matching
 * on two peripheral sky/environment bands (excluding center character/crosshair & HUD edges).
 * Background shifting DOWN (+shiftY) indicates camera dragging UP (+estDragDy).
 */
function estimateCameraDrag(
  prevGray: Float32Array,
  currGray: Float32Array,
  w: number,
  h: number
): { dx: number; dy: number } {
  const regions = [
    { x0: 24, y0: 14, x1: 56, y1: 36 },
    { x0: 104, y0: 14, x1: 136, y1: 36 }
  ];
  const maxShift = 7;
  let bestShiftX = 0;
  let bestShiftY = 0;
  let bestSad = Number.POSITIVE_INFINITY;

  for (let sy = -maxShift; sy <= maxShift; sy += 2) {
    for (let sx = -maxShift; sx <= maxShift; sx += 2) {
      let sad = 0;
      let count = 0;
      for (const reg of regions) {
        for (let y = reg.y0; y < reg.y1; y += 2) {
          const ny = y + sy;
          if (ny < 0 || ny >= h) continue;
          for (let x = reg.x0; x < reg.x1; x += 2) {
            const nx = x + sx;
            if (nx < 0 || nx >= w) continue;
            sad += Math.abs(prevGray[y * w + x] - currGray[ny * w + nx]);
            count += 1;
          }
        }
      }
      const meanSad = count > 0 ? sad / count : Number.POSITIVE_INFINITY;
      if (meanSad < bestSad) {
        bestSad = meanSad;
        bestShiftX = sx;
        bestShiftY = sy;
      }
    }
  }

  // Refine 1px around best coarse shift
  let fineX = bestShiftX;
  let fineY = bestShiftY;
  for (let sy = bestShiftY - 1; sy <= bestShiftY + 1; sy += 1) {
    for (let sx = bestShiftX - 1; sx <= bestShiftX + 1; sx += 1) {
      let sad = 0;
      let count = 0;
      for (const reg of regions) {
        for (let y = reg.y0; y < reg.y1; y += 2) {
          const ny = y + sy;
          if (ny < 0 || ny >= h) continue;
          for (let x = reg.x0; x < reg.x1; x += 2) {
            const nx = x + sx;
            if (nx < 0 || nx >= w) continue;
            sad += Math.abs(prevGray[y * w + x] - currGray[ny * w + nx]);
            count += 1;
          }
        }
      }
      const meanSad = count > 0 ? sad / count : Number.POSITIVE_INFINITY;
      if (meanSad < bestSad) {
        bestSad = meanSad;
        fineX = sx;
        fineY = sy;
      }
    }
  }

  // Invert background shift so upward aim drag is positive dy
  return { dx: -fineX, dy: fineY };
}

function inspectFrameCues(
  prevRgba: Uint8ClampedArray,
  currRgba: Uint8ClampedArray,
  w: number,
  h: number
): {
  flashScore: number;
  redHitScore: number;
  bodyHitScore: number;
  movementActivity: number;
} {
  // Center crosshair flash region (muzzle/recoil spike)
  let lumDiffSum = 0;
  let centerCount = 0;
  for (let y = Math.round(h * 0.38); y < Math.round(h * 0.62); y += 1) {
    for (let x = Math.round(w * 0.42); x < Math.round(w * 0.58); x += 1) {
      const idx = (y * w + x) * 4;
      const prevL = prevRgba[idx] * 0.3 + prevRgba[idx + 1] * 0.59 + prevRgba[idx + 2] * 0.11;
      const currL = currRgba[idx] * 0.3 + currRgba[idx + 1] * 0.59 + currRgba[idx + 2] * 0.11;
      lumDiffSum += Math.max(0, currL - prevL);
      centerCount += 1;
    }
  }

  // Target & damage-number color signature in upper-center band
  let redPixels = 0;
  let yellowWhitePixels = 0;
  let targetPixels = 0;
  for (let y = Math.round(h * 0.22); y < Math.round(h * 0.56); y += 1) {
    for (let x = Math.round(w * 0.36); x < Math.round(w * 0.64); x += 1) {
      const idx = (y * w + x) * 4;
      const r = currRgba[idx];
      const g = currRgba[idx + 1];
      const b = currRgba[idx + 2];
      if (r > 185 && g < 85 && b < 85) redPixels += 1;
      else if (r > 215 && g > 195 && b < 130) yellowWhitePixels += 1;
      targetPixels += 1;
    }
  }

  // Left-lower joystick region change (movement while shooting estimate)
  let joyDiff = 0;
  let joyCount = 0;
  for (let y = Math.round(h * 0.58); y < Math.round(h * 0.88); y += 2) {
    for (let x = Math.round(w * 0.06); x < Math.round(w * 0.26); x += 2) {
      const idx = (y * w + x) * 4;
      joyDiff +=
        Math.abs(currRgba[idx] - prevRgba[idx]) +
        Math.abs(currRgba[idx + 1] - prevRgba[idx + 1]);
      joyCount += 1;
    }
  }

  return {
    flashScore: Number((lumDiffSum / Math.max(1, centerCount)).toFixed(1)),
    redHitScore: Number(((redPixels / Math.max(1, targetPixels)) * 100).toFixed(2)),
    bodyHitScore: Number(((yellowWhitePixels / Math.max(1, targetPixels)) * 100).toFixed(2)),
    movementActivity: Number((joyDiff / Math.max(1, joyCount * 2)).toFixed(1))
  };
}

function renderAnnotatedKeyframe(
  video: HTMLVideoElement,
  shotTimeSec: number,
  dx: number,
  dy: number,
  outcome: ShotOutcome
): string {
  const cw = 320;
  const ch = 180;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.drawImage(video, 0, 0, cw, ch);

  // Center crosshair reticle
  const cx = cw / 2;
  const cy = ch / 2;
  ctx.strokeStyle = outcome === 'HEADSHOT' ? '#34d399' : '#00e5ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.stroke();

  // Drag trajectory arrow vector (scaled for visibility)
  const arrowX = cx + Math.max(-55, Math.min(55, dx * 6));
  const arrowY = cy - Math.max(-55, Math.min(55, dy * 6));
  ctx.strokeStyle = '#ff2a4b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(arrowX, arrowY);
  ctx.stroke();

  ctx.fillStyle = '#ff2a4b';
  ctx.beginPath();
  ctx.arc(arrowX, arrowY, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Timestamp & outcome pill
  ctx.fillStyle = 'rgba(7, 8, 11, 0.82)';
  ctx.fillRect(8, 8, 195, 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px monospace';
  ctx.fillText(`${shotTimeSec.toFixed(2)}s • ${outcome}`, 14, 23);

  return canvas.toDataURL('image/jpeg', 0.72);
}

export function diagnoseGameplayProblems(
  samples: AimTrajectorySample[],
  shots: ShotEvent[]
): GameplayIssueDiagnosis[] {
  const diagnoses: GameplayIssueDiagnosis[] = [];
  if (shots.length === 0 && samples.length === 0) return diagnoses;

  const overshoots = shots.filter((s) => s.outcome === 'OVERSHOOT').length;
  const undershoots = shots.filter((s) => s.outcome === 'UNDERSHOOT').length;
  const bodyShots = shots.filter((s) => s.outcome === 'BODY_SHOT').length;
  const avgStability =
    samples.length > 0
      ? Math.round(samples.reduce((a, s) => a + s.estStability, 0) / samples.length)
      : 100;

  if (overshoots >= 2 || (shots.length > 0 && overshoots / shots.length >= 0.25)) {
    diagnoses.push({
      id: 'diag_overshoot',
      issue: 'Dragging too far above the target (Overshooting)',
      severity: 'HIGH',
      evidence: `${overshoots} of ${shots.length} shot events showed continued upward camera drift after fire.`,
      recommendationHint: 'Test slightly lower Red Dot / General sensitivity (-4 to -8) or shorten vertical drag.'
    });
  }

  if (undershoots >= 2 || (shots.length > 0 && undershoots / shots.length >= 0.25)) {
    diagnoses.push({
      id: 'diag_undershoot',
      issue: 'Stopping before reaching head level (Undershooting)',
      severity: 'HIGH',
      evidence: `${undershoots} of ${shots.length} shot events showed insufficient upward drag velocity.`,
      recommendationHint: 'Increase drag speed or test +5 to +10 Red Dot / General sensitivity in Phase 4–5.'
    });
  }

  if (bodyShots >= 2 && bodyShots > shots.filter((s) => s.outcome === 'HEADSHOT').length) {
    diagnoses.push({
      id: 'diag_body_lock',
      issue: 'Hitting upper body instead of head',
      severity: 'MEDIUM',
      evidence: `${bodyShots} body-level hits vs ${shots.filter((s) => s.outcome === 'HEADSHOT').length} headshots.`,
      recommendationHint: 'Review crosshair starting height (aim chest/neck before dragging) and avoid early firing.'
    });
  }

  if (avgStability < 58) {
    diagnoses.push({
      id: 'diag_instability',
      issue: 'Unstable crosshair / excessive horizontal correction',
      severity: 'MEDIUM',
      evidence: `Estimated frame-to-frame aim stability score averaged ${avgStability}/100.`,
      recommendationHint: 'Practice straight vertical/diagonal calibration swipes and verify thumb grip.'
    });
  }

  if (diagnoses.length === 0) {
    diagnoses.push({
      id: 'diag_clean',
      issue: 'No severe recurring drag error flagged yet',
      severity: 'LOW',
      evidence: `Analyzed ${samples.length} frames and ${shots.length} shot markers. Tag shots manually to sharpen diagnosis.`,
      recommendationHint: 'Compare two clips side-by-side after any sensitivity tweak.'
    });
  }

  return diagnoses;
}

export function recomputeReportMetrics(
  report: GameplayAnalysisReport
): GameplayAnalysisReport {
  const { shots, samples } = report;
  const totalShots = shots.length;
  const headshotCount = shots.filter((s) => s.outcome === 'HEADSHOT').length;
  const bodyShotCount = shots.filter((s) => s.outcome === 'BODY_SHOT').length;
  const overshootCount = shots.filter((s) => s.outcome === 'OVERSHOOT').length;
  const undershootCount = shots.filter((s) => s.outcome === 'UNDERSHOOT').length;
  const movingCount = shots.filter((s) => s.movingWhileShooting).length;

  const avgEstDragSpeed =
    samples.length > 0
      ? Math.round(samples.reduce((a, s) => a + s.estDragSpeed, 0) / samples.length)
      : 0;
  const avgEstDragDistance =
    shots.length > 0
      ? Math.round(shots.reduce((a, s) => a + s.estPreFireDragPx, 0) / shots.length)
      : 0;
  const aimStabilityScore =
    samples.length > 0
      ? Math.round(samples.reduce((a, s) => a + s.estStability, 0) / samples.length)
      : 0;

  return {
    ...report,
    metrics: {
      totalShots,
      headshotCount,
      bodyShotCount,
      overshootCount,
      undershootCount,
      headshotRatePct: totalShots > 0 ? Math.round((headshotCount / totalShots) * 100) : null,
      bodyShotRatePct: totalShots > 0 ? Math.round((bodyShotCount / totalShots) * 100) : null,
      avgEstDragSpeed,
      avgEstDragDistance,
      aimStabilityScore,
      movingShotPct: totalShots > 0 ? Math.round((movingCount / totalShots) * 100) : 0
    },
    diagnoses: diagnoseGameplayProblems(samples, shots),
    updatedAt: new Date().toISOString()
  };
}

export function mergeGameplayIntoFingerprint(
  prev: MovementFingerprint,
  report: GameplayAnalysisReport
): MovementFingerprint {
  const highDiag = report.diagnoses.find((d) => d.severity === 'HIGH') ?? report.diagnoses[0];
  return {
    ...prev,
    status: 'ACTIVE',
    sampleCount: prev.sampleCount + report.shots.length,
    aimStabilityScore:
      prev.aimStabilityScore !== null
        ? Math.round((prev.aimStabilityScore + report.metrics.aimStabilityScore) / 2)
        : report.metrics.aimStabilityScore,
    dominantAimIssue: highDiag ? highDiag.issue : prev.dominantAimIssue,
    updatedAt: new Date().toISOString()
  };
}

export function compareGameplayReports(a: GameplayAnalysisReport, b: GameplayAnalysisReport) {
  return {
    headshotDeltaPct:
      a.metrics.headshotRatePct !== null && b.metrics.headshotRatePct !== null
        ? b.metrics.headshotRatePct - a.metrics.headshotRatePct
        : null,
    bodyShotDeltaPct:
      a.metrics.bodyShotRatePct !== null && b.metrics.bodyShotRatePct !== null
        ? b.metrics.bodyShotRatePct - a.metrics.bodyShotRatePct
        : null,
    overshootDelta: b.metrics.overshootCount - a.metrics.overshootCount,
    undershootDelta: b.metrics.undershootCount - a.metrics.undershootCount,
    stabilityDelta: b.metrics.aimStabilityScore - a.metrics.aimStabilityScore
  };
}

export async function analyzeGameplayVideoLocally(params: {
  file: File;
  playerId: string;
  weaponName: string;
  gameMode: string;
  sensitivitySnapshot: SensitivityValues;
  sensitivityProfileId: string | null;
  notes: string;
  sampleFps: number;
  maxSecondsToAnalyze: number;
  signal: AbortSignal;
  onProgress: (pct: number, statusText: string) => void;
}): Promise<GameplayAnalysisReport> {
  const {
    file,
    playerId,
    weaponName,
    gameMode,
    sensitivitySnapshot,
    sensitivityProfileId,
    notes,
    sampleFps,
    maxSecondsToAnalyze,
    signal,
    onProgress
  } = params;

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = objectUrl;

  try {
    onProgress(5, 'Reading local video metadata...');
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Timed out reading video metadata.')), 8000);
      video.onloadedmetadata = () => {
        clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Unsupported video codec or corrupted file in this browser.'));
      };
    });

    const durationSec = Number((video.duration || 0).toFixed(2));
    const endSec = Math.min(durationSec, maxSecondsToAnalyze);
    const stepSec = 1 / Math.max(2, Math.min(12, sampleFps));

    const canvas = document.createElement('canvas');
    canvas.width = FRAME_W;
    canvas.height = FRAME_H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas 2D unavailable.');

    const samples: AimTrajectorySample[] = [];
    const candidateShots: ShotEvent[] = [];

    let prevGray: Float32Array | null = null;
    let prevRgba: Uint8ClampedArray | null = null;
    let prevDragMag = 0;

    const totalSteps = Math.max(1, Math.floor(endSec / stepSec));
    let stepIdx = 0;

    for (let t = 0; t <= endSec; t += stepSec) {
      if (signal.aborted) {
        throw new Error('Analysis cancelled by user.');
      }

      video.currentTime = Math.min(durationSec, t);
      await new Promise<void>((resolve) => {
        const timeout = setTimeout(() => resolve(), 900);
        video.onseeked = () => {
          clearTimeout(timeout);
          resolve();
        };
      });

      ctx.drawImage(video, 0, 0, FRAME_W, FRAME_H);
      const imgData = ctx.getImageData(0, 0, FRAME_W, FRAME_H);
      const currRgba = new Uint8ClampedArray(imgData.data);
      const currGray = extractGrayscale(currRgba, FRAME_W, FRAME_H);

      if (prevGray && prevRgba) {
        const { dx, dy } = estimateCameraDrag(prevGray, currGray, FRAME_W, FRAME_H);
        const cues = inspectFrameCues(prevRgba, currRgba, FRAME_W, FRAME_H);
        const dragMag = Math.hypot(dx, dy);
        const speed = Math.round(dragMag * sampleFps * 12);
        const jitterDelta = Math.abs(dragMag - prevDragMag);
        const stability = Math.max(15, Math.min(100, Math.round(96 - jitterDelta * 9)));
        prevDragMag = dragMag;

        samples.push({
          timestampSec: Number(t.toFixed(2)),
          estDragDx: dx,
          estDragDy: dy,
          estDragSpeed: speed,
          estStability: stability,
          flashScore: cues.flashScore,
          redHitScore: cues.redHitScore,
          bodyHitScore: cues.bodyHitScore,
          movementActivity: cues.movementActivity
        });

        // Detect candidate firing / impact moment (spaced by >= 0.7s)
        const lastShotTime =
          candidateShots.length > 0 ? candidateShots[candidateShots.length - 1].timestampSec : -99;
        const hitSignal = cues.redHitScore > 0.35 || cues.bodyHitScore > 0.45;
        const fireSignal = cues.flashScore > 12 && dragMag >= 1;

        if ((hitSignal || fireSignal) && t - lastShotTime >= 0.7) {
          let outcome: ShotOutcome = 'UNCLASSIFIED';
          if (cues.redHitScore > 0.45) outcome = 'HEADSHOT';
          else if (cues.bodyHitScore > 0.55) outcome = 'BODY_SHOT';
          else if (dy >= 4) outcome = 'OVERSHOOT';
          else if (dy <= 1 && dragMag > 0.5) outcome = 'UNDERSHOOT';

          const absDx = Math.abs(dx);
          const absDy = Math.abs(dy);
          const dir =
            dragMag < 1
              ? 'MINIMAL'
              : absDy > absDx * 1.8
                ? 'VERTICAL'
                : absDx > absDy * 1.8
                  ? 'HORIZONTAL'
                  : 'DIAGONAL';

          const annotated =
            candidateShots.length < 8
              ? renderAnnotatedKeyframe(video, t, dx, dy, outcome)
              : null;

          candidateShots.push({
            id: `shot_${Date.now()}_${candidateShots.length}`,
            timestampSec: Number(t.toFixed(2)),
            outcome,
            source: 'CV_ESTIMATED',
            estDragDirection: dir,
            estPreFireDragPx: Math.round(dragMag * 12),
            estPostFireOvershootPx: outcome === 'OVERSHOOT' ? Math.round(dy * 10) : 0,
            estPreFireDurationMs: Math.round(stepSec * 1000),
            movingWhileShooting: cues.movementActivity > 7,
            confidence: hitSignal ? 0.62 : 0.44,
            note: hitSignal
              ? `CV detected ${cues.redHitScore > 0.45 ? 'red' : 'body-level'} hit cluster`
              : 'CV detected muzzle/recoil luminance spike — verify manually',
            annotatedFrameDataUrl: annotated
          });
        }
      }

      prevGray = currGray;
      prevRgba = currRgba;
      stepIdx += 1;
      onProgress(
        Math.min(98, Math.round((stepIdx / totalSteps) * 90) + 8),
        `Analyzing frame at ${t.toFixed(1)}s / ${endSec.toFixed(1)}s...`
      );

      // Yield to browser UI thread so Nothing Phone 2 Chrome stays responsive
      await new Promise((r) => setTimeout(r, 0));
    }

    const now = new Date().toISOString();
    const baseReport: GameplayAnalysisReport = {
      id: `rep_${Date.now()}`,
      playerId,
      fileName: file.name,
      fileSizeMb: Number((file.size / (1024 * 1024)).toFixed(2)),
      videoWidth: video.videoWidth || 0,
      videoHeight: video.videoHeight || 0,
      durationSec,
      analyzedWindowSec: { start: 0, end: Number(endSec.toFixed(2)) },
      sampleFps,
      weaponName,
      gameMode,
      sensitivitySnapshot: { ...sensitivitySnapshot },
      sensitivityProfileId,
      notes,
      cvBackendLabel: 'Local TypedArray Block-Matching Flow + Hit-Color CV (Non-blocking)',
      samples,
      shots: candidateShots,
      metrics: {
        totalShots: 0,
        headshotCount: 0,
        bodyShotCount: 0,
        overshootCount: 0,
        undershootCount: 0,
        headshotRatePct: null,
        bodyShotRatePct: null,
        avgEstDragSpeed: 0,
        avgEstDragDistance: 0,
        aimStabilityScore: 0,
        movingShotPct: 0
      },
      diagnoses: [],
      createdAt: now,
      updatedAt: now
    };

    onProgress(100, 'Analysis complete.');
    return recomputeReportMetrics(baseReport);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
