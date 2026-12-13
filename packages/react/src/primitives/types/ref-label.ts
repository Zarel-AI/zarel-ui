// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// ADR-0134 — typed accessors for the `ref_labels` sidecar shape (`RefLabel` =
// `string | Array<string | null>`). Centralizes the single-vs-array narrowing so
// consumers never hand-check `typeof` / `Array.isArray` (see reference.tsx,
// reference-input.tsx). The union is the wire contract; these keep its handling
// in one place.

import type { RefLabel } from '@zarel-ai/sdk';

/** The label for a single `reference` value, or `undefined` when absent.
 *  An intentionally-blank label (`''`) is preserved (not treated as absent), so
 *  callers don't fall through to the `entity#id` fallback for a blank display value. */
export function singleRefLabel(label: RefLabel | undefined): string | undefined {
    return typeof label === 'string' ? label : undefined;
}

/** The label for the i-th value of a `reference[]`, or `undefined` when absent
 *  (out of range, `null` = target not visible, or a non-array `RefLabel`). */
export function refLabelAt(label: RefLabel | undefined, index: number): string | undefined {
    if (!Array.isArray(label)) return undefined;
    const at = label[index];
    return typeof at === 'string' ? at : undefined;
}
