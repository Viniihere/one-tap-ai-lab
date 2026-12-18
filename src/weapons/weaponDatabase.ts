import type { SensitivityValues, WeaponCategory, WeaponRecord } from '../types';

const NOW = '2026-12-18T00:00:00.000Z';

function makeWeapon(
  id: string,
  name: string,
  category: WeaponCategory,
  effectiveRange: WeaponRecord['effectiveRange'],
  recommendedScopeKey: keyof SensitivityValues,
  sensitivityOffsetHint: number,
  firingCharacteristics: string,
  recoilAnalysis: string,
  suggestedTechnique: string,
  scopeCompatibility: string[],
  confidenceLevel: WeaponRecord['confidenceLevel'] = 'PUBLIC_VERIFIED'
): WeaponRecord {
  return {
    id,
    name,
    category,
    effectiveRange,
    firingCharacteristics,
    recoilAnalysis,
    suggestedTechnique,
    scopeCompatibility,
    recommendedScopeKey,
    sensitivityOffsetHint,
    lastVerifiedVersion: 'OB56',
    dataSource: 'Garena Free Fire Weapons Reference & Public OB56 Documentation (No fabricated DPS stats)',
    confidenceLevel,
    needsVerification: false,
    archived: false,
    updatedAt: NOW
  };
}

export const INITIAL_WEAPON_CATALOG: WeaponRecord[] = [
  // Shotguns
  makeWeapon('wp_m1887', 'M1887', 'Shotgun', 'Close', 'general', 4, '2-round double-barrel shotgun with high burst pellet output.', 'Resets between shells; wide close-range spread.', 'Rapid long vertical or J-curve drag from upper chest to head.', ['General / Hip-fire']),
  makeWeapon('wp_m1014', 'M1014', 'Shotgun', 'Close', 'general', 3, 'Semi-auto shotgun (upgradeable up to Tier III in BR).', 'Rapid repeated shots widen pellet spread if spammed.', 'Paced single upward drag per shot rather than panic spam.', ['General / Hip-fire']),
  makeWeapon('wp_spas12', 'SPAS12', 'Shotgun', 'Close', 'general', 2, 'Single-shot pump/semi shotgun suited for close flicks.', 'Noticeable kick between shots.', 'Quick vertical flick and immediate gloo wall cancel.', ['General / Hip-fire']),
  makeWeapon('wp_mag7', 'MAG-7', 'Shotgun', 'Close', 'general', 0, 'Fast-firing automatic magazine shotgun.', 'Rapid vertical kick during sustained fire.', 'Short controlled burst drags while strafing.', ['General / Hip-fire']),
  makeWeapon('wp_trogon', 'Trogon', 'Shotgun', 'Close–Mid', 'general', 1, '3-round burst shotgun with alternate grenade launcher mode.', '3-round burst creates upward kick across burst.', 'Start crosshair slightly lower-chest so burst climbs onto head.', ['General / Hip-fire']),
  makeWeapon('wp_m590', 'M590', 'Shotgun', 'Close–Mid', 'general', 2, 'High-impact mid-to-close shotgun.', 'Heavy kick per shell.', 'Clean single upward drag at close-mid engagement.', ['General / Hip-fire']),
  makeWeapon('wp_chargebuster', 'Charge Buster', 'Shotgun', 'Close–Mid', 'general', 0, 'Hold-to-charge plasma shotgun tightening spread at full charge.', 'Low kick once released; timing depends on hold-drag.', 'Pre-charge behind cover, peek and release with short drag.', ['General / Hip-fire']),

  // Pistols
  makeWeapon('wp_deagle', 'Desert Eagle', 'Pistol', 'Close–Mid', 'redDot', -2, 'High-impact semi-auto pistol; premier Clash Squad one-tap sidearm.', 'Sharp single-shot recoil; rapid tapping reduces accuracy.', 'Smooth chest-to-head one-tap drag with brief reset pause.', ['General', 'Red Dot']),
  makeWeapon('wp_m500', 'M500', 'Pistol', 'Mid', 'redDot', -3, 'Scoped revolver pistol suited for early-round headshots.', 'Moderate kick between taps.', 'Use built-in 2x scope or Red Dot for clean standing head taps.', ['General', 'Red Dot', '2X Scope']),
  makeWeapon('wp_usp', 'USP / Dual USP', 'Pistol', 'Close', 'general', 0, 'Lightweight fast-firing starter pistol.', 'Minimal kick, noticeable spread over distance.', 'Close-range rapid drags.', ['General']),
  makeWeapon('wp_g18', 'G18', 'Pistol', 'Close', 'general', 1, 'High-rate semi/burst Clash Squad starter pistol.', 'Spread rises quickly if spammed.', '2–3 shot upward drag bursts.', ['General']),
  makeWeapon('wp_miniuzi', 'Mini Uzi', 'Pistol', 'Close', 'general', 2, 'Full-auto SMG-style secondary pistol.', 'Fast bloom after initial shots.', 'Immediate upward drag on first 4 bullets.', ['General']),

  // Marksman Rifles
  makeWeapon('wp_woodpecker', 'Woodpecker', 'Marksman Rifle', 'Mid', 'scope4x', -4, 'Semi-auto marksman rifle built for precision single headshots.', 'Predictable vertical kick; punishes moving spam.', 'Stop movement briefly, short precise upward snap.', ['Red Dot', '2X Scope', '4X Scope']),
  makeWeapon('wp_ac80', 'AC80', 'Marksman Rifle', 'Long', 'scope2x', -3, 'Semi-auto marksman rifle with bonus consecutive hit pressure.', 'Controlled vertical kick.', 'Consistent 2-tap rhythm aiming neck-to-head.', ['Red Dot', '2X Scope', '4X Scope']),
  makeWeapon('wp_winchester', 'Winchester', 'Marksman Rifle', 'Mid', 'scope2x', -1, 'Lever-action marksman rifle with distinctive burst firing rhythm.', 'Steady rhythmic recoil.', 'Match drag tempo to lever-action cadence.', ['Red Dot', '2X Scope']),
  makeWeapon('wp_svd', 'SVD', 'Marksman Rifle', 'Long', 'scope4x', -4, 'High-precision airdrop marksman rifle.', 'Firm single-shot kick.', 'Micro-drag vertical flick at long distance.', ['Red Dot', '2X Scope', '4X Scope']),
  makeWeapon('wp_sks', 'SKS', 'Marksman Rifle', 'Long', 'scope4x', -3, 'Semi-auto sharpshooter rifle.', 'Moderate kick requiring attachment stability.', 'Paced single taps with 2X/4X tracking.', ['Red Dot', '2X Scope', '4X Scope']),
  makeWeapon('wp_m14', 'M14', 'Marksman Rifle', 'Long', 'scope4x', -2, 'Long-range precision rifle (supports Rage Core).', 'Steady vertical climb.', 'Controlled burst taps.', ['Red Dot', '2X Scope', '4X Scope']),

  // SMGs
  makeWeapon('wp_mp40', 'MP40', 'SMG', 'Close', 'general', 5, 'Very high fire-rate close-quarters SMG.', 'Rapid recoil bloom after first few rounds.', 'Aggressive early vertical drag while strafing.', ['General (No scope slot)']),
  makeWeapon('wp_ump', 'UMP', 'SMG', 'Close–Mid', 'redDot', 1, 'Balanced armor-piercing SMG.', 'Smooth predictable climb.', 'Diagonal drag tracking on strafing targets.', ['General', 'Red Dot', '2X Scope', '4X Scope']),
  makeWeapon('wp_mp5', 'MP5', 'SMG', 'Close–Mid', 'redDot', 0, 'Stable SMG (upgradeable up to Tier III).', 'Low-to-moderate horizontal wobble.', 'Clean red-dot upward drag bursts.', ['General', 'Red Dot', '2X Scope', '4X Scope']),
  makeWeapon('wp_thompson', 'Thompson', 'SMG', 'Close', 'general', 3, 'High-capacity close-range SMG.', 'Moderate kick over long sprays.', 'Close-range circular/diagonal drag.', ['General (No scope slot)']),
  makeWeapon('wp_mac10', 'MAC10', 'SMG', 'Close', 'general', 3, 'Suppressed high-mobility SMG.', 'Fast bloom at mid range.', 'Close-quarters strafe drag.', ['General', 'Red Dot']),
  makeWeapon('wp_bizon', 'Bizon', 'SMG', 'Close–Mid', 'redDot', 2, 'High-magazine SMG.', 'Noticeable spread at longer range.', 'Burst drags at chest-head height.', ['General', 'Red Dot', '2X Scope']),
  makeWeapon('wp_skorp', 'Skorp', 'SMG', 'Close–Mid', 'redDot', 0, 'High-rate SMG using steady upward recoil pull system.', 'Predictable vertical climb rather than pure random bloom.', 'Counter steady upward recoil climb smoothly with thumb.', ['General', 'Red Dot', '2X Scope']),

  // Assault Rifles
  makeWeapon('wp_groza', 'Groza', 'Assault Rifle', 'Mid', 'scope2x', -2, 'High-tier versatile airdrop assault rifle.', 'Tight, dependable recoil pattern.', 'Short crisp drag in 3–5 round bursts.', ['Red Dot', '2X Scope', '4X Scope']),
  makeWeapon('wp_scar', 'SCAR', 'Assault Rifle', 'Mid', 'scope2x', 0, 'Accessible, controllable mid-range assault rifle.', 'Predictable vertical kick; smooth with foregrip.', '3-round drag bursts at mid range.', ['Red Dot', '2X Scope', '4X Scope']),
  makeWeapon('wp_ak47', 'AK', 'Assault Rifle', 'Mid', 'scope2x', -3, 'High-impact AR demanding strong recoil control.', 'Heavy vertical + slight horizontal kick.', 'Tap or short 2–3 round bursts; reset frequently.', ['Red Dot', '2X Scope', '4X Scope']),
  makeWeapon('wp_m4a1', 'M4A1', 'Assault Rifle', 'Long', 'scope4x', -1, 'All-rounder long-capable AR (upgradeable).', 'Very stable handling.', 'Consistent tracking drags with 2X/4X.', ['Red Dot', '2X Scope', '4X Scope']),
  makeWeapon('wp_m7', 'M7', 'Assault Rifle', 'Mid', 'scope2x', -1, 'Full-auto AR using steady upward recoil pull mechanic.', 'Steadily pulls aim upward while firing rather than random spread.', 'Guide initial shot onto chest and let controlled thumb hold keep head level.', ['Red Dot', '2X Scope', '4X Scope']),
  makeWeapon('wp_xm8', 'XM8', 'Assault Rifle', 'Mid', 'scope2x', 0, 'Pre-scoped (2x) mobile assault rifle.', 'Clean ADS stability while strafing.', 'Strafe-and-drag with built-in 2X.', ['Built-in 2X Scope']),
  makeWeapon('wp_parafal', 'PARAFAL', 'Assault Rifle', 'Long', 'scope4x', -3, 'Slow-firing heavy-hitting AR.', 'Strong per-shot kick.', 'Marksman-style single-tap upward flicks.', ['Red Dot', '2X Scope', '4X Scope']),
  makeWeapon('wp_aug', 'AUG', 'Assault Rifle', 'Mid', 'scope2x', 0, 'Pre-equipped 2X AR with fast handling.', 'Balanced recoil.', 'Smooth mid-range drag.', ['Built-in 2X Scope']),

  // Snipers
  makeWeapon('wp_awm', 'AWM', 'Sniper', 'Long', 'sniperScope', 0, 'Classic bolt-action airdrop sniper.', 'Single-shot reset.', 'Quick scope-in flick + instant quick weapon switch.', ['Sniper Scope']),
  makeWeapon('wp_m82b', 'M82B', 'Sniper', 'Long', 'sniperScope', -2, 'Anti-materiel sniper able to pierce Gloo Walls.', 'Heavy handling; slower switch rhythm.', 'Pre-aim behind cover, quick scope drag & switch.', ['Sniper Scope']),
  makeWeapon('wp_kar98k', 'Kar98k', 'Sniper', 'Long', 'sniperScope', 1, 'Lightweight bolt sniper (supports Biometric Scope).', 'Clean single-shot reset.', 'Double-sniper quick-switch flick.', ['Sniper Scope']),
  makeWeapon('wp_vsk94', 'VSK94', 'Sniper', 'Long', 'sniperScope', 0, 'Lightweight sniper with special aiming mechanism.', 'Fast ADS transition.', 'Rapid flick and reposition.', ['Special Sniper Scope']),
  makeWeapon('wp_hawk', 'Hawk', 'Sniper', 'Long', 'sniperScope', 0, 'Precision long-range sniper.', 'Single-shot reset.', 'Measured sniper scope drag.', ['Sniper Scope']),

  // LMGs
  makeWeapon('wp_m249', 'M249', 'LMG', 'Mid', 'scope2x', -1, 'High-capacity squad suppression LMG.', 'Sustained spray widens spread; crouch improves stability.', 'Short 4-round bursts rather than holding trigger down.', ['Red Dot', '2X Scope']),
  makeWeapon('wp_kord', 'Kord', 'LMG', 'Mid', 'scope2x', -1, 'LMG firing faster while crouching.', 'Stronger stability when crouched.', 'Crouch-burst drags for cover pressure.', ['Red Dot', '2X Scope']),

  // Melee
  makeWeapon('wp_katana', 'Katana', 'Melee', 'Close', 'general', 0, 'Close-quarters melee blade; OB56 lowered melee durability & removed sniper blocking.', 'No firearm recoil.', 'Relies on General camera turn speed during close-range chases.', ['General / Free Look'])
];
