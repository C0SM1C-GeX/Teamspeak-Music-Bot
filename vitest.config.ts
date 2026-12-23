import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // `tsc` emits compiled test files into dist; only run tests from source.
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
