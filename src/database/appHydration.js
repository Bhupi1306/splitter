import { loadPersistedAppData } from './storageService';
import { useGroupsStore } from '@/services/groupsStore';
import { useSettingsStore } from '@/services/settingsStore';

/**
 * Initializes SQLite, runs migrations, and hydrates Zustand stores.
 * Handles errors gracefully so the app remains usable even if storage fails.
 */
export async function hydrateAppFromStorage(dbOverride = null) {
  try {
    const { groups, settings } = await loadPersistedAppData(dbOverride);
    useSettingsStore.getState().hydrateSettings(settings);
    useGroupsStore.getState().hydrateGroups(groups);
    return { ok: true };
  } catch (err) {
    console.error('[appHydration] Failed to load SQLite data:', err);
    useGroupsStore
      .getState()
      .setDbError(err?.message || 'Failed to load local database.');
    return { ok: false, error: err };
  }
}
