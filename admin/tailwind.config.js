/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],

  theme: {
    extend: {
      colors: {
        'clinical-navy': '#061822',
        'clinical-teal': '#0d8a9d',
        'clinical-surface': '#f8fafb',
        'clinical-border': '#e2eaed',

        primary: '#0d8a9d',
        'primary-light': '#19B7C8',
        navy: '#061822',
      },

      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Outfit', 'sans-serif'],
      },

      gridTemplateColumns: {
        auto: 'repeat(auto-fill,minmax(200px,1fr))',
      },
    },
  },

  plugins: [],
}
