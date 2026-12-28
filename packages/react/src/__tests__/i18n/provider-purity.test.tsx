// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 T013a / FR-017 — I18nProvider must NEVER mutate any DOM node
// outside its own subtree. The host bridge is what mirrors <html lang>;
// the provider itself stays pure.

import { describe, expect, test, beforeEach } from 'vitest';
import { render, act } from '@testing-library/react';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import type { I18nContextValue } from '../../i18n/i18n-context.js';

describe('I18nProvider purity (FR-017)', () => {
    beforeEach(() => {
        document.documentElement.lang = 'initial-lang';
        document.documentElement.removeAttribute('dir');
        document.title = 'initial-title';
    });

    test('mounting does not mutate <html lang>, <html dir>, or document.title', () => {
        const initialLang = document.documentElement.lang;
        const initialDir = document.documentElement.getAttribute('dir');
        const initialTitle = document.title;

        const value: I18nContextValue = { locale: 'en', t: (k) => k };
        render(<I18nProvider value={value}>{null}</I18nProvider>);

        expect(document.documentElement.lang).toBe(initialLang);
        expect(document.documentElement.getAttribute('dir')).toBe(initialDir);
        expect(document.title).toBe(initialTitle);
    });

    test('locale change does not mutate <html lang>, <html dir>, or document.title', () => {
        const initialLang = document.documentElement.lang;
        const initialDir = document.documentElement.getAttribute('dir');
        const initialTitle = document.title;

        const valueEn: I18nContextValue = { locale: 'en', t: (k) => k };
        const valueEs: I18nContextValue = { locale: 'es', t: (k) => k };

        const { rerender } = render(<I18nProvider value={valueEn}>{null}</I18nProvider>);

        act(() => {
            rerender(<I18nProvider value={valueEs}>{null}</I18nProvider>);
        });

        expect(document.documentElement.lang).toBe(initialLang);
        expect(document.documentElement.getAttribute('dir')).toBe(initialDir);
        expect(document.title).toBe(initialTitle);
    });
});
