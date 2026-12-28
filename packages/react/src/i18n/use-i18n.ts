// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 — the only allowed reader of I18nContext. Implements the full
// fallback matrix (FR-006, FR-007, FR-011) so every component just calls
// useI18n().t(key, vars) and gets correct behavior under every state.

import { useContext, useMemo } from 'react';
import { I18nContext } from './i18n-context.js';
import type { I18nContextValue, LibraryMessageKey } from './i18n-context.js';
import { defaultMessages } from './default-messages.js';
import { formatMessage } from './format-message.js';

/**
 * Narrowed view returned by {@link useI18n}: `t` accepts only canonical
 * library keys, giving call sites compile-time validation + autocomplete.
 * The host's t (in `I18nContextValue.t`) stays widely typed because hosts
 * may compose t from arbitrary i18n stacks.
 *
 * @public
 */
export interface LibraryI18n {
    locale: string;
    /** IANA timezone injected by the host for rendering instant-typed values; undefined → runtime default zone. */
    timeZone?: string;
    t: (key: LibraryMessageKey, vars?: Record<string, string | number>) => string;
}

const SUPPORTED_LOCALES: ReadonlyArray<'en' | 'es'> = ['en', 'es'];

let warnedNoProvider = false;
let warnedUnsupportedLocale: string | null = null;
const warnedMissingKeys = new Set<string>();

function isDev(): boolean {
    return process.env.NODE_ENV !== 'production';
}

function defaultLookup(key: string, vars?: Record<string, string | number>): string {
    const template = (Object.prototype.hasOwnProperty.call(defaultMessages.en, key) ? defaultMessages.en[key] : undefined);
    if (template === undefined) {
        if (isDev() && !warnedMissingKeys.has(key)) {
            warnedMissingKeys.add(key);
            // eslint-disable-next-line no-console
            console.warn(`[@zarel-ai/react] Missing translation key: ${key}`);
        }
        return key;
    }
    return formatMessage(template, vars);
}

function warnNoProvider(): void {
    if (!isDev() || warnedNoProvider) return;
    warnedNoProvider = true;
    // eslint-disable-next-line no-console
    console.warn(
        '[@zarel-ai/react] No <I18nProvider> mounted — defaulting to en. This warning is suppressed in production.',
    );
}

function warnUnsupportedLocale(locale: string): void {
    if (!isDev() || warnedUnsupportedLocale === locale) return;
    warnedUnsupportedLocale = locale;
    // eslint-disable-next-line no-console
    console.warn(
        `[@zarel-ai/react] Unsupported locale "${locale}" — library bundled lookups will fall back to en. Host-provided t() is still invoked first.`,
    );
}

const NO_PROVIDER: LibraryI18n = { locale: 'en', t: defaultLookup };

/**
 * One `LibraryI18n` per context value, so `t` is as stable as the host's value: a component that
 * lists `t` among an effect's dependencies re-runs it when the locale changes, never on every
 * render. A `t` built afresh each render turned the changeset region's fetch into a loop that
 * nginx rate-limited.
 */
export function useI18n(): LibraryI18n {
    const ctx = useContext(I18nContext);
    return useMemo(() => (ctx ? libraryI18nOf(ctx) : noProvider()), [ctx]);
}

function noProvider(): LibraryI18n {
    warnNoProvider();
    return NO_PROVIDER;
}

function libraryI18nOf(ctx: I18nContextValue): LibraryI18n {
    const isSupported = SUPPORTED_LOCALES.includes(ctx.locale as 'en' | 'es');
    if (!isSupported) {
        warnUnsupportedLocale(ctx.locale);
    }

    const wrappedT: I18nContextValue['t'] = (key, vars) => {
        const fromHost = ctx.t(key, vars);
        if (fromHost !== undefined && fromHost !== key) {
            return fromHost;
        }
        const template = (Object.prototype.hasOwnProperty.call(defaultMessages.en, key) ? defaultMessages.en[key] : undefined);
        if (template === undefined) {
            if (isDev() && !warnedMissingKeys.has(key)) {
                warnedMissingKeys.add(key);
                // eslint-disable-next-line no-console
                console.warn(`[@zarel-ai/react] Missing translation key: ${key}`);
            }
            return key;
        }
        return formatMessage(template, vars);
    };

    return { locale: ctx.locale, timeZone: ctx.timeZone, t: wrappedT };
}

/**
 * Test-only reset of the module-level warn-once flags. Not exported from the
 * package index. Tests import via the direct module path.
 *
 * @internal
 */
export function __resetI18nWarnings(): void {
    warnedNoProvider = false;
    warnedUnsupportedLocale = null;
    warnedMissingKeys.clear();
}
