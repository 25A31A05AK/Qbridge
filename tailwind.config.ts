import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        qb: {
          bg: '#000000',
          surface: '#09090B',
          elevated: '#18181B',
          card: '#1A1B22',
          cardAlt: '#1E1F26',
          indigo: '#818CF8',
          indigoHover: '#6366F1',
          cyan: '#00D2FF',
          sky: '#0EA5E9',
          muted: '#A1A1AA',
          mutedLight: '#C6C5D5',
        },
      },
      fontFamily: {
        serif: ['"DM Serif Display"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        card: '16px',
      },
      maxWidth: {
        content: '1280px',
      },
      boxShadow: {
        cyanGlow: '0 0 20px rgba(0, 210, 255, 0.22)',
      },
    },
  },
  plugins: [],
} satisfies Config;
