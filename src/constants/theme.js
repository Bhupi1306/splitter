import { createContext, useContext } from 'react';
import { light, dark, primary, primaryLight, primaryDark, semantic, status } from './colors';
import { fontSize, fontWeight, lineHeight, letterSpacing } from './typography';
import { spacing, borderRadius } from './spacing';

/**
 * Creates a full theme object based on the current color scheme.
 * @param {boolean} isDark
 * @returns {object} theme
 */
export function createTheme(isDark = false) {
  const colors = isDark ? dark : light;

  return {
    isDark,
    colors: {
      ...colors,
      primary,
      primaryLight,
      primaryDark,
      semantic,
      status,
    },
    typography: {
      fontSize,
      fontWeight,
      lineHeight,
      letterSpacing,
    },
    spacing,
    borderRadius,
    statusBar: isDark ? dark.statusBarStyle : light.statusBarStyle,

    // Convenience shadows
    shadow: {
      sm: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: isDark ? 0.4 : 0.05,
        shadowRadius: 2,
        elevation: 1,
      },
      md: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: isDark ? 0.5 : 0.08,
        shadowRadius: 6,
        elevation: 3,
      },
      lg: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: isDark ? 0.6 : 0.12,
        shadowRadius: 12,
        elevation: 6,
      },
    },
  };
}

// ─── Context & Hook ───────────────────────────────────────────────────────────

export const ThemeContext = createContext(createTheme(false));

/**
 * Returns the current theme from context.
 * Wrap your app root with <ThemeContext.Provider value={createTheme(isDark)}>
 */
export function useTheme() {
  return useContext(ThemeContext);
}

export default createTheme;
