// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { StorybookConfig } from '@storybook/react-vite';

// Spec-044 T004 — Storybook config for @zarel-ai/react. Story glob covers both
// component-level stories under src/ and the smoke story bundled here under
// .storybook/stories/.
//
// ADDONS ARE ONE, NOT THREE, SINCE STORYBOOK 9. `addon-essentials` and
// `addon-interactions` stopped being published at 8.6.14 — their contents moved
// into the `storybook` core package, so listing them here is not a version to
// bump but a name that no longer resolves. a11y is still its own addon and is
// the only one that stays. Essentials' panels (controls, actions, viewport,
// backgrounds) and the interactions panel are present without being named.
const config: StorybookConfig = {
    framework: {
        name: '@storybook/react-vite',
        options: {},
    },
    stories: [
        '../src/**/*.stories.@(ts|tsx)',
        './stories/**/*.stories.@(ts|tsx)',
    ],
    addons: [
        '@storybook/addon-a11y',
    ],
    typescript: {
        check: false,
    },
};

export default config;
