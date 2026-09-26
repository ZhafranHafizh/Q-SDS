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
        // Palet Warna Resmi (Nike Palette) - ui-ux-guidelines.md
        'nike-black': '#000000',
        'cod-gray': '#111111',
        'cod-gray-hover': '#222222',
        'neutral-border': '#262626',
        'neutral-border-hover': '#404040',
        'mercury': '#E5E5E5',
        'nike-orange': '#E9543B',
        'nike-orange-hover': '#D8432A',
        // Alias token netral untuk kemudahan komponen
        surface: {
          canvas: '#000000',
          card: '#111111',
          hover: '#222222',
          active: '#1A1A1A',
          border: '#262626',
          'border-hover': '#404040'
        },
        text: {
          primary: '#FFFFFF',
          secondary: '#E5E5E5',
          muted: '#888888',
        },
        accent: {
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
