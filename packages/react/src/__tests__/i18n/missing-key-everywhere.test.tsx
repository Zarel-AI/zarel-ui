// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 T065 / FR-007 / User Story 4 acceptance 2 — when a key is
// missing from both the host catalog AND the bundled en, the library
// renders the raw key and dev-warns once.

import { describe, expect, test, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import type { LibraryMessageKey } from '../../i18n/i18n-context.js';
import { useI18n, __resetI18nWarnings } from '../../i18n/use-i18n.js';

function Chrome({ k }: { k: string }): React.JSX.Element {
    const { t } = useI18n();
    // The cast is the test: a key in no catalog, which the key union exists to keep a call site from writing.
    return <span data-testid="x">{t(k as LibraryMessageKey)}</span>;
}

describe('missing-key-everywhere fallback (FR-007 / Story 4 acceptance 2)', () => {
    beforeEach(() => __resetI18nWarnings());

    test('truly-unknown key renders as the raw key and warns once', () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const passthroughT = (k: string): string => k;
        const unknown = 'actions.totallyMadeUpKey';

        render(
            <I18nProvider value={{ locale: 'en', t: passthroughT }}>
                <Chrome k={unknown} />
            </I18nProvider>,
        );

        expect(screen.getByTestId('x').textContent).toBe(unknown);
        const missingKeyWarnings = warnSpy.mock.calls.filter(
            (call) => typeof call[0] === 'string' && call[0].includes('Missing translation key'),
        );
        expect(missingKeyWarnings).toHaveLength(1);
        warnSpy.mockRestore();
    });
});
