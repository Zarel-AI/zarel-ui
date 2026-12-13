// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
    plugins: [react()],
    test: {
        environment: 'jsdom',
        globals: true,
        setupFiles: ['./src/__tests__/setup.ts'],
        include: ['src/__tests__/**/*.test.{ts,tsx}'],
        /*
         * A budget somebody chose, rather than vitest's default.
         *
         * MEASURED 2026-08-28, after removing the artificial waits that were the real cost —
         * see the header of `src/__tests__/sort/sort-header.test.tsx`. What remains is real render
         * work, and no timeout value makes real work immune to a saturated machine:
         *
         *   sort-header.test.tsx, whole file, alone      ...  279 ms  (was 1143 ms)
         *   its slowest test, alone                      ...  ~150 ms
         *   that test, machine at 200% CPU               ...  3816-4512 ms over three runs
         *
         * So the default 5000 ms leaves 10-20% margin on a loaded runner for a test that needs
         * 150 ms of work — which is not a budget, it is a coin flip. 15000 ms is over 3x the worst
         * measured figure, and a test that is genuinely hung still reports in fifteen seconds
         * rather than never. Raising this ALONE would have been waiting longer for a race; removing
         * the race alone would have left the margin decided by whoever picked vitest's default.
         */
        testTimeout: 15_000,
    },
});
