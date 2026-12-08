import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#102A43",
        muted: "#627D98",
        accent: "#0F766E",
        gold: "#D6A64F",
        paper: "#F7F8F6"
      },
      boxShadow: { soft: "0 20px 60px rgba(16,42,67,.08)" }
    }
  },
  plugins: []
};
export default config;
