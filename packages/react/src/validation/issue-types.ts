// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 — structured validation issue shape. The form compiler emits
// these instead of resolved English strings; library form components and
// hosts translate them at the display site via translateIssue(issue, t).

/**
 * Structured validation error produced by the form compiler.
 *
 * @public
 */
export interface ValidationIssue {
    /** Translation key referring to the validation message (e.g., 'validation.required'). */
    key: string;
    /** Parameters substituted into the template at translation time. */
    params?: Record<string, string | number>;
}
