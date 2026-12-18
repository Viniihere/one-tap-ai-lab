import type {
  FingerAssignment,
  FingerId,
  HudButton,
  HudLayout,
  PlaystyleClaw
} from '../../types';

export interface ControlConflict {
  id: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  area: 'FINGER_MAPPING' | 'HUD_GEOMETRY';
  title: string;
  detail: string;
  suggestion: string;
}

function isLeftFinger(f: FingerId): boolean {
  return f === 'LEFT_THUMB' || f === 'LEFT_INDEX' || f === 'LEFT_MIDDLE';
}

function isRightFinger(f: FingerId): boolean {
  return f === 'RIGHT_THUMB' || f === 'RIGHT_INDEX';
}

export function analyzeControlConflicts(params: {
  playstyle: PlaystyleClaw;
  fingerMapping: FingerAssignment[];
  hudLayout: HudLayout | null;
}): ControlConflict[] {
  const { playstyle, fingerMapping, hudLayout } = params;
  const conflicts: ControlConflict[] = [];

  const actionOwners = new Map<string, FingerId[]>();
  for (const entry of fingerMapping) {
    for (const raw of entry.actions) {
      const normalized = raw.trim().toLowerCase();
      if (!normalized) continue;
      const list = actionOwners.get(normalized) ?? [];
      list.push(entry.finger);
      actionOwners.set(normalized, list);
    }

    if (entry.actions.length >= 4 && entry.finger === 'RIGHT_THUMB') {
      conflicts.push({
        id: 'rt_overload',
        severity: 'MEDIUM',
        area: 'FINGER_MAPPING',
        title: 'Right Thumb Overloaded During Aim Drag',
        detail: `RIGHT THUMB currently handles ${entry.actions.length} tasks (${entry.actions.join(', ')}).`,
        suggestion:
          'Keep RIGHT THUMB focused on Fire + drag aim, and offload Scope or Gloo Wall to LEFT INDEX in 4-finger claw.'
      });
    }
  }

  for (const [action, owners] of actionOwners.entries()) {
    if (owners.length > 1) {
      conflicts.push({
        id: `dup_${action}`,
        severity: 'LOW',
        area: 'FINGER_MAPPING',
        title: `Duplicate Action Assignment: "${action}"`,
        detail: `Assigned to multiple fingers (${owners.map((o) => o.replace('_', ' ')).join(', ')}).`,
        suggestion: 'Keep one primary finger per combat action unless intentionally dual-binding Fire/Switch.'
      });
    }
  }

  const rt = fingerMapping.find((m) => m.finger === 'RIGHT_THUMB')?.actions.join(' ').toLowerCase() ?? '';
  if (playstyle === '4-finger-claw' && rt.includes('scope') && rt.includes('fire')) {
    conflicts.push({
      id: 'rt_fire_scope_conflict',
      severity: 'HIGH',
      area: 'FINGER_MAPPING',
      title: 'Fire & Scope Competing on Right Thumb',
      detail: 'Pressing Scope and dragging Fire with the same thumb slows quick-scope one-taps.',
      suggestion: 'Keep Scope on LEFT INDEX (your default 4-finger claw setup) so RIGHT THUMB never leaves the drag zone.'
    });
  }

  if (hudLayout) {
    if (hudLayout.overlaps.length > 0) {
      const btnMap = new Map<string, HudButton>(hudLayout.buttons.map((b) => [b.id, b]));
      for (const ov of hudLayout.overlaps) {
        const a = btnMap.get(ov.aId);
        const b = btnMap.get(ov.bId);
        if (!a || !b) continue;
        conflicts.push({
          id: `ov_${ov.aId}_${ov.bId}`,
          severity: ov.overlapRatio > 0.35 ? 'HIGH' : 'MEDIUM',
          area: 'HUD_GEOMETRY',
          title: `Overlapping HUD Controls: ${a.label} & ${b.label}`,
          detail: `Estimated ${Math.round(ov.overlapRatio * 100)}% bounding overlap on your HUD layout.`,
          suggestion: 'Separate these controls in HUD Studio or reduce button size to prevent accidental mistouches.'
        });
      }
    }

    for (const btn of hudLayout.buttons) {
      if (isLeftFinger(btn.assignedFinger) && btn.xPercent > 65) {
        conflicts.push({
          id: `reach_left_${btn.id}`,
          severity: 'MEDIUM',
          area: 'HUD_GEOMETRY',
          title: `${btn.label} Positioned Far Right for ${btn.assignedFinger.replace('_', ' ')}`,
          detail: `Located at X=${Math.round(btn.xPercent)}% while assigned to a left-hand finger.`,
          suggestion: 'Move the button below X=45% or reassign it to RIGHT THUMB / RIGHT INDEX.'
        });
      }
      if (isRightFinger(btn.assignedFinger) && btn.xPercent < 35) {
        conflicts.push({
          id: `reach_right_${btn.id}`,
          severity: 'MEDIUM',
          area: 'HUD_GEOMETRY',
          title: `${btn.label} Positioned Far Left for ${btn.assignedFinger.replace('_', ' ')}`,
          detail: `Located at X=${Math.round(btn.xPercent)}% while assigned to a right-hand finger.`,
          suggestion: 'Move the button above X=55% or reassign it to LEFT THUMB / LEFT INDEX.'
        });
      }
      if (btn.type === 'FIRE' && (btn.sizePercent < 30 || btn.sizePercent > 68)) {
        conflicts.push({
          id: 'fire_size_extreme',
          severity: 'LOW',
          area: 'HUD_GEOMETRY',
          title: `Fire Button Size Extreme (${Math.round(btn.sizePercent)}%)`,
          detail:
            btn.sizePercent < 30
              ? 'Very small fire button increases missed initial taps during panic flicks.'
              : 'Oversized fire button can compress vertical drag headroom at the bottom-right corner.',
          suggestion: 'Most consistent one-tap layouts test between 38% and 52% size.'
        });
      }
    }
  }

  return conflicts;
}
