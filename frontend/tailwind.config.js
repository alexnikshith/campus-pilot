/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Signature Amrita-Inspired Crimson Maroon Palette
        brand: {
          50: '#fdf2f5',
          100: '#fae4ea',
          200: '#f3c4d1',
          300: '#dc7895',
          400: '#9e1b42', // Primary solid maroon
          500: '#8a1639', // Hover / strong maroon
          600: '#761230',
          700: '#5e0e26',
          800: '#ebd2d9', // Soft maroon hairline border on white
          900: '#f8ebef', // Soft blush highlight tint on white
          950: '#fdf4f6',
        },
        // Keep indigo mapped cleanly to the same solid maroon family
        indigo: {
          50: '#fdf2f5',
          100: '#fae4ea',
          200: '#f3c4d1',
          300: '#dc7895',
          400: '#9e1b42',
          500: '#8a1639',
          600: '#761230',
          700: '#5e0e26',
          800: '#ebd2d9',
          900: '#f8ebef',
          950: '#fdf4f6',
        },
        // Subtle institutional warm gold (matches myAmrita gold badge accent)
        amber: {
          50: '#fbf8ee',
          100: '#f4ecd3',
          200: '#e8d8a5',
          300: '#d6bc6e',
          400: '#b59340',
          500: '#9e7d32',
          600: '#836625',
          700: '#664f1c',
          800: '#eadcb4',
          900: '#f7f1de',
          950: '#fcf9f0',
        },
        // Clean institutional green for light backgrounds
        emerald: {
          50: '#eef7f1',
          100: '#d6ede0',
          200: '#addbc0',
          300: '#76bf95',
          400: '#15803d',
          500: '#166534',
          600: '#14532d',
          700: '#0f3d21',
          800: '#cde5d6',
          900: '#e6f3eb',
          950: '#f2f9f4',
        },
        // Crisp red for errors / alerts on white
        rose: {
          50: '#fef2f2',
          100: '#fee2e2',
          200: '#fecaca',
          300: '#fca5a5',
          400: '#b91c1c',
          500: '#991b1b',
          600: '#7f1d1d',
          700: '#651616',
          800: '#f2cccc',
          900: '#fae8e8',
          950: '#fdf4f4',
        },
        // Clean Light Institutional White + Neutral Gray Scale
        // Maps existing dark-mode utility names seamlessly to a crisp white portal
        slate: {
          50: '#0f172a',
          100: '#1f2937', // Primary dark heading & body ink
          200: '#374151', // Strong body text
          300: '#4b5563', // Secondary text
          400: '#6b7280', // Muted labels
          500: '#9ca3af', // Icons / subtle captions
          600: '#cbd5e1', // Divider accent
          700: '#d1d5db', // Input & outline button borders
          800: '#e5e7eb', // Card borders & hairline dividers
          850: '#f3f4f6', // Table hover / subtle surface
          900: '#ffffff', // Pure crisp white cards, sidebar, inputs, modals
          950: '#f4f5f7', // Clean off-white main page canvas
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
