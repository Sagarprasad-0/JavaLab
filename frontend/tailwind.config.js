const v = (name) => `rgb(var(--${name}) / <alpha-value>)`

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: v('canvas'),
        card: v('card'),
        line: v('line'),
        ink: v('ink'),
        muted: v('muted'),
        soft: v('soft'),
        coral: { DEFAULT: '#FF6B4A', dark: '#E5502F', light: '#FFE9E3' },
        mint: { DEFAULT: '#22C58B', dark: '#14A874', light: '#DDF7EC' },
        sky: { DEFAULT: '#3B82F6', dark: '#2563EB', light: '#E1ECFF' },
        sun: { DEFAULT: '#F59E0B', dark: '#D97706', light: '#FEF0D2' },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(60,50,30,.05), 0 4px 16px rgba(60,50,30,.06)',
        pop: '0 12px 40px rgba(40,30,10,.18)',
      },
      keyframes: {
        glow: {
          '0%,100%': { boxShadow: '0 0 0 0 rgba(255,107,74,.55)' },
          '50%': { boxShadow: '0 0 0 7px rgba(255,107,74,0)' },
        },
        pop: { from: { opacity: 0, transform: 'translateY(8px) scale(.98)' }, to: { opacity: 1, transform: 'none' } },
        slideIn: { from: { transform: 'translateX(100%)' }, to: { transform: 'none' } },
      },
      animation: { glow: 'glow 1.8s ease-in-out infinite', pop: 'pop .18s ease-out', slideIn: 'slideIn .22s ease-out' },
    },
  },
  plugins: [],
}
