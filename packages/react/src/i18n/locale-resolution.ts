// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-045 T035 — single canonical helpers for resolving / reading /
 * writing localized fields. Replaces the three duplicated `resolveLabel`
 * copies (role-list, flow-list) and the `as Record<…>` casts
 * in form bodies (flow-form).
 *
 * All four helpers tolerate `LocalizedContent | undefined` so callers
 * never index into `undefined`.
 */
import type { LocalizedContent } from '../forms/types.js';

type LocaleBlock = { readonly label?: string; readonly description?: string };

function asMap(i18n: LocalizedContent | undefined): Record<string, LocaleBlock | undefined> {
    return (i18n ?? {}) as Record<string, LocaleBlock | undefined>;
}

/** Active-locale → 'en' → caller-supplied fallback. */
export function resolveLabel(
    i18n: LocalizedContent | undefined,
    locale: string,
    fallback: string,
): string {
    const map = asMap(i18n);
    const block = (Object.prototype.hasOwnProperty.call(map, locale) ? map[locale] : undefined);
    if (block?.label) return block.label;
    const en = map['en'];
    if (en?.label) return en.label;
    return fallback;
}

/** Read one locale's label/description; missing → ''. */
export function localizedField(
    value: LocalizedContent | undefined,
    locale: string,
    key: 'label' | 'description',
): string {
    const block = (Object.prototype.hasOwnProperty.call(asMap(value), locale) ? asMap(value)[locale] : undefined);
    return block?.[key] ?? '';
}

/** Immutable writer; preserves all unchanged locales. */
export function setLocalizedField(
    value: LocalizedContent | undefined,
    locale: string,
    key: 'label' | 'description',
    val: string,
): LocalizedContent {
    const map = asMap(value);
    const block = { ...((Object.prototype.hasOwnProperty.call(map, locale) ? map[locale] : undefined) ?? {}), [key]: val };
    return { ...map, [locale]: block } as LocalizedContent;
}

/** Runtime locale list: row's keys ∪ active locale, insertion-ordered. */
export function localesToRender(
    value: LocalizedContent | undefined,
    activeLocale: string,
): ReadonlyArray<string> {
    const map = asMap(value);
    const out: string[] = [];
    const seen = new Set<string>();
    for (const k of Object.keys(map)) {
        if (!seen.has(k)) { seen.add(k); out.push(k); }
    }
    if (!seen.has(activeLocale)) { out.push(activeLocale); }
    return out;
}
