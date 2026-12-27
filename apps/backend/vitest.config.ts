import MagicString from 'magic-string';
import { defineConfig, type Plugin } from 'vitest/config';

// Для DI компилятор добавляет `typeof X === "undefined" ? Object : X` на каждый
// параметр конструктора. Это не наш код, тестами вторую ветку не покрыть,
// поэтому исключаем из покрытия только эту конструкцию.
const ignoreDecoratorMetadata: Plugin = {
  name: 'ignore-decorator-metadata-coverage',
  enforce: 'post',
  transform(code) {
    const source = new MagicString(code);
    for (const match of code.matchAll(
      /typeof (\w+) === "undefined" \? Object/g,
    )) {
      source.prependLeft(match.index, '/* v8 ignore next */ ');
    }
    if (!source.hasChanged()) return;
    return {
      code: source.toString(),
      map: source.generateMap({ hires: true }),
    };
  },
};

export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`. Requires Vite 8, which ships this option.
  resolve: { tsconfigPaths: true },
  plugins: [ignoreDecoratorMetadata],
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // Сгенерированный код и связывание модулей без логики.
      exclude: [
        'src/generated/**',
        'src/**/*.spec.ts',
        'src/**/*.module.ts',
        'src/main.ts',
      ],
      thresholds: { statements: 95, branches: 95, functions: 95, lines: 95 },
    },
  },
});
