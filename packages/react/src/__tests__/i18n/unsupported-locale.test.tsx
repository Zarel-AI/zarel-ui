// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 T067a / FR-011 + Boundary Case "Locale outside supported set" — a host
// passing an unsupported locale (e.g. 'fr') still works: the host's `t` is
// invoked first, library bundled lookups fall back to en, a single dev
// warning is emitted.

import { describe, expect, test, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import { useI18n, __resetI18nWarnings } from '../../i18n/use-i18n.js';

function Chrome(): React.JSX.Element {
    const { t } = useI18n();
    return (
        <>
            <span data-testid="hosted">{t('actions.confirmButton')}</span>
            <span data-testid="not-hosted">{t('actions.confirmTitle')}</span>
        </>
    );
}

describe('unsupported locale (FR-011 / Boundary Case)', () => {
    beforeEach(() => __resetI18nWarnings());

    test('host French value wins for hosted key; library en fallback for unhosted key; one warn', () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const frenchT = (key: string): string =>
            key === 'actions.confirmButton' ? 'Confirmer en français' : key;

        render(
            <I18nProvider value={{ locale: 'fr', t: frenchT }}>
                <Chrome />
            </I18nProvider>,
        );

        expect(screen.getByTestId('hosted').textContent).toBe('Confirmer en français');
        // Library bundled fallback is en, not es:
        expect(screen.getByTestId('not-hosted').textContent).toBe('Confirm action');

        const unsupportedWarnings = warnSpy.mock.calls.filter(
            (call) => typeof call[0] === 'string' && call[0].includes('Unsupported locale'),
        );
        expect(unsupportedWarnings).toHaveLength(1);
        warnSpy.mockRestore();
    });
});
