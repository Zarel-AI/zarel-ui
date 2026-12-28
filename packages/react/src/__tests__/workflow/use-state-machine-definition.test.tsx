// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec 017 / M6 / T050 — useStateMachineDefinition hook coverage.

import { describe, test, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useStateMachineDefinition } from '../../workflow/use-state-machine-definition.js';
import {
    RenderEnv,
    buildCatalogWithTransitions,
    makeTransitionTool,
} from './test-helpers.js';

const ordersStatus = makeTransitionTool({
    entity_name: 'orders',
    field_name: 'status',
    transitions: [{ from: 'a', to: 'b' }],
});

function Probe({ entity, field }: { entity: string; field: string }): React.ReactElement {
    const result = useStateMachineDefinition(entity, field);
    return (
        <div>
            <div data-testid="probe-tool-present">{String(result.isPresent)}</div>
            <div data-testid="probe-tool-name">{result.tool?.field_name ?? 'NONE'}</div>
        </div>
    );
}

describe('useStateMachineDefinition', () => {
    test('returns tool when entity + field exist', () => {
        const catalog = buildCatalogWithTransitions([ordersStatus]);
        render(
            <RenderEnv catalog={catalog} entity="orders">
                <Probe entity="orders" field="status" />
            </RenderEnv>,
        );
        expect(screen.getByTestId('probe-tool-present').textContent).toBe('true');
        expect(screen.getByTestId('probe-tool-name').textContent).toBe('status');
    });

    test('returns null tool when field has no state machine', () => {
        const catalog = buildCatalogWithTransitions([ordersStatus]);
        render(
            <RenderEnv catalog={catalog} entity="orders">
                <Probe entity="orders" field="nonexistent_field" />
            </RenderEnv>,
        );
        expect(screen.getByTestId('probe-tool-present').textContent).toBe('false');
        expect(screen.getByTestId('probe-tool-name').textContent).toBe('NONE');
    });

    test('throws clear dev error when entity arg mismatches surrounding EntityProvider', () => {
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const catalog = buildCatalogWithTransitions([ordersStatus]);
        expect(() =>
            render(
                <RenderEnv catalog={catalog} entity="orders">
                    <Probe entity="bookings" field="status" />
                </RenderEnv>,
            ),
        ).toThrow(/does not match the surrounding/);
        errorSpy.mockRestore();
    });
});
