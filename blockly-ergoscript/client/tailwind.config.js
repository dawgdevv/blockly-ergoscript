/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ergo: {
          primary: "#ff5722",
          secondary: "#1e1e1e",
          dark: "#121212",
          light: "#2d2d2d",
          accent: "#e94560",
        },
      },
    },
  },
  plugins: [],
};
