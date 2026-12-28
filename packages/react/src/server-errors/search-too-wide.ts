// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The one reading of the engine's refusal of a search over sealed values that reaches too many records
// (`search_too_wide`, ADR-0153 Amendment 20). The list and the reference picker both tell it in words.

/** True when `err` is the engine's refusal of a search that looked at more records than it may. */
export function isSearchTooWide(err: unknown): boolean {
    // By name and not `instanceof`, as the default mapper: the SDK may ship as CommonJS beside this bundle.
    return err instanceof Error && err.name === 'ZarelAPIError' && (err as { code?: string }).code === 'search_too_wide';
}
