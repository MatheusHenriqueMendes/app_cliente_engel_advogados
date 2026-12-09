import type { Config } from 'tailwindcss';

/**
 * Paleta oficial extraida do Brandbook Engel Advogados (versao 01.2026, p. 48).
 * Primarias: #050C19 #0C1528 #0858AF #EFEFEF
 * Secundarias: #101C33 #162742 #4343FF (uso exclusivo digital)
 */
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          900: '#050C19',
          800: '#0C1528',
          700: '#101C33',
          600: '#162742',
        },
        azure: {
          DEFAULT: '#0858AF',
          bright: '#4343FF',
        },
        mist: '#EFEFEF',
        line: 'rgba(239,239,239,0.12)',
      },
      fontFamily: {
        display: ['var(--font-display)', 'Cormorant Garamond', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 0 0 rgba(239,239,239,0.08), 0 18px 40px -24px rgba(0,0,0,0.9)',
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
