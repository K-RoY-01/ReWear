/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: '#285C43',
          50: '#F1F6F2',
          100: '#E6EFE8',
          200: '#C9DDD1',
          300: '#A3C4AF',
          400: '#6E9C81',
          500: '#417659',
          600: '#285C43',
          700: '#1F4A36',
          800: '#183D2D',
          900: '#102A1F',
        },
        sage: {
          DEFAULT: '#E6EFE8',
          deep: '#D6E5DA',
        },
        cream: {
          DEFAULT: '#FAF8F2',
          deep: '#F3EFE5',
        },
        ink: {
          DEFAULT: '#252B28',
          soft: '#3D4642',
        },
        muted: {
          DEFAULT: '#737B75',
          light: '#9AA19B',
        },
        peach: {
          DEFAULT: '#E9A78E',
          100: '#FBEDE7',
          200: '#F4D3C6',
          600: '#C97F62',
        },
        line: {
          DEFAULT: '#E6E8E3',
          strong: '#D6DAD3',
        },
        clay: '#B4703F',
        sky: '#5C7E93',
      },
      fontFamily: {
        serif: ['"DM Serif Display"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      /*
       * Tailwind 3 has no `4.5` step: the scale jumps 3.5 → 4 → 5, so `h-4.5 w-4.5` compiled to
       * nothing at all. On the sign-in checkbox — which uses `appearance-none` — that removed the
       * element's only size, and "Remember me" rendered as a dot instead of a box. Defining the
       * step here fixes every `4.5` in the codebase at once.
       */
      spacing: {
        '4.5': '1.125rem',
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.125rem',
        '3xl': '1.5rem',
        '4xl': '2rem',
      },
      boxShadow: {
        card: '0 1px 2px rgba(37, 43, 40, 0.04), 0 8px 24px -12px rgba(37, 43, 40, 0.10)',
        lift: '0 18px 40px -24px rgba(24, 61, 45, 0.35), 0 2px 6px rgba(37, 43, 40, 0.05)',
        soft: '0 1px 2px rgba(37, 43, 40, 0.05)',
      },
      transitionTimingFunction: {
        editorial: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(10px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(0.97)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        'slide-in-right': {
          from: { opacity: '0', transform: 'translateX(16px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.35s ease both',
        'fade-up': 'fade-up 0.5s cubic-bezier(0.22, 1, 0.36, 1) both',
        'scale-in': 'scale-in 0.18s cubic-bezier(0.22, 1, 0.36, 1) both',
        'slide-in-right': 'slide-in-right 0.25s cubic-bezier(0.22, 1, 0.36, 1) both',
      },
      aspectRatio: {
        portrait: '3 / 4',
        editorial: '4 / 5',
      },
    },
  },
  plugins: [],
};
