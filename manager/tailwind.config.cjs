// Jetons du design system The Gunners Fuse (mode nuit)
module.exports = {
  content: ['./src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#131A3A', deep: '#0B1029', tile: '#33437E', echo: '#34427A', chalk: '#5666A8',
        cream: '#F6F2E8', yellow: '#F2E58F', red: '#D7202F', reddeep: '#A9131F',
        ink: '#F6F2E8', muted: '#AEB3CF', line: '#2C3566', surface: '#1B2450',
        // alias hérités, gardés pour la compatibilité des écrans
        night: '#131A3A', surface2: '#33437E', pitch: '#F2E58F', sky: '#F2E58F', amber: '#F2E58F',
      },
      fontFamily: {
        display: ['Anton', 'Impact', 'system-ui', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      borderRadius: { tile: '22px', board: '28px' },
      boxShadow: { soft: '0 22px 48px rgba(11,16,41,.35), 0 4px 12px rgba(11,16,41,.2)' },
    },
  },
  plugins: [],
};
