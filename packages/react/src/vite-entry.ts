// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The entry `vite build` bundles: the package's root, and the stylesheet that makes the build extract `dist/react.css`, published as
// `@zarel-ai/react/styles.css`. This module never loads the stylesheet at run time (a host imports it, SSR-safe). It is
// the bundler's alone, and no declaration is written for it: `index.ts` is what a customer's types read, and a side-effect import
// of a `.css` file in them is one a customer's TypeScript cannot resolve.
import './styles.css';
export * from './index.js';
