// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EntityTableProvider, useEntityTable } from '../../index.js';
import {
    RenderEnv,
    installMockSdk,
    uninstallMockSdk,
    makeRecords,
    makeListMock,
    type MockSdk,
} from './test-helpers.js';

describe('<EntityTableProvider> + useEntityTable() compound API (US7)', () => {
    let sdk: MockSdk;

    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    function CustomLayout(): React.JSX.Element {
        const ctx = useEntityTable();
        return (
            <div>
                <div data-testid="record-count">{ctx.records.length}</div>
                <div data-testid="total">{ctx.total}</div>
                <div data-testid="loading">{String(ctx.isLoading)}</div>
                <button
                    type="button"
                    onClick={() => ctx.setFilters({ priority: 'high' })}
                    data-testid="apply-filter"
                >
                    Apply filter
                </button>
                <button
                    type="button"
                    onClick={() => ctx.setPage(ctx.page + 1)}
                    data-testid="next-page"
                >
                    Next
                </button>
            </div>
        );
    }

    it('exposes records / total / loading state to a custom layout child', async () => {
        sdk = installMockSdk({ list: makeListMock(makeRecords(5), 12) });
        render(
            <RenderEnv>
                <EntityTableProvider entity="tasks">
                    <CustomLayout />
                </EntityTableProvider>
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('record-count').textContent).toBe('5'));
        expect(screen.getByTestId('total').textContent).toBe('12');
        expect(screen.getByTestId('loading').textContent).toBe('false');
    });

    it('child setFilters triggers refetch with new filter shape', async () => {
        sdk = installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        render(
            <RenderEnv>
                <EntityTableProvider entity="tasks">
                    <CustomLayout />
                </EntityTableProvider>
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('record-count').textContent).toBe('2'));
        const initialCalls = sdk.list.mock.calls.length;

        await userEvent.setup().click(screen.getByTestId('apply-filter'));
        await waitFor(() => expect(sdk.list.mock.calls.length).toBeGreaterThan(initialCalls));
        const lastCall = sdk.list.mock.calls.at(-1);
        // The custom layout passes filters as scalar shorthand; the provider
        // stores them as-is and forwards to the SDK. The SDK serializer
        // handles scalar / FilterExpr / FilterExpr[] shapes transparently.
        expect(lastCall?.[1]?.filters).toEqual({ priority: 'high' });
    });

    it('child setPage updates page (state read-back)', async () => {
        sdk = installMockSdk({ list: makeListMock(makeRecords(2), 100) });
        // The observer RENDERS the page rather than writing it to a variable outside itself:
        // a component may not do the second (a discarded render would leave its value behind),
        // and the span was already there, so the assertion just reads it.
        function Observer(): React.JSX.Element {
            const ctx = useEntityTable();
            return <span>p={ctx.page}</span>;
        }
        render(
            <RenderEnv>
                <EntityTableProvider entity="tasks">
                    <CustomLayout />
                    <Observer />
                </EntityTableProvider>
            </RenderEnv>,
        );
        await waitFor(() => expect(screen.getByTestId('record-count').textContent).toBe('2'));
        expect(screen.getByText('p=1')).toBeInTheDocument();

        await userEvent.setup().click(screen.getByTestId('next-page'));
        await waitFor(() => expect(screen.getByText('p=2')).toBeInTheDocument());
    });
});

describe('useEntityTable() outside provider (US7 acceptance scenario 2)', () => {
    function Misuse(): React.JSX.Element {
        useEntityTable();
        return <span>x</span>;
    }

    it('throws a helpful error when called without <EntityTableProvider>', () => {
        const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        expect(() => render(<Misuse />)).toThrow(/<EntityTableProvider>/);
        errSpy.mockRestore();
    });
});

