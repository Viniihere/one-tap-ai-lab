import type { DeviceProfile, SensitivityProfile } from '../../types';

export interface ExternalSettingRecommendation {
  category: string;
  settingName: string;
  recommendedValue: string;
  currentAssessment: string;
  rationale: string;
  priority: 'HIGH' | 'MEDIUM' | 'INFO';
}

export function buildExternalSettingsReport(
  device: DeviceProfile,
  sensitivity: SensitivityProfile | null
): ExternalSettingRecommendation[] {
  const isNothingPhone2 =
    device.brand.toLowerCase().includes('nothing') && device.model.toLowerCase().includes('2');
  const activeHz = device.browserSnapshot?.estimatedRefreshRateHz ?? null;
  const maxHz = device.refreshRateHz.value;

  const refreshAssessment =
    activeHz !== null && maxHz !== null && activeHz < maxHz - 15
      ? `Browser probe measured ~${activeHz} Hz while panel supports ${maxHz} Hz (likely LTPO or Battery Saver throttling).`
      : activeHz !== null
        ? `Measured ~${activeHz} Hz active frame cadence.`
        : 'Run Browser Hardware Probe to measure active frame cadence.';

  return [
    {
      category: 'Android Display',
      settingName: 'Display Refresh Rate',
      recommendedValue: maxHz ? `High / ${maxHz} Hz (Dynamic or Locked where supported)` : 'Highest stable refresh rate',
      currentAssessment: refreshAssessment,
      rationale: 'Higher frame refresh reduces visual drag blur between initial contact and head-level release.',
      priority: 'HIGH'
    },
    {
      category: 'Game Performance',
      settingName: isNothingPhone2 ? 'Nothing OS Game Mode (Game Dashboard)' : 'Android Gaming Mode',
      recommendedValue: 'Performance / Esports Mode ON, Mistouch Prevention OFF for claw edges',
      currentAssessment: 'OS-level setting (cannot be read by web browsers). Verify manually.',
      rationale: 'Prevents aggressive CPU/GPU downclocking and keeps edge touches responsive for 4-finger claw index buttons.',
      priority: 'HIGH'
    },
    {
      category: 'Battery & Thermals',
      settingName: 'Battery Optimization for Free Fire MAX',
      recommendedValue: 'Unrestricted / Disable Battery Saver during ranked & training',
      currentAssessment: device.thermalProfile.value,
      rationale: 'Battery Saver caps refresh rate to 60 Hz and induces frame drops during close-range flicks.',
      priority: 'HIGH'
    },
    {
      category: 'Free Fire MAX Graphics',
      settingName: 'Graphics Quality & FPS',
      recommendedValue:
        device.ramGb.value >= 12
          ? 'Standard or Ultra + High FPS (Disable Shadows in long sessions to curb heat)'
          : 'Smooth + High FPS',
      currentAssessment: sensitivity
        ? `Saved profile: ${sensitivity.additionalSettings.graphicsQuality} / ${sensitivity.additionalSettings.fpsSetting} FPS`
        : 'Not recorded',
      rationale: 'Consistent FPS beats maxed visual shadows when timing one-tap drag releases.',
      priority: 'MEDIUM'
    },
    {
      category: 'Display Scaling / DPI',
      settingName: 'Developer Options → Smallest Width (dp)',
      recommendedValue: 'Keep stock (or record changes carefully with restore note)',
      currentAssessment: device.smallestWidthDpi.value
        ? `User recorded: ${device.smallestWidthDpi.value} dp`
        : 'Unknown (Not manually entered)',
      rationale: 'DPI alters logical UI scaling, NOT digitizer touch sensitivity, and does NOT guarantee headshots. Extreme values can shrink HUD targets awkwardly.',
      priority: 'INFO'
    },
    {
      category: 'Touch & Gestures',
      settingName: '3-Finger Screenshot & Edge Swipe Gestures',
      recommendedValue: 'Disable 3-finger screenshot gesture while gaming',
      currentAssessment: 'Recommended especially for 4-finger claw players.',
      rationale: 'Simultaneous thumb + index + middle finger presses can accidentally trigger Android multi-finger gestures mid-fight.',
      priority: 'MEDIUM'
    }
  ];
}
