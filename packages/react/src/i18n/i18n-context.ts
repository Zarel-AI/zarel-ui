// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 — chrome i18n context shape. The provider is implemented in
// i18n-provider.tsx; the hook in use-i18n.ts. No other file should call
// React.useContext on I18nContext directly.

import { createContext } from 'react';
import type enCatalog from './messages.en.json';

/**
 * Flat key → template map. Keys are dot-namespaced (e.g. `actions.confirmTitle`).
 * Templates may contain `{var}` placeholders resolved at call time.
 *
 * @public
 */
export type I18nMessages = Record<string, string>;

/**
 * Union of every translation key the library bundles in its canonical
 * English catalog. Derived directly from `messages.en.json` so a typo at a
 * call site (`t('actions.confirmButten')`) fails at compile time and IDEs
 * autocomplete from the real catalog.
 *
 * @public
 */
export type LibraryMessageKey = keyof typeof enCatalog;

/**
 * Value mounted by `<I18nProvider>`. Hosts construct this once at their React
 * root and supply both the active locale and a translation function. The
 * `t` signature is intentionally widened to `string` so hosts can construct
 * their own `t` from any i18n stack without depending on the library's
 * key union. The narrower `LibraryMessageKey` type kicks in at the consumer
 * site via `useI18n()` (see use-i18n.ts).
 *
 * @public
 */
export interface I18nContextValue {
    /** BCP-47 locale tag. Library officially supports 'en' and 'es' in this feature. */
    locale: string;
    /**
     * IANA timezone (e.g. `America/Argentina/Buenos_Aires`) the host wants
     * instant-typed values (`datetime`) rendered in. Optional: when omitted the
     * library falls back to the runtime default zone, which in a browser is the
     * viewer's local zone. Injected here (rather than read ambiently at each
     * call site) so hosts can override it — e.g. an org-wide display timezone.
     */
    timeZone?: string;
    /**
     * Translation function. Returns the template for `key`, with `{var}`
     * placeholders replaced from `vars`. Opaque to the library; the host
     * typically composes its own catalog with the library's bundled defaults
     * (host wins on collision).
     */
    t: (key: string, vars?: Record<string, string | number>) => string;
}

export const I18nContext = createContext<I18nContextValue | undefined>(undefined);
