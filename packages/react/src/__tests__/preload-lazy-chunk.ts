// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Make a lazily-chunked renderer READY before a test starts waiting for it.
 *
 * `MarkdownDisplay` renders `React.lazy(() => import('./markdown-preview'))` inside a `<Suspense>`
 * (`src/primitives/types/markdown.tsx:13`), and that chunk pulls in `react-markdown` and its
 * plugins. The first render in a suite therefore pays for loading, transforming and evaluating
 * that whole subtree, and `findBy*` sits on testing-library's 1 s default while it happens.
 *
 * Measured: the two markdown suites passed alone and reddened 2 of 4 barrier runs, i.e. exactly
 * when the machine was busy running eleven other workspaces. That is not a flaky component — it is
 * a real wait being timed by a clock that has nothing to do with the thing under test.
 *
 * **The fix is not a bigger timeout, and the issue behind it says so in its own guard-rail: "la solución no puede
 * ser subir el número hasta que deje de fallar."** A raised timeout keeps the race and moves the
 * threshold; the suite still measures machine load, just less often, and the next slower CI runner
 * puts it back. What removes the race is doing the loading BEFORE the clock starts: import the
 * chunk in `beforeAll`, so by the time `React.lazy` calls the same specifier the module registry
 * already holds it and `<Suspense>` resolves within a microtask.
 *
 * Verified by lowering the assertion's timeout to 50 ms — far below any honest load time. Without
 * this preload that fails every run; with it, it passes. The control is deterministic, unlike the
 * flake it fixes.
 *
 * Not in `setup.ts`: this would then be paid by all 47 test files, most of which never render
 * markdown. The cost belongs to the suites that need it.
 */

/**
 * Resolve the markdown preview chunk. Call from `beforeAll` in any suite that waits on
 * `MarkdownDisplay` output. The specifier must stay identical to the one in
 * `src/primitives/types/markdown.tsx` so both resolve to the same module registry entry — a
 * different-but-equivalent path would load a second copy and preload nothing.
 */
export async function preloadMarkdownPreview(): Promise<void> {
    await import('../primitives/types/markdown-preview.js');
}
