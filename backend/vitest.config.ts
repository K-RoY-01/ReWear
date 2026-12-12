import { defineConfig } from 'vitest/config';

export default defineConfig({
  // The frontend's PostCSS/Tailwind config sits at the repository root, and
  // Vite searches upwards from here, finds it, then fails because Tailwind is
  // not a backend dependency. Backend tests render no CSS, so use no plugins.
  css: {
    postcss: { plugins: [] },
  },
  test: {
    environment: 'node',
    globals: false,
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/global-setup.ts'],
    // Integration tests share one PostgreSQL database, so they run in sequence.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ??
        'postgresql://rewear:rewear@127.0.0.1:5432/rewear_test',
      AUTH_SECRET: 'test_secret_0123456789abcdef0123456789abcdef',
      AUTH_TRANSPORT: 'bearer',
      // Force the labelled fallback engine so no network calls are made.
      OPENAI_API_KEY: '',
      CLOUDINARY_CLOUD_NAME: '',
    },
  },
});
