// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T076 / US3 — StateMachineForm tests.
 *
 * Covers FR-005 / FR-006 (add state, add transition, save round-trip)
 * and FR-025 (delete-refusal when canDeleteState returns false).
 */
import * as React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StateMachineForm } from '../../forms/state-machine-form.js';
import { I18nProvider } from '../../i18n/i18n-provider.js';
import type { StateMachineEdit, LocalizedContent } from '../../forms/types.js';

function wrap(ui: React.ReactElement): React.ReactElement {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return (
        <QueryClientProvider client={qc}>
            <I18nProvider value={{ locale: 'en', t: (k) => k }}>{ui}</I18nProvider>
        </QueryClientProvider>
    );
}

const SEED: StateMachineEdit = {
    entity_name: 'orders',
    field_name: 'status',
    states: [
        { name: 'submitted', i18n: { en: { label: 'Submitted' } } as LocalizedContent },
    ],
    transitions: [],
};

describe('<StateMachineForm> (FR-005/006/025)', () => {
    it('adds a state when "+ Add state" is pressed (FR-005)', async () => {
        const submitFn = vi.fn(async (v: StateMachineEdit) => v);
        render(wrap(
            <StateMachineForm
                entity="orders"
                field="status"
                initialValue={SEED}
                submitFn={submitFn}
            />,
        ));
        const input = screen.getByTestId('state-machine-form-new-state') as HTMLInputElement;
        fireEvent.change(input, { target: { value: 'approved' } });
        fireEvent.click(screen.getByTestId('state-machine-form-add-state'));
        // The new state is listed
        await waitFor(() => expect(screen.getByText('approved')).toBeInTheDocument());
    });

    it('adds a transition when "+ Add transition" is pressed (FR-006)', async () => {
        const submitFn = vi.fn(async (v: StateMachineEdit) => v);
        const seed: StateMachineEdit = {
            ...SEED,
            states: [
                ...SEED.states,
                { name: 'approved', i18n: { en: { label: 'Approved' } } as LocalizedContent },
            ],
        };
        render(wrap(
            <StateMachineForm
                entity="orders"
                field="status"
                initialValue={seed}
                submitFn={submitFn}
            />,
        ));
        const fromInput = document.querySelectorAll('input')[1] as HTMLInputElement; // "from state" input
        const toInput = document.querySelectorAll('input')[2] as HTMLInputElement; // "to state" input
        fireEvent.change(fromInput, { target: { value: 'submitted' } });
        fireEvent.change(toInput, { target: { value: 'approved' } });
        fireEvent.click(screen.getByTestId('state-machine-form-add-transition'));

        // Submit and inspect the payload via submitFn
        fireEvent.click(screen.getByTestId('state-machine-form-submit'));
        await waitFor(() => expect(submitFn).toHaveBeenCalledTimes(1));
        const payload = submitFn.mock.calls[0]![0];
        expect(payload.transitions).toHaveLength(1);
        expect(payload.transitions[0]).toMatchObject({ from: 'submitted', to: 'approved' });
    });

    it('refuses delete when canDeleteState returns false (FR-025)', () => {
        const submitFn = vi.fn(async (v: StateMachineEdit) => v);
        const canDeleteState = vi.fn().mockReturnValue(false);
        const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});

        render(wrap(
            <StateMachineForm
                entity="orders"
                field="status"
                initialValue={SEED}
                submitFn={submitFn}
                canDeleteState={canDeleteState}
            />,
        ));

        fireEvent.click(screen.getByTestId('state-machine-form-delete-submitted'));
        expect(canDeleteState).toHaveBeenCalledWith('submitted');
        expect(alertSpy).toHaveBeenCalled();
        // State remains in the list
        expect(screen.getByText('submitted')).toBeInTheDocument();
        alertSpy.mockRestore();
    });

    it('round-trip: edit + save → submitFn receives StateMachineEdit including layout (FR-027)', async () => {
        const submitFn = vi.fn(async (v: StateMachineEdit) => v);
        render(wrap(
            <StateMachineForm
                entity="orders"
                field="status"
                initialValue={{
                    ...SEED,
                    layout: { nodes: { submitted: { x: 50, y: 0 } } },
                }}
                submitFn={submitFn}
            />,
        ));
        fireEvent.click(screen.getByTestId('state-machine-form-submit'));
        await waitFor(() => expect(submitFn).toHaveBeenCalledTimes(1));
        const payload = submitFn.mock.calls[0]![0];
        expect(payload.layout?.nodes['submitted']).toEqual({ x: 50, y: 0 });
    });

    it('a refused save shows the server\'s reason instead of doing nothing, and a cancel clears it', async () => {
        const refusal = Object.assign(new Error('the state machine is in use'), { name: 'ZarelAPIError', code: 'CONFLICT' });
        const submitFn = vi.fn<(v: StateMachineEdit) => Promise<StateMachineEdit>>().mockRejectedValue(refusal);
        render(wrap(<StateMachineForm entity="orders" field="status" initialValue={SEED} submitFn={submitFn} />));

        fireEvent.click(screen.getByTestId('state-machine-form-submit'));

        expect((await screen.findByRole('alert')).textContent).toBe('the state machine is in use');

        fireEvent.click(screen.getByTestId('state-machine-form-cancel'));
        await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    });
});
