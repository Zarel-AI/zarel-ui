// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, afterEach, vi } from 'vitest';
import { render } from '@testing-library/react';
import { EntityTable, EntityColumn } from '../../index.js';
import {
    RenderEnv,
    installMockSdk,
    uninstallMockSdk,
    makeRecords,
    makeListMock,
} from './test-helpers.js';

describe('<EntityColumn> override conflicts (US2 / FR-C05, FR-C06)', () => {
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('throws when virtual column name collides with catalog field', () => {
        installMockSdk({ list: makeListMock(makeRecords(1), 1) });
        // Suppress React's error-boundary-style logging during the throw.
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

        expect(() => render(
            <RenderEnv>
                <EntityTable entity="tasks">
                    <EntityColumn name="title" virtual render={() => <span>X</span>} />
                </EntityTable>
            </RenderEnv>,
        )).toThrow(/list\.virtualColumnConflict/);

        errorSpy.mockRestore();
    });

    it('emits dev warning + last-wins for duplicate non-virtual override on same field', async () => {
        installMockSdk({ list: makeListMock(makeRecords(1), 1) });
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

        const { findByTestId } = render(
            <RenderEnv>
                <EntityTable entity="tasks">
                    <EntityColumn name="title" render={() => <span data-testid="first">First</span>} />
                    <EntityColumn name="title" render={() => <span data-testid="second">Second</span>} />
                </EntityTable>
            </RenderEnv>,
        );

        const second = await findByTestId('second');
        expect(second).toBeInTheDocument();
        expect(warnSpy).toHaveBeenCalledWith(expect.stringMatching(/Duplicate <EntityColumn name='title'>/));

        warnSpy.mockRestore();
    });
});
