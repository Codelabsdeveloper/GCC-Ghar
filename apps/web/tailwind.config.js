/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          50: "#E8EEF5",
          100: "#D3DEEB",
          700: "#1E446F",
          800: "#17365D",
          900: "#102743",
        },
        orange: {
          DEFAULT: "#FF8C00",
          dark: "#E07B00",
        },
        cream: "#FFF8EF",
        canvas: "#F7F9FC",
        ink: "#1F2937",
        line: "#E4E9F2",
        success: "#198754",
        danger: "#DC3545",
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        card: "0 16px 40px rgba(23, 54, 93, 0.08)",
      },
      borderRadius: {
        card: "22px",
      },
    },
  },
  plugins: [],
};
