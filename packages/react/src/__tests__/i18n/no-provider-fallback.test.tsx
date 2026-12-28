// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 T061 / FR-006 / User Story 3 acceptance 1 — when no provider is
// mounted, library components render bundled English and the dev warning is
// emitted exactly once.

import { describe, expect, test, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useI18n, __resetI18nWarnings } from '../../i18n/use-i18n.js';

function Chrome(): React.JSX.Element {
    const { t } = useI18n();
    return <span data-testid="save">{t('forms.submit')}</span>;
}

describe('no-provider fallback (FR-006 / Story 3 acceptance 1)', () => {
    beforeEach(() => __resetI18nWarnings());

    test('renders English defaults and warns once', () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

        render(<Chrome />);

        expect(screen.getByTestId('save').textContent).toBe('Save');
        const providerWarnings = warnSpy.mock.calls.filter(
            (call) => typeof call[0] === 'string' && call[0].includes('No <I18nProvider>'),
        );
        expect(providerWarnings).toHaveLength(1);
        warnSpy.mockRestore();
    });
});
