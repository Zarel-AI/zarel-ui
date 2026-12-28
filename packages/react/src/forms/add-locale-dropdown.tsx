// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Curated `<AddLocaleDropdown>`.
 *
 * Renders a <select> whose options are the 50 BCP-47 codes enumerated
 * in `CURATED_LOCALES`, minus codes already present on the row. Display
 * names come from Intl.DisplayNames evaluated in the active UI locale.
 */
import * as React from 'react';
import { useI18n } from '../i18n/use-i18n.js';

/**
 * The curated locale list. Order in source doesn't matter — render-time
 * sort is alphabetical by display name in the active UI locale.
 */
export const CURATED_LOCALES: ReadonlyArray<string> = [
    // Western European
    'en', 'es', 'fr', 'de', 'it', 'pt', 'pt-BR', 'nl', 'sv', 'no', 'da', 'fi', 'is',
    // Eastern European
    'pl', 'cs', 'sk', 'hu', 'ro', 'bg', 'hr', 'sl', 'et', 'lv', 'lt', 'el', 'ru', 'uk',
    // Middle East / Africa
    'ar', 'he', 'tr', 'fa', 'sw', 'am',
    // East Asia
    'zh-Hans', 'zh-Hant', 'ja', 'ko',
    // South / Southeast Asia
    'hi', 'bn', 'ur', 'ta', 'te', 'th', 'vi', 'id', 'ms', 'tl', 'my',
    // Other
    'ga', 'mt',
];

export interface AddLocaleDropdownProps {
    readonly currentLocales: ReadonlyArray<string>;
    readonly activeUiLocale: string;
    readonly onAddLocale: (code: string) => void;
    readonly testId?: string;
    readonly placeholder?: string;
}

interface DisplayOption { readonly code: string; readonly display: string }

export function AddLocaleDropdown(props: AddLocaleDropdownProps): React.ReactElement | null {
    const { t } = useI18n();

    const options: ReadonlyArray<DisplayOption> = React.useMemo(() => {
        const taken = new Set(props.currentLocales);
        let dn: Intl.DisplayNames | undefined;
        try {
            dn = new Intl.DisplayNames([props.activeUiLocale], { type: 'language' });
        } catch {
            dn = undefined;
        }
        return CURATED_LOCALES
            .filter((c) => !taken.has(c))
            .map((c) => ({ code: c, display: dn?.of(c) ?? c }))
            .sort((a, b) => a.display.localeCompare(b.display));
    }, [props.currentLocales, props.activeUiLocale]);

    if (options.length === 0) return null;

    return (
        <label
            className="flex flex-col gap-1.5 text-sm"
            data-testid={props.testId ?? 'add-locale-dropdown'}
        >
            <span className="text-xs opacity-70">{t('resourceLoadError.retry' as never) || ''}</span>
            <select
                className="rounded border bg-background px-2 py-1.5"
                value=""
                onChange={(e) => {
                    const code = e.currentTarget.value;
                    if (code) props.onAddLocale(code);
                }}
            >
                <option value="">{props.placeholder ?? '+ Add locale'}</option>
                {options.map((o) => (
                    <option key={o.code} value={o.code}>
                        {o.display} ({o.code})
                    </option>
                ))}
            </select>
        </label>
    );
}
