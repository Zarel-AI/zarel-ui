// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 T014 — basic provider-mount semantics. Confirms useI18n returns
// the wrapped value (locale unchanged, t resolves keys via host's t first)
// and no missing-provider warning is emitted when a provider is present.

import { describe, expect, test, beforeEach, vi } from 'vitest';
import { render } from '@testing-library/react';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import { useI18n, __resetI18nWarnings, type LibraryI18n } from '../../i18n/use-i18n.js';
import type { I18nContextValue } from '../../i18n/i18n-context.js';

function Probe({ onValue }: { onValue: (v: LibraryI18n) => void }): null {
    onValue(useI18n());
    return null;
}

describe('useI18n() with a provider mounted', () => {
    beforeEach(() => {
        __resetI18nWarnings();
    });

    test('returns the provider locale and calls host t first', () => {
        const hostT = vi.fn((key: string) => `HOST:${key}`);
        const value: I18nContextValue = { locale: 'es', t: hostT };
        let observed!: LibraryI18n;

        render(
            <I18nProvider value={value}>
                <Probe onValue={(v) => { observed = v; }} />
            </I18nProvider>,
        );

        expect(observed.locale).toBe('es');
        expect(observed.t('actions.confirmButton')).toBe('HOST:actions.confirmButton');
        expect(hostT).toHaveBeenCalledWith('actions.confirmButton', undefined);
    });

    test('does not emit the missing-provider warning', () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const value: I18nContextValue = { locale: 'en', t: (k) => k };

        render(
            <I18nProvider value={value}>
                <Probe onValue={() => undefined} />
            </I18nProvider>,
        );

        const noProviderWarnings = warnSpy.mock.calls.filter(
            (call) => typeof call[0] === 'string' && call[0].includes('No <I18nProvider>'),
        );
        expect(noProviderWarnings).toHaveLength(0);
        warnSpy.mockRestore();
    });
});
