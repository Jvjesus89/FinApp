import { useColorScheme } from 'react-native';

export const lightTheme = {
    // Backgrounds
    background: '#ffffff',
    backgroundSecondary: '#f9fafb',
    backgroundTertiary: '#f3f4f6',
    card: '#ffffff',
    cardBorder: '#f3f4f6',
    
    // Text
    text: '#1f2937',
    textSecondary: '#374151',
    textTertiary: '#6b7280',
    textMuted: '#9ca3af',
    
    // Input
    inputBg: '#f9fafb',
    inputBorder: '#e5e7eb',
    inputText: '#1f2937',
    
    // Primary
    primary: '#8262F4',
    primaryLight: '#8262F420',
    
    // Status
    success: '#10b981',
    danger: '#ef4444',
    warning: '#f59e0b',
    
    // Shadows
    shadowColor: '#000',
    
    // Modal
    modalOverlay: 'rgba(0, 0, 0, 0.5)',
    modalBg: '#ffffff',
    
    // Nav
    navBg: '#ffffff',
    navBorder: '#e5e7eb',
    navInactive: '#9ca3af',
    
    // Chart
    chartBg: '#ffffff',
    chartLabelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
    legendFontColor: '#1f2937',
    progressBarBg: '#e5e7eb',
    chartIconBg: '#dbeafe',
    
    // Misc
    cancelBtnBg: '#f3f4f6',
    cancelBtnText: '#374151',
    paidBg: '#f0fdf4',
    paidBorder: '#86efac',
    recurringBg: '#fff7ed',
    recurringBorder: '#fed7aa',
};

export const darkTheme: typeof lightTheme = {
    // Backgrounds
    background: '#111827',
    backgroundSecondary: '#1f2937',
    backgroundTertiary: '#374151',
    card: '#1f2937',
    cardBorder: '#374151',
    
    // Text
    text: '#f9fafb',
    textSecondary: '#e5e7eb',
    textTertiary: '#9ca3af',
    textMuted: '#6b7280',
    
    // Input
    inputBg: '#374151',
    inputBorder: '#4b5563',
    inputText: '#f9fafb',
    
    // Primary
    primary: '#9b7dff',
    primaryLight: '#9b7dff20',
    
    // Status
    success: '#34d399',
    danger: '#f87171',
    warning: '#fbbf24',
    
    // Shadows
    shadowColor: '#000',
    
    // Modal
    modalOverlay: 'rgba(0, 0, 0, 0.7)',
    modalBg: '#1f2937',
    
    // Nav
    navBg: '#1f2937',
    navBorder: '#374151',
    navInactive: '#6b7280',
    
    // Chart
    chartBg: '#1f2937',
    chartLabelColor: (opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
    legendFontColor: '#e5e7eb',
    progressBarBg: '#4b5563',
    chartIconBg: '#1e3a5f',
    
    // Misc
    cancelBtnBg: '#374151',
    cancelBtnText: '#e5e7eb',
    paidBg: '#064e3b',
    paidBorder: '#059669',
    recurringBg: '#451a03',
    recurringBorder: '#92400e',
};

export type Theme = typeof lightTheme;

export function useTheme(): Theme {
    const colorScheme = useColorScheme();
    return colorScheme === 'dark' ? darkTheme : lightTheme;
}
