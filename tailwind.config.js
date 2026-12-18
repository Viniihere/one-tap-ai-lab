/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        lab: {
          bg: '#07080b',
          surface: '#0f1218',
          card: '#141821',
          border: '#232938',
          red: '#ff2a4b',
          redDim: '#9e1930',
          cyan: '#00e5ff',
          muted: '#8d96ab'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace']
      }
    }
  },
  plugins: []
};
