/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        void: '#0a0a0f',
        surface: '#12121a',
        panel: '#181824',
        epink: '#ff2d95',
        ngreen: '#39ff14',
        magenta: '#ff00ff',
        qorange: '#ff6b00',
        qyellow: '#ffff00',
      },
      fontFamily: {
        display: ['Orbitron', 'Space Grotesk', 'sans-serif'],
        heading: ['Space Grotesk', 'sans-serif'],
        sans: ['Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        'neon-pink': '0 0 22px rgba(255, 45, 149, 0.35)',
        'neon-green': '0 0 22px rgba(57, 255, 20, 0.3)',
        'neon-magenta': '0 0 24px rgba(255, 0, 255, 0.35)',
        'neon-orange': '0 0 22px rgba(255, 107, 0, 0.3)',
      },
    },
  },
  plugins: [],
}
