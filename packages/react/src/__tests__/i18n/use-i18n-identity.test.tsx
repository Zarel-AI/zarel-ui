// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// `useI18n()` answers one object per context value, so a component that lists `t` among
// an effect's dependencies re-runs it when the locale changes, never on every render.

import type { ReactNode } from 'react';
import { describe, test, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import type { I18nContextValue } from '../../i18n/i18n-context.js';
import { useI18n } from '../../i18n/use-i18n.js';

const hostT: I18nContextValue['t'] = (key) => key;

describe('useI18n — identity', () => {
    test('the same `t` across renders under one context value', () => {
        const value: I18nContextValue = { locale: 'en', t: hostT };
        const wrapper = ({ children }: { children: ReactNode }): React.JSX.Element => <I18nProvider value={value}>{children}</I18nProvider>;
        const { result, rerender } = renderHook(() => useI18n(), { wrapper });
        const first = result.current.t;
        rerender();
        rerender();
        expect(result.current.t).toBe(first);
    });

    test('a new `t` when the context value changes', () => {
        let value: I18nContextValue = { locale: 'en', t: hostT };
        const wrapper = ({ children }: { children: ReactNode }): React.JSX.Element => <I18nProvider value={value}>{children}</I18nProvider>;
        const { result, rerender } = renderHook(() => useI18n(), { wrapper });
        const first = result.current.t;
        value = { locale: 'es', t: hostT };
        rerender();
        expect(result.current.t).not.toBe(first);
        expect(result.current.locale).toBe('es');
    });

    test('the same `t` across renders with no provider', () => {
        const { result, rerender } = renderHook(() => useI18n());
        const first = result.current.t;
        rerender();
        expect(result.current.t).toBe(first);
    });
});
