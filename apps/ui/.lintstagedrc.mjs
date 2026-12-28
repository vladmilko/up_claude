const config = {
  '*.{js,jsx,mjs,ts,tsx}': 'eslint',
  // Функция, а не строка: иначе lint-staged допишет имена файлов и vitest
  // запустит только совпавшие с ними тесты.
  '{src,test}/**/*.{ts,tsx}': () => 'npm run test:cov',
};

export default config;
