import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        forge: {
          ink: "#09090d",
          panel: "#111116",
          violet: "#8b5cf6",
          blue: "#61a7ff",
        },
      },
    },
  },
  plugins: [],
};

export default config;
