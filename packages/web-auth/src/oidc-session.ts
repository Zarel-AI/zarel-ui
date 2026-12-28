// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * A browser application's session, held by an OpenID Connect provider: how it boots, and how
 * `<AuthProvider>` renews it.
 */

import type { AuthFetcher, AuthLoginResult } from './auth-fetcher.js';
import { OidcError, type OidcClient } from './oidc-client.js';

/** Where the provider sends a sign-in back to, on the application's own host. */
export const CALLBACK_PATH = '/callback';

/**
 * When a tab with no session asks the provider silently. `when-signed-in-here`: only if this browser
 * signed in here — a surface with anonymous visitors (the Desk) never bounces them through the
 * provider. `always`: a surface every visitor of which must be signed in (the Dashboard) asks on its
 * first load, so a person signed in elsewhere in the tenant opens it signed in; once per tab, because
 * a `login_required` answer is remembered until a sign-in succeeds.
 */
export type SilentRestore = 'when-signed-in-here' | 'always';

/**
 * Before the application renders: complete a sign-in that has just come back, or — when this tab
 * holds no session and `silent` says to — restore it silently with a redirect. Answers
 * `navigating` when the page is leaving (render nothing), `ready` otherwise.
 */
export async function bootSession(
    client: OidcClient,
    location: Pick<Location, 'pathname' | 'href'>,
    history: Pick<History, 'replaceState'>,
    silent: SilentRestore,
): Promise<'ready' | 'navigating'> {
    if (location.pathname === CALLBACK_PATH) {
        const outcome = await client.handleCallback(location.href);
        // A failed sign-in still lands where it started — a deep link survives it — and the page says why.
        history.replaceState(null, '', outcome.returnTo ?? '/');
        return 'ready';
    }
    const ask = silent === 'always' ? !client.silentRestoreRefused() : client.signedInHere();
    if (!client.hasSession() && ask) {
        await client.signIn({ prompt: 'none' });
        return 'navigating';
    }
    return 'ready';
}

export interface OidcAuthFetcherOptions {
    /** The resource `<AuthProvider>`'s token is for; the client's primary one by default. */
    readonly resource?: string;
    /** With no session: the host's own session (the Desk's anonymous one); else signed out. */
    readonly fallback?: () => Promise<AuthLoginResult>;
    /**
     * The person is signed in but may not reach `resource`: told to the host, and settled as no
     * token for it — the session itself goes on.
     */
    readonly onNotAdmitted?: () => void;
}

/**
 * The `AuthFetcher` `<AuthProvider>` renews through: an access token for the resource, or — with no
 * session — the host's fallback, or `null` (settled). Signing out is the provider's: a navigation.
 */
export function oidcAuthFetcher(client: OidcClient, options: OidcAuthFetcherOptions = {}): AuthFetcher {
    return {
        async refresh(): Promise<AuthLoginResult | null> {
            let at;
            try {
                at = await client.accessToken(options.resource);
            } catch (e) {
                if (e instanceof OidcError && e.code === 'not_admitted' && options.onNotAdmitted) {
                    options.onNotAdmitted();
                    return null;
                }
                throw e;
            }
            if (at !== null) return { accessToken: at.token, expiresIn: at.expiresIn, user: { name: at.userName } };
            return options.fallback ? await options.fallback() : null;
        },
        logout(): Promise<void> {
            client.signOut();
            return Promise.resolve();
        },
    };
}
