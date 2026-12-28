// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, vi, type Mock } from 'vitest';
import { createOidcClient, OidcError, type OidcClientConfig } from '../oidc-client.js';

const ISSUER = 'https://acme-tenant.id.zarel.local';
const RUNTIME = 'https://acme-tenant.zarel.local';
const CONTRACT = 'https://acme-tenant.admin.zarel.local';

const b64 = (o: unknown): string => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const jwt = (payload: Record<string, unknown>): string => `${b64({ alg: 'EdDSA' })}.${b64(payload)}.sig`;

function memoryStorage(): Storage & { dump(): string } {
    const m = new Map<string, string>();
    return {
        getItem: (k): string | null => m.get(k) ?? null, setItem: (k, v): void => { m.set(k, v); }, removeItem: (k): void => { m.delete(k); },
        clear: (): void => m.clear(), key: (): null => null, get length(): number { return m.size; },
        dump: () => JSON.stringify([...m]),
    };
}

/** A token endpoint that behaves as the provider was measured to: rotation, single use, admission. */
interface Provider {
    readonly fetchImpl: Mock<(url: RequestInfo | URL, init?: RequestInit) => Promise<Response>>;
    readonly calls: Array<Record<string, string>>;
    readonly setNonce: (v: string) => void;
}

function provider(opts: { admitted?: boolean; down?: boolean } = {}): Provider {
    let nonce = '';
    const live = new Set<string>();
    let n = 0;
    const calls: Array<Record<string, string>> = [];
    const issue = (resource: string): Record<string, string | number> => {
        const refresh = `rt-${++n}`;
        live.add(refresh);
        return { access_token: jwt({ sub: 'alice', aud: resource === CONTRACT ? 'contract-api' : 'runtime-api' }), refresh_token: refresh, expires_in: 3600, id_token: jwt({ sub: '7', nonce }) };
    };
    const fetchImpl = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
        if (opts.down) throw new TypeError('network down');
        const form = Object.fromEntries(new URLSearchParams(typeof init?.body === 'string' ? init.body : ''));
        calls.push(form);
        const reply = (status: number, body: unknown): Response => new Response(JSON.stringify(body), { status });
        if (form.grant_type === 'authorization_code') return reply(200, issue(form.resource!));
        if (!live.has(form.refresh_token!)) { live.clear(); return reply(400, { error: 'invalid_grant' }); }
        if (form.resource === CONTRACT && !opts.admitted) return reply(400, { error: 'invalid_target' });
        live.delete(form.refresh_token!);
        return reply(200, issue(form.resource!));
    });
    return { fetchImpl, calls, setNonce: (v: string): void => { nonce = v; } };
}

interface Client {
    readonly c: ReturnType<typeof createOidcClient>;
    readonly session: ReturnType<typeof memoryStorage>;
    readonly local: ReturnType<typeof memoryStorage>;
    readonly navigate: Mock;
}

function client(p: Provider, over: Partial<OidcClientConfig> = {}): Client {
    const session = memoryStorage();
    const local = memoryStorage();
    const navigate = vi.fn();
    const c = createOidcClient({
        issuer: ISSUER, clientId: 'dashboard', redirectUri: `${CONTRACT}/callback`, postLogoutRedirectUri: `${CONTRACT}/`,
        resources: [RUNTIME, CONTRACT], fetch: p.fetchImpl as unknown as typeof fetch, session, local, navigate, locks: null, ...over,
    });
    return { c, session, local, navigate };
}

/** The provider answers the next renewal as a session it ended. */
function endSessionAt(p: Provider): void {
    p.fetchImpl.mockImplementationOnce(async () => new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 400 }));
}

interface SignedIn extends Client {
    readonly auth: URL;
    readonly outcome: Awaited<ReturnType<Client['c']['handleCallback']>>;
}

async function signedIn(p: Provider): Promise<SignedIn> {
    const k = client(p);
    await k.c.signIn({ returnTo: '/sections' });
    const auth = new URL(k.navigate.mock.calls[0]![0] as string);
    p.setNonce(auth.searchParams.get('nonce')!);
    const outcome = await k.c.handleCallback(`${CONTRACT}/callback?code=abc&state=${auth.searchParams.get('state')}&iss=${encodeURIComponent(ISSUER)}`);
    return { ...k, auth, outcome };
}

describe('the OIDC public client', () => {
    it('authorizes with PKCE S256 and every resource it will ask a token for', async () => {
        const { auth } = await signedIn(provider({ admitted: true }));
        expect(auth.origin + auth.pathname).toBe(`${ISSUER}/oidc/auth`);
        expect(auth.searchParams.get('code_challenge_method')).toBe('S256');
        expect(auth.searchParams.getAll('resource')).toEqual([RUNTIME, CONTRACT]);
    });

    it('opens the sign-in pages in the language and theme the application keeps, unless the caller names others', async () => {
        const k = client(provider());
        localStorage.setItem('zarel-preferences', JSON.stringify({ theme: 'dark', language: 'es' }));
        try {
            await k.c.signIn({ returnTo: '/' });
            const kept = new URL(k.navigate.mock.calls[0]![0] as string);
            expect([kept.searchParams.get('ui_locales'), kept.searchParams.get('theme')]).toEqual(['es', 'dark']);

            await k.c.signIn({ returnTo: '/', locale: 'en', theme: 'light' });
            const named = new URL(k.navigate.mock.calls[1]![0] as string);
            expect([named.searchParams.get('ui_locales'), named.searchParams.get('theme')]).toEqual(['en', 'light']);
        } finally {
            localStorage.removeItem('zarel-preferences');
        }
    });

    it('exchanges the code for the primary resource, holds the session in memory, and marks the browser', async () => {
        const p = provider({ admitted: true });
        const { c, outcome, session, local } = await signedIn(p);
        expect(outcome).toEqual({ ok: true, returnTo: '/sections' });
        expect(p.calls[0]).toMatchObject({ grant_type: 'authorization_code', resource: RUNTIME });
        expect(c.hasSession()).toBe(true);
        expect(c.signedInHere()).toBe(true);
        // Nothing that is a credential is in storage: the pending sign-in is gone, only the flag stays.
        expect(session.dump()).toBe('[]');
        expect(local.dump()).toBe('[["oidc:dashboard:signed-in-here","1"]]');
    });

    it('a renewal for the contract resource the person may not reach is not_admitted, and the session stays', async () => {
        const p = provider({ admitted: false });
        const { c } = await signedIn(p);
        await expect(c.accessToken(CONTRACT)).rejects.toMatchObject({ code: 'not_admitted' });
        expect(c.hasSession()).toBe(true);
    });

    it('renewals run one at a time: two at once never replay the same refresh token', async () => {
        const p = provider({ admitted: true });
        const { c } = await signedIn(p);
        const [a, b] = await Promise.all([c.accessToken(CONTRACT), c.accessToken(CONTRACT)]);
        expect(a?.token).toBeDefined();
        expect(b?.token).toBe(a?.token);
        const refreshes = p.calls.filter((x) => x.grant_type === 'refresh_token');
        expect(new Set(refreshes.map((x) => x.refresh_token)).size).toBe(refreshes.length);
    });

    it('a session the provider ended reads as no session, and the flag is cleared', async () => {
        const p = provider({ admitted: true });
        const k = await signedIn(p);
        // The provider ended the session (signed out elsewhere, password changed): the renewal is refused.
        endSessionAt(p);
        expect(await k.c.accessToken(CONTRACT)).toBeNull();
        expect(k.c.hasSession()).toBe(false);
        expect(k.c.signedInHere()).toBe(false);
    });

    it('an unreachable provider is unavailable, not a sign-out', async () => {
        const p = provider({ admitted: true });
        const k = await signedIn(p);
        p.fetchImpl.mockImplementationOnce(async () => { throw new TypeError('offline'); });
        await expect(k.c.accessToken(CONTRACT)).rejects.toBeInstanceOf(OidcError);
        expect(k.c.hasSession()).toBe(true);
    });

    it('a renewal the provider refuses for any reason but invalid_grant is a fault, and the session stays (found in review)', async () => {
        const p = provider({ admitted: true });
        const k = await signedIn(p);
        p.fetchImpl.mockImplementationOnce(async () => new Response(JSON.stringify({ error: 'invalid_client' }), { status: 401 }));
        await expect(k.c.accessToken(CONTRACT)).rejects.toBeInstanceOf(OidcError);
        expect(k.c.hasSession()).toBe(true);
        expect(k.c.signedInHere()).toBe(true);
    });

    it('a callback that names no issuer is not this sign-in\'s (RFC 9207, found in review)', async () => {
        const k = client(provider());
        await k.c.signIn({ returnTo: '/' });
        const state = new URL(k.navigate.mock.calls[0]![0] as string).searchParams.get('state')!;
        expect(await k.c.handleCallback(`${CONTRACT}/callback?code=x&state=${state}`)).toMatchObject({ ok: false, error: 'invalid_callback' });
        expect(k.c.hasSession()).toBe(false);
    });

    it('a code exchange the provider could not answer is unavailable, said to the page, and lands where it started (found in review)', async () => {
        const p = provider();
        const k = client(p);
        await k.c.signIn({ returnTo: '/approvals/123' });
        const state = new URL(k.navigate.mock.calls[0]![0] as string).searchParams.get('state')!;
        p.fetchImpl.mockImplementationOnce(async () => { throw new TypeError('offline'); });
        expect(await k.c.handleCallback(`${CONTRACT}/callback?code=x&state=${state}&iss=${encodeURIComponent(ISSUER)}`))
            .toEqual({ ok: false, error: 'unavailable', returnTo: '/approvals/123' });
        expect(k.c.signInFailure()).toBe('unavailable');
    });

    it('a refused code is a failed sign-in the page says; the next sign-in clears it (found in review)', async () => {
        const p = provider();
        const k = client(p);
        await k.c.signIn({ returnTo: '/' });
        const state = new URL(k.navigate.mock.calls[0]![0] as string).searchParams.get('state')!;
        p.fetchImpl.mockImplementationOnce(async () => new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 400 }));
        expect(await k.c.handleCallback(`${CONTRACT}/callback?code=x&state=${state}&iss=${encodeURIComponent(ISSUER)}`)).toMatchObject({ ok: false, error: 'invalid_grant' });
        expect(k.c.signInFailure()).toBe('failed');
        await k.c.signIn({ returnTo: '/' });
        expect(k.c.signInFailure()).toBeNull();
    });

    it('a silent restore that found no session is not a failure the person reads', async () => {
        const k = client(provider());
        await k.c.signIn({ prompt: 'none', returnTo: '/' });
        const state = new URL(k.navigate.mock.calls[0]![0] as string).searchParams.get('state')!;
        await k.c.handleCallback(`${CONTRACT}/callback?error=login_required&state=${state}&iss=${encodeURIComponent(ISSUER)}`);
        expect(k.c.signInFailure()).toBeNull();
    });

    it('a callback with a state it did not start, or another issuer, is refused', async () => {
        const p = provider();
        const k = client(p);
        expect(await k.c.handleCallback(`${CONTRACT}/callback?code=x&state=forged`)).toEqual({ ok: false, error: 'invalid_callback' });
        await k.c.signIn({ returnTo: '/' });
        const state = new URL(k.navigate.mock.calls[0]![0] as string).searchParams.get('state')!;
        expect(await k.c.handleCallback(`${CONTRACT}/callback?code=x&state=${state}&iss=https%3A%2F%2Fevil.example`)).toEqual({ ok: false, error: 'invalid_callback', returnTo: '/' });
    });

    it('a silent restore that finds no session clears the flag (login_required)', async () => {
        const p = provider();
        const k = client(p);
        k.local.setItem('oidc:dashboard:signed-in-here', '1');
        await k.c.signIn({ prompt: 'none', returnTo: '/' });
        const state = new URL(k.navigate.mock.calls[0]![0] as string).searchParams.get('state')!;
        expect(await k.c.handleCallback(`${CONTRACT}/callback?error=login_required&state=${state}&iss=${encodeURIComponent(ISSUER)}`)).toEqual({ ok: false, error: 'login_required', returnTo: '/' });
        expect(k.c.signedInHere()).toBe(false);
    });

    it('signs out at the provider with the session\'s ID token as the hint, and forgets the session', async () => {
        const { c, navigate } = await signedIn(provider({ admitted: true }));
        c.signOut();
        const end = new URL(navigate.mock.calls.at(-1)![0] as string);
        expect(end.origin + end.pathname).toBe(`${ISSUER}/oidc/session/end`);
        expect(end.searchParams.get('id_token_hint')).toMatch(/\./);
        expect(end.searchParams.get('post_logout_redirect_uri')).toBe(`${CONTRACT}/`);
        expect(c.hasSession()).toBe(false);
        expect(c.signedInHere()).toBe(false);
    });
});

describe('booting a session', () => {
    it('completes a sign-in that came back, and lands where it started', async () => {
        const { bootSession } = await import('../oidc-session.js');
        const p = provider();
        const k = client(p);
        await k.c.signIn({ returnTo: '/conversations/3' });
        const auth = new URL(k.navigate.mock.calls[0]![0] as string);
        p.setNonce(auth.searchParams.get('nonce')!);
        const replaceState = vi.fn();
        const href = `${CONTRACT}/callback?code=abc&state=${auth.searchParams.get('state')}&iss=${encodeURIComponent(ISSUER)}`;
        expect(await bootSession(k.c, { pathname: '/callback', href }, { replaceState }, 'when-signed-in-here')).toBe('ready');
        expect(replaceState).toHaveBeenCalledWith(null, '', '/conversations/3');
        expect(k.c.hasSession()).toBe(true);
    });

    it('restores silently only when this browser signed in here: an anonymous visitor is never bounced', async () => {
        const { bootSession } = await import('../oidc-session.js');
        const fresh = client(provider());
        expect(await bootSession(fresh.c, { pathname: '/', href: `${RUNTIME}/` }, { replaceState: vi.fn() }, 'when-signed-in-here')).toBe('ready');
        expect(fresh.navigate).not.toHaveBeenCalled();
        const returning = client(provider());
        returning.local.setItem('oidc:dashboard:signed-in-here', '1');
        expect(await bootSession(returning.c, { pathname: '/', href: `${RUNTIME}/` }, { replaceState: vi.fn() }, 'when-signed-in-here')).toBe('navigating');
        expect(new URL(returning.navigate.mock.calls[0]![0] as string).searchParams.get('prompt')).toBe('none');
    });

    it('a surface every visitor of which signs in asks silently on a first load, once per tab — never in a loop', async () => {
        const { bootSession } = await import('../oidc-session.js');
        const k = client(provider());
        const at = { pathname: '/', href: `${CONTRACT}/` };
        // Never signed in here: the Dashboard still asks the provider, so a person signed in on the Desk opens it signed in.
        expect(await bootSession(k.c, at, { replaceState: vi.fn() }, 'always')).toBe('navigating');
        const auth = new URL(k.navigate.mock.calls[0]![0] as string);
        expect(auth.searchParams.get('prompt')).toBe('none');
        // The provider has no session: the callback lands, and the next boot shows the sign-in instead of asking again.
        const replaceState = vi.fn();
        expect(await bootSession(k.c, { pathname: '/callback', href: `${CONTRACT}/callback?error=login_required&state=${auth.searchParams.get('state')}&iss=${encodeURIComponent(ISSUER)}` }, { replaceState }, 'always')).toBe('ready');
        expect(replaceState).toHaveBeenCalledWith(null, '', '/');
        expect(await bootSession(k.c, at, { replaceState: vi.fn() }, 'always')).toBe('ready');
        expect(k.navigate).toHaveBeenCalledTimes(1);
    });

    it('a deep link survives a silent restore that found no session: the tab lands where it was opened (found in review)', async () => {
        const { bootSession } = await import('../oidc-session.js');
        const k = client(provider());
        await k.c.signIn({ prompt: 'none', returnTo: '/approvals/123' });
        const state = new URL(k.navigate.mock.calls[0]![0] as string).searchParams.get('state')!;
        const replaceState = vi.fn();
        await bootSession(k.c, { pathname: '/callback', href: `${CONTRACT}/callback?error=login_required&state=${state}&iss=${encodeURIComponent(ISSUER)}` }, { replaceState }, 'always');
        expect(replaceState).toHaveBeenCalledWith(null, '', '/approvals/123');
    });

    it('a sign-in that succeeds lifts the tab\'s refusal, so the next load asks silently again', async () => {
        const { bootSession } = await import('../oidc-session.js');
        const p = provider();
        const k = client(p);
        k.session.setItem('oidc:dashboard:no-session', '1');
        expect(await bootSession(k.c, { pathname: '/', href: `${CONTRACT}/` }, { replaceState: vi.fn() }, 'always')).toBe('ready');
        await k.c.signIn({ returnTo: '/' });
        const auth = new URL(k.navigate.mock.calls[0]![0] as string);
        p.setNonce(auth.searchParams.get('nonce')!);
        expect(await k.c.handleCallback(`${CONTRACT}/callback?code=abc&state=${auth.searchParams.get('state')}&iss=${encodeURIComponent(ISSUER)}`)).toMatchObject({ ok: true });
        expect(k.c.silentRestoreRefused()).toBe(false);
    });
});

describe('renewing through <AuthProvider>', () => {
    it('a resource the person may not reach is told to the host and settles as no token, the session going on', async () => {
        const { oidcAuthFetcher } = await import('../oidc-session.js');
        const p = provider({ admitted: false });
        const k = await signedIn(p);
        const notAdmitted = vi.fn();
        const fetcher = oidcAuthFetcher(k.c, { resource: CONTRACT, onNotAdmitted: notAdmitted });
        expect(await fetcher.refresh!()).toBeNull();
        expect(notAdmitted).toHaveBeenCalledTimes(1);
        expect(k.c.hasSession()).toBe(true);
    });

    it('a discarded token is renewed at the next ask', async () => {
        const p = provider({ admitted: true });
        const k = await signedIn(p);
        await k.c.accessToken(RUNTIME);
        k.c.discard(RUNTIME);
        const second = await k.c.accessToken(RUNTIME);
        expect(second?.token).toBeDefined();
        expect(p.calls.filter((x) => x.grant_type === 'refresh_token' && x.resource === RUNTIME)).toHaveLength(1);
    });
});
