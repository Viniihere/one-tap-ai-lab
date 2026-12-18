import type {
  FingerId,
  HudButton,
  HudControlType,
  HudLayout,
  HudOverlap
} from '../../types';

export async function compressScreenshotFile(
  file: File
): Promise<{ dataUrl: string; width: number; height: number }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode HUD image file.'));
      el.src = objectUrl;
    });

    const maxWidth = 1080;
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    return { dataUrl, width, height };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function guessControlByPosition(
  xPercent: number,
  yPercent: number
): { type: HudControlType; label: string; finger: FingerId } {
  if (xPercent >= 68 && yPercent >= 56) {
    return { type: 'FIRE', label: 'Fire Button?', finger: 'RIGHT_THUMB' };
  }
  if (xPercent >= 78 && yPercent < 56 && yPercent >= 25) {
    return { type: 'JUMP', label: 'Jump / Crouch?', finger: 'RIGHT_THUMB' };
  }
  if (xPercent <= 30 && yPercent >= 52) {
    return { type: 'JOYSTICK', label: 'Joystick / Medkit?', finger: 'LEFT_THUMB' };
  }
  if (xPercent <= 32 && yPercent < 42) {
    return { type: 'GLOO_WALL', label: 'Gloo / Scope?', finger: 'LEFT_INDEX' };
  }
  if (xPercent > 32 && xPercent < 68 && yPercent < 25) {
    return { type: 'WEAPON_SWITCH', label: 'Weapon Slot?', finger: 'LEFT_MIDDLE' };
  }
  return { type: 'CUSTOM', label: 'Control Hotspot', finger: xPercent < 50 ? 'LEFT_THUMB' : 'RIGHT_THUMB' };
}

function mapOcrKeyword(text: string, xPercent: number, yPercent: number): {
  type: HudControlType;
  label: string;
  finger: FingerId;
} | null {
  const upper = text.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!upper || upper.length < 2) return null;

  if (upper.includes('FIRE') || upper.includes('SHOOT')) {
    return {
      type: xPercent < 45 ? 'LEFT_FIRE' : 'FIRE',
      label: xPercent < 45 ? 'Left Fire' : 'Fire Button',
      finger: xPercent < 45 ? 'LEFT_INDEX' : 'RIGHT_THUMB'
    };
  }
  if (upper.includes('SCOPE') || upper.includes('AIM')) {
    return { type: 'SCOPE', label: 'Scope', finger: 'LEFT_INDEX' };
  }
  if (upper.includes('GLOO') || upper.includes('WALL')) {
    return { type: 'GLOO_WALL', label: 'Gloo Wall', finger: 'LEFT_INDEX' };
  }
  if (upper.includes('MED') || upper.includes('HP')) {
    return { type: 'MEDKIT', label: 'Medkit', finger: 'LEFT_THUMB' };
  }
  if (upper.includes('BAG') || upper.includes('PACK')) {
    return { type: 'BACKPACK', label: 'Backpack', finger: 'LEFT_THUMB' };
  }
  if (upper.includes('JUMP')) {
    return { type: 'JUMP', label: 'Jump', finger: 'RIGHT_THUMB' };
  }
  if (upper.includes('CROUCH') || upper.includes('SIT')) {
    return { type: 'CROUCH', label: 'Crouch', finger: 'RIGHT_THUMB' };
  }
  if (upper.includes('SPRINT') || upper.includes('RUN')) {
    return { type: 'SPRINT', label: 'Sprint', finger: 'LEFT_THUMB' };
  }
  if (upper.includes('RELOAD')) {
    return { type: 'RELOAD', label: 'Reload', finger: 'RIGHT_THUMB' };
  }
  if (
    ['M1887', 'MP40', 'UMP', 'SCAR', 'AWM', 'M82B', 'DEAGLE', 'DESERT', 'AC80', 'GROZA', 'TROGON'].some(
      (w) => upper.includes(w)
    )
  ) {
    return {
      type: yPercent < 30 ? 'PRIMARY_WEAPON' : 'WEAPON_SWITCH',
      label: `Weapon (${upper.slice(0, 8)})`,
      finger: 'RIGHT_THUMB'
    };
  }
  return null;
}

export async function detectHudButtonsLocally(
  dataUrl: string,
  onProgress?: (status: string) => void
): Promise<{
  buttons: HudButton[];
  ocrAttempted: boolean;
  ocrWordCount: number;
  notes: string;
}> {
  onProgress?.('Scanning HUD contrast & icon hotspots locally...');

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed loading HUD preview image.'));
    el.src = dataUrl;
  });

  // 1. Local Canvas Edge/Contrast Hotspot Grid Scan
  const gw = 180;
  const gh = Math.max(80, Math.round((img.height / img.width) * gw));
  const canvas = document.createElement('canvas');
  canvas.width = gw;
  canvas.height = gh;
  const ctx = canvas.getContext('2d');
  const candidates: HudButton[] = [];

  if (ctx) {
    ctx.drawImage(img, 0, 0, gw, gh);
    const { data } = ctx.getImageData(0, 0, gw, gh);
    const lum = new Float32Array(gw * gh);
    for (let i = 0; i < gw * gh; i += 1) {
      const idx = i * 4;
      lum[i] = data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114;
    }

    const cellSize = 10;
    const cols = Math.floor(gw / cellSize);
    const rows = Math.floor(gh / cellSize);
    const hotspots: { xPct: number; yPct: number; energy: number; opacityPct: number }[] = [];

    for (let r = 1; r < rows - 1; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const xPct = ((c + 0.5) * cellSize * 100) / gw;
        const yPct = ((r + 0.5) * cellSize * 100) / gh;
        // Skip central crosshair zone & top Android status strip
        if (yPct < 10) continue;
        if (xPct > 35 && xPct < 65 && yPct > 28 && yPct < 75) continue;

        let edgeSum = 0;
        let brightPixels = 0;
        let count = 0;
        for (let py = r * cellSize; py < (r + 1) * cellSize; py += 1) {
          for (let px = c * cellSize; px < (c + 1) * cellSize; px += 1) {
            const p = py * gw + px;
            const gx = px + 1 < gw ? Math.abs(lum[p + 1] - lum[p]) : 0;
            const gy = py + 1 < gh ? Math.abs(lum[p + gw] - lum[p]) : 0;
            edgeSum += gx + gy;
            if (lum[p] > 175) brightPixels += 1;
            count += 1;
          }
        }
        const meanEdge = edgeSum / Math.max(1, count);
        const brightRatio = brightPixels / Math.max(1, count);
        if (meanEdge > 24 && brightRatio > 0.08 && brightRatio < 0.85) {
          hotspots.push({
            xPct: Number(xPct.toFixed(1)),
            yPct: Number(yPct.toFixed(1)),
            energy: meanEdge,
            opacityPct: Math.min(95, Math.max(25, Math.round(35 + brightRatio * 75)))
          });
        }
      }
    }

    hotspots.sort((a, b) => b.energy - a.energy);
    for (const hs of hotspots) {
      const tooClose = candidates.some(
        (existing) => Math.hypot(existing.xPercent - hs.xPct, existing.yPercent - hs.yPct) < 11
      );
      if (tooClose) continue;
      const guess = guessControlByPosition(hs.xPct, hs.yPct);
      candidates.push({
        id: `hud_cv_${candidates.length + 1}_${Date.now().toString(36).slice(-3)}`,
        type: guess.type,
        label: guess.label,
        xPercent: hs.xPct,
        yPercent: hs.yPct,
        sizePercent: guess.type === 'JOYSTICK' ? 52 : 42,
        opacityPercent: hs.opacityPct,
        assignedFinger: guess.finger,
        detectionSource: 'CV_HOTSPOT',
        confidence: Number(Math.min(0.72, 0.38 + hs.energy / 120).toFixed(2))
      });
      if (candidates.length >= 12) break;
    }
  }

  // 2. Local Tesseract.js OCR Pass
  let ocrAttempted = false;
  let ocrWordCount = 0;
  let ocrNote = 'Local CV edge scan completed.';

  try {
    onProgress?.('Running local Tesseract.js OCR text scan...');
    const { createWorker } = await import('tesseract.js');
    ocrAttempted = true;
    const worker = await createWorker('eng');
    try {
      const { data } = await worker.recognize(dataUrl, {}, { blocks: true });
      const words = (data.blocks ?? []).flatMap((b) =>
        b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words))
      );
      ocrWordCount = words.length;

      for (const word of words) {
        if (word.confidence < 35) continue;
        const cxPct = Number((((word.bbox.x0 + word.bbox.x1) / 2 / img.width) * 100).toFixed(1));
        const cyPct = Number((((word.bbox.y0 + word.bbox.y1) / 2 / img.height) * 100).toFixed(1));
        const mapped = mapOcrKeyword(word.text, cxPct, cyPct);
        if (!mapped) continue;

        const nearby = candidates.find(
          (c) => Math.hypot(c.xPercent - cxPct, c.yPercent - cyPct) < 12
        );
        if (nearby) {
          nearby.type = mapped.type;
          nearby.label = mapped.label;
          nearby.assignedFinger = mapped.finger;
          nearby.detectionSource = 'OCR_TEXT';
          nearby.confidence = Number(Math.min(0.95, word.confidence / 100).toFixed(2));
        } else {
          candidates.push({
            id: `hud_ocr_${candidates.length + 1}_${Date.now().toString(36).slice(-3)}`,
            type: mapped.type,
            label: mapped.label,
            xPercent: cxPct,
            yPercent: cyPct,
            sizePercent: 44,
            opacityPercent: 55,
            assignedFinger: mapped.finger,
            detectionSource: 'OCR_TEXT',
            confidence: Number((word.confidence / 100).toFixed(2))
          });
        }
      }
      ocrNote = `Local OCR read ${ocrWordCount} text tokens & CV found ${candidates.length} candidate controls. Verify icon types manually.`;
    } finally {
      await worker.terminate();
    }
  } catch {
    ocrNote =
      'Offline or OCR worker unavailable; used local Canvas CV hotspot scan only. Drag & label icon controls manually.';
  }

  return { buttons: candidates, ocrAttempted, ocrWordCount, notes: ocrNote };
}

export function detectHudOverlaps(buttons: HudButton[]): HudOverlap[] {
  const overlaps: HudOverlap[] = [];
  for (let i = 0; i < buttons.length; i += 1) {
    for (let j = i + 1; j < buttons.length; j += 1) {
      const a = buttons[i];
      const b = buttons[j];
      const rA = Math.max(2.5, a.sizePercent * 0.085);
      const rB = Math.max(2.5, b.sizePercent * 0.085);
      const dist = Math.hypot(a.xPercent - b.xPercent, a.yPercent - b.yPercent);
      const minDist = rA + rB;
      if (dist < minDist) {
        const ratio = Number(((minDist - dist) / minDist).toFixed(2));
        overlaps.push({ aId: a.id, bId: b.id, overlapRatio: ratio });
      }
    }
  }
  return overlaps;
}

export function createFourFingerClawTemplate(
  playerId: string,
  name = 'NP2 4-Finger Claw Starter Layout'
): HudLayout {
  const now = new Date().toISOString();
  const buttons: HudButton[] = [
    { id: 'btn_fire', type: 'FIRE', label: 'Fire', xPercent: 83, yPercent: 74, sizePercent: 43, opacityPercent: 60, assignedFinger: 'RIGHT_THUMB', detectionSource: 'MANUAL', confidence: 1 },
    { id: 'btn_joy', type: 'JOYSTICK', label: 'Joystick', xPercent: 14, yPercent: 74, sizePercent: 52, opacityPercent: 45, assignedFinger: 'LEFT_THUMB', detectionSource: 'MANUAL', confidence: 1 },
    { id: 'btn_sprint', type: 'SPRINT', label: 'Sprint', xPercent: 14, yPercent: 45, sizePercent: 38, opacityPercent: 50, assignedFinger: 'LEFT_THUMB', detectionSource: 'MANUAL', confidence: 1 },
    { id: 'btn_med', type: 'MEDKIT', label: 'Medkit', xPercent: 25, yPercent: 83, sizePercent: 36, opacityPercent: 55, assignedFinger: 'LEFT_THUMB', detectionSource: 'MANUAL', confidence: 1 },
    { id: 'btn_bag', type: 'BACKPACK', label: 'Backpack', xPercent: 7, yPercent: 62, sizePercent: 35, opacityPercent: 55, assignedFinger: 'LEFT_THUMB', detectionSource: 'MANUAL', confidence: 1 },
    { id: 'btn_gloo', type: 'GLOO_WALL', label: 'One-Touch Gloo', xPercent: 21, yPercent: 24, sizePercent: 48, opacityPercent: 70, assignedFinger: 'LEFT_INDEX', detectionSource: 'MANUAL', confidence: 1 },
    { id: 'btn_scope', type: 'SCOPE', label: 'Scope', xPercent: 11, yPercent: 22, sizePercent: 46, opacityPercent: 70, assignedFinger: 'LEFT_INDEX', detectionSource: 'MANUAL', confidence: 1 },
    { id: 'btn_qws', type: 'WEAPON_SWITCH', label: 'Quick Weapon Switch', xPercent: 30, yPercent: 18, sizePercent: 42, opacityPercent: 65, assignedFinger: 'LEFT_MIDDLE', detectionSource: 'MANUAL', confidence: 1 },
    { id: 'btn_guns', type: 'PRIMARY_WEAPON', label: 'Gun Slots', xPercent: 86, yPercent: 18, sizePercent: 46, opacityPercent: 75, assignedFinger: 'RIGHT_THUMB', detectionSource: 'MANUAL', confidence: 1 },
    { id: 'btn_jump', type: 'JUMP', label: 'Jump', xPercent: 91, yPercent: 56, sizePercent: 40, opacityPercent: 60, assignedFinger: 'RIGHT_THUMB', detectionSource: 'MANUAL', confidence: 1 },
    { id: 'btn_crouch', type: 'CROUCH', label: 'Crouch', xPercent: 73, yPercent: 84, sizePercent: 40, opacityPercent: 60, assignedFinger: 'RIGHT_THUMB', detectionSource: 'MANUAL', confidence: 1 }
  ];

  return {
    id: `hud_${Date.now()}`,
    playerId,
    name,
    aspectRatioLabel: '20:9',
    screenshotDataUrl: null,
    buttons,
    overlaps: detectHudOverlaps(buttons),
    createdAt: now,
    updatedAt: now
  };
}

export function compareHudLayouts(a: HudLayout, b: HudLayout): {
  buttonCountA: number;
  buttonCountB: number;
  overlapsA: number;
  overlapsB: number;
  fireBtnA: HudButton | null;
  fireBtnB: HudButton | null;
  fireSizeDelta: number | null;
  fireDistanceShiftPct: number | null;
} {
  const fireA = a.buttons.find((btn) => btn.type === 'FIRE') ?? null;
  const fireB = b.buttons.find((btn) => btn.type === 'FIRE') ?? null;

  return {
    buttonCountA: a.buttons.length,
    buttonCountB: b.buttons.length,
    overlapsA: a.overlaps.length,
    overlapsB: b.overlaps.length,
    fireBtnA: fireA,
    fireBtnB: fireB,
    fireSizeDelta: fireA && fireB ? Math.round(fireB.sizePercent - fireA.sizePercent) : null,
    fireDistanceShiftPct:
      fireA && fireB
        ? Number(Math.hypot(fireB.xPercent - fireA.xPercent, fireB.yPercent - fireA.yPercent).toFixed(1))
        : null
  };
}
