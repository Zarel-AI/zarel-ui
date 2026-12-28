// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 — pure React context provider. MUST NOT mutate any DOM node
// outside its own subtree (FR-017). The host mirrors locale to <html lang>
// in its own bridge.

import type { ReactNode, JSX } from 'react';
import { I18nContext } from './i18n-context.js';
import type { I18nContextValue } from './i18n-context.js';

export interface I18nProviderProps {
    value: I18nContextValue;
    children: ReactNode;
}

export function I18nProvider({ value, children }: I18nProviderProps): JSX.Element {
    return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
