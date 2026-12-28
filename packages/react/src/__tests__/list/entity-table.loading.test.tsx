// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { EntityTable } from '../../index.js';
import {
    RenderEnv,
    installMockSdk,
    uninstallMockSdk,
    type MockSdk,
} from './test-helpers.js';

describe('<EntityTable> loading state (US1)', () => {
    let sdk: MockSdk;

    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('renders aria-busy skeleton while the SDK list is in flight', async () => {
        let resolveList: ((value: unknown) => void) | undefined;
        const pending = new Promise((resolve) => { resolveList = resolve; });
        sdk = installMockSdk({
            list: vi.fn(() => pending) as unknown as MockSdk['list'],
        });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" />
            </RenderEnv>,
        );

        const busyEl = await screen.findByRole('table');
        // The wrapping div (or table container) should have aria-busy="true"
        // while data is in flight.
        const busy = document.querySelector('[aria-busy="true"]');
        expect(busy).not.toBeNull();

        resolveList?.({ records: [], total: 0 });
        await waitFor(() => expect(sdk.list).toHaveBeenCalled());
        expect(busyEl).toBeInTheDocument();
    });
});
