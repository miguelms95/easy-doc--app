import { useColorScheme } from 'react-native';

export function useTheme() {
  const dark = useColorScheme() === 'dark';
  return dark
    ? { bg: '#0f0f10', card: '#1c1c1e', text: '#f5f5f7', muted: '#8e8e93', accent: '#5e8bff' }
    : { bg: '#f6f6f4', card: '#ffffff', text: '#111113', muted: '#76767c', accent: '#2f5fe0' };
}

export type Theme = ReturnType<typeof useTheme>;
