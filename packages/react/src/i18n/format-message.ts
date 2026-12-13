// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 — {var} substitution helper used by every translation site.
// Missing variables stay literal in the output and emit one dev warning
// per missing variable per render (FR-008).

const warnedMissingVars = new Set<string>();

/**
 * Replace `{name}` placeholders in `template` with values from `vars`.
 * Unmatched placeholders remain literal and emit a single dev-mode warning
 * (deduplicated per `template:name` pair).
 *
 * Escape `{` / `}` literals as `{{` / `}}` in the template if needed (rare).
 */
export function formatMessage(
    template: string,
    vars?: Record<string, string | number>,
): string {
    if (!template) return template;

    return template.replace(/\{\{|\}\}|\{([a-zA-Z][a-zA-Z0-9]*)\}/g, (match, name?: string) => {
        if (match === '{{') return '{';
        if (match === '}}') return '}';
        const value = (vars != null && Object.prototype.hasOwnProperty.call(vars, name as string) ? vars[name as string] : undefined);
        if (value === undefined) {
            if (process.env.NODE_ENV !== 'production') {
                const dedupeKey = `${template}:${name}`;
                if (!warnedMissingVars.has(dedupeKey)) {
                    warnedMissingVars.add(dedupeKey);
                    // eslint-disable-next-line no-console
                    console.warn(
                        `[@zarel-ai/react] Missing interpolation variable {${name}} for template: ${template}`,
                    );
                }
            }
            return match;
        }
        return String(value);
    });
}

/**
 * Test-only reset of the module-level missing-variable dedup set. Not
 * exported from the package index. Tests import via the direct module path.
 *
 * @internal
 */
export function __resetFormatMessageWarnings(): void {
    warnedMissingVars.clear();
}
