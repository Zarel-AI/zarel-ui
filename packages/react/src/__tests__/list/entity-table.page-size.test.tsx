// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, afterEach, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { EntityTable } from '../../index.js';
import {
    RenderEnv,
    installMockSdk,
    uninstallMockSdk,
    makeRecords,
    makeListMock,
    type MockSdk,
} from './test-helpers.js';

describe('<EntityTable defaultPageSize={…}> (US1)', () => {
    let sdk: MockSdk;

    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('passes pageSize=50 to the SDK as limit=50', async () => {
        sdk = installMockSdk({ list: makeListMock(makeRecords(50), 200) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" defaultPageSize={50} />
            </RenderEnv>,
        );
        await waitFor(() => expect(sdk.list).toHaveBeenCalled());
        expect(sdk.list.mock.calls[0]?.[1]).toEqual(expect.objectContaining({ limit: 50 }));
    });

    it('clamps pageSize=0 to default 20 with dev warning', async () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        sdk = installMockSdk({ list: makeListMock(makeRecords(20), 100) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" defaultPageSize={0} />
            </RenderEnv>,
        );
        await waitFor(() => expect(sdk.list).toHaveBeenCalled());
        expect(sdk.list.mock.calls[0]?.[1]).toEqual(expect.objectContaining({ limit: 20 }));
        expect(warnSpy).toHaveBeenCalled();
    });

    it('clamps pageSize=500 to 200 with dev warning', async () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        sdk = installMockSdk({ list: makeListMock(makeRecords(20), 100) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" defaultPageSize={500} />
            </RenderEnv>,
        );
        await waitFor(() => expect(sdk.list).toHaveBeenCalled());
        expect(sdk.list.mock.calls[0]?.[1]).toEqual(expect.objectContaining({ limit: 200 }));
        expect(warnSpy).toHaveBeenCalled();
    });
});
