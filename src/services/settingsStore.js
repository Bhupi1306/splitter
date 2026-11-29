import { create } from 'zustand';

/**
 * Session store for UI preferences (currency and theme).
 * Defaults to light theme and INR currency.
 */
export const useSettingsStore = create((set) => ({
  currencyCode: 'INR',
  themeMode: 'light', // 'light' | 'dark' | 'system'
  setCurrencyCode: (currencyCode) => set({ currencyCode }),
  setThemeMode: (themeMode) => set({ themeMode }),
}));

export default useSettingsStore;
