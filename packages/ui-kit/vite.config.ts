// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { defineConfig, esmExternalRequirePlugin } from 'vite';
import react from '@vitejs/plugin-react';
import dts from 'vite-plugin-dts';
import { resolve } from 'path';

export default defineConfig({
    plugins: [
        react(),
        dts({ insertTypesEntry: true, exclude: ['src/__tests__/**'] }),
        // The externals are declared HERE and not in `rollupOptions.external`. Bundled CommonJS
        // dependencies (`use-sync-external-store`) call `require('react')`, and Rolldown keeps a
        // require of a top-level external as a runtime shim that Next's server bundle throws on
        // ("dynamic usage of require is not supported"). This plugin externalizes the same
        // modules and rewrites those requires into ESM imports; listing them in `external` as
        // well takes precedence and turns the rewrite off.
        esmExternalRequirePlugin({
            external: [
                'react',
                'react-dom',
                'react/jsx-runtime',
                'tailwindcss',
                // The preset's `addBase` plugin: a peer's code, resolved from the consumer's Tailwind.
                'tailwindcss/plugin',
                '@zarel-ai/react',
            ],
        }),
    ],
    build: {
        lib: {
            entry: {
                index: resolve(import.meta.dirname, 'src/index.ts'),
                'tailwind-preset': resolve(import.meta.dirname, 'src/tailwind-preset.ts'),
                color: resolve(import.meta.dirname, 'src/tokens/hsl.ts'),
                'theme-boot': resolve(import.meta.dirname, 'src/theme-boot.ts'),
            },
            formats: ['es'],
        },
    },
});
