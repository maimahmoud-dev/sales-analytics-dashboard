/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        night: '#0d1117',
        slate2: '#161b22',
        line: '#232b36',
        mint: '#34d399',
        sky: '#38bdf8',
        amber: '#fbbf24',
        rose: '#fb7185',
        violet: '#a78bfa'
      },
      fontFamily: {
        sans: ['Inter', 'Cairo', 'system-ui', 'sans-serif'],
        display: ['Inter', 'Cairo', 'system-ui', 'sans-serif']
      }
    }
  },
  plugins: []
};
