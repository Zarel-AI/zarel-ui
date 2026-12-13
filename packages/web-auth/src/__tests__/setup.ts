// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// `/vitest`, not the bare entry. The generic import registers the MATCHERS at runtime but not
// their TYPE augmentation for vitest's `Assertion`, so `toBeInTheDocument` type-checked only
// while an older vitest happened to widen it. Under vitest 5 the build fails with TS2339 on
// every jest-dom matcher, which is the augmentation being missing rather than the matcher.
import '@testing-library/jest-dom/vitest';
