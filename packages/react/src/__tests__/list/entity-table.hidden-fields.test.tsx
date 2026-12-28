// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EntityTable } from '../../index.js';
import {
    RenderEnv,
    installMockSdk,
    uninstallMockSdk,
    makeRecords,
    makeListMock,
} from './test-helpers.js';

describe('<EntityTable hiddenFields={…}> (US1)', () => {
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('omits the hidden column from the rendered table', async () => {
        installMockSdk({ list: makeListMock(makeRecords(3), 3) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" hiddenFields={['priority']} />
            </RenderEnv>,
        );

        await screen.findByText('Task 1');
        // Header for "Priority" must be absent.
        expect(screen.queryByRole('columnheader', { name: /Priority/i })).toBeNull();
        // Other catalog columns remain.
        expect(screen.getByRole('columnheader', { name: /Title/i })).toBeInTheDocument();
        expect(screen.getByRole('columnheader', { name: /Due date/i })).toBeInTheDocument();
    });
});
