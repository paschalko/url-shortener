/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      // The page itself is as quiet as a cabin wall. All the colour comes from
      // the sky in the window, so there is no brand accent in here on purpose.
      colors: {
        ink: "#15171a",
        soft: "#5d636b",
        wall: "#eceef0",
        line: "#d5d9de",
        edge: "#858c95",
        sky: "#3a72bd",
        good: "#1c6b3c",
        warn: "#8a4f00",
        danger: "#a3231b",
      },
      fontFamily: {
        sans: ["Instrument Sans Variable", "system-ui", "sans-serif"],
      },
      boxShadow: {
        float: "0 1px 2px rgb(20 30 45 / 0.08), 0 18px 40px -18px rgb(20 30 45 / 0.28)",
        pass: "0 2px 4px rgb(15 25 45 / 0.12), 0 36px 50px -18px rgb(15 25 45 / 0.42)",
      },
    },
  },
  plugins: [],
};
