export default {
  // Функция, а не строка: иначе lint-staged допишет имена файлов и vitest
  // запустит только совпавшие с ними тесты.
  '{src,test,scripts}/**/*.ts': [
    'oxlint --type-aware',
    () => 'npm run test:cov',
  ],
};
