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
          950: '#FFFFFF', // page ground (white, as on the path home)
          900: '#FFFFFF', // panels
          850: '#F7FBF5',
          800: '#F1F9EC', // garden-tint
          700: '#E8EDE6',
          600: '#E3EADF', // line
        },
        // Ash -> text. 200 is the darkest (primary text); 600 is the dimmest and still passes AA
        // (>= 4.5:1) on cream and on white panels. Do not lighten.
        ash: {
          200: '#2E3A31', // ink
          300: '#3A4A3F',
          400: '#5B695F', // muted
          500: '#5B695F',
          600: '#5B695F',
        },
        // Forge -> primary action green (leaf). 500 is the fill; 400 and 300 are the dark greens used
        // for text and hover text; 700/600 are the darker button edge.
        forge: {
          700: '#25994F', // leaf edge
          600: '#33AC5C',
          500: '#3DBE6B', // leaf fill
          400: '#1C7A3F', // text / hover text on light
          300: '#15602F',
        },
        // Gold -> honey. 700-500 are fills / borders / washes; 400-100 are dark honey TEXT shades
        // (100 darkest). Text on honey fills uses ash-200.
        gold: {
          700: '#E0A21A',
          600: '#F0B72E',
          500: '#FFC93C', // honey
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
          800: '#E3EADF', // line
          700: '#CBD5C8',
          600: '#A9B7AB',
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
