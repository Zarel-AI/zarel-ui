// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// SSR-safe (FR-H07 / SC-020): all `window`/`history` access is gated behind
// `typeof window === 'undefined'` early-return inside useEffect. Server-side
// render produces the default state; client-side mount applies URL state via
// post-mount effect; popstate wires browser back/forward to internal state.

import { useEffect } from 'react';
import { decodeUrlState, encodeUrlState, type DefaultsForUrl, type TableUrlState } from './url-sync.js';

export type UrlSyncMode = boolean | string | undefined;

interface UseUrlSyncOptions {
    state: TableUrlState;
    setState: (next: TableUrlState) => void;
    defaults: DefaultsForUrl;
}

function namespaceFromMode(mode: UrlSyncMode): string | undefined {
    if (typeof mode === 'string') return mode;
    return undefined;
}

export function useUrlSync(mode: UrlSyncMode, opts: UseUrlSyncOptions): void {
    const enabled = mode === true || typeof mode === 'string';
    const ns = namespaceFromMode(mode);

    // (1) Initial hydration on mount — applies URL state to React state.
    useEffect(() => {
        if (!enabled) return;
        if (typeof window === 'undefined') return;
        const fromUrl = decodeUrlState(window.location.search, opts.defaults, ns);
        // Only call setState if URL actually carries non-default state to
        // avoid an unnecessary refetch for SSR hydration parity.
        const isDefault = (
            JSON.stringify(fromUrl.filters) === JSON.stringify(opts.defaults.filters)
            && JSON.stringify(fromUrl.sort) === JSON.stringify(opts.defaults.sort)
            && fromUrl.page === opts.defaults.page
            && fromUrl.pageSize === opts.defaults.pageSize
        );
        if (!isDefault) {
            opts.setState(fromUrl);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // (2) State → URL mirror on state change.
    useEffect(() => {
        if (!enabled) return;
        if (typeof window === 'undefined') return;
        const base = new URLSearchParams(window.location.search);
        const next = encodeUrlState(opts.state, opts.defaults, base, ns);
        const queryString = next.toString();
        const newUrl = `${window.location.pathname}${queryString ? `?${queryString}` : ''}${window.location.hash}`;
        if (newUrl !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
            window.history.replaceState(window.history.state, '', newUrl);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [opts.state, enabled, ns]);

    // (3) popstate listener restores state from URL on back/forward.
    useEffect(() => {
        if (!enabled) return;
        if (typeof window === 'undefined') return;
        function onPopState(): void {
            const fromUrl = decodeUrlState(window.location.search, opts.defaults, ns);
            opts.setState(fromUrl);
        }
        window.addEventListener('popstate', onPopState);
        return (): void => window.removeEventListener('popstate', onPopState);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled, ns]);
}
