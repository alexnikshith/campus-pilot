/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Solid Muted Matte Yellow / Ochre (zero neon, zero glow)
        brand: {
          50: '#faf6e8',
          100: '#f3ebd0',
          200: '#e8d7a1',
          300: '#dcc171',
          400: '#d4af37',
          500: '#c49f2c',
          600: '#a68421',
          700: '#876a19',
          800: '#3d3214',
          900: '#262010',
          950: '#1c180c',
        },
        // Keep indigo mapped cleanly to the same solid matte ochre family
        indigo: {
          50: '#faf6e8',
          100: '#f3ebd0',
          200: '#e8d7a1',
          300: '#dcc171',
          400: '#d4af37',
          500: '#c49f2c',
          600: '#a68421',
          700: '#876a19',
          800: '#3d3214',
          900: '#262010',
          950: '#1c180c',
        },
        // Solid muted amber (matches ochre palette, never fluorescent)
        amber: {
          50: '#faf6e8',
          100: '#f3ebd0',
          200: '#e6d39c',
          300: '#d9be72',
          400: '#cfa948',
          500: '#b89235',
          600: '#987728',
          700: '#785d1e',
          800: '#3a3016',
          900: '#241e0f',
          950: '#1a160c',
        },
        // Softened matte emerald (no neon green pops)
        emerald: {
          50: '#eff5f2',
          100: '#dce9e2',
          200: '#b8d2c5',
          300: '#8fb6a2',
          400: '#6fa086',
          500: '#4e8a6b',
          600: '#3f7157',
          700: '#325a45',
          800: '#1f362a',
          900: '#16261e',
          950: '#101a15',
        },
        // Softened matte rose (calm solid error red)
        rose: {
          50: '#f8efef',
          100: '#f0dddd',
          200: '#e0bbbb',
          300: '#cf9393',
          400: '#c76e6e',
          500: '#b55252',
          600: '#974040',
          700: '#7a3333',
          800: '#3d1c1c',
          900: '#291414',
          950: '#1d0e0e',
        },
        // Solid Matte Charcoal Black Neutral Scale
        slate: {
          50: '#f5f5f5',
          100: '#ececec',
          200: '#dcdcdc',
          300: '#c4c4c4',
          400: '#969696',
          500: '#6e6e6e',
          600: '#4c4c4c',
          700: '#383838',
          800: '#262626',
          850: '#1e1e1e',
          900: '#181818',
          950: '#111111',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
