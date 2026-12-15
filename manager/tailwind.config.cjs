module.exports = {
  content: ['./src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        night: '#0a0e13', surface: '#121821', surface2: '#19212c', line: '#243041',
        ink: '#e8eef5', muted: '#8d9cb0', pitch: '#3be38b', sky: '#4aa8ff', amber: '#f5b942', red: '#ff5d5d',
      },
      fontFamily: { display: ['"Barlow Condensed"', 'Barlow', 'system-ui', 'sans-serif'], sans: ['Barlow', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'] },
    },
  },
  plugins: [],
};
