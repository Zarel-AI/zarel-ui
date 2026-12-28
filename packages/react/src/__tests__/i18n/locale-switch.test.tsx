// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 T058 — User Story 1 acceptance scenarios 1, 2, 3 + SC-002 + SC-006.
// Renders a component inside <I18nProvider locale="es">, asserts Spanish text;
// flips to locale="en", asserts English text without remount.

import { describe, expect, test, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import { useI18n, __resetI18nWarnings } from '../../i18n/use-i18n.js';
import { defaultMessages } from '../../i18n/default-messages.js';
import type { I18nContextValue } from '../../i18n/i18n-context.js';

function Chrome(): React.JSX.Element {
    const { t } = useI18n();
    return (
        <div>
            <span data-testid="confirm">{t('actions.confirmButton')}</span>
            <span data-testid="cancel">{t('actions.cancelButton')}</span>
            <span data-testid="save">{t('forms.submit')}</span>
            <span data-testid="minlen">{t('validation.minLength', { min: 5 })}</span>
        </div>
    );
}

function buildHostT(locale: 'en' | 'es'): I18nContextValue['t'] {
    return (key, vars) => {
        const tmpl = defaultMessages[locale][key];
        if (tmpl === undefined) return key;
        return tmpl.replace(/\{([a-zA-Z][a-zA-Z0-9]*)\}/g, (_m, n) => {
            const v = vars?.[n as string];
            return v === undefined ? `{${n}}` : String(v);
        });
    };
}

describe('locale switch (SC-002 / SC-006 / User Story 1)', () => {
    beforeEach(() => __resetI18nWarnings());

    test('renders Spanish chrome under locale="es"', () => {
        render(
            <I18nProvider value={{ locale: 'es', t: buildHostT('es') }}>
                <Chrome />
            </I18nProvider>,
        );
        expect(screen.getByTestId('confirm').textContent).toBe('Confirmar');
        expect(screen.getByTestId('cancel').textContent).toBe('Cancelar');
        expect(screen.getByTestId('save').textContent).toBe('Guardar');
        expect(screen.getByTestId('minlen').textContent).toBe('Debe tener al menos 5 caracteres');
    });

    test('flipping locale at runtime swaps strings in place (no remount)', () => {
        const { rerender } = render(
            <I18nProvider value={{ locale: 'es', t: buildHostT('es') }}>
                <Chrome />
            </I18nProvider>,
        );
        expect(screen.getByTestId('save').textContent).toBe('Guardar');

        rerender(
            <I18nProvider value={{ locale: 'en', t: buildHostT('en') }}>
                <Chrome />
            </I18nProvider>,
        );
        expect(screen.getByTestId('save').textContent).toBe('Save');
        expect(screen.getByTestId('minlen').textContent).toBe('Must be at least 5 characters');
    });
});
