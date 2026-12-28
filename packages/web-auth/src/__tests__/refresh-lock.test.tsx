// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// ADR-0147 D4, US5 — no two refreshes of one origin are ever in flight at once.
//
// The refresh value is single-use, so two refreshes presenting the same cookie race: one rotates, and
// the loser's 401 CLEARS the cookie the winner just set. Measured before this: the Desk under
// StrictMode sent its two mount refreshes concurrently, and two tabs had no coordination at all.
// Every refresh now runs under one Web Lock per origin. These tests give jsdom a FIFO lock manager
// (one per "browser") and measure the most refreshes ever in flight together.

import * as React from 'react';
import { screen, waitFor, type RenderResult } from '@testing-library/react';
import { vi, type Mock } from 'vitest';
import { AuthProvider, REFRESH_LOCK_NAME, useAuth } from '../auth-provider.js';
import type { AuthFetcher, AuthLoginResult } from '../auth-fetcher.js';
import { scheduledRender } from './scheduled-render.js';

// The provider reads its time from a manual scheduler: a retry runs when `advance` says so.
let render: (ui: React.ReactElement) => RenderResult;
let renderStrict: (ui: React.ReactElement) => RenderResult;
let advance: (ms: number) => Promise<void>;
beforeEach(() => {
    ({ render, renderStrict, advance } = scheduledRender());
});

const SESSION: AuthLoginResult = { accessToken: 'a.b.c', expiresIn: 3600, user: { name: 'alice' } };

interface FifoLocks {
    readonly names: string[];
    readonly request: (name: string, callback: () => Promise<unknown>) => Promise<unknown>;
}

/** A lock manager with the one property the provider relies on: one holder per name, in order. */
function fifoLocks(): FifoLocks {
    const tails = new Map<string, Promise<unknown>>();
    const names: string[] = [];
    return {
        names,
        request: (name: string, callback: () => Promise<unknown>): Promise<unknown> => {
            names.push(name);
            const prior = tails.get(name) ?? Promise.resolve();
            const run = prior.then(() => callback(), () => callback());
            tails.set(name, run.catch(() => undefined));
            return run;
        },
    };
}

interface SlowRefresh {
    readonly refresh: Mock<() => Promise<AuthLoginResult>>;
    readonly peak: { value: number };
}

/** A refresh that takes a while and records how many were in flight at its peak. */
function slowRefresh(): SlowRefresh {
    let inFlight = 0;
    const peak = { value: 0 };
    const refresh = vi.fn(async (): Promise<AuthLoginResult> => {
        inFlight += 1;
        peak.value = Math.max(peak.value, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 20));
        inFlight -= 1;
        return SESSION;
    });
    return { refresh, peak };
}

function Probe({ id }: { id: string }): React.JSX.Element {
    const { isAuthenticated } = useAuth();
    return <span data-testid={id}>{isAuthenticated ? 'yes' : 'no'}</span>;
}

const fetcherOf = (refresh: AuthFetcher['refresh']): AuthFetcher => ({ refresh, logout: vi.fn() });

describe('a refresh runs under the origin\'s refresh lock', () => {
    let locks: ReturnType<typeof fifoLocks>;
    beforeEach(() => {
        locks = fifoLocks();
        Object.defineProperty(navigator, 'locks', { value: locks, configurable: true });
    });
    afterEach(() => {
        Reflect.deleteProperty(navigator, 'locks');
    });

    it('two tabs of one origin never refresh at once', async () => {
        const { refresh, peak } = slowRefresh();
        render(
            <>
                <AuthProvider fetcher={fetcherOf(refresh)}><Probe id="a" /></AuthProvider>
                <AuthProvider fetcher={fetcherOf(refresh)}><Probe id="b" /></AuthProvider>
            </>,
        );
        await waitFor(() => expect(screen.getByTestId('b')).toHaveTextContent('yes'));
        expect(screen.getByTestId('a')).toHaveTextContent('yes');
        expect(refresh).toHaveBeenCalledTimes(2);
        expect(peak.value).toBe(1);
        expect(locks.names).toEqual([REFRESH_LOCK_NAME, REFRESH_LOCK_NAME]);
    });

    it('a page whose mount runs twice (StrictMode) never has two refreshes in flight', async () => {
        const { refresh, peak } = slowRefresh();
        renderStrict(
            <AuthProvider fetcher={fetcherOf(refresh)}><Probe id="a" /></AuthProvider>,
        );
        await waitFor(() => expect(screen.getByTestId('a')).toHaveTextContent('yes'));
        await waitFor(() => expect(refresh.mock.calls.length).toBeGreaterThanOrEqual(2));
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(peak.value).toBe(1);
    });

    it('a logout waits for a refresh in flight in another tab, so it revokes the value that refresh set', async () => {
        const order: string[] = [];
        let release!: () => void;
        const slow = vi.fn((): Promise<AuthLoginResult> => {
            order.push('refresh:start');
            return new Promise((resolve) => { release = (): void => { order.push('refresh:end'); resolve(SESSION); }; });
        });
        const logout = vi.fn(async (): Promise<void> => { order.push('logout'); });
        function LogoutButton(): React.JSX.Element {
            const { logout: out } = useAuth();
            return <button onClick={() => { void out(); }}>logout</button>;
        }
        render(
            <>
                <AuthProvider fetcher={{ refresh: slow, logout: vi.fn() }}><Probe id="b" /></AuthProvider>
                <AuthProvider fetcher={{ refresh: vi.fn().mockResolvedValue(SESSION), logout }}><LogoutButton /></AuthProvider>
            </>,
        );
        await waitFor(() => expect(slow).toHaveBeenCalled());
        screen.getByRole('button', { name: 'logout' }).click();
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(logout).not.toHaveBeenCalled();
        release();
        await waitFor(() => expect(logout).toHaveBeenCalled());
        expect(order.indexOf('logout')).toBeGreaterThan(order.indexOf('refresh:end'));
    });

    it('a refresh the logout waited for does not sign the person back in when it answers', async () => {
        // Under the lock the refresh in flight always answers before the logout revokes, and it
        // answers the session being logged out of.
        let release!: () => void;
        let downgrade!: () => void;
        const refresh = vi.fn()
            .mockReturnValueOnce(new Promise<AuthLoginResult>((resolve) => { release = (): void => { resolve(SESSION); }; }))
            .mockReturnValueOnce(new Promise<AuthLoginResult>((resolve) => {
                downgrade = (): void => { resolve({ accessToken: 'anon.tok', expiresIn: 900, user: { name: 'anonymous' } }); };
            }));
        const logout = vi.fn().mockResolvedValue(undefined);
        function LogoutButton(): React.JSX.Element {
            const { logout: out, userName } = useAuth();
            return <button onClick={() => { void out(); }}>{userName ?? 'none'}</button>;
        }
        render(<AuthProvider fetcher={{ refresh, logout }}><LogoutButton /></AuthProvider>);
        await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
        screen.getByRole('button').click();
        await waitFor(() => expect(screen.getByRole('button')).toHaveTextContent('none'));
        release();
        // The logout has revoked and its downgrade is in flight: the answer the logout waited for
        // has settled, and the person still reads as signed out.
        await waitFor(() => expect(refresh).toHaveBeenCalledTimes(2));
        expect(logout).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('button')).toHaveTextContent('none');
        downgrade();
        await waitFor(() => expect(screen.getByRole('button')).toHaveTextContent('anonymous'));
    });

    it('a refresh that throws releases the lock, so the next one still runs', async () => {
        const refresh = vi.fn()
            .mockRejectedValueOnce(new Error('network blip'))
            .mockResolvedValue(SESSION);
        render(<AuthProvider fetcher={fetcherOf(refresh)} retryDelaySeconds={0}><Probe id="a" /></AuthProvider>);
        await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
        await advance(0);
        await waitFor(() => expect(screen.getByTestId('a')).toHaveTextContent('yes'));
        expect(refresh).toHaveBeenCalledTimes(2);
    });
});

describe('without the Web Locks API', () => {
    it('refreshes unlocked, as before', async () => {
        expect((navigator as { locks?: unknown }).locks).toBeUndefined();
        const refresh = vi.fn().mockResolvedValue(SESSION);
        render(<AuthProvider fetcher={fetcherOf(refresh)}><Probe id="a" /></AuthProvider>);
        await waitFor(() => expect(screen.getByTestId('a')).toHaveTextContent('yes'));
    });
});
