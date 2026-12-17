import os from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: ['./tests/globalSetup.js'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      NODE_ENV: 'test',
      RATE_LIMIT_PER_MINUTE: '100000',
      LOGIN_RATE_LIMIT_PER_15MIN: '100000',
      SESSION_IDLE_MINUTES: '30',
      LOST_EMAIL_RECIPIENT: '',
      PHOTO_ARCHIVE_DIR: '',
      PHOTO_DIR: path.join(os.tmpdir(), 'tms-test-photos'),
    },
  },
});
