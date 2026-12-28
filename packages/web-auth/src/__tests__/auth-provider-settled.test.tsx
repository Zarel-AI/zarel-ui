// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// `isSettled` — whether the provider has an answer yet. Before the mount refresh resolves, "no
// session" and "not known yet" look the same; a host that gates on `isAuthenticated` alone shows
// its sign-in for a beat on every cold load, and starts fetching with no token.

import * as React from 'react';
import { screen, waitFor, type RenderResult } from '@testing-library/react';
import { vi } from 'vitest';
import { AuthProvider, useAuth } from '../auth-provider.js';
import type { AuthFetcher, AuthLoginResult } from '../auth-fetcher.js';
import { scheduledRender } from './scheduled-render.js';

// The provider reads its time from a manual scheduler: a retry runs when `advance` says so.
let render: (ui: React.ReactElement) => RenderResult;
let advance: (ms: number) => Promise<void>;
beforeEach(() => {
    ({ render, advance } = scheduledRender());
});

const SESSION: AuthLoginResult = { accessToken: 'a.b.c', expiresIn: 3600, user: { name: 'alice' } };

function Probe(): React.JSX.Element {
    const { isSettled, isAuthenticated } = useAuth();
    return <span data-testid="state">{`${isSettled ? 'settled' : 'pending'}:${isAuthenticated ? 'in' : 'out'}`}</span>;
}

const fetcher = (refresh: AuthFetcher['refresh']): AuthFetcher => ({ refresh, logout: vi.fn().mockResolvedValue(undefined) });

describe('isSettled', () => {
    it('is pending until the mount refresh answers', async () => {
        let resolve: (r: AuthLoginResult) => void = () => undefined;
        const pending = new Promise<AuthLoginResult>((r) => { resolve = r; });
        render(<AuthProvider fetcher={fetcher(() => pending)}><Probe /></AuthProvider>);
        expect(screen.getByTestId('state')).toHaveTextContent('pending:out');
        resolve(SESSION);
        await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('settled:in'));
    });

    it('settles logged-out when the refresh answers that there is no session', async () => {
        render(<AuthProvider fetcher={fetcher(vi.fn().mockResolvedValue(null))}><Probe /></AuthProvider>);
        await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('settled:out'));
    });

    it('stays pending while a failing refresh is retried — a blip is not an answer', async () => {
        const refresh = vi.fn().mockRejectedValue(new Error('backend down'));
        render(<AuthProvider fetcher={fetcher(refresh)} retryDelaySeconds={0}><Probe /></AuthProvider>);
        await advance(0);
        expect(refresh.mock.calls.length).toBeGreaterThan(1);
        expect(screen.getByTestId('state')).toHaveTextContent('pending:out');
    });

    it('is settled from the start when the fetcher cannot refresh at all', () => {
        render(<AuthProvider fetcher={{}}><Probe /></AuthProvider>);
        expect(screen.getByTestId('state')).toHaveTextContent('settled:out');
    });
});
