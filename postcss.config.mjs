const config = {
  plugins: {
    "@tailwindcss/postcss": {},
    // After Tailwind: plain-colour fallbacks for color-mix() on older Safari (older iPhones),
    // where see-through tiles otherwise turn solid. See the file for details.
    "./postcss-color-mix-fallback.cjs": {},
  },
};

export default config;
