// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * A browser application as a PUBLIC client of an OpenID Connect provider: authorization code with
 * PKCE (S256), tokens held in memory only, renewal by refresh token, sign-out by RP-initiated logout.
 *
 * Nothing that is a credential is ever written to storage. What survives a reload is the provider's
 * own session cookie, on the provider's host: a reload restores the session by a top-level
 * redirect that asks for no interaction (`prompt=none`), and only when this browser signed in here
 * before (a non-secret flag) — so an anonymous visitor is never bounced through the provider.
 *
 * Renewals run one at a time, in this tab AND across tabs (a Web Lock): a refresh token is
 * single-use, and replaying one ends the whole grant — every tab of the person, signed out.
 *
 * A token can be asked for any resource the authorization named (the first is the primary one).
 * The provider refuses a resource the person may not reach with `invalid_target`, which this client
 * reports as {@link OidcError} `not_admitted`, without ending the session.
 *
 * This client never reaches the network itself: the provider's protocol (the authorization request,
 * the token endpoint) is `@zarel-ai/sdk`'s {@link IdentityClient}, and what stays here is what only a
 * browser does — storage, the Web Lock, navigation and the tokens held in memory.
 */

import { readStoredPreferences, type UserPreferences } from '@zarel-ai/react';
import { IdentityClient, IdentityRefusal, IdentityUnreachable, type TokenSet } from '@zarel-ai/sdk';

export interface OidcClientConfig {
    readonly issuer: string;
    readonly clientId: string;
    readonly redirectUri: string;
    readonly postLogoutRedirectUri: string;
    /** The resources tokens are asked for; the first is the primary, exchanged at sign-in. */
    readonly resources: readonly [string, ...string[]];
    /** Seconds before an access token's expiry that it counts as expired. */
    readonly skewSeconds?: number;
    /** Dependencies, for the tests: the browser's own by default. `fetch` is the SDK identity client's transport. */
    readonly fetch?: typeof fetch;
    readonly session?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
    readonly local?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
    readonly navigate?: (url: string) => void;
    readonly locks?: Pick<LockManager, 'request'> | null;
}

/** A refusal this client names. `code` is stable. */
export class OidcError extends Error {
    constructor(public readonly code: 'not_admitted' | 'unavailable' | 'invalid_callback') {
        super('The sign-in service refused or could not answer');
        this.name = 'OidcError';
    }
}

export interface AccessToken {
    readonly token: string;
    /** Seconds until it expires, from now. */
    readonly expiresIn: number;
    /** The person, as the token names them (its subject). */
    readonly userName: string;
}

export type CallbackOutcome =
    | { readonly ok: true; readonly returnTo: string }
    /**
     * `login_required` from a silent restore means: no session at the provider; `unavailable`: the
     * provider could not be reached. `returnTo` is where the sign-in started, when the callback is
     * one this tab started — a failure still lands there, so a deep link survives it.
     */
    | { readonly ok: false; readonly error: string; readonly returnTo?: string };

/** Why the last sign-in this tab came back from did not complete — what the page tells the person. */
export type SignInFailure = 'unavailable' | 'failed';

export interface SignInOptions {
    /** `none` restores silently; `create` opens the registration view. */
    readonly prompt?: 'none' | 'login' | 'create';
    readonly loginHint?: string;
    /** Which view the sign-in page opens on (e.g. redeeming a code). */
    readonly view?: string;
    /** Where to land after the callback; this page's path by default. */
    readonly returnTo?: string;
    /** The language the sign-in pages open in; the application's own preference by default. */
    readonly locale?: string;
    /** The theme the sign-in pages open in; the application's own preference by default. */
    readonly theme?: UserPreferences['theme'];
}

export interface OidcClient {
    signIn(options?: SignInOptions): Promise<void>;
    /** Completes a sign-in from the callback URL: the code exchanged for the primary resource. */
    handleCallback(callbackUrl: string): Promise<CallbackOutcome>;
    /** A session is held in this tab (a refresh token in memory). */
    hasSession(): boolean;
    /** This browser signed in here and has not signed out since (not a credential). */
    signedInHere(): boolean;
    /** This tab asked the provider silently and was told there is no session (`login_required`). */
    silentRestoreRefused(): boolean;
    /** The last sign-in this tab came back from failed, and why; null once one succeeds or another starts. */
    signInFailure(): SignInFailure | null;
    /**
     * A live access token for `resource` (the primary by default): the held one while it is fresh,
     * else a renewal. `null` when there is no session, or the provider ended it.
     */
    accessToken(resource?: string): Promise<AccessToken | null>;
    /** Drops the held access token for `resource`: the plane refused it, so the next ask renews. */
    discard(resource: string): void;
    /** Ends the session at the provider: a navigation, with this session's ID token as the hint. */
    signOut(): void;
}

interface Pending {
    readonly verifier: string;
    readonly nonce: string;
    readonly returnTo: string;
}

interface Held {
    refreshToken: string;
    idToken: string;
    readonly access: Map<string, { token: string; expiresAt: number; userName: string }>;
}

const STATE_KEY = (clientId: string, state: string): string => `oidc:${clientId}:pending:${state}`;
const FLAG_KEY = (clientId: string): string => `oidc:${clientId}:signed-in-here`;
const NO_SESSION_KEY = (clientId: string): string => `oidc:${clientId}:no-session`;

/** A JWT's payload, unverified: the token came straight from the token endpoint over TLS. */
function payloadOf(jwt: string): Record<string, unknown> {
    const part = jwt.split('.')[1] ?? '';
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    const value: unknown = JSON.parse(json);
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

export function createOidcClient(config: OidcClientConfig): OidcClient {
    const identity = new IdentityClient({
        issuer: config.issuer, clientId: config.clientId, ...(config.fetch !== undefined ? { fetch: config.fetch } : {}),
    });
    const session = config.session ?? sessionStorage;
    const local = config.local ?? localStorage;
    const navigate = config.navigate ?? ((url: string): void => { window.location.assign(url); });
    const locks = config.locks === undefined ? (typeof navigator !== 'undefined' ? navigator.locks : null) : config.locks;
    const skew = config.skewSeconds ?? 60;
    const primary = config.resources[0];

    let held: Held | null = null;
    let failure: SignInFailure | null = null;
    let queue: Promise<unknown> = Promise.resolve();

    /** One renewal at a time: queued in this tab, and under a Web Lock across tabs. */
    function serialized<T>(fn: () => Promise<T>): Promise<T> {
        const run = (): Promise<T> => (locks ? locks.request(`oidc:${config.clientId}:renew`, fn) as Promise<T> : fn());
        const next = queue.then(run, run);
        queue = next.catch(() => undefined);
        return next;
    }

    function forget(): void {
        held = null;
        local.removeItem(FLAG_KEY(config.clientId));
    }

    function keep(resource: string, accessToken: string, expiresIn: number): AccessToken {
        // An access token names a person by their identity, a reference, and the ID token by the name they
        // know themselves by (ADR-0153 Amendment 15). What a plane answers is that name, so this is what it compares to.
        const named = held === null ? undefined : payloadOf(held.idToken).preferred_username;
        const claims = payloadOf(accessToken);
        const userName = typeof named === 'string' ? named : typeof claims.sub === 'string' ? claims.sub : '';
        held?.access.set(resource, { token: accessToken, expiresAt: Date.now() + expiresIn * 1000, userName });
        return { token: accessToken, expiresIn, userName };
    }

    async function renew(resource: string): Promise<AccessToken | null> {
        if (held === null) return null;
        const fresh = held.access.get(resource);
        if (fresh !== undefined && fresh.expiresAt - skew * 1000 > Date.now()) {
            return { token: fresh.token, expiresIn: Math.floor((fresh.expiresAt - Date.now()) / 1000), userName: fresh.userName };
        }
        let renewed: TokenSet;
        try {
            renewed = await identity.refresh(held.refreshToken, resource);
        } catch (e) {
            if (e instanceof IdentityRefusal && e.code === 'invalid_target') throw new OidcError('not_admitted');
            if (e instanceof IdentityRefusal && e.code === 'invalid_grant') {
                // The provider ended the session: signed out elsewhere, the password changed, expired.
                forget();
                return null;
            }
            // Any other answer — a malformed request, a client the provider does not know — is a fault
            // of the deployment, not a sign-out: the session is kept and the renewal tried again later.
            throw new OidcError('unavailable');
        }
        // A renewal that answers no rotated refresh token is not one: the old one is spent.
        if (renewed.refresh_token === undefined) throw new OidcError('unavailable');
        held.refreshToken = renewed.refresh_token;
        if (renewed.id_token !== undefined) held.idToken = renewed.id_token;
        return keep(resource, renewed.access_token, renewed.expires_in);
    }

    return {
        async signIn(options: SignInOptions = {}): Promise<void> {
            failure = null;
            const returnTo = options.returnTo ?? `${window.location.pathname}${window.location.search}`;
            // The application's own preferences, read where its preference store starts from, so the two cannot disagree.
            const preferences = readStoredPreferences();
            const locale = options.locale ?? preferences.language;
            const theme = options.theme ?? preferences.theme;
            const request = await identity.authorizationRequest({
                redirectUri: config.redirectUri,
                // Every resource the client will ask a token for: a renewal is refused for one the
                // authorization did not name.
                resources: config.resources,
                ...(options.prompt !== undefined ? { prompt: options.prompt } : {}),
                ...(options.loginHint !== undefined ? { loginHint: options.loginHint } : {}),
                ...(options.view !== undefined ? { view: options.view } : {}),
                // The sign-in pages open in the language and theme of the application that sent the person there.
                uiLocales: locale,
                theme,
            });
            const pending: Pending = { verifier: request.verifier, nonce: request.nonce, returnTo };
            session.setItem(STATE_KEY(config.clientId, request.state), JSON.stringify(pending));
            navigate(request.url);
        },

        async handleCallback(callbackUrl: string): Promise<CallbackOutcome> {
            const url = new URL(callbackUrl);
            const state = url.searchParams.get('state');
            const raw = state === null ? null : session.getItem(STATE_KEY(config.clientId, state));
            if (state === null || raw === null) return { ok: false, error: 'invalid_callback' };
            session.removeItem(STATE_KEY(config.clientId, state));
            const pending = JSON.parse(raw) as Pending;
            const failed = (error: string): CallbackOutcome => {
                // A silent restore that found no session is not a failure the person needs to read.
                if (error !== 'login_required' && error !== 'access_denied') failure = error === 'unavailable' ? 'unavailable' : 'failed';
                return { ok: false, error, returnTo: pending.returnTo };
            };
            // RFC 9207: the provider names itself on every answer, an error included; one that does
            // not, or names another, is not this sign-in's.
            if (url.searchParams.get('iss') !== config.issuer) return failed('invalid_callback');
            const error = url.searchParams.get('error');
            if (error !== null) {
                if (error === 'login_required') {
                    forget();
                    // Per tab: a surface that always restores silently asks once, not in a loop.
                    session.setItem(NO_SESSION_KEY(config.clientId), '1');
                }
                return failed(error === 'server_error' || error === 'temporarily_unavailable' ? 'unavailable' : error);
            }
            const code = url.searchParams.get('code');
            if (code === null) return failed('invalid_callback');
            let answer: TokenSet;
            try {
                answer = await identity.exchangeCode({
                    code, verifier: pending.verifier, redirectUri: config.redirectUri, resource: primary,
                });
            } catch (e) {
                if (e instanceof IdentityUnreachable) return failed('unavailable');
                if (e instanceof IdentityRefusal) {
                    if (e.status >= 500) return failed('unavailable');
                    // A refusal that names no RFC 6749 code is no sign-in's to read.
                    return failed(/^(http_|invalid_response)/.test(e.code) ? 'invalid_callback' : e.code);
                }
                throw e;
            }
            if (answer.refresh_token === undefined || answer.id_token === undefined) return failed('invalid_callback');
            if (payloadOf(answer.id_token).nonce !== pending.nonce) return failed('invalid_callback');
            held = { refreshToken: answer.refresh_token, idToken: answer.id_token, access: new Map() };
            keep(primary, answer.access_token, answer.expires_in);
            local.setItem(FLAG_KEY(config.clientId), '1');
            session.removeItem(NO_SESSION_KEY(config.clientId));
            failure = null;
            return { ok: true, returnTo: pending.returnTo };
        },

        hasSession: () => held !== null,
        signedInHere: () => local.getItem(FLAG_KEY(config.clientId)) === '1',
        silentRestoreRefused: () => session.getItem(NO_SESSION_KEY(config.clientId)) === '1',
        signInFailure: () => failure,

        accessToken: (resource = primary) => serialized(() => renew(resource)),

        discard(resource: string): void {
            held?.access.delete(resource);
        },

        signOut(): void {
            const idToken = held?.idToken;
            forget();
            navigate(identity.endSessionUrl({
                postLogoutRedirectUri: config.postLogoutRedirectUri,
                ...(idToken !== undefined ? { idTokenHint: idToken } : {}),
            }));
        },
    };
}
