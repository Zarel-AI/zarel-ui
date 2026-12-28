// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 T067 / FR-013a — when the host's t returns a value, that value
// wins over the library's bundled default for the same key.

import { describe, expect, test, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import { useI18n, __resetI18nWarnings } from '../../i18n/use-i18n.js';

function Chrome(): React.JSX.Element {
    const { t } = useI18n();
    return <span data-testid="confirm">{t('actions.confirmButton')}</span>;
}

describe('host-merge precedence (FR-013a)', () => {
    beforeEach(() => __resetI18nWarnings());

    test('host-supplied value wins over library default', () => {
        const overrideT = (key: string): string => (key === 'actions.confirmButton' ? 'Send' : key);
        render(
            <I18nProvider value={{ locale: 'en', t: overrideT }}>
                <Chrome />
            </I18nProvider>,
        );
        expect(screen.getByTestId('confirm').textContent).toBe('Send');
    });
});
