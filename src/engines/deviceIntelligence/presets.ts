import type { DeviceProfile } from '../../types';

export function calculateDeviceConfidence(device: Omit<DeviceProfile, 'confidenceScore'>): number {
  const fields = [
    device.ramGb,
    device.storageGb,
    device.chipset,
    device.displaySizeInches,
    device.resolutionWidthPx,
    device.refreshRateHz,
    device.touchSamplingHz,
    device.androidVersion,
    device.smallestWidthDpi,
    device.thermalProfile
  ];
  let score = 0;
  for (const f of fields) {
    if (f.provenance === 'VERIFIED_SPEC' || f.provenance === 'BROWSER_MEASURED') score += 10;
    else if (f.provenance === 'USER_ENTERED') score += 8;
    else if (f.provenance === 'ESTIMATED') score += 5;
  }
  return Math.min(100, score);
}

export function createNothingPhone2Device(id = 'device_nothing_phone_2'): DeviceProfile {
  const now = new Date().toISOString();
  const base: Omit<DeviceProfile, 'confidenceScore'> = {
    id,
    label: 'Nothing Phone (2) — 12GB / 256GB',
    brand: 'Nothing',
    model: 'Phone (2) (A065)',
    ramGb: { value: 12, provenance: 'VERIFIED_SPEC' },
    storageGb: { value: 256, provenance: 'VERIFIED_SPEC' },
    chipset: { value: 'Qualcomm Snapdragon 8+ Gen 1 (Adreno 730)', provenance: 'VERIFIED_SPEC' },
    displaySizeInches: { value: 6.7, provenance: 'VERIFIED_SPEC' },
    resolutionWidthPx: { value: 1080, provenance: 'VERIFIED_SPEC' },
    resolutionHeightPx: { value: 2412, provenance: 'VERIFIED_SPEC' },
    refreshRateHz: { value: 120, provenance: 'VERIFIED_SPEC' },
    touchSamplingHz: { value: 240, provenance: 'VERIFIED_SPEC' },
    androidVersion: { value: 'Android 16 (Updatable from Android 13)', provenance: 'VERIFIED_SPEC' },
    osSkin: { value: 'Nothing OS 4.0', provenance: 'VERIFIED_SPEC' },
    smallestWidthDpi: { value: null, provenance: 'UNKNOWN' },
    thermalProfile: { value: 'Verify sustained 90/120fps thermal pacing manually', provenance: 'ESTIMATED' },
    browserSnapshot: null,
    updatedAt: now
  };
  return { ...base, confidenceScore: calculateDeviceConfidence(base) };
}

export function createGenericDevice(id: string, label: string, brand: string, model: string): DeviceProfile {
  const now = new Date().toISOString();
  const base: Omit<DeviceProfile, 'confidenceScore'> = {
    id,
    label,
    brand,
    model,
    ramGb: { value: 8, provenance: 'USER_ENTERED' },
    storageGb: { value: 128, provenance: 'USER_ENTERED' },
    chipset: { value: 'Unknown SoC — Enter manually', provenance: 'UNKNOWN' },
    displaySizeInches: { value: null, provenance: 'UNKNOWN' },
    resolutionWidthPx: { value: null, provenance: 'UNKNOWN' },
    resolutionHeightPx: { value: null, provenance: 'UNKNOWN' },
    refreshRateHz: { value: null, provenance: 'UNKNOWN' },
    touchSamplingHz: { value: null, provenance: 'UNKNOWN' },
    androidVersion: { value: 'Unknown', provenance: 'UNKNOWN' },
    osSkin: { value: 'Unknown', provenance: 'UNKNOWN' },
    smallestWidthDpi: { value: null, provenance: 'UNKNOWN' },
    thermalProfile: { value: 'Not yet benchmarked', provenance: 'UNKNOWN' },
    browserSnapshot: null,
    updatedAt: now
  };
  return { ...base, confidenceScore: calculateDeviceConfidence(base) };
}
