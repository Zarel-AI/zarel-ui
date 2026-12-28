// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Desk web auth (Spec 1) — <AuthProvider> + useAuth (US3).
//
// Holds the access token IN MEMORY (never localStorage — XSS-safe; durability
// comes from the session at the tenant's identity provider, ADR-0148). Restores a
// session on mount by calling refresh(), and silently re-refreshes
// shortly before the access token expires. Exposes the Bearer header the rest
// of Desk injects into its API calls.
//
// ADR-0112: the session may be an ANONYMOUS one (a server-injected token, or the
// /auth/anonymous refresh fallback). An anonymous session carries a real bearer
// (so branding + `public` reads work) but is NOT "authenticated" — `isAuthenticated`
// stays false so a gate still shows the (branded) login screen until a real user
// logs in. The anonymous session is identified by `user.name === ANONYMOUS_USER_NAME`.

import * as React from 'react';
import { useScheduler } from '@zarel-ai/react';
import {
    requireAuthFetcher,
    type AuthFetcher,
    type AuthLoginResult,
} from './auth-fetcher.js';

/** The reserved principal name for the anonymous session (matches the
 *  runtime-plane `mintRuntimeToken` `user_name`). */
export const ANONYMOUS_USER_NAME = 'anonymous';

export interface AuthContextValue {
    readonly accessToken: string | null;
    /** True only for a real (non-anonymous) user session. */
    readonly isAuthenticated: boolean;
    /** True when the current session is the anonymous one (bearer present, not a user). */
    readonly isAnonymous: boolean;
    /** The current principal's name, or null when no session is held. For an
     *  anonymous session this is the reserved {@link ANONYMOUS_USER_NAME}; the
     *  chrome shows it only for a real (non-anonymous) user. */
    readonly userName: string | null;
    /** Adopt a session from a <Login>/<Register> success (or an anonymous mint). */
    readonly setSession: (result: AuthLoginResult) => void;
    /** Revoke the session server-side + clear the in-memory token. */
    readonly logout: () => Promise<void>;
    /** `{ Authorization: 'Bearer …' }` whenever a bearer is held (incl. anonymous), else `{}`. */
    readonly authHeader: () => Record<string, string>;
    /**
     * Whether the provider has an answer yet: false until a refresh resolves — with a
     * session or with "none" — and while a failing one is retried; true once any session is set.
     * Before it, "no session" and "not known yet" read the same, so a host that gates on
     * `isAuthenticated` alone flashes its sign-in on every cold load.
     */
    readonly isSettled: boolean;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
    const ctx = React.useContext(AuthContext);
    if (!ctx) throw new Error('useAuth: no ancestor <AuthProvider>');
    return ctx;
}

export interface AuthProviderProps {
    readonly children: React.ReactNode;
    readonly fetcher?: AuthFetcher;
    /** Re-refresh this many seconds before the access token expires (default 60). */
    readonly refreshSkewSeconds?: number;
    /**
     * The shortest wait before a refresh this provider schedules itself (default 5). It is the first
     * retry after a transient refresh failure, whether or not a token is held, so the SPA acquires or
     * renews a session once the backend recovers instead of staying token-less, or letting a held
     * session expire, until a manual reload. Each further failure before a session settles doubles
     * it, up to 16×. It is also the floor under a renewal derived from a token's lifetime, so a token
     * that arrives already inside its skew window is refreshed no more often than this. At 0 there is
     * neither a floor nor a backoff.
     */
    readonly retryDelaySeconds?: number;
    /**
     * A host-supplied ANONYMOUS session (no shell injects one any more: the Desk fetches its
     * anonymous session on mount). When present, the provider boots already
     * holding this bearer (no first-paint flash / no round-trip), then still
     * runs refresh() on mount to upgrade to a user session if the person is
     * signed in. Treated as anonymous (`isAuthenticated` stays false).
     */
    readonly initialToken?: { readonly accessToken: string; readonly expiresIn: number };
}

/**
 * A scheduled refresh: WHEN it must run, as an ABSOLUTE instant.
 *
 * An object rather than a bare number so that two scheduling decisions landing in the same
 * millisecond are two distinct states. `setState` bails out on an equal number, and a retry at
 * `retryDelaySeconds: 0` schedules exactly that — the second decision would arm nothing.
 */
interface ScheduledRefresh { readonly at: number }

/**
 * How many times consecutive refresh failures double `retryDelaySeconds` before the retry holds
 * steady: 5s becomes 80s. Every tab retries on its own, and Desk's `/auth/` routes share one 20 r/m
 * budget per client address with login at the edge, whose
 * rejections are 503s that land back in this retry. At a fixed 5s, two tabs behind one address hold
 * that budget spent through an outage and refuse the login that follows it.
 */
const MAX_RETRY_DOUBLINGS = 4;

/**
 * The Web Locks name every refresh of this origin runs under. Locks are per origin, so this one name
 * serialises the refreshes of every tab of one host — the Desk's on its tenant host, the website's
 * on its own.
 */
export const REFRESH_LOCK_NAME = 'zarel-auth-refresh';

/**
 * Runs `refresh` while no other tab of this origin is refreshing (ADR-0147 D4, US5).
 *
 * WHY. The refresh value is single-use: the server rotates it and answers the new one in a
 * `Set-Cookie`. Two refreshes in flight with the same cookie — two tabs, or one page whose mount
 * runs twice — both present a valid value; one wins the rotation, and the loser's 401 answer CLEARS
 * the cookie, possibly after the winner's response set the new one. The person is signed out with
 * nothing lost. Serialised, the second refresh starts after the first's cookie landed, and presents
 * the new value. Every refresh of the page goes through here — the mount effect (twice under
 * StrictMode), the timer, a logout's downgrade — and so does the logout itself, which revokes the
 * value it carries; the lock covers a page racing itself as much as two tabs. A browser without the Web Locks API runs it unlocked, as before.
 */
async function underRefreshLock<T>(refresh: () => Promise<T>): Promise<T> {
    // The callback's own promise is what `request` settles with; typed here because this package's
    // DOM lib types it as the callback's return, unwrapped one level short.
    const locks = typeof navigator === 'undefined'
        ? undefined
        : (navigator as { locks?: { request?: (name: string, callback: () => Promise<T>) => Promise<T> } }).locks;
    return locks?.request ? await locks.request(REFRESH_LOCK_NAME, refresh) : await refresh();
}

/**
 * The instant a session with `expiresIn` seconds left must re-refresh: `skewSeconds` early, but never
 * sooner than `floorSeconds` from now. A delay past what a browser timer can count is the scheduler's
 * to cut short (`browserScheduler`), never this provider's.
 *
 * Without the floor, a token that arrives already inside its skew window schedules its renewal for
 * now, and a server that keeps issuing such tokens is refreshed in an unbounded loop. A lifetime that
 * is not a number has nothing to derive a renewal from, so it waits the floor too.
 */
function refreshInstant(now: number, expiresIn: number, skewSeconds: number, floorSeconds: number): number {
    const seconds = expiresIn - skewSeconds;
    const delaySeconds = Number.isNaN(seconds) ? floorSeconds : Math.max(floorSeconds, seconds);
    return now + delaySeconds * 1000;
}

export function AuthProvider({ children, fetcher, refreshSkewSeconds = 60, retryDelaySeconds = 5, initialToken }: AuthProviderProps): React.JSX.Element {
    const client = fetcher ?? requireAuthFetcher();
    // The time this provider reads and schedules its refreshes on: the host's, never the global
    // timers.
    const scheduler = useScheduler();
    // The injected token's VALUE, never the prop object's identity: a host that writes
    // `initialToken={{ … }}` inline builds a new object every render, so anything keyed on identity
    // re-runs on every unrelated re-render of that host — this package's own tests included.
    const injectedAccessToken = initialToken?.accessToken ?? null;
    const injectedExpiresIn = initialToken?.expiresIn ?? null;

    const [accessToken, setAccessToken] = React.useState<string | null>(injectedAccessToken);
    // The current session's principal name; the injected initial token is anonymous.
    const [userName, setUserName] = React.useState<string | null>(injectedAccessToken !== null ? ANONYMOUS_USER_NAME : null);
    // A fetcher that cannot refresh has nothing to restore: its state is known from the start.
    const [isSettled, setSettled] = React.useState<boolean>(client.refresh === undefined);
    /**
     * WHEN the next refresh runs — never a live timer handle. This is the entire timer mechanism:
     * one effect below derives a scheduled task from it and cancels that task in its own cleanup.
     *
     * Holding an ABSOLUTE instant is what makes arming IDEMPOTENT. An effect that re-runs — under
     * StrictMode's simulated remount, on a `doRefresh` identity change, on any re-render — tears its
     * task down and re-derives the SAME instant, so it re-arms what it just destroyed instead of
     * either losing the schedule or restarting the session's lifetime from now. A relative
     * `expiresIn` cannot be replayed that way, which is why every earlier shape here had to argue
     * about running exactly once, and why a cleanup that ran after the one replay disarmed it.
     */
    const [refreshAt, setRefreshAt] = React.useState<ScheduledRefresh | null>(
        () => (injectedExpiresIn !== null ? { at: refreshInstant(scheduler.now(), injectedExpiresIn, refreshSkewSeconds, retryDelaySeconds) } : null),
    );
    // Mirror of accessToken for the adoption effect below (avoids a stale closure).
    const tokenRef = React.useRef<string | null>(injectedAccessToken);
    // In an effect, not during render: a render that is discarded must not leave its token in
    // the mirror the adoption effect reads.
    React.useEffect(() => {
        tokenRef.current = accessToken;
    }, [accessToken]);
    /** Consecutive refresh failures since a session was last settled; each doubles the next retry. */
    const failures = React.useRef(0);
    /**
     * Which settlements may still change the session. Without this, whatever settled last
     * was applied: a refresh that presented the credential before a logout revoked it adopted a USER
     * session after the logout, an older refresh's answer overwrote a newer one's, and a slow mount
     * refresh that failed after a host's `setSession` replaced that session's renewal with a retry.
     *
     * Every step that can change the session takes the next number from `sequence` when it STARTS:
     * a refresh, a `setSession`, a logout, and a logout's revocation answering. `appliedAt` is the
     * number of the latest step whose state was applied. A refresh's ANSWER is ignored when a step
     * that started after it has already been applied — and the revocation's answer counts, because a
     * refresh started while it revoked presented the credential being revoked. A refresh's FAILURE
     * is ignored once anything was applied after it started: that state scheduled what comes next,
     * and the failure has nothing to add. Starting a refresh does not supersede one in flight, so a
     * host that rebuilds its `fetcher` every render still applies each answer that is the newest.
     * Adopting an injected token takes no number (the adoption effect says why).
     */
    const sequence = React.useRef(0);
    const appliedAt = React.useRef(0);
    /** Takes the next number in `sequence`. */
    const begin = React.useCallback((): number => {
        sequence.current += 1;
        return sequence.current;
    }, []);

    /**
     * An `initialToken` that arrives on a render AFTER the first. The initialisers above already
     * took the token the first render carried; a host whose session resolves asynchronously — an
     * awaited `readInjectedSession()`, or a shell that mounts before `window.__ZAREL_SESSION__` is
     * populated — renders once WITHOUT a token and again WITH one, and no initialiser can ever see
     * that second one. `adoptedInjection` records which token this provider has already answered
     * for, so this is a no-op on mount and on StrictMode's repeat run, and the deps are the token's
     * value, so it is a no-op on a re-created equivalent literal too.
     *
     * IT SEEDS A SESSION; IT NEVER REPLACES ONE. The predicate is ANY token held, not just a user
     * one, and deliberately: once this provider holds a session, its own refresh loop owns that
     * session's lifetime and a second injected token can only race it. Refusing one costs nothing —
     * the next refresh returns whatever the server considers current — where adopting one is not
     * symmetric. The sharp case is a USER session: the same asynchrony that makes a late token
     * possible lets it land after the mount refresh has upgraded, and this token is anonymous by
     * construction, so adopting it there logs the operator out and reads to them as the backend
     * dropping their session. `tokenRef` is the committed mirror of `accessToken`, and its effect is
     * declared above this one, so it is current here.
     */
    const adoptedInjection = React.useRef<string | null>(injectedAccessToken);
    React.useEffect(() => {
        if (injectedAccessToken === null || injectedExpiresIn === null) return;
        if (adoptedInjection.current === injectedAccessToken) return;
        // Answered for, whichever way this goes: "a session is already held" is a decision about
        // this token, not a deferral of it.
        adoptedInjection.current = injectedAccessToken;
        if (tokenRef.current !== null) return;
        setAccessToken(injectedAccessToken);
        setUserName(ANONYMOUS_USER_NAME);
        const at = refreshInstant(scheduler.now(), injectedExpiresIn, refreshSkewSeconds, retryDelaySeconds);
        // A retry pending from a failed refresh is the latest attempt's decision, and adopting a token
        // is not an attempt: whichever is due first stands.
        setRefreshAt((scheduled) => (scheduled !== null && scheduled.at <= at ? scheduled : { at }));
    }, [scheduler, injectedAccessToken, injectedExpiresIn, refreshSkewSeconds, retryDelaySeconds]);

    /** Applies the session step `step` answered: a `setSession`, or a refresh nothing newer superseded. */
    const applySession = React.useCallback((step: number, result: AuthLoginResult): void => {
        appliedAt.current = step;
        setAccessToken(result.accessToken);
        setUserName(result.user?.name ?? null);
        setSettled(true);
        failures.current = 0;
        setRefreshAt({ at: refreshInstant(scheduler.now(), result.expiresIn, refreshSkewSeconds, retryDelaySeconds) });
    }, [scheduler, refreshSkewSeconds, retryDelaySeconds]);

    const setSession = React.useCallback((result: AuthLoginResult): void => {
        applySession(begin(), result);
    }, [begin, applySession]);

    const doRefresh = React.useCallback((): Promise<void> => {
        if (!client.refresh) return Promise.resolve();
        const refresh = client.refresh.bind(client);
        const step = begin();
        const appliedBefore = appliedAt.current;
        return underRefreshLock(refresh).then((result) => {
            if (appliedAt.current > step) return;
            if (result === null) {
                // Logged-out, settled (a host without an anonymous session, e.g.
                // an SSR website). This is a DEFINITIVE logged-out state, not a
                // transient failure: clear, do NOT schedule a retry (which exists
                // only for the transient/network blips below), and end the backoff.
                appliedAt.current = step;
                failures.current = 0;
                setRefreshAt(null);
                setAccessToken(null);
                setUserName(null);
                setSettled(true);
                return;
            }
            applySession(step, result);
        }).catch(() => {
            if (appliedAt.current !== appliedBefore) return;
            // ADR-0112: a transient refresh failure must NOT discard a valid
            // already-held session (esp. the server-injected anonymous token —
            // dropping it would disable branding + show the unbranded login on a
            // backend blip), so it leaves the session as it is. (refresh() returns an
            // anonymous session on 401, so this catch fires only on transient/network errors.)
            // Retry whether or not a token is held, so the SPA self-heals once the backend
            // recovers. On a cold boot nothing was ever scheduled. With a token held, the timer that
            // ran this refresh spent its schedule, so without a successor the held token expires
            // `refreshSkewSeconds` later and every call 401s until a manual reload. The latest
            // attempt decides the next one, so a failed mount refresh retries too, rather than
            // waiting out the injected token's renewal. While the failures continue the retry backs
            // off (`MAX_RETRY_DOUBLINGS` says why), and that now includes the cold boot's.
            const delaySeconds = retryDelaySeconds * 2 ** Math.min(failures.current, MAX_RETRY_DOUBLINGS);
            failures.current += 1;
            setRefreshAt({ at: scheduler.now() + delaySeconds * 1000 });
        });
    }, [scheduler, client, begin, applySession, retryDelaySeconds]);
    /** The latest `doRefresh`, for a logout that answers after the host swapped its `fetcher`. */
    const latestRefresh = React.useRef(doRefresh);
    React.useEffect(() => {
        latestRefresh.current = doRefresh;
    }, [doRefresh]);

    /**
     * The refresh timer, DERIVED from `refreshAt`. Every arm and every disarm goes through this one
     * effect and its cleanup, so no other code path holds a handle that could destroy a schedule
     * without also re-deriving it — which is what a `scheduleRef` one-shot plus a sibling effect's
     * `clearTimer()` cleanup did.
     */
    React.useEffect(() => {
        if (refreshAt === null) return undefined;
        return scheduler.after(Math.max(0, refreshAt.at - scheduler.now()), () => {
            // SPENT the moment it runs. `Math.max(0, …)` reads an elapsed instant as a delay of
            // zero, so leaving one in state would make every later re-run of this effect fire
            // again on the spot: a `doRefresh` identity change would become an extra refresh, and
            // a host that rebuilds its `fetcher` each render would get one per render. Whatever
            // comes back schedules the next one — the session on success, the catch on a
            // transient failure, `null` when the session is settled logged-out.
            setRefreshAt(null);
            void doRefresh();
        });
    }, [scheduler, refreshAt, doRefresh]);

    const logout = React.useCallback(async (): Promise<void> => {
        // A refresh already in flight presented the credential this revokes, and whatever it answers
        // is the session being logged out of.
        appliedAt.current = begin();
        setRefreshAt(null);
        setAccessToken(null);
        setUserName(null);
        if (client.logout) {
            // Under the refresh lock too: a refresh in flight in another tab would otherwise rotate
            // past this logout — it revokes the value it carries, which that refresh is replacing —
            // and set a live cookie after this one cleared it.
            const logout = client.logout.bind(client);
            try { await underRefreshLock(logout); } catch { /* best-effort */ }
        }
        // The revocation has answered: a refresh started while it revoked presented what it revoked.
        appliedAt.current = begin();
        // ADR-0112: after logout, downgrade to a fresh anonymous session (the
        // session is always present) so branding/public reads keep working. It runs even after a
        // `setSession` landed during the revocation, since the revocation may have cleared what that
        // sign-in set, and the server's answer is the one to show.
        void latestRefresh.current();
    }, [client, begin]);

    // Run refresh() to upgrade to a user session when the person is signed in. A server-injected
    // token needs nothing here: it seeded state for a flash-free first paint, and its refresh is
    // scheduled from `refreshAt` — by an initialiser on the first render, by the adoption effect
    // above on any later one.
    React.useEffect(() => {
        void doRefresh();
    }, [doRefresh]);

    const isAnonymous = accessToken !== null && userName === ANONYMOUS_USER_NAME;
    const value = React.useMemo<AuthContextValue>(() => ({
        accessToken,
        isAuthenticated: accessToken !== null && userName !== ANONYMOUS_USER_NAME,
        isAnonymous,
        userName,
        setSession,
        logout,
        isSettled,
        authHeader: (): Record<string, string> => {
            const header: Record<string, string> = {};
            if (accessToken !== null) header.Authorization = `Bearer ${accessToken}`;
            return header;
        },
    }), [accessToken, userName, isAnonymous, setSession, logout, isSettled]);

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
