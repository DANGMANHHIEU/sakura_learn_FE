import type { Config } from 'tailwindcss';
import colors from 'tailwindcss/colors';
import plugin from 'tailwindcss/plugin';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        jp: ['"Noto Sans JP"', 'sans-serif'],
      },
      colors: {
        washi: '#FAFAFA',
        torii: colors.rose[600],
        indigoJp: colors.blue[900],
      },
      boxShadow: {
        soft: '0 4px 20px -2px rgba(15, 23, 42, 0.05)',
        card: '0 10px 30px -5px rgba(15, 23, 42, 0.08)',
      },
    },
  },
  plugins: [
    plugin(({ addUtilities }) =>
      addUtilities({
        '.perspective-1000': { perspective: '1000px' },
        '.transform-style-3d': { 'transform-style': 'preserve-3d' },
        '.backface-hidden': { 'backface-visibility': 'hidden', '-webkit-backface-visibility': 'hidden' },
        '.rotate-y-180': { transform: 'rotateY(180deg)' },
      }),
    ),
  ],
} satisfies Config;
