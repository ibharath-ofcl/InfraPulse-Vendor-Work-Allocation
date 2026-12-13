/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        infra: {
          navy: '#10243A',           // Deep Infrastructure Navy
          steel: '#24445F',          // Steel Blue
          amber: '#F5A623',          // Construction Amber
          'amber-hover': '#E0921B',
          teal: '#2563EB',           // Primary Royal Blue Accent
          'teal-dark': '#1D4ED8',
          concrete: '#F3F5F6',       // Soft Concrete Background
          white: '#FFFFFF',          // Surface White
          charcoal: '#202B36',       // Text Charcoal
          muted: '#718096',          // Muted Text
          border: '#DCE3E8',         // Border Line
          success: '#219653',        // Success Green
          warning: '#E9A23B',        // Warning Amber
          error: '#D64545',          // Error Red
        },
        navy: {
          950: '#0B1928',
          900: '#10243A', // Primary Deep Infrastructure Navy
          800: '#1B3550',
          700: '#24445F', // Steel Blue
          600: '#325777',
        },
        steel: {
          500: '#24445F',
          600: '#1C374E',
        },
        amber: {
          400: '#FBBF24',
          500: '#F5A623', // Construction Amber
          600: '#E0921B',
        },
        teal: {
          50: '#EFF6FF',
          100: '#DBEAFE',
          200: '#BFDBFE',
          500: '#3B82F6',
          600: '#2563EB',
          700: '#1D4ED8',
        },
        brand: {
          50: '#EFF6FF',
          100: '#DBEAFE',
          200: '#BFDBFE',
          500: '#3B82F6',
          600: '#2563EB',
          700: '#1D4ED8',
        },
        surface: {
          canvas: 'rgb(var(--surface-canvas-rgb) / <alpha-value>)',
          main: 'rgb(var(--surface-canvas-rgb) / <alpha-value>)',
          card: 'rgb(var(--surface-card-rgb) / <alpha-value>)',
          border: 'rgb(var(--surface-border-rgb) / <alpha-value>)',
          hover: 'rgb(var(--surface-hover-rgb) / <alpha-value>)',
        },
        ink: {
          primary: 'rgb(var(--ink-primary-rgb) / <alpha-value>)',
          secondary: 'rgb(var(--ink-secondary-rgb) / <alpha-value>)',
          muted: 'rgb(var(--ink-muted-rgb) / <alpha-value>)',
        },
        status: {
          success: '#219653',
          'success-bg': '#E8F5E9',
          warning: '#E9A23B',
          'warning-bg': '#FFF8E1',
          danger: '#D64545',
          'danger-bg': '#FFEBEE',
          info: '#24445F',
          'info-bg': '#EBF2F7',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        none: '0px',
        sm: '10px',
        DEFAULT: '14px',
        md: '20px',
        lg: '24px',
        xl: '24px',
        '2xl': '24px',
        '3xl': '24px',
        full: '9999px',
      },
      boxShadow: {
        'card': '0 1px 3px 0 rgba(16, 36, 58, 0.05), 0 1px 2px -1px rgba(16, 36, 58, 0.03)',
        'card-hover': '0 6px 16px -2px rgba(16, 36, 58, 0.08), 0 2px 6px -1px rgba(16, 36, 58, 0.04)',
        'elevated': '0 12px 28px -4px rgba(16, 36, 58, 0.12), 0 4px 10px -2px rgba(16, 36, 58, 0.06)',
        'modal': '0 20px 30px -6px rgba(16, 36, 58, 0.20), 0 10px 14px -4px rgba(16, 36, 58, 0.10)',
        'dropdown': '0 10px 15px -3px rgba(16, 36, 58, 0.08), 0 4px 6px -4px rgba(16, 36, 58, 0.04)',
      }
    },
  },
  plugins: [],
}

