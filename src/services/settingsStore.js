import { create } from 'zustand';

/**
 * Session store for UI preferences (currency and theme).
 * Defaults to light theme and USD currency.
 */
export const useSettingsStore = create((set) => ({
  currencyCode: 'USD',
  themeMode: 'light', // 'light' | 'dark' | 'system'
  setCurrencyCode: (currencyCode) => set({ currencyCode }),
  setThemeMode: (themeMode) => set({ themeMode }),
}));

export default useSettingsStore;
