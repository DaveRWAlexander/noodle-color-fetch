import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.js'],
    coverage: {
      provider: 'v8',
      include: ['app/js/**/*.js'],
      exclude: ['app/js/main.js', 'app/js/grownup.js'], // DOM wiring, covered by the end-to-end tests
      thresholds: { lines: 90, functions: 90, branches: 85, statements: 90 },
    },
  },
});
