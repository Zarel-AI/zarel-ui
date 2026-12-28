// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-045 T036 — locale-resolution module unit tests.
 */
import { describe, expect, it } from 'vitest';
import {
    resolveLabel,
    localizedField,
    setLocalizedField,
    localesToRender,
} from '../../i18n/locale-resolution.js';
import type { LocalizedContent } from '../../forms/types.js';

const ROW: LocalizedContent = {
    en: { label: 'English label', description: 'English description' },
    es: { label: 'Etiqueta', description: 'Descripción' },
} as LocalizedContent;

describe('resolveLabel', () => {
    it('returns the active-locale label when present', () => {
        expect(resolveLabel(ROW, 'es', 'fallback')).toBe('Etiqueta');
    });

    it('falls back to \'en\' when the active locale has no label', () => {
        const r: LocalizedContent = { en: { label: 'EN' } } as LocalizedContent;
        expect(resolveLabel(r, 'es', 'fallback')).toBe('EN');
    });

    it('returns the caller fallback when neither locale nor en has a label', () => {
        expect(resolveLabel({} as LocalizedContent, 'es', 'fallback')).toBe('fallback');
    });

    it('tolerates undefined input', () => {
        expect(resolveLabel(undefined, 'es', 'fallback')).toBe('fallback');
    });
});

describe('localizedField', () => {
    it('reads label / description for the requested locale', () => {
        expect(localizedField(ROW, 'en', 'label')).toBe('English label');
        expect(localizedField(ROW, 'es', 'description')).toBe('Descripción');
    });

    it('returns \'\' when the locale or key is missing', () => {
        expect(localizedField(ROW, 'pt', 'label')).toBe('');
        expect(localizedField({ en: {} } as LocalizedContent, 'en', 'label')).toBe('');
    });

    it('tolerates undefined input', () => {
        expect(localizedField(undefined, 'en', 'label')).toBe('');
    });
});

describe('setLocalizedField', () => {
    it('returns a new object with the field set; original unchanged', () => {
        const updated = setLocalizedField(ROW, 'es', 'label', 'Nuevo');
        expect(updated.es?.label).toBe('Nuevo');
        // Original immutable.
        expect(ROW.es?.label).toBe('Etiqueta');
    });

    it('preserves unchanged locales', () => {
        const updated = setLocalizedField(ROW, 'es', 'description', 'Otra');
        expect(updated.en).toEqual(ROW.en);
        expect(updated.es?.label).toBe(ROW.es?.label);
        expect(updated.es?.description).toBe('Otra');
    });

    it('creates a new locale block when absent', () => {
        const updated = setLocalizedField(ROW, 'pt', 'label', 'Rótulo');
        expect(updated.pt?.label).toBe('Rótulo');
        expect(updated.en).toEqual(ROW.en);
    });

    it('tolerates undefined input', () => {
        const updated = setLocalizedField(undefined, 'en', 'label', 'New');
        expect(updated.en?.label).toBe('New');
    });
});

describe('localesToRender', () => {
    it('returns row keys ∪ active locale, deduped, insertion-ordered', () => {
        expect(localesToRender(ROW, 'es')).toEqual(['en', 'es']);
        expect(localesToRender(ROW, 'pt')).toEqual(['en', 'es', 'pt']);
    });

    it('returns just [active] when row is empty', () => {
        expect(localesToRender({} as LocalizedContent, 'pt')).toEqual(['pt']);
    });

    it('tolerates undefined input', () => {
        expect(localesToRender(undefined, 'fr')).toEqual(['fr']);
    });
});
