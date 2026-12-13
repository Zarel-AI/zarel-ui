// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import dts from 'vite-plugin-dts';
import { resolve } from 'path';

export default defineConfig({
    plugins: [
        react(),
        dts({ insertTypesEntry: true, exclude: ['src/__tests__/**'] }),
    ],
    build: {
        lib: {
            entry: {
                index: resolve(import.meta.dirname, 'src/index.ts'),
            },
            formats: ['es'],
        },
        rollupOptions: {
            external: [
                'react',
                'react-dom',
                'react/jsx-runtime',
                '@zarel-ai/react',
                '@zarel-ai/sdk',
            ],
        },
    },
});
