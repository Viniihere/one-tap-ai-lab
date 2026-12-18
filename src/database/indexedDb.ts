import type {
  AppPreferences,
  DeviceProfile,
  GameplayAnalysisReport,
  HudLayout,
  LabExportBundle,
  PlayerProfile,
  SensitivityHistoryEntry,
  SensitivityProfile,
  SimulationRun,
  TouchCalibrationSession
} from '../types';

const DB_NAME = 'OneTapAiLabDB';
const DB_VERSION = 4;
const PREFS_KEY = 'one_tap_ai_lab_prefs_v1';

export type StoreName =
  | 'players'
  | 'devices'
  | 'sensitivityProfiles'
  | 'sensitivityHistory'
  | 'touchCalibrations'
  | 'hudLayouts'
  | 'gameplayReports'
  | 'simulationRuns';

function openLabDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('players')) {
        db.createObjectStore('players', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('devices')) {
        db.createObjectStore('devices', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('sensitivityProfiles')) {
        const store = db.createObjectStore('sensitivityProfiles', { keyPath: 'id' });
        store.createIndex('by_player', 'playerId', { unique: false });
      }
      if (!db.objectStoreNames.contains('sensitivityHistory')) {
        const store = db.createObjectStore('sensitivityHistory', { keyPath: 'id' });
        store.createIndex('by_player', 'playerId', { unique: false });
      }
      if (!db.objectStoreNames.contains('touchCalibrations')) {
        const store = db.createObjectStore('touchCalibrations', { keyPath: 'id' });
        store.createIndex('by_player', 'playerId', { unique: false });
      }
      if (!db.objectStoreNames.contains('hudLayouts')) {
        const store = db.createObjectStore('hudLayouts', { keyPath: 'id' });
        store.createIndex('by_player', 'playerId', { unique: false });
      }
      if (!db.objectStoreNames.contains('gameplayReports')) {
        const store = db.createObjectStore('gameplayReports', { keyPath: 'id' });
        store.createIndex('by_player', 'playerId', { unique: false });
      }
      if (!db.objectStoreNames.contains('simulationRuns')) {
        const store = db.createObjectStore('simulationRuns', { keyPath: 'id' });
        store.createIndex('by_player', 'playerId', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function dbGetAll<T>(storeName: StoreName): Promise<T[]> {
  const db = await openLabDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error(`Read failed for ${storeName}`));
  });
}

export async function dbPut<T>(storeName: StoreName, record: T): Promise<void> {
  const db = await openLabDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error(`Write failed for ${storeName}`));
  });
}

export async function dbDelete(storeName: StoreName, id: string): Promise<void> {
  const db = await openLabDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error(`Delete failed for ${storeName}`));
  });
}

export async function dbClearAll(): Promise<void> {
  const db = await openLabDb();
  const stores: StoreName[] = [
    'players',
    'devices',
    'sensitivityProfiles',
    'sensitivityHistory',
    'touchCalibrations',
    'hudLayouts',
    'gameplayReports',
    'simulationRuns'
  ];
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, 'readwrite');
    for (const s of stores) tx.objectStore(s).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed clearing IndexedDB'));
  });
}

export function loadPreferences(): AppPreferences | null {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? (JSON.parse(raw) as AppPreferences) : null;
  } catch {
    return null;
  }
}

export function savePreferences(prefs: AppPreferences): void {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

export async function exportAllLabData(): Promise<LabExportBundle> {
  const [
    players,
    devices,
    sensitivityProfiles,
    sensitivityHistory,
    touchCalibrations,
    hudLayouts,
    gameplayReports,
    simulationRuns
  ] = await Promise.all([
    dbGetAll<PlayerProfile>('players'),
    dbGetAll<DeviceProfile>('devices'),
    dbGetAll<SensitivityProfile>('sensitivityProfiles'),
    dbGetAll<SensitivityHistoryEntry>('sensitivityHistory'),
    dbGetAll<TouchCalibrationSession>('touchCalibrations'),
    dbGetAll<HudLayout>('hudLayouts'),
    dbGetAll<GameplayAnalysisReport>('gameplayReports'),
    dbGetAll<SimulationRun>('simulationRuns')
  ]);
  return {
    schemaVersion: 4,
    exportedAt: new Date().toISOString(),
    appName: 'ONE TAP AI LAB',
    players,
    devices,
    sensitivityProfiles,
    sensitivityHistory,
    touchCalibrations,
    hudLayouts,
    gameplayReports,
    simulationRuns
  };
}

export async function importLabBundle(bundle: LabExportBundle): Promise<void> {
  if (
    bundle.appName !== 'ONE TAP AI LAB' ||
    bundle.schemaVersion < 1 ||
    bundle.schemaVersion > 4
  ) {
    throw new Error('Incompatible backup file format or schema version.');
  }
  await dbClearAll();
  for (const d of bundle.devices) await dbPut('devices', d);
  for (const p of bundle.players) await dbPut('players', p);
  for (const sp of bundle.sensitivityProfiles) await dbPut('sensitivityProfiles', sp);
  for (const sh of bundle.sensitivityHistory) await dbPut('sensitivityHistory', sh);
  if (bundle.touchCalibrations) {
    for (const tc of bundle.touchCalibrations) await dbPut('touchCalibrations', tc);
  }
  if (bundle.hudLayouts) {
    for (const hl of bundle.hudLayouts) await dbPut('hudLayouts', hl);
  }
  if (bundle.gameplayReports) {
    for (const gr of bundle.gameplayReports) await dbPut('gameplayReports', gr);
  }
  if (bundle.simulationRuns) {
    for (const sr of bundle.simulationRuns) await dbPut('simulationRuns', sr);
  }
}

export async function getStorageQuotaEstimate(): Promise<{
  supported: boolean;
  usageBytes: number;
  quotaBytes: number;
}> {
  if (!navigator.storage || !navigator.storage.estimate) {
    return { supported: false, usageBytes: 0, quotaBytes: 0 };
  }
  const est = await navigator.storage.estimate();
  return {
    supported: true,
    usageBytes: est.usage ?? 0,
    quotaBytes: est.quota ?? 0
  };
}
