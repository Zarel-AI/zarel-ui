// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Desk web auth (Spec 1) — <AuthProvider> tests (US3).

import * as React from 'react';
import { act, screen, waitFor, type RenderResult } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import type { ManualScheduler } from '@zarel-ai/react';
import { AuthProvider, useAuth } from '../auth-provider.js';
import type { AuthFetcher, AuthLoginResult } from '../auth-fetcher.js';
import { scheduledRender } from './scheduled-render.js';

// Every case runs on a manual scheduler the provider reads from context: time moves only
// when `advance` says so, and nothing waits on the wall clock.
let clock: ManualScheduler;
let render: (ui: React.ReactElement) => RenderResult;
let renderStrict: (ui: React.ReactElement) => RenderResult;
let advance: (ms: number) => Promise<void>;
beforeEach(() => {
    ({ clock, render, renderStrict, advance } = scheduledRender());
});

const SESSION: AuthLoginResult = { accessToken: 'a.b.c', expiresIn: 3600, user: { name: 'alice' } };
const ANON: AuthLoginResult = { accessToken: 'anon.tok', expiresIn: 900, user: { name: 'anonymous' } };

function Probe(): React.JSX.Element {
    const { isAuthenticated, authHeader, logout } = useAuth();
    return (
        <div>
            <span data-testid="auth">{isAuthenticated ? 'yes' : 'no'}</span>
            <span data-testid="hdr">{authHeader().Authorization ?? 'none'}</span>
            <button onClick={() => { void logout(); }}>logout</button>
        </div>
    );
}

/** A host adopting SESSION through the context's `setSession`. */
function SignIn(): React.JSX.Element {
    const { setSession } = useAuth();
    return <button onClick={() => { setSession(SESSION); }}>sign in</button>;
}

/** A promise the test settles by hand. */
function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void; reject: (reason: Error) => void } {
    let resolve!: (value: T) => void;
    let reject!: (reason: Error) => void;
    const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
}

function fetcherWith(over: Partial<AuthFetcher> = {}): AuthFetcher {
    return {
        refresh: vi.fn().mockResolvedValue(SESSION),
        logout: vi.fn().mockResolvedValue(undefined),
        ...over,
    };
}

describe('<AuthProvider>', () => {
    it('restores a signed-in session on mount', async () => {
        render(<AuthProvider fetcher={fetcherWith()}><Probe /></AuthProvider>);
        await waitFor(() => expect(screen.getByTestId('auth')).toHaveTextContent('yes'));
        expect(screen.getByTestId('hdr')).toHaveTextContent('Bearer a.b.c');
    });

    it('stays unauthenticated when there is no valid refresh session', async () => {
        const fetcher = fetcherWith({ refresh: vi.fn().mockRejectedValue(new Error('no session')) });
        render(<AuthProvider fetcher={fetcher}><Probe /></AuthProvider>);
        // Give the mount refresh a tick to reject.
        await waitFor(() => expect(fetcher.refresh).toHaveBeenCalled());
        expect(screen.getByTestId('auth')).toHaveTextContent('no');
        expect(screen.getByTestId('hdr')).toHaveTextContent('none');
    });

    it('settles logged-out WITHOUT a retry loop when refresh() returns null (no anonymous session)', async () => {
        // A host without an anonymous session (e.g. an SSR website) returns null
        // for "logged-out, settled". The provider must clear AND not reschedule
        // the cold-boot retry — otherwise every anonymous visitor polls forever.
        const refresh = vi.fn().mockResolvedValue(null);
        render(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0}><Probe /></AuthProvider>);
        await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
        expect(screen.getByTestId('auth')).toHaveTextContent('no');
        expect(screen.getByTestId('hdr')).toHaveTextContent('none');
        // Give a transient-retry tick (retryDelaySeconds=0) a chance to fire —
        // it must NOT: null is settled, not transient.
        await advance(30);
        expect(refresh).toHaveBeenCalledTimes(1);
    });

    it('logout downgrades to an anonymous session (ADR-0112) and calls the fetcher', async () => {
        const logout = vi.fn().mockResolvedValue(undefined);
        const refresh = vi.fn()
            .mockResolvedValueOnce(SESSION)   // mount → user session
            .mockResolvedValue(ANON);          // post-logout → anonymous session
        render(<AuthProvider fetcher={fetcherWith({ logout, refresh })}><Probe /></AuthProvider>);
        await waitFor(() => expect(screen.getByTestId('auth')).toHaveTextContent('yes'));
        await userEvent.click(screen.getByRole('button', { name: 'logout' }));
        // Not authenticated, but a (anonymous) bearer is still present.
        await waitFor(() => expect(screen.getByTestId('auth')).toHaveTextContent('no'));
        expect(logout).toHaveBeenCalled();
        await waitFor(() => expect(screen.getByTestId('hdr')).toHaveTextContent('Bearer anon.tok'));
    });

    /**
     * A refresh's answer is ignored once a step that started after it was applied — a newer
     * refresh, a `setSession`, a logout, or a logout's revocation answering — and its FAILURE once
     * anything was applied after it started. Each refresh here is a deferred the test settles by hand,
     * in the order named, on the manual scheduler: what a regression would do is arm a retry at
     * `retryDelaySeconds={0}`, and only an advanced clock is sure to fire it.
     */
    describe('only the latest decision applies', () => {
        const flush = (): Promise<void> => advance(1000);
        const press = (name: string): Promise<void> => act(async () => { screen.getByRole('button', { name }).click(); });
        const shows = (auth: string, hdr: string): void => {
            expect(screen.getByTestId('auth')).toHaveTextContent(auth);
            expect(screen.getByTestId('hdr')).toHaveTextContent(hdr);
        };

        it('ignores a refresh that resolves AFTER logout: only the post-logout refresh sets a session', async () => {
            // It presented the credential before logout revoked it, so it can still answer a USER
            // token. Adopting that reads as signed in until the token's renewal answers 401.
            const inFlight = deferred<AuthLoginResult>();
            const downgrade = deferred<AuthLoginResult>();
            const refresh = vi.fn().mockReturnValueOnce(inFlight.promise).mockReturnValueOnce(downgrade.promise);
            render(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0}><Probe /></AuthProvider>);
            await flush();
            await press('logout');
            await flush();
            expect(refresh).toHaveBeenCalledTimes(2);
            await act(async () => { inFlight.resolve(SESSION); });
            shows('no', 'none');
            await act(async () => { downgrade.resolve(ANON); });
            shows('no', 'Bearer anon.tok');
        });

        it('ignores a refresh that resolves while the logout is still revoking, the order the refresh lock imposes', async () => {
            // Under the Web Lock the logout waits for the refresh in flight, so in a browser that
            // refresh always settles first, before the logout's downgrade has started.
            const inFlight = deferred<AuthLoginResult>();
            const revoking = deferred<undefined>();
            const logout = vi.fn().mockReturnValue(revoking.promise);
            const refresh = vi.fn().mockReturnValueOnce(inFlight.promise).mockResolvedValue(ANON);
            render(<AuthProvider fetcher={fetcherWith({ logout, refresh })} retryDelaySeconds={0}><Probe /></AuthProvider>);
            await flush();
            await press('logout');
            await act(async () => { inFlight.resolve(SESSION); });
            shows('no', 'none');
            await act(async () => { revoking.resolve(undefined); });
            await flush();
            shows('no', 'Bearer anon.tok');
        });

        it('ignores a refresh STARTED while the logout was revoking, and downgrades through the CURRENT fetcher', async () => {
            // The mount refresh re-runs on a fetcher identity change mid-logout (no Web Lock here), and
            // presents the credential being revoked. The downgrade after it is the new fetcher's.
            const during = deferred<AuthLoginResult>();
            const revoking = deferred<undefined>();
            const logout = vi.fn().mockReturnValue(revoking.promise);
            const oldRefresh = vi.fn().mockResolvedValueOnce(SESSION).mockResolvedValue({ ...ANON, accessToken: 'old.anon' });
            const downgrade = deferred<AuthLoginResult>();
            const newRefresh = vi.fn().mockReturnValueOnce(during.promise).mockReturnValueOnce(downgrade.promise);
            const { rerender } = render(<AuthProvider fetcher={fetcherWith({ logout, refresh: oldRefresh })} retryDelaySeconds={0}><Probe /></AuthProvider>);
            await flush();
            shows('yes', 'Bearer a.b.c');
            await press('logout');
            rerender(<AuthProvider fetcher={fetcherWith({ logout, refresh: newRefresh })} retryDelaySeconds={0}><Probe /></AuthProvider>);
            expect(newRefresh).toHaveBeenCalledTimes(1);
            await act(async () => { revoking.resolve(undefined); });
            await act(async () => { during.resolve(SESSION); });
            expect(oldRefresh).toHaveBeenCalledTimes(1);
            expect(newRefresh).toHaveBeenCalledTimes(2);
            shows('no', 'none');
            await act(async () => { downgrade.resolve(ANON); });
            shows('no', 'Bearer anon.tok');
        });

        it('ignores a refresh that REJECTS during the logout: no retry runs while it revokes', async () => {
            const inFlight = deferred<AuthLoginResult>();
            const revoking = deferred<undefined>();
            const logout = vi.fn().mockReturnValue(revoking.promise);
            const refresh = vi.fn().mockReturnValueOnce(inFlight.promise).mockResolvedValue(ANON);
            render(<AuthProvider fetcher={fetcherWith({ logout, refresh })} retryDelaySeconds={0}><Probe /></AuthProvider>);
            await flush();
            await press('logout');
            await act(async () => { inFlight.reject(new Error('502')); });
            await flush();
            expect(refresh).toHaveBeenCalledTimes(1);
            await act(async () => { revoking.resolve(undefined); });
            await flush();
            expect(refresh).toHaveBeenCalledTimes(2);
            shows('no', 'Bearer anon.tok');
        });

        it('ignores a refresh that rejects after setSession: the session stays and keeps its renewal', async () => {
            // A retry in place of the session's renewal would refresh at `retryDelaySeconds` (here
            // at once) instead of ~59 minutes out.
            const mount = deferred<AuthLoginResult>();
            const refresh = vi.fn().mockReturnValueOnce(mount.promise).mockResolvedValue(ANON);
            render(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0}><Probe /><SignIn /></AuthProvider>);
            await flush();
            await press('sign in');
            shows('yes', 'Bearer a.b.c');
            await act(async () => { mount.reject(new Error('502')); });
            await flush();
            expect(refresh).toHaveBeenCalledTimes(1);
            shows('yes', 'Bearer a.b.c');
            // ...and the session's own renewal still runs, 60s before its 3600s.
            await advance(3540 * 1000);
            expect(refresh).toHaveBeenCalledTimes(2);
        });

        it('ignores a refresh that RESOLVES after setSession, too', async () => {
            const mount = deferred<AuthLoginResult>();
            const refresh = vi.fn().mockReturnValueOnce(mount.promise);
            render(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0}><Probe /><SignIn /></AuthProvider>);
            await flush();
            await press('sign in');
            await act(async () => { mount.resolve(ANON); });
            shows('yes', 'Bearer a.b.c');
        });

        it('still runs the logout\'s follow-up refresh after a setSession landed during the revocation, and shows its answer', async () => {
            // The revocation may have cleared what that sign-in set, so the session shown is the
            // server's answer after it, not the sign-in's.
            const revoking = deferred<undefined>();
            const logout = vi.fn().mockReturnValue(revoking.promise);
            const refresh = vi.fn().mockResolvedValueOnce(SESSION).mockResolvedValue(ANON);
            render(<AuthProvider fetcher={fetcherWith({ logout, refresh })} retryDelaySeconds={0}><Probe /><SignIn /></AuthProvider>);
            await flush();
            await press('logout');
            await press('sign in');
            shows('yes', 'Bearer a.b.c');
            await act(async () => { revoking.resolve(undefined); });
            await flush();
            expect(refresh).toHaveBeenCalledTimes(2);
            shows('no', 'Bearer anon.tok');
        });

        it('ignores a refresh FAILURE that settles after a newer refresh succeeded: no retry replaces its renewal', async () => {
            const older = deferred<AuthLoginResult>();
            const refresh = vi.fn().mockReturnValueOnce(older.promise).mockResolvedValueOnce(SESSION).mockResolvedValue(ANON);
            const { rerender } = render(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0}><Probe /></AuthProvider>);
            rerender(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0}><Probe /></AuthProvider>);
            await flush();
            shows('yes', 'Bearer a.b.c');
            await act(async () => { older.reject(new Error('502')); });
            await flush();
            expect(refresh).toHaveBeenCalledTimes(2);
            shows('yes', 'Bearer a.b.c');
        });

        it('ignores a refresh FAILURE that settles after a newer refresh settled logged-out: no retry polls', async () => {
            const older = deferred<AuthLoginResult>();
            const refresh = vi.fn().mockReturnValueOnce(older.promise).mockResolvedValueOnce(null).mockResolvedValue(ANON);
            const { rerender } = render(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0}><Probe /></AuthProvider>);
            rerender(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0}><Probe /></AuthProvider>);
            await flush();
            await act(async () => { older.reject(new Error('502')); });
            await flush();
            expect(refresh).toHaveBeenCalledTimes(2);
            shows('no', 'none');
        });

        it('ignores an older refresh\'s ANSWER that settles after a newer refresh\'s answer', async () => {
            const older = deferred<AuthLoginResult>();
            const newer = deferred<AuthLoginResult>();
            const refresh = vi.fn().mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise);
            const { rerender } = render(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0}><Probe /></AuthProvider>);
            rerender(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0}><Probe /></AuthProvider>);
            await act(async () => { newer.resolve(SESSION); });
            await act(async () => { older.resolve(ANON); });
            shows('yes', 'Bearer a.b.c');
        });

        it('ignores an older refresh\'s answer that settles after a newer refresh settled logged-out', async () => {
            const older = deferred<AuthLoginResult>();
            const refresh = vi.fn().mockReturnValueOnce(older.promise).mockResolvedValueOnce(null);
            const { rerender } = render(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0}><Probe /></AuthProvider>);
            rerender(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0}><Probe /></AuthProvider>);
            await flush();
            await act(async () => { older.resolve(SESSION); });
            shows('no', 'none');
        });

        it('applies an older refresh\'s answer while the newer one is still in flight: a host that rebuilds its fetcher still signs in', async () => {
            const older = deferred<AuthLoginResult>();
            const refresh = vi.fn().mockReturnValueOnce(older.promise).mockReturnValue(new Promise<never>(() => { /* never settles */ }));
            const { rerender } = render(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0}><Probe /></AuthProvider>);
            rerender(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0}><Probe /></AuthProvider>);
            await act(async () => { older.resolve(SESSION); });
            shows('yes', 'Bearer a.b.c');
        });

        it('keeps an older refresh\'s session when a refresh started after it fails', async () => {
            // A refresh is not a decision: starting a second one must not throw away the first's answer.
            const older = deferred<AuthLoginResult>();
            const newer = deferred<AuthLoginResult>();
            const refresh = vi.fn().mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise).mockReturnValue(new Promise<never>(() => { /* never settles */ }));
            const { rerender } = render(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0}><Probe /></AuthProvider>);
            rerender(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0}><Probe /></AuthProvider>);
            expect(refresh).toHaveBeenCalledTimes(2);
            await act(async () => { older.resolve(SESSION); });
            await act(async () => { newer.reject(new Error('502')); });
            await flush();
            expect(refresh).toHaveBeenCalledTimes(2);
            shows('yes', 'Bearer a.b.c');
        });
    });

    it('self-heals on a transient cold-boot refresh failure (no token held → schedules a retry)', async () => {
        // First refresh rejects (network/5xx, no injected token) — without the
        // retry the SPA would stay token-less forever; with it, the next attempt
        // acquires the anonymous session. retryDelaySeconds=0 → retry on next tick.
        const refresh = vi.fn()
            .mockRejectedValueOnce(new Error('network blip'))
            .mockResolvedValue(ANON);
        render(
            <AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0}>
                <Probe />
            </AuthProvider>,
        );
        await advance(0);
        await waitFor(() => expect(screen.getByTestId('hdr')).toHaveTextContent('Bearer anon.tok'));
        expect(refresh).toHaveBeenCalledTimes(2);
    });

    it('schedules a retry when a refresh fails transiently while a token IS held, and keeps the token', async () => {
        // Half 1. Desk boots from the injected token, its timer fires, and that refresh hits a
        // 502. The held token must survive the blip (ADR-0112), and something must re-arm: the timer
        // spent the schedule, so without a retry the session expires `refreshSkewSeconds` later and
        // every API call 401s until a manual reload. The mount call and the retry never settle, so the
        // only call that can change anything is the timer's rejection.
        const never = new Promise<never>(() => { /* never settles */ });
        const refresh = vi.fn()
            .mockReturnValueOnce(never)
            .mockRejectedValueOnce(new Error('502'))
            .mockReturnValue(never);
        render(
            <AuthProvider fetcher={fetcherWith({ refresh })} refreshSkewSeconds={0} retryDelaySeconds={0} initialToken={{ accessToken: 'inj.tok', expiresIn: 0.05 }}>
                <Probe />
            </AuthProvider>,
        );
        await advance(50);
        expect(refresh).toHaveBeenCalledTimes(3);
        expect(screen.getByTestId('hdr')).toHaveTextContent('Bearer inj.tok');
    });

    it('retries a mount refresh that failed transiently beside an injected token, rather than waiting out its renewal', async () => {
        // The latest attempt decides the next one. The injected token renews ~59 minutes out, so an
        // operator who reloads during a blip would otherwise read as logged out for that long.
        const refresh = vi.fn()
            .mockRejectedValueOnce(new Error('502'))
            .mockResolvedValue(SESSION);
        render(
            <AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0} initialToken={{ accessToken: 'inj.tok', expiresIn: 3600 }}>
                <Probe />
            </AuthProvider>,
        );
        await advance(0);
        await waitFor(() => expect(screen.getByTestId('auth')).toHaveTextContent('yes'));
        expect(refresh).toHaveBeenCalledTimes(2);
    });

    /**
     * The retry backs off. Every tab retries on its own, and Desk's `/auth/` routes share a 20 r/m
     * per-address budget with login whose 503s land back in the retry. The doublings are the claim,
     * read to the millisecond on the manual scheduler.
     */

    it('doubles retryDelaySeconds for each consecutive failure, up to 16x', async () => {
        const refresh = vi.fn().mockRejectedValue(new Error('502'));
        render(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={1}><Probe /></AuthProvider>);
        await act(async () => { /* the mount refresh rejects, and its retry is armed */ });
        for (const [n, seconds] of [1, 2, 4, 8, 16, 16].entries()) {
            await advance(seconds * 1000 - 1);
            expect(refresh).toHaveBeenCalledTimes(n + 1);
            await advance(1);
            expect(refresh).toHaveBeenCalledTimes(n + 2);
        }
    });

    it('starts the backoff over once a refresh succeeds', async () => {
        const refresh = vi.fn()
            .mockRejectedValueOnce(new Error('502'))
            .mockRejectedValueOnce(new Error('502'))
            .mockResolvedValueOnce(SESSION)
            .mockRejectedValue(new Error('502'));
        render(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={1}><Probe /></AuthProvider>);
        await act(async () => { /* the mount refresh rejects: next retry in 1s */ });
        await advance(1000);
        await advance(2000);
        expect(refresh).toHaveBeenCalledTimes(3);
        expect(screen.getByTestId('auth')).toHaveTextContent('yes');
        // SESSION renews 60s before its 3600s. That renewal fails, and its retry is 1s out again,
        // not the 4s two earlier failures would have left.
        await advance(3540 * 1000);
        expect(refresh).toHaveBeenCalledTimes(4);
        await advance(1000);
        expect(refresh).toHaveBeenCalledTimes(5);
    });

    it('starts the backoff over once a refresh settles logged-out', async () => {
        // `null` is the server's definitive answer, so the failures before it are not a streak the
        // next attempt continues. A host that rebuilds its fetcher re-runs the mount refresh.
        const refresh = vi.fn()
            .mockRejectedValueOnce(new Error('502'))
            .mockRejectedValueOnce(new Error('502'))
            .mockResolvedValueOnce(null)
            .mockRejectedValue(new Error('502'));
        const { rerender } = render(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={1}><Probe /></AuthProvider>);
        await act(async () => { /* the mount refresh rejects: next retry in 1s */ });
        await advance(1000);
        await advance(2000);
        expect(refresh).toHaveBeenCalledTimes(3);
        await act(async () => {
            rerender(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={1}><Probe /></AuthProvider>);
        });
        expect(refresh).toHaveBeenCalledTimes(4);
        await advance(1000);
        expect(refresh).toHaveBeenCalledTimes(5);
    });

    it('boots from an injected anonymous initialToken: bearer present, NOT authenticated', async () => {
        // refresh resolves anonymous (no user cookie) — stays anonymous.
        const fetcher = fetcherWith({ refresh: vi.fn().mockResolvedValue(ANON) });
        render(
            <AuthProvider fetcher={fetcher} initialToken={{ accessToken: 'inj.tok', expiresIn: 900 }}>
                <Probe />
            </AuthProvider>,
        );
        // Seeded immediately → bearer present at first paint; isAuthenticated false.
        expect(screen.getByTestId('hdr')).toHaveTextContent('Bearer inj.tok');
        expect(screen.getByTestId('auth')).toHaveTextContent('no');
    });

    it('upgrades an anonymous boot to a user session when the person is signed in', async () => {
        const fetcher = fetcherWith({ refresh: vi.fn().mockResolvedValue(SESSION) });
        render(
            <AuthProvider fetcher={fetcher} initialToken={{ accessToken: 'inj.tok', expiresIn: 900 }}>
                <Probe />
            </AuthProvider>,
        );
        await waitFor(() => expect(screen.getByTestId('auth')).toHaveTextContent('yes'));
        expect(screen.getByTestId('hdr')).toHaveTextContent('Bearer a.b.c');
    });
    /**
     * The five tests below pin the injected token's refresh from both sides. The provider holds WHEN
     * the refresh runs — an absolute instant — and derives the timer from it, so arming is
     * idempotent: the first two say a schedule survives being re-derived (a re-created equivalent
     * literal must not restart the session's lifetime), and the last three say it survives being
     * torn down (StrictMode, a `doRefresh` identity change) or arriving late. The shape they
     * replaced could only satisfy one side: it ran exactly once, so a cleanup after that one run
     * left nothing, and a token that arrived later was never read at all.
     *
     * They pass `retryDelaySeconds={0}` because a derived schedule is never sooner than that delay,
     * and their lifetimes are milliseconds.
     */

    it('schedules a refresh for the injected token once, from the render that seeded it', async () => {
        // `refresh` never settles, so the ONLY thing that can call it a second time is the timer
        // that schedule armed. expiresIn 0.05s at skew 0 → that timer fires ~50ms later. Delete the
        // seed and this stays at 1: the injected session would expire with no renewal, silently.
        const refresh = vi.fn().mockReturnValue(new Promise<never>(() => { /* never settles */ }));
        render(
            <AuthProvider fetcher={fetcherWith({ refresh })} refreshSkewSeconds={0} retryDelaySeconds={0} initialToken={{ accessToken: 'inj.tok', expiresIn: 0.05 }}>
                <Probe />
            </AuthProvider>,
        );
        await advance(49);
        expect(refresh).toHaveBeenCalledTimes(1);
        await advance(1);
        expect(refresh).toHaveBeenCalledTimes(2);
    });

    it('re-arms the injected token\'s refresh under StrictMode, which unmounts once before settling', async () => {
        // Half 1. StrictMode (desk/src/main.tsx) runs effects, tears them down, and runs them
        // again. A timer ARMED by the first pass is destroyed by that teardown, so a one-shot replay
        // leaves the injected session with no renewal at all. The mount refresh runs twice here, so
        // the count is read as a DELTA — the only extra call that can arrive is the timer's.
        const refresh = vi.fn().mockReturnValue(new Promise<never>(() => { /* never settles */ }));
        renderStrict(
            <AuthProvider fetcher={fetcherWith({ refresh })} refreshSkewSeconds={0} retryDelaySeconds={0} initialToken={{ accessToken: 'inj.tok', expiresIn: 0.05 }}>
                <Probe />
            </AuthProvider>,
        );
        const afterMount = refresh.mock.calls.length;
        // StrictMode did run the effects twice: the case is not vacuous.
        expect(afterMount).toBe(2);
        await advance(50);
        expect(refresh.mock.calls.length).toBeGreaterThan(afterMount);
    });

    it('re-arms the injected token\'s refresh when doRefresh\'s identity changes mid-session', async () => {
        // Half 1, the half that bites a PRODUCTION build: StrictMode is dev-only, but any
        // change to a `doRefresh` dependency re-runs the effect that owns the timer — cleanup first.
        // The re-render lands before the timer would have fired, since time has not moved. The
        // churn is a NEW fetcher object, which is what a host that builds it inline hands over.
        const refresh = vi.fn().mockReturnValue(new Promise<never>(() => { /* never settles */ }));
        const { rerender } = render(
            <AuthProvider fetcher={fetcherWith({ refresh })} refreshSkewSeconds={0} retryDelaySeconds={0} initialToken={{ accessToken: 'inj.tok', expiresIn: 0.15 }}>
                <Probe />
            </AuthProvider>,
        );
        rerender(
            <AuthProvider fetcher={fetcherWith({ refresh })} refreshSkewSeconds={0} retryDelaySeconds={0} initialToken={{ accessToken: 'inj.tok', expiresIn: 0.15 }}>
                <Probe />
            </AuthProvider>,
        );
        const afterRerender = refresh.mock.calls.length;
        await advance(150);
        expect(refresh.mock.calls.length).toBeGreaterThan(afterRerender);
    });

    it('does NOT re-fire a schedule that has already run, when doRefresh changes identity', async () => {
        // A spent schedule left in state reads as a delay of zero for ever — `Math.max(0, at - now)`
        // on an elapsed instant — so any later re-run of the timer effect fires on the spot. A host
        // that rebuilds its `fetcher` inline would then issue one refresh per render.
        const refresh = vi.fn().mockReturnValue(new Promise<never>(() => { /* never settles */ }));
        const { rerender } = render(
            <AuthProvider fetcher={fetcherWith({ refresh })} refreshSkewSeconds={0} retryDelaySeconds={0} initialToken={{ accessToken: 'inj.tok', expiresIn: 0.05 }}>
                <Probe />
            </AuthProvider>,
        );
        // 1 = the mount effect, 2 = the injected token's timer. `refresh` never settles, so nothing
        // reschedules and the schedule is now spent.
        await advance(50);
        expect(refresh).toHaveBeenCalledTimes(2);

        // Churn `doRefresh`'s identity with a new fetcher object. The mount effect legitimately
        // re-runs — that is 3 — and the timer effect must contribute nothing at all.
        rerender(
            <AuthProvider fetcher={fetcherWith({ refresh })} refreshSkewSeconds={0} retryDelaySeconds={0} initialToken={{ accessToken: 'inj.tok', expiresIn: 0.05 }}>
                <Probe />
            </AuthProvider>,
        );
        // An immediate re-arm would be due now: let time move for it.
        await advance(30);
        expect(clock.pending()).toBe(0);
        expect(refresh).toHaveBeenCalledTimes(3);
    });

    it('does NOT let a late initialToken displace a session the renewal already established', async () => {
        // The injected token SEEDS a session; it never replaces one. The very host that makes a late
        // token possible — one whose `readInjectedSession()` resolves asynchronously — is the host
        // that can resolve it AFTER the mount refresh has already upgraded to a user session. The
        // injected token is anonymous by construction (ADR-0112), so adopting it there would log the
        // operator out, and the downgrade would look like the backend dropping their session.
        const fetcher = fetcherWith({ refresh: vi.fn().mockResolvedValue(SESSION) });
        const { rerender } = render(
            <AuthProvider fetcher={fetcher}><Probe /></AuthProvider>,
        );
        await waitFor(() => expect(screen.getByTestId('auth')).toHaveTextContent('yes'));

        rerender(
            <AuthProvider fetcher={fetcher} initialToken={{ accessToken: 'inj.tok', expiresIn: 900 }}>
                <Probe />
            </AuthProvider>,
        );
        expect(screen.getByTestId('auth')).toHaveTextContent('yes');
        expect(screen.getByTestId('hdr')).toHaveTextContent('Bearer a.b.c');
    });

    it('adopts an initialToken that arrives on a LATER render, and schedules its refresh', async () => {
        // Half 2. A host whose session resolves asynchronously — `readInjectedSession()`, or a
        // shell that mounts before `window.__ZAREL_SESSION__` is populated — renders once without a
        // token and again with one. Reading the prop only in a first-render initialiser drops that
        // second render entirely: no bearer, and no refresh ever scheduled.
        const refresh = vi.fn().mockReturnValue(new Promise<never>(() => { /* never settles */ }));
        const fetcher = fetcherWith({ refresh });
        const { rerender } = render(
            <AuthProvider fetcher={fetcher} refreshSkewSeconds={0} retryDelaySeconds={0}><Probe /></AuthProvider>,
        );
        expect(screen.getByTestId('hdr')).toHaveTextContent('none');
        const afterMount = refresh.mock.calls.length;

        rerender(
            <AuthProvider fetcher={fetcher} refreshSkewSeconds={0} retryDelaySeconds={0} initialToken={{ accessToken: 'inj.tok', expiresIn: 0.05 }}>
                <Probe />
            </AuthProvider>,
        );
        await waitFor(() => expect(screen.getByTestId('hdr')).toHaveTextContent('Bearer inj.tok'));
        expect(screen.getByTestId('auth')).toHaveTextContent('no');
        await advance(50);
        expect(refresh.mock.calls.length).toBeGreaterThan(afterMount);
    });

    it('does NOT re-refresh when the caller re-creates an equivalent initialToken literal', async () => {
        // Kills "just list `initialToken` in the deps". A host that writes `initialToken={{ … }}`
        // inline builds a new object every render, so keying on identity re-refreshes and re-arms
        // the timer on every unrelated re-render of the host — this package's own tests included.
        const refresh = vi.fn().mockReturnValue(new Promise<never>(() => { /* never settles */ }));
        const fetcher = fetcherWith({ refresh });
        const { rerender } = render(
            <AuthProvider fetcher={fetcher} initialToken={{ accessToken: 'inj.tok', expiresIn: 3600 }}>
                <Probe />
            </AuthProvider>,
        );
        await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
        // A NEW object, structurally identical — exactly what an un-hoisted JSX literal produces.
        rerender(
            <AuthProvider fetcher={fetcher} initialToken={{ accessToken: 'inj.tok', expiresIn: 3600 }}>
                <Probe />
            </AuthProvider>,
        );
        expect(refresh).toHaveBeenCalledTimes(1);
    });

    /**
     * Half 2: the floor under a derived schedule. `expiresIn - refreshSkewSeconds` is zero or
     * negative for a token that arrives already inside its skew window, NaN for a lifetime that is
     * not a number, and past what a browser timer can count for a long one. All three used to arm a timer
     * that fires at once; the third is now the scheduler's to cut short. Calls are stamped where they are made, never where an assertion reads them.
     */

    it('does NOT refresh in a loop when a refresh returns a token already inside its skew window', async () => {
        // Under the defaults (skew 60, retry 5) a 30s token schedules its renewal 5s out. Unfloored,
        // it scheduled one at once, and each renewal returned another such token.
        const refresh = vi.fn().mockResolvedValue({ ...ANON, accessToken: 'short.tok', expiresIn: 30 });
        render(<AuthProvider fetcher={fetcherWith({ refresh })}><Probe /></AuthProvider>);
        await waitFor(() => expect(screen.getByTestId('hdr')).toHaveTextContent('Bearer short.tok'));
        await advance(100);
        expect(refresh).toHaveBeenCalledTimes(1);
    });

    it('still renews a token inside its skew window, retryDelaySeconds apart', async () => {
        // The control for the clause above, which a floor that dropped the schedule, or ignored the
        // prop, would also pass.
        const stamps: number[] = [];
        const refresh = vi.fn(() => {
            stamps.push(clock.now());
            return Promise.resolve({ ...ANON, expiresIn: 30 });
        });
        render(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0.1}><Probe /></AuthProvider>);
        await advance(0);
        await advance(100);
        await advance(100);
        expect(stamps).toHaveLength(3);
        expect(stamps[1] - stamps[0]).toBe(100);
        expect(stamps[2] - stamps[1]).toBe(100);
    });

    it('reads an expiresIn that is not a number as the floor, not as "refresh now"', async () => {
        // Desk's `readInjectedSession` admits NaN: its check is `typeof expires_in === 'number'`.
        const stamps: number[] = [];
        const refresh = vi.fn(() => {
            stamps.push(clock.now());
            return new Promise<never>(() => { /* never settles */ });
        });
        const seeded = clock.now();
        render(
            <AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={0.1} initialToken={{ accessToken: 'inj.tok', expiresIn: Number.NaN }}>
                <Probe />
            </AuthProvider>,
        );
        await advance(99);
        expect(stamps).toHaveLength(1);
        await advance(1);
        expect(stamps).toHaveLength(2);
        expect(stamps[1] - seeded).toBe(100);
    });

    // A lifetime past what a browser timer can count (2^31-1 ms) is scheduled at that lifetime, and
    // cutting it to what the timer counts is the scheduler's: `browserScheduler`'s test holds that.
    it('schedules the renewal of a lifetime longer than a timer can count at that lifetime, never at once', async () => {
        const refresh = vi.fn().mockReturnValue(new Promise<never>(() => { /* never settles */ }));
        render(
            <AuthProvider fetcher={fetcherWith({ refresh })} initialToken={{ accessToken: 'inj.tok', expiresIn: 30 * 24 * 3600 }}>
                <Probe />
            </AuthProvider>,
        );
        await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
        await advance((30 * 24 * 3600 - 60) * 1000 - 1);
        expect(refresh).toHaveBeenCalledTimes(1);
        await advance(1);
        expect(refresh).toHaveBeenCalledTimes(2);
    });

    it('schedules a retry longer than a timer can count at its delay, never at once', async () => {
        const refresh = vi.fn().mockRejectedValue(new Error('502'));
        render(<AuthProvider fetcher={fetcherWith({ refresh })} retryDelaySeconds={3_000_000}><Probe /></AuthProvider>);
        await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
        await advance(3_000_000 * 1000 - 1);
        expect(refresh).toHaveBeenCalledTimes(1);
        await advance(1);
        expect(refresh).toHaveBeenCalledTimes(2);
    });

    it('floors the renewal of an initialToken adopted on a LATER render too', async () => {
        // The adoption effect derives its own schedule, apart from the initialiser and `setSession`.
        const stamps: number[] = [];
        const refresh = vi.fn(() => {
            stamps.push(clock.now());
            return new Promise<never>(() => { /* never settles */ });
        });
        const fetcher = fetcherWith({ refresh });
        const { rerender } = render(<AuthProvider fetcher={fetcher} retryDelaySeconds={0.1}><Probe /></AuthProvider>);
        const adopted = clock.now();
        rerender(
            <AuthProvider fetcher={fetcher} retryDelaySeconds={0.1} initialToken={{ accessToken: 'inj.tok', expiresIn: Number.NaN }}>
                <Probe />
            </AuthProvider>,
        );
        await advance(99);
        expect(stamps).toHaveLength(1);
        await advance(1);
        expect(stamps).toHaveLength(2);
        expect(stamps[1] - adopted).toBe(100);
    });

    it('keeps a pending retry when an initialToken arrives on a LATER render', async () => {
        // Adopting a token is not a refresh attempt, so it must not replace the retry a failed mount
        // refresh left pending with the token's own renewal, ~59 minutes out: an operator still signed in
        // at the identity provider would read as anonymous for that long. The manual scheduler fixes the
        // order: the rejection has landed before the token arrives.
        const refresh = vi.fn()
            .mockRejectedValueOnce(new Error('502'))
            .mockReturnValue(new Promise<never>(() => { /* never settles */ }));
        const fetcher = fetcherWith({ refresh });
        const { rerender } = render(<AuthProvider fetcher={fetcher} retryDelaySeconds={1}><Probe /></AuthProvider>);
        await act(async () => { /* the mount refresh rejects: a retry is pending 1s out */ });
        await act(async () => {
            rerender(
                <AuthProvider fetcher={fetcher} retryDelaySeconds={1} initialToken={{ accessToken: 'inj.tok', expiresIn: 3600 }}>
                    <Probe />
                </AuthProvider>,
            );
        });
        expect(screen.getByTestId('hdr')).toHaveTextContent('Bearer inj.tok');
        await advance(1000);
        expect(refresh).toHaveBeenCalledTimes(2);
    });
});
