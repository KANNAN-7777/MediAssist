/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Modern Clinical & Editorial Palette
        'clinical-navy': '#061822',
        'clinical-navy-900': '#0a2230',
        'clinical-slate': '#112e3e',
        'clinical-teal': '#0d8a9d',
        'clinical-teal-dark': '#086d7c',
        'clinical-teal-light': '#eefafc',
        'clinical-surface': '#f8fafb',
        'clinical-border': '#e2eaed',
        'clinical-border-subtle': '#edf3f5',
        'clinical-emerald': '#0d9468',
        'clinical-amber': '#d97706',
        'clinical-rose': '#e11d48',

        // Backward compatibility tokens
        'primary': "#0d8a9d",
        'dark-teal': "#086d7c",
        'deep-navy': "#082330",
        'dark-navy': "#061822",
        'bg-light': "#f8fafb",
        'muted-text': "#58717d",
        'success-teal': "#0d9468",
        'danger-red': "#e11d48",
        'warning-gold': "#d97706",
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Outfit', 'system-ui', 'sans-serif'],
        display: ['Outfit', 'Plus Jakarta Sans', 'sans-serif'],
      },
      boxShadow: {
        'tactile': '0 2px 8px rgba(8, 35, 48, 0.04)',
        'tactile-card': '0 4px 16px rgba(8, 35, 48, 0.06)',
        'tactile-hover': '0 12px 32px rgba(8, 35, 48, 0.08)',
        'tactile-dropdown': '0 16px 40px rgba(8, 35, 48, 0.12)',
      },
      gridTemplateColumns: {
        'auto': 'repeat(auto-fill, minmax(240px, 1fr))',
        'doctors': 'repeat(auto-fill, minmax(260px, 1fr))'
      },
      animation: {
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      }
    },
  },
  plugins: [],
}
