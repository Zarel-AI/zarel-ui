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

describe('<EntityColumn> name not in catalog without virtual flag (US2 dev-error)', () => {
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('throws with helpful \'did you mean to set virtual?\' message', () => {
        installMockSdk({ list: makeListMock(makeRecords(1), 1) });
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

        expect(() => render(
            <RenderEnv>
                <EntityTable entity="tasks">
                    <EntityColumn name="not_a_field" render={() => <span>X</span>} />
                </EntityTable>
            </RenderEnv>,
        )).toThrow(/list\.unknownColumn/);

        errorSpy.mockRestore();
    });
});
