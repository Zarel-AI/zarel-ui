// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// What a write form offers for a state-machine-governed field: nothing on a create (the
// record is born at its initial state), and on an update only the transitions the actor may take from
// the record's current value, beside "no change", which sends no transition.
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ActorTransition, FieldToolDefinition, UserToolCatalog, UserVisibleTransitionTool } from '@zarel-ai/sdk';
import { EntityForm } from '../../index.js';
import type { RecordsFetcher } from '../../records/records-fetcher.js';
import { governedFieldChoices } from '../../forms/governed-field-choices.js';
import { RenderEnv, TASKS_FIELDS, buildCatalog, installMockSdk, uninstallMockSdk, type MockSdk } from './test-helpers.js';

const STATUS: FieldToolDefinition = {
    name: 'status',
    type: 'enum',
    required: true,
    label: 'Status',
    options: ['open', 'review', 'closed', 'archived'],
    values: { open: 'Open', review: 'In review', closed: 'Closed', archived: 'Archived' },
    default: 'open',
    governed: { initial: 'open' },
};

function catalogWith(actorTransitions: ActorTransition[]): UserToolCatalog & { transitions: UserVisibleTransitionTool[] } {
    return {
        ...buildCatalog([...TASKS_FIELDS, STATUS]),
        transitions: [{
            entity_name: 'tasks',
            field_name: 'status',
            request_tool_name: 'request_tasks_status_transition',
            list_pending_tool_name: 'list_tasks_status_pending_approval_requests',
            target_states: ['review', 'closed', 'archived', 'open'],
            transitions: [
                { from: 'open', to: 'review' },
                { from: 'open', to: 'closed', requires_reason: true },
                { from: 'open', to: 'archived' },
                { from: 'review', to: 'open' },
            ],
            actor_transitions: actorTransitions,
            actor_requests: [],
            inspect: false,
        }],
    };
}

const OPEN_TRANSITIONS: ActorTransition[] = [
    { from: 'open', to: 'review' },
    { from: 'open', to: 'closed', requires_reason: true },
    { from: 'open', to: 'archived', when_owner: true },
    { from: 'review', to: 'open' },
];

async function openStatusChoices(user: ReturnType<typeof userEvent.setup>): Promise<string[]> {
    await user.click(await screen.findByRole('combobox', { name: /Status/ }));
    return screen.getAllByRole('option').map((option) => option.textContent ?? '');
}

describe('governedFieldChoices', () => {
    const tool = catalogWith(OPEN_TRANSITIONS).transitions[0];

    it('a create never offers a governed field, and a plain field is not its to answer', () => {
        expect(governedFieldChoices(STATUS, 'create', undefined, tool, true)).toBe('absent');
        expect(governedFieldChoices(TASKS_FIELDS[0], 'update', 'x', tool, true)).toBeUndefined();
    });

    it('an update offers the targets of the actor\'s transitions leaving the current value, an owner transition only to the owner', () => {
        expect(governedFieldChoices(STATUS, 'update', 'open', tool, false)).toEqual({
            current: 'open',
            currentValue: 'open',
            transitions: [{ from: 'open', to: 'review' }, { from: 'open', to: 'closed', requires_reason: true }],
        });
        expect(governedFieldChoices(STATUS, 'update', 'open', tool, true)).toEqual({
            current: 'open',
            currentValue: 'open',
            transitions: [
                { from: 'open', to: 'review' },
                { from: 'open', to: 'closed', requires_reason: true },
                { from: 'open', to: 'archived', when_owner: true },
            ],
        });
    });

    it('is absent when no transition the actor may take leaves the current value, or the actor sees no tool', () => {
        expect(governedFieldChoices(STATUS, 'update', 'closed', tool, true)).toBe('absent');
        expect(governedFieldChoices(STATUS, 'update', 'open', undefined, true)).toBe('absent');
    });

    it('a form written through a named action offers only the transitions that name it', () => {
        const named = catalogWith([
            { from: 'open', to: 'review', actions: ['submit_task'] },
            { from: 'open', to: 'closed', actions: ['close_task'] },
            { from: 'open', to: 'archived' },
        ]).transitions[0];
        expect(governedFieldChoices(STATUS, 'update', 'open', named, false, 'submit_task')).toEqual({
            current: 'open', currentValue: 'open', transitions: [{ from: 'open', to: 'review', actions: ['submit_task'] }],
        });
        // A transition naming no action is taken through none; an action no transition names offers nothing.
        expect(governedFieldChoices(STATUS, 'update', 'open', named, false, 'edit_task')).toBe('absent');
        // A form written through no action offers every transition the actor may take.
        const everyTransition = governedFieldChoices(STATUS, 'update', 'open', named, false);
        expect(typeof everyTransition === 'object' ? everyTransition.transitions : undefined).toHaveLength(3);
    });
});

describe('<EntityForm> and a governed field', () => {
    let sdk: MockSdk;

    beforeEach(() => {
        sdk = installMockSdk({
            get: vi.fn<RecordsFetcher['get']>(async (_e, id) => ({ id: Number(id), title: 'Original', due_date: undefined, priority: undefined, status: 'open' })),
        });
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('a create does not offer it, and does not send it', async () => {
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalogWith(OPEN_TRANSITIONS)}>
                <EntityForm entity="tasks" mode="create" />
            </RenderEnv>,
        );
        await user.type(await screen.findByLabelText(/Title/), 'Buy milk');
        expect(screen.queryByRole('combobox', { name: /Status/ })).toBeNull();
        await user.click(screen.getByRole('button', { name: /save/i }));
        await waitFor(() => expect(sdk.create).toHaveBeenCalledTimes(1));
        expect(sdk.create.mock.calls[0][1]).not.toHaveProperty('status');
    });

    it('an update offers "no change" and only the targets the actor may take from the current value', async () => {
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalogWith(OPEN_TRANSITIONS)}>
                <EntityForm entity="tasks" mode="update" recordId={42} />
            </RenderEnv>,
        );
        // `archived` is the owner's transition, and nothing here says the actor owns the row.
        expect(await openStatusChoices(user)).toEqual(['Open (no change)', 'In review', 'Closed']);
    });

    it('an update does not offer it when no transition the actor may take leaves the current value', async () => {
        render(
            <RenderEnv catalog={catalogWith([{ from: 'review', to: 'open' }])}>
                <EntityForm entity="tasks" mode="update" recordId={42} />
            </RenderEnv>,
        );
        await waitFor(() => expect((screen.getByLabelText(/Title/) as HTMLInputElement).value).toBe('Original'));
        expect(screen.queryByRole('combobox', { name: /Status/ })).toBeNull();
    });

    it('"no change" sends no transition: the update writes only the other fields', async () => {
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalogWith(OPEN_TRANSITIONS)}>
                <EntityForm entity="tasks" mode="update" recordId={42} />
            </RenderEnv>,
        );
        await user.click(await screen.findByRole('combobox', { name: /Status/ }));
        await user.click(screen.getByRole('option', { name: 'In review' }));
        await user.click(screen.getByRole('combobox', { name: /Status/ }));
        await user.click(screen.getByRole('option', { name: 'Open (no change)' }));
        const title = screen.getByLabelText(/Title/);
        await user.clear(title);
        await user.type(title, 'Renamed');
        await user.click(screen.getByRole('button', { name: /save/i }));
        await waitFor(() => expect(sdk.update).toHaveBeenCalledTimes(1));
        expect(sdk.update.mock.calls[0][2]).toEqual({ title: 'Renamed' });
    });

    it('a boolean governed field is held in its own type: a target is sent as a boolean, and "no change" leaves it unsent', async () => {
        const LIVE: FieldToolDefinition = { name: 'live', type: 'boolean', required: true, label: 'Live', default: false, governed: { initial: 'false' } };
        sdk.get.mockImplementation(async (_e, id) => ({ id: Number(id), title: 'Original', live: false }));
        const catalog: UserToolCatalog = {
            ...buildCatalog([...TASKS_FIELDS, LIVE]),
            transitions: [{
                entity_name: 'tasks', field_name: 'live',
                request_tool_name: 'request_tasks_live_transition',
                list_pending_tool_name: 'list_tasks_live_pending_approval_requests',
                target_states: ['true'], transitions: [{ from: 'false', to: 'true' }],
                actor_transitions: [{ from: 'false', to: 'true' }], inspect: false,
                actor_requests: [],
            }],
        };
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalog}>
                <EntityForm entity="tasks" mode="update" recordId={42} />
            </RenderEnv>,
        );
        await user.click(await screen.findByRole('combobox', { name: /Live/ }));
        await user.click(screen.getByRole('option', { name: 'true' }));
        await user.click(screen.getByRole('button', { name: /save/i }));
        await waitFor(() => expect(sdk.update).toHaveBeenCalledTimes(1));
        expect(sdk.update.mock.calls[0][2]).toEqual({ live: true });
    });

    it('a chosen target is sent, and one whose transition requires a reason is sent with the reason typed beside it', async () => {
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalogWith(OPEN_TRANSITIONS)}>
                <EntityForm entity="tasks" mode="update" recordId={42} />
            </RenderEnv>,
        );
        await user.click(await screen.findByRole('combobox', { name: /Status/ }));
        await user.click(screen.getByRole('option', { name: 'Closed' }));
        await user.click(screen.getByRole('button', { name: /save/i }));
        // Without the reason the form says so and sends nothing.
        expect(await screen.findByText('This change needs a reason.')).toBeInTheDocument();
        expect(sdk.update).not.toHaveBeenCalled();

        await user.type(screen.getByTestId('transition-reason-status'), 'Done and verified');
        await user.click(screen.getByRole('button', { name: /save/i }));
        await waitFor(() => expect(sdk.update).toHaveBeenCalledTimes(1));
        expect(sdk.update.mock.calls[0][2]).toEqual({ status: 'closed', reason: 'Done and verified' });
    });
});
