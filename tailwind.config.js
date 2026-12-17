/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./companion.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Static fallbacks; the live palette is applied at runtime via CSS
        // custom properties written by the theme engine (see src/themes).
        felix: {
          burgundy: "#5c1a1a",
          "burgundy-dark": "#3a0f0f",
          forest: "#1f3d2b",
          "forest-dark": "#13271b",
          gold: "#d4a24c",
          cream: "#f3e6d8",
          brown: "#4a3528",
          orange: "#c97b3c",
        },
      },
      fontFamily: {
        display: ["'Fraunces'", "serif"],
        body: ["'Inter'", "sans-serif"],
      },
      boxShadow: {
        window: "0 20px 60px -15px rgba(0,0,0,0.55), 0 2px 8px rgba(0,0,0,0.25)",
        dock: "0 10px 40px -10px rgba(0,0,0,0.5)",
      },
      backdropBlur: {
        xs: "2px",
      },
      keyframes: {
        snowfall: {
          "0%": { transform: "translateY(-10vh) translateX(0)", opacity: "0" },
          "10%": { opacity: "1" },
          "100%": { transform: "translateY(110vh) translateX(20px)", opacity: "0.2" },
        },
        "flicker-glow": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.75" },
        },
      },
      animation: {
        snowfall: "snowfall linear infinite",
        "flicker-glow": "flicker-glow 3s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
