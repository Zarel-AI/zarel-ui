// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, afterEach, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { RecordData } from '@zarel-ai/sdk';
import { EntityTable, EntityColumn } from '../../index.js';
import {
    RenderEnv,
    installMockSdk,
    uninstallMockSdk,
    makeRecords,
    makeListMock,
} from './test-helpers.js';

describe('<EntityTable rowHref> (US5)', () => {
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('wraps each catalog cell content in <a href> when rowHref returns a non-empty string', async () => {
        installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" rowHref={(r: RecordData) => `/tasks/${r.id}`} />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        const dataRows = screen.getAllByRole('row').slice(1); // skip header
        // Each data row has anchor wrappers — at least one with the href.
        for (let i = 0; i < dataRows.length; i++) {
            const anchors = within(dataRows[i]!).getAllByRole('link');
            expect(anchors.length).toBeGreaterThan(0);
            for (const a of anchors) {
                expect(a.getAttribute('href')).toBe(`/tasks/${i + 1}`);
            }
        }
    });

    it('renders rows without anchor wrap when rowHref returns empty string', async () => {
        installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" rowHref={() => ''} />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        // No anchor in any row.
        expect(screen.queryAllByRole('link')).toHaveLength(0);
    });

    it('renders rows without anchor wrap when rowHref is omitted', async () => {
        installMockSdk({ list: makeListMock(makeRecords(2), 2) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" />
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        expect(screen.queryAllByRole('link')).toHaveLength(0);
    });

    it('virtual column cells are NOT wrapped in anchor (consumer keeps event control)', async () => {
        installMockSdk({ list: makeListMock(makeRecords(1), 1) });
        render(
            <RenderEnv>
                <EntityTable entity="tasks" rowHref={(r: RecordData) => `/tasks/${r.id}`}>
                    <EntityColumn
                        name="actions"
                        virtual
                        position="end"
                        header="Actions"
                        render={() => <button data-testid="virtual-btn" type="button">Action</button>}
                    />
                </EntityTable>
            </RenderEnv>,
        );
        await screen.findByText('Task 1');
        const virtualBtn = screen.getByTestId('virtual-btn');
        // No ancestor anchor for the virtual button's <td>.
        let p: HTMLElement | null = virtualBtn;
        while (p && p.tagName !== 'TD') p = p.parentElement;
        expect(p).not.toBeNull();
        const tdAnchors = within(p!).queryAllByRole('link');
        expect(tdAnchors).toHaveLength(0);
    });
});
