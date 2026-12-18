import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tests/unit/**/*.test.js'], environment: 'node',
  reporters: ['default', 'junit'], outputFile: { junit: 'reports/vitest.xml' },
} });
