// Design system colors for Splitter

// Brand / Primary
export const primary = '#5B4CF5';
export const primaryLight = '#7C6FF7';
export const primaryDark = '#3D2ED4';

// Semantic colors
export const semantic = {
  income: '#22C55E',
  expense: '#EF4444',
  neutral: '#6B7280',
};

// Status / feedback
export const status = {
  error: '#EF4444',
  errorLight: '#FEE2E2',
  warning: '#F59E0B',
  warningLight: '#FEF3C7',
  success: '#22C55E',
  successLight: '#DCFCE7',
  info: '#3B82F6',
  infoLight: '#DBEAFE',
};

// Light palette
export const light = {
  background: '#F8F7FF',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  text: '#0F0A2E',
  textSecondary: '#4B5563',
  textDisabled: '#9CA3AF',
  border: '#E5E7EB',
  divider: '#F3F4F6',
  error: status.error,
  warning: status.warning,
  success: status.success,
  info: status.info,
  primary,
  primaryLight,
  primaryDark,
  statusBar: '#F8F7FF',
  statusBarStyle: 'dark-content',
};

// Dark palette
export const dark = {
  background: '#0D0B1E',
  surface: '#1A1730',
  card: '#231F3A',
  text: '#F3F4F6',
  textSecondary: '#9CA3AF',
  textDisabled: '#6B7280',
  border: '#2D2A45',
  divider: '#1F1C34',
  error: '#F87171',
  warning: '#FCD34D',
  success: '#4ADE80',
  info: '#60A5FA',
  primary,
  primaryLight,
  primaryDark,
  statusBar: '#0D0B1E',
  statusBarStyle: 'light-content',
};

export default { primary, primaryLight, primaryDark, semantic, status, light, dark };
