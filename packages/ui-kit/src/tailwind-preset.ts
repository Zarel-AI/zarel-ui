// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';

export const zarelPreset: Partial<Config> = {
    darkMode: 'class',
    theme: {
        extend: {
            fontFamily: {
                // Each role reads a CSS variable, the way every colour already does, so the preset
                // names no face of its own: a theme declares `--font-sans`, `--font-mono` and
                // `--font-serif` (this package's generated `globals.css` declares the brand's three),
                // and a surface that declares none falls back to the system stack instead of to an
                // invalid declaration. The website's next/font sets the same three variables.
                sans: ['var(--font-sans, ui-sans-serif)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
                mono: ['var(--font-mono, ui-monospace)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
                serif: ['var(--font-serif, ui-serif)', 'ui-serif', 'Georgia', 'serif'],
            },
            colors: {
                border: 'hsl(var(--border))',
                input: 'hsl(var(--input))',
                ring: 'hsl(var(--ring))',
                background: 'hsl(var(--background))',
                foreground: 'hsl(var(--foreground))',
                primary: {
                    DEFAULT: 'hsl(var(--primary))',
                    foreground: 'hsl(var(--primary-foreground))',
                },
                secondary: {
                    DEFAULT: 'hsl(var(--secondary))',
                    foreground: 'hsl(var(--secondary-foreground))',
                },
                destructive: {
                    DEFAULT: 'hsl(var(--destructive))',
                    foreground: 'hsl(var(--destructive-foreground))',
                },
                muted: {
                    DEFAULT: 'hsl(var(--muted))',
                    foreground: 'hsl(var(--muted-foreground))',
                },
                accent: {
                    DEFAULT: 'hsl(var(--accent))',
                    foreground: 'hsl(var(--accent-foreground))',
                },
                popover: {
                    DEFAULT: 'hsl(var(--popover))',
                    foreground: 'hsl(var(--popover-foreground))',
                },
                card: {
                    DEFAULT: 'hsl(var(--card))',
                    foreground: 'hsl(var(--card-foreground))',
                },
            },
            borderRadius: {
                lg: 'var(--radius)',
                md: 'calc(var(--radius) - 2px)',
                sm: 'calc(var(--radius) - 4px)',
            },
            keyframes: {
                'fade-in': {
                    '0%': { opacity: '0', transform: 'translateY(8px)' },
                    '100%': { opacity: '1', transform: 'translateY(0)' },
                },
                'slide-in-right': {
                    '0%': { transform: 'translateX(100%)' },
                    '100%': { transform: 'translateX(0)' },
                },
                'slide-out-right': {
                    '0%': { transform: 'translateX(0)' },
                    '100%': { transform: 'translateX(100%)' },
                },
            },
            animation: {
                'fade-in': 'fade-in 0.3s ease-out',
                'slide-in-right': 'slide-in-right 0.3s ease-out',
                'slide-out-right': 'slide-out-right 0.3s ease-in',
            },
        },
    },
    plugins: [
        // Two defaults Tailwind 4 changed from 3, kept as the kit's components were drawn against:
        // a button shows the pointer, and a placeholder takes the contract's muted foreground
        // rather than v4's half-opacity text colour. Here, once, rather than in every surface's
        // Tailwind entry. They are BASE rules, so they reach every button and field on a surface
        // that uses this preset, not only the kit's (see the README).
        plugin((api) => {
            api.addBase({
                'button:not(:disabled):not([aria-disabled="true"]), [role="button"]:not([aria-disabled="true"])': {
                    cursor: 'pointer',
                },
                'input::placeholder, textarea::placeholder': { color: 'hsl(var(--muted-foreground))' },
            });
        }),
    ],
};
