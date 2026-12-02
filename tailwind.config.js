/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        imara: {
          green: "#16834A",
          forest: "#116A3D",
          ink: "#17251D",
          muted: "#68776D",
          canvas: "#F6F8F5",
          line: "#E2E8E2",
          wash: "#EAF3EC",
        },
      },
    },
  },
  plugins: [],
};
