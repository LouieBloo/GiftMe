import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    env: {
      JWT_SECRET: 'test-secret-do-not-use',
      NODE_ENV: 'test'
    },
    coverage: {
      provider: 'v8',
      include: ['src/**', 'routes/**', 'config/**']
    }
  }
});
