/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        // Pippin: a rounded, friendly display face for headings and controls; a soft humanist sans for prose.
        display: ['Fredoka', '"Trebuchet MS"', 'system-ui', 'sans-serif'],
        sans: ['Nunito', '"Segoe UI"', 'system-ui', 'sans-serif'],
      },
      // The token NAMES below (soot, ash, forge, gold, ember, iron) predate the rebrand and are kept so
      // the ~1,100 existing class uses keep working. Their VALUES are the Pippin light theme, so the
      // scales run "inverted" relative to the old dark theme: soot-950 is now the lightest surface,
      // and ash-200 is now the darkest text. Rename them in a later cleanup PR.
      colors: {
        // Soot -> surfaces. Cream and oat, warm, never cool grey.
        soot: {
          950: '#FFFCF5', // cream-50: page ground
          900: '#FFFFFF', // panels
          850: '#FBF7EC',
          800: '#F6F0E3', // oat-100
          700: '#EFE7D6',
          600: '#E4D9C4', // oat-300
        },
        // Ash -> text. 200 is the darkest (primary text); 600 is the dimmest and still passes AA
        // (>= 4.5:1) on cream and on white panels. Do not lighten.
        ash: {
          200: '#453A32', // bark-800
          300: '#54483F',
          400: '#625547',
          500: '#6E6054',
          600: '#76675A',
        },
        // Forge -> primary action green (leaf). 500 is the fill; 400 and 300 are the dark greens used
        // for text and hover text; 700/600 are the darker button edge.
        forge: {
          700: '#2F9E54', // leaf-700: button bottom edge
          600: '#3AAE5E',
          500: '#43BE6C', // leaf-500: fill
          400: '#23773D', // text / hover text on light
          300: '#1B5E31',
        },
        // Gold -> honey. 700-500 are fills / borders / washes; 400-100 are dark honey TEXT shades
        // (100 darkest). Text on honey fills uses ash-200.
        gold: {
          700: '#E0A22A',
          600: '#EDB03A',
          500: '#FFC24B', // honey-400
          400: '#8A5E0C',
          300: '#744E08',
          200: '#5E3F06',
          100: '#4A3205',
        },
        // Ember -> sky: the "live / hot" marker colour. 400 is the dark text shade.
        ember: {
          700: '#48B8F0',
          600: '#48B8F0',
          500: '#48B8F0', // sky-400
          400: '#17678F',
          300: '#4FB4E6',
        },
        // Iron -> hairlines and rules.
        iron: {
          800: '#E4D9C4', // oat-300
          700: '#D3C5A8',
          600: '#B3A387',
        },
        // The app uses Tailwind's green/red/neutral/yellow/amber for correct/wrong feedback and a few
        // surfaces. They were authored for a dark theme, so the scales are inverted here too: low
        // numbers (100-400) are dark text shades, 900/950 are light washes, 500/600 are fills.
        green: {
          100: '#14532D', 200: '#166534', 300: '#1A6B38', 400: '#1D7A41',
          500: '#43BE6C', 600: '#43BE6C', 700: '#2F9E54',
          900: '#D5F0DF', 950: '#E8F7EE',
        },
        red: {
          100: '#7A1F15', 200: '#8E2A1E', 300: '#A33426', 400: '#B23A2B',
          500: '#F2665A', 600: '#F2665A', 700: '#F2665A',
          900: '#FADAD5', 950: '#FDECE9',
        },
        neutral: {
          700: '#D3C5A8', 800: '#F6F0E3', 900: '#FFFFFF', 950: '#FFFCF5',
        },
        purple: { 400: '#6B3FA0', 500: '#8B5CC8', 900: '#E6DAF5', 950: '#F2EBFA' },
        yellow: { 400: '#8A5E0C', 500: '#FFC24B' },
        amber: { 100: '#4A3205', 400: '#8A5E0C', 500: '#FFC24B' },
      },
      borderRadius: {
        // Friendly, rounded corners.
        DEFAULT: '10px',
        sm: '6px',
        md: '10px',
        lg: '14px',
        xl: '16px',
        '2xl': '20px',
        '3xl': '24px',
      },
      letterSpacing: {
        forge: '0.01em',
      },
    },
  },
  plugins: [],
}
