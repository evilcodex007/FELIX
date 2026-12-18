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
        rainfall: {
          "0%": { transform: "translateY(-10vh) translateX(0)", opacity: "0" },
          "8%": { opacity: "0.7" },
          "100%": { transform: "translateY(110vh) translateX(-12px)", opacity: "0.05" },
        },
        drift: {
          "0%": { transform: "translate(0, -10vh) rotate(0deg)", opacity: "0" },
          "10%": { opacity: "1" },
          "50%": { transform: "translate(20px, 50vh) rotate(180deg)" },
          "100%": { transform: "translate(-10px, 110vh) rotate(360deg)", opacity: "0.15" },
        },
        glimmer: {
          "0%, 100%": { opacity: "0.15", transform: "scale(0.85)" },
          "50%": { opacity: "0.95", transform: "scale(1.1)" },
        },
        "fade-in-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "pop-in": {
          "0%": { opacity: "0", transform: "scale(0.94)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        snowfall: "snowfall linear infinite",
        "flicker-glow": "flicker-glow 3s ease-in-out infinite",
        rainfall: "rainfall linear infinite",
        drift: "drift ease-in-out infinite",
        glimmer: "glimmer ease-in-out infinite",
        "fade-in-up": "fade-in-up 0.5s cubic-bezier(0.16,1,0.3,1) both",
        "pop-in": "pop-in 0.35s cubic-bezier(0.34,1.56,0.64,1) both",
        shimmer: "shimmer 2.2s linear infinite",
      },
    },
  },
  plugins: [],
};
