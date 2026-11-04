/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb', // Blue primary
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a',
        },
        sidebar: {
          DEFAULT: '#1f2937', // gray-800
          hover: '#374151',   // gray-700
          active: '#2563eb',  // blue-600
        }
      },
      fontFamily: {
        sans: ['Sarabun', 'Prompt', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

