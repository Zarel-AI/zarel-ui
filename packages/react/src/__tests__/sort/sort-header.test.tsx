// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EntityTable } from '../../index.js';
import {
    RenderEnv,
    installMockSdk,
    uninstallMockSdk,
    makeRecords,
    makeListMock,
    type MockSdk,
} from '../list/test-helpers.js';

/*
 * `delay: null` on every `userEvent.setup()` is load-hardening, not a style choice.
 *
 * MEASURED 2026-08-28. This file's first test needs ~1.1s alone and took ~9s against a
 * 5000ms default while the machine was busy. The issue attributed that to "60 other workspaces
 * competing" — but `scripts/toolchain/run-tests.mjs` runs workspaces SEQUENTIALLY, and the timeout
 * reproduces deterministically with 22 busy loops and this ONE file running, nothing else from the
 * repository at all.
 *
 * The cost is `userEvent`'s default `delay: 0`, which yields a macrotask between every pointer
 * sub-event; under load each of those yields queues behind whatever else wants the CPU, and three
 * click-and-refetch cycles in one test multiply it. Raising `testTimeout` would buy margin at the
 * price of making a genuinely hung test take that much longer to report — the clock is not what is
 * wrong. Removing the yields is, and it is the same answer reached for the markdown suite in
 * this package: preload the chunk rather than wait longer for it.
 *
 * Removing them exposed a second defect the 5000ms had been hiding: two reads ran synchronously
 * after an interaction that re-renders, and passed only because the delay yielded first. They are
 * `findBy*` now. A test whose pass depends on how busy the machine is was never testing the clock
 * on purpose.
 */describe('Sort header click integration with <EntityTable> (US4)', () => {
    let sdk: MockSdk;
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('plain click cycles primary asc → desc → none and refetches via SDK', async () => {
        sdk = installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        const user = userEvent.setup({ delay: null });

        await user.click(screen.getByTestId('sort-header-title')); // → primary asc
        await waitFor(() => {
            const c = sdk.list.mock.calls.at(-1);
            expect(c?.[1]?.sort).toEqual([{ field: 'title', dir: 'asc' }]);
        });

        await user.click(screen.getByTestId('sort-header-title')); // → desc
        await waitFor(() => {
            const c = sdk.list.mock.calls.at(-1);
            expect(c?.[1]?.sort).toEqual([{ field: 'title', dir: 'desc' }]);
        });

        await user.click(screen.getByTestId('sort-header-title')); // → none (sort=[])
        await waitFor(() => {
            const c = sdk.list.mock.calls.at(-1);
            expect(c?.[1]?.sort).toBeUndefined();
        });
    });

    it('shift-click adds secondary sort + numeric badges appear', async () => {
        sdk = installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        const user = userEvent.setup({ delay: null });

        await user.click(screen.getByTestId('sort-header-title'));
        await user.keyboard('{Shift>}');
        await user.click(await screen.findByTestId('sort-header-due_date'));
        await user.keyboard('{/Shift}');

        await waitFor(() => {
            const c = sdk.list.mock.calls.at(-1);
            expect(c?.[1]?.sort).toEqual([
                { field: 'title', dir: 'asc' },
                { field: 'due_date', dir: 'asc' },
            ]);
        });
        // Two priority badges visible. `findAll`, not `getAll`: the badges land in a commit after
        // the one that settles the SDK call above, and a synchronous read here was passing only
        // because `userEvent`'s per-sub-event delay happened to yield long enough first.
        expect(await screen.findAllByTestId('sort-priority-badge')).toHaveLength(2);
    });

    it('aria-sort reflects current direction', async () => {
        sdk = installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        // Initially title is not in sort → none.
        expect(screen.getByTestId('sort-header-title').getAttribute('aria-sort')).toBe('none');

        await userEvent.setup({ delay: null }).click(screen.getByTestId('sort-header-title'));
        await waitFor(() =>
            expect(screen.getByTestId('sort-header-title').getAttribute('aria-sort')).toBe('ascending'),
        );
    });
});
