/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      // System fonts jump from bold straight to black; headings want bold.
      fontWeight: { extrabold: "700" },
      colors: {
        primary: "var(--color-primary)",
      },
    },
  },
  plugins: [],
};
