// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 T064 / FR-007 / User Story 4 acceptance 1 — when a host's `t`
// omits a key (returns the key string verbatim), the library falls back to
// the bundled English value rather than rendering the raw key.

import { describe, expect, test, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import { useI18n, __resetI18nWarnings } from '../../i18n/use-i18n.js';

function Chrome(): React.JSX.Element {
    const { t } = useI18n();
    return <span data-testid="confirm">{t('actions.confirmButton')}</span>;
}

describe('missing-key fallback to en (FR-007 / Story 4 acceptance 1)', () => {
    beforeEach(() => __resetI18nWarnings());

    test('host returning the raw key falls back to bundled English', () => {
        const incompleteT = (k: string): string => k;
        render(
            <I18nProvider value={{ locale: 'es', t: incompleteT }}>
                <Chrome />
            </I18nProvider>,
        );
        expect(screen.getByTestId('confirm').textContent).toBe('Confirm');
    });

    test('host returning undefined for the key falls back to bundled English', () => {
        const incompleteT = ((_k: string): string => undefined as unknown as string);
        render(
            <I18nProvider value={{ locale: 'es', t: incompleteT }}>
                <Chrome />
            </I18nProvider>,
        );
        expect(screen.getByTestId('confirm').textContent).toBe('Confirm');
    });
});
