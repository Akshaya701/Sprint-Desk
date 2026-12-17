/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#25243A',
        muted: '#85849A',
        lavender: '#7869E8',
        canvas: '#F7F7FB',
      },
      fontFamily: {
        sans: ['DM Sans', 'sans-serif'],
        display: ['Manrope', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 12px 34px rgba(36, 34, 67, 0.06)',
        card: '0 4px 18px rgba(36, 34, 67, 0.045)',
      },
    },
  },
  plugins: [],
}
