import { create } from 'zustand';
import { getDbSafe, persistSetting } from '@/database/storageService';

function saveSettingSafe(key, value) {
  const db = getDbSafe();
  if (!db) return;
  persistSetting(db, key, value).catch((err) => {
    console.warn(`[settingsStore] Failed to persist ${key}:`, err);
  });
}

/**
 * Session & persisted store for UI preferences (currency and theme).
 * Defaults to light theme and INR currency.
 */
export const useSettingsStore = create((set) => ({
  currencyCode: 'INR',
  themeMode: 'light', // 'light' | 'dark' | 'system'

  setCurrencyCode: (currencyCode) => {
    set({ currencyCode });
    saveSettingSafe('currencyCode', currencyCode);
  },

  setThemeMode: (themeMode) => {
    set({ themeMode });
    saveSettingSafe('themeMode', themeMode);
  },

  hydrateSettings: (settings = {}) =>
    set((state) => ({
      currencyCode: settings.currencyCode || state.currencyCode,
      themeMode: settings.themeMode || state.themeMode,
    })),
}));

export default useSettingsStore;
