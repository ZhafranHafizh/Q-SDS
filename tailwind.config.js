/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Palet Warna Resmi (GitHub Light + ADF Blue) - ui-ux-guidelines.md
        'pure-white': '#FFFFFF',
        'canvas-gray': '#F6F8FA',
        'subtle-border': '#D0D7DE',
        'border-hover': '#8C959F',
        'text-primary': '#1F2328',
        'text-secondary': '#656D76',
        'adf-blue': '#24338A',
        'adf-blue-hover': '#1B2773',
        // Alias token netral untuk kemudahan komponen
        surface: {
          canvas: '#F6F8FA',
          card: '#FFFFFF',
          hover: '#EAEFF2',
          active: '#F3F4F6',
          border: '#D0D7DE',
          'border-hover': '#8C959F'
        },
        text: {
          primary: '#1F2328',
          secondary: '#656D76',
          muted: '#8C959F',
        },
        accent: {
          blue: '#24338A',
          'blue-hover': '#1B2773',
          orange: '#E9543B',
          'orange-hover': '#D8432A',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace']
      },
      screens: {
        'print': { 'raw': 'print' },
      }
    },
  },
  plugins: [],
}
