/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      // Borrowed from airport signs: near-black on yellow, on a cool grey.
      colors: {
        ink: "#14181f",
        muted: "#4a5361",
        line: "#c9d0da",
        page: "#eef1f5",
        sign: { DEFAULT: "#ffc820", dark: "#f2b600" },
        danger: "#b3261e",
      },
      fontFamily: {
        sans: ["Barlow", "system-ui", "sans-serif"],
        mono: ["B612 Mono", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
