/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        keymart: {
          primary: '#084824',
          deep: '#00401C',
          hover: '#06361B',
          accent: '#649C1C',
          accentHover: '#548516',
          tint: '#F0FDF4',
          border: '#BBF7D0',
          bg: '#F6F7F8',
          surface: '#FFFFFF',
          line: '#E5E7EB',
          text: '#111827',
          muted: '#6B7280',
        },
      },
      boxShadow: {
        bento: '0 2px 12px rgba(8, 72, 36, 0.05)',
        bentoHover: '0 10px 28px rgba(8, 72, 36, 0.10)',
        drawer: '-12px 0 40px rgba(17, 24, 39, 0.14)',
      },
    },
  },
  plugins: [],
};

