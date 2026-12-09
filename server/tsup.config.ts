import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { 'bin/www': 'bin/www.ts' },
  outDir: 'dist',
  format: 'esm',
  platform: 'node',
  target: 'node22',
  clean: true,
  sourcemap: true,
  // The workspace package ships as TypeScript source, so it must be bundled into the output.
  noExternal: ['@giftme/shared']
});
