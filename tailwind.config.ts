import type { Config } from 'tailwindcss';

/**
 * Paleta oficial extraida do Brandbook Engel Advogados (versao 01.2026, p. 48).
 * Primarias: #050C19 #0C1528 #0858AF #EFEFEF
 * Secundarias: #101C33 #162742 #4343FF (uso exclusivo digital)
 */
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      // Os valores vêm das CSS variables definidas em globals.css, para que o
      // mesmo nome de classe sirva aos dois temas. Ver o comentário lá.
      colors: {
        ink: {
          900: 'rgb(var(--bg) / <alpha-value>)',
          800: 'rgb(var(--surface-1) / <alpha-value>)',
          700: 'rgb(var(--surface-2) / <alpha-value>)',
          600: 'rgb(var(--surface-3) / <alpha-value>)',
        },
        azure: {
          DEFAULT: 'rgb(var(--accent) / <alpha-value>)',
          bright: 'rgb(var(--accent-bright) / <alpha-value>)',
          hover: 'rgb(var(--accent-hover) / <alpha-value>)',
        },
        mist: 'rgb(var(--ink) / <alpha-value>)',
        warn: {
          DEFAULT: 'rgb(var(--warn) / <alpha-value>)',
          strong: 'rgb(var(--warn-strong) / <alpha-value>)',
        },
        line: 'var(--line)',
      },
      fontFamily: {
        display: ['var(--font-display)', 'Cormorant Garamond', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: 'var(--shadow-card)',
      },
      borderRadius: { xl2: '1.25rem' },
      keyframes: {
        rise: { '0%': { opacity: '0', transform: 'translateY(10px)' }, '100%': { opacity: '1', transform: 'none' } },
      },
      animation: { rise: 'rise .45s cubic-bezier(.22,.8,.3,1) both' },
    },
  },
  plugins: [],
};
export default config;
