// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-045 T044 — <AddLocaleDropdown> unit tests.
 */
/** @vitest-environment jsdom */
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AddLocaleDropdown, CURATED_LOCALES } from '../../forms/add-locale-dropdown.js';
import { I18nProvider } from '../../i18n/i18n-provider.js';

// PrimitivesProvider is auto-applied by setup.ts; we only need I18nProvider here.
function wrap(ui: React.ReactElement): React.ReactElement {
    return <I18nProvider value={{ locale: 'en', t: (k) => k }}>{ui}</I18nProvider>;
}

describe('<AddLocaleDropdown>', () => {
    it('renders codes from CURATED_LOCALES minus the currentLocales', () => {
        const onAdd = vi.fn();
        render(
            wrap(<AddLocaleDropdown
                currentLocales={['en', 'es']}
                activeUiLocale="en"
                onAddLocale={onAdd}
            />),
        );
        const select = screen.getByTestId('add-locale-dropdown').querySelector('select')!;
        const codes = Array.from(select.querySelectorAll('option'))
            .map((o) => (o as HTMLOptionElement).value)
            .filter((v) => v !== '');
        // en and es excluded.
        expect(codes).not.toContain('en');
        expect(codes).not.toContain('es');
        // Curated codes minus 2 taken = total - 2.
        expect(codes.length).toBe(CURATED_LOCALES.length - 2);
        // Sample: pt should be present.
        expect(codes).toContain('pt');
    });

    it('emits onAddLocale with the selected code', () => {
        const onAdd = vi.fn();
        render(
            wrap(<AddLocaleDropdown
                currentLocales={['en']}
                activeUiLocale="en"
                onAddLocale={onAdd}
            />),
        );
        const select = screen.getByTestId('add-locale-dropdown').querySelector('select')!;
        fireEvent.change(select, { target: { value: 'pt' } });
        expect(onAdd).toHaveBeenCalledWith('pt');
    });

    it('returns null when every curated locale is taken', () => {
        const onAdd = vi.fn();
        const { container } = render(
            wrap(<AddLocaleDropdown
                currentLocales={CURATED_LOCALES}
                activeUiLocale="en"
                onAddLocale={onAdd}
            />),
        );
        expect(container.querySelector('[data-testid="add-locale-dropdown"]')).toBeNull();
    });

    it('uses Intl.DisplayNames in the active UI locale for display strings', () => {
        const onAdd = vi.fn();
        render(
            wrap(<AddLocaleDropdown
                currentLocales={[]}
                activeUiLocale="en"
                onAddLocale={onAdd}
            />),
        );
        const select = screen.getByTestId('add-locale-dropdown').querySelector('select')!;
        const ptOption = Array.from(select.querySelectorAll('option')).find(
            (o) => (o as HTMLOptionElement).value === 'pt',
        )! as HTMLOptionElement;
        // In English UI locale, 'pt' display name is "Portuguese".
        expect(ptOption.textContent).toContain('Portuguese');
        expect(ptOption.textContent).toContain('(pt)');
    });
});
