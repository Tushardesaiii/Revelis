/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        app: {
          black: '#030406',
          surface: '#0B0D12',
          card: '#11131A',
          stroke: '#2A2D36',
          'bright-stroke': '#3D4252',
        },
        text: {
          primary: '#F6F7FB',
          secondary: '#A7ACBA',
          muted: '#6D7280',
        },
        neon: {
          pink: '#FF3E9E',
          'hot-pink': '#F556B2',
          blue: '#2C7BFF',
          cyan: '#45C7FF',
          purple: '#8F5CFF',
          violet: '#B05CFF',
        },
        status: {
          success: '#32E875',
          warning: '#FFB84D',
          danger: '#FF3B5F',
        },
      },
      borderRadius: {
        chip: '18px',
        button: '28px',
        card: '24px',
        sheet: '32px',
      },
      fontSize: {
        hero: ['52px', { lineHeight: '60px', fontWeight: '700' }],
        section: ['32px', { lineHeight: '40px', fontWeight: '600' }],
        body: ['17px', { lineHeight: '24px', fontWeight: '400' }],
        caption: ['13px', { lineHeight: '18px', fontWeight: '400' }],
        cta: ['20px', { lineHeight: '28px', fontWeight: '600' }],
      },
      spacing: {
        '4.5': '18px',
        '7': '28px',
        '15': '60px',
      },
    },
  },
  plugins: [],
};
