// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The session transport <AuthProvider> renews and ends a session through (ADR-0093). Signing in
// is not here: it happens on the tenant's sign-in pages (ADR-0148), whose forms take a
// SignInTransport (`sign-in-transport.ts`). The registry mirrors @zarel-ai/react's
// setDefaultConversationFetcher so a host can wire it once at startup.

export interface AuthLoginResult {
    readonly accessToken: string;
    readonly expiresIn: number;
    readonly user: { readonly name: string };
}

export interface AuthFetcher {
    /**
     * Renews the session — at the tenant's identity provider (`oidcAuthFetcher`), or
     * the host's own anonymous session; returns a fresh access token. Optional (needed by <AuthProvider> silent
     * refresh).
     *
     * Return `null` to signal "logged-out, settled" — for a host WITHOUT an
     * anonymous session (e.g. an SSR website), a cold-boot refresh with no valid
     * session is a definitive logged-out state, not a transient failure: the
     * provider clears state and does NOT reschedule the retry. Hosts with an
     * anonymous-session fallback (Desk) return that session instead and never
     * return `null`. Throw {@link AuthError} only on transient (5xx/network)
     * failures: the provider retries after every throw, whether or not a token is held — unless a
     * state was applied after that refresh started, a session or a logout, which then decides
     * what comes next — backing off while the throws continue, so a failure that never
     * passes keeps a request going to the auth endpoint for as long as the page
     * stays open.
     */
    refresh?(): Promise<AuthLoginResult | null>;
    /** Ends the session — at the identity provider, for a person (RP-initiated logout). Optional. */
    logout?(): Promise<void>;
}

/** Error surfaced by an AuthFetcher. `code` is stable, and what a reader is told is worded from it. */
export class AuthError extends Error {
    constructor(public readonly code: string) {
        super('The authentication request failed');
        this.name = 'AuthError';
    }
}

let defaultAuthFetcher: AuthFetcher | undefined;

export function setDefaultAuthFetcher(fetcher: AuthFetcher | undefined): void {
    defaultAuthFetcher = fetcher;
}

export function getDefaultAuthFetcher(): AuthFetcher | undefined {
    return defaultAuthFetcher;
}

export function requireAuthFetcher(): AuthFetcher {
    if (!defaultAuthFetcher) {
        throw new Error('web-auth.fetcherNotConfigured');
    }
    return defaultAuthFetcher;
}
