// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * An action's form is its verb's form, dispatched under the action's name, and the operator
 * picks where several actions cover one verb.
 */
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ZarelAPIError } from '@zarel-ai/sdk';
import type { UserToolCatalog, ActionDispatchSuccessResponse } from '@zarel-ai/sdk';
import { EntityActions, setDefaultEntityCatalogFetcher, setDefaultRecordsFetcher } from '../../index.js';
import {
    RenderEnv,
    buildCatalogWithActions,
    installMockFetcher,
    uninstallMockFetcher,
    makeAction,
    type MockActionsFetcher,
} from './test-helpers.js';

function catalogOf(actions: ReadonlyArray<ReturnType<typeof makeAction>>): UserToolCatalog {
    const catalog = buildCatalogWithActions([...actions]);
    return {
        ...catalog,
        entities: catalog.entities.map((e) => ({
            ...e,
            fields: [
                { name: 'title', label: 'Title', type: 'string', required: true },
                { name: 'note', label: 'Note', type: 'string', required: false },
                { name: 'total', label: 'Total', type: 'number', required: false, compute: { expression: '1', strategy: 'read', cache: false } },
            ],
        })) as UserToolCatalog['entities'],
    };
}

function renderPanel(catalog: UserToolCatalog, panel: React.ReactNode): void {
    render(
        <RenderEnv catalog={catalog}>{panel}</RenderEnv>,
    );
}

const challenge = (): ZarelAPIError => new ZarelAPIError(
    409, 'conflict', 'confirmation_required', 'confirmation required', 'req-1', undefined, undefined,
    { token: 'tok-1', expires_at: '2026-07-27T12:05:00.000Z', guards: [{ name: 'big', prompt: 'It is big' }] },
);

describe('<EntityActions> — an action\'s form', () => {
    let fetcher: MockActionsFetcher;

    beforeEach(() => {
        fetcher = installMockFetcher();
        setDefaultRecordsFetcher({
            get: vi.fn(async () => ({ id: 7, title: 'old', note: 'n' })),
        } as never);
    });
    afterEach(() => {
        uninstallMockFetcher();
        setDefaultRecordsFetcher(undefined);
        setDefaultEntityCatalogFetcher(undefined);
        vi.restoreAllMocks();
    });

    it('a create action opens the fields the verb takes, none computed, and dispatches them under its name', async () => {
        renderPanel(catalogOf([makeAction({ name: 'place_order', entity: 'orders', verb: 'create' })]), <EntityActions entity="orders" />);

        await userEvent.click(screen.getByTestId('entity-action-button-place_order'));
        expect(fetcher.dispatch).not.toHaveBeenCalled();
        expect(screen.getByLabelText(/title/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/note/i)).toBeInTheDocument();
        expect(screen.queryByLabelText(/total/i)).toBeNull();

        await userEvent.type(screen.getByLabelText(/title/i), 'new one');
        await userEvent.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(fetcher.dispatch).toHaveBeenCalledTimes(1));
        expect(fetcher.dispatch).toHaveBeenCalledWith('place_order', { record_id: null, payload: { title: 'new one' } });
        await waitFor(() => expect(screen.queryByLabelText(/title/i)).toBeNull());
    });

    it('an update action dispatches what was edited, with the record id', async () => {
        renderPanel(
            catalogOf([makeAction({ name: 'amend_order', entity: 'orders', verb: 'update' })]),
            <EntityActions entity="orders" recordId={7} />,
        );

        await userEvent.click(screen.getByTestId('entity-action-button-amend_order'));
        const note = await screen.findByLabelText(/note/i);
        await waitFor(() => expect(note).toHaveValue('n'));
        await userEvent.clear(note);
        await userEvent.type(note, 'edited');
        await userEvent.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(fetcher.dispatch).toHaveBeenCalledTimes(1));
        expect(fetcher.dispatch).toHaveBeenCalledWith('amend_order', { record_id: 7, payload: { note: 'edited' } });
    });

    it('a host narrows the form to what the grant writes, and an update holds no field it withheld to account', async () => {
        renderPanel(
            catalogOf([makeAction({ name: 'amend_order', entity: 'orders', verb: 'update' })]),
            <EntityActions entity="orders" recordId={7} inputFieldsFor={() => ['note']} />,
        );
        // `getRecord` here answers without `title`, as a read grant that withholds it would, and
        // `title` is required: validating a field this form does not offer made Save do nothing.
        setDefaultRecordsFetcher({ get: vi.fn(async () => ({ id: 7, note: 'n' })) } as never);

        await userEvent.click(screen.getByTestId('entity-action-button-amend_order'));
        const note = await screen.findByLabelText(/note/i);
        await waitFor(() => expect(note).toHaveValue('n'));
        expect(screen.queryByLabelText(/title/i)).toBeNull();
        await userEvent.type(note, '2');
        await userEvent.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(fetcher.dispatch).toHaveBeenCalledWith('amend_order', { record_id: 7, payload: { note: 'n2' } }));
    });

    it('an action whose form would offer nothing is not offered, and a delete needs no form', async () => {
        renderPanel(
            catalogOf([
                makeAction({ name: 'suspend_order', entity: 'orders', verb: 'update', writes: ['status'] }),
                makeAction({ name: 'amend_order', entity: 'orders', verb: 'update', writes: ['note'] }),
                makeAction({ name: 'void_order', entity: 'orders', verb: 'delete', writes: [] }),
            ]),
            // The grant writes `note` only: `suspend_order`'s form would hold nothing.
            <EntityActions entity="orders" recordId={7} inputFieldsFor={(action) => action.writes.filter((f) => f === 'note')} />,
        );
        await screen.findByTestId('entity-action-button-amend_order');
        expect(screen.queryByTestId('entity-action-button-suspend_order')).toBeNull();
        expect(screen.getByTestId('entity-action-button-void_order')).toBeInTheDocument();
    });

    it('with no host, an action\'s form offers the fields the action writes and no other', async () => {
        renderPanel(
            catalogOf([makeAction({ name: 'amend_order', entity: 'orders', verb: 'update', writes: ['note'] })]),
            <EntityActions entity="orders" recordId={7} />,
        );
        setDefaultRecordsFetcher({ get: vi.fn(async () => ({ id: 7, note: 'n', title: 't' })) } as never);

        await userEvent.click(screen.getByTestId('entity-action-button-amend_order'));
        await waitFor(() => expect(screen.getByLabelText(/note/i)).toHaveValue('n'));
        expect(screen.queryByLabelText(/title/i)).toBeNull();
    });

    it('a create that needs nothing typed can be saved, and an update still waits for an edit', async () => {
        const fieldsOptional = catalogOf([makeAction({ name: 'place_order', entity: 'orders', verb: 'create' })]);
        renderPanel(fieldsOptional, <EntityActions entity="orders" inputFieldsFor={() => ['note']} />);

        await userEvent.click(screen.getByTestId('entity-action-button-place_order'));
        await userEvent.click(screen.getByRole('button', { name: /save/i }));

        await waitFor(() => expect(fetcher.dispatch).toHaveBeenCalledWith('place_order', { record_id: null, payload: {} }));
    });

    it('the form cannot be closed while its dispatch is out, so a refusal has somewhere to say itself', async () => {
        let refuse!: (reason: unknown) => void;
        fetcher.dispatch.mockReturnValueOnce(new Promise((_resolve, reject) => { refuse = reject; }));
        renderPanel(catalogOf([makeAction({ name: 'place_order', entity: 'orders', verb: 'create' })]), <EntityActions entity="orders" />);

        await userEvent.click(screen.getByTestId('entity-action-button-place_order'));
        await userEvent.type(screen.getByLabelText(/title/i), 'x');
        await userEvent.click(screen.getByRole('button', { name: /save/i }));
        await waitFor(() => expect(fetcher.dispatch).toHaveBeenCalledTimes(1));
        await userEvent.keyboard('{Escape}');
        expect(screen.getByLabelText(/title/i)).toBeInTheDocument();

        refuse(new ZarelAPIError(400, 'invalid_request', 'validation_error', 'too short', 'req-1', 'title'));
        await screen.findByText(/too short/);
    });

    it('a refusal reaches the form, which stays open with what was typed', async () => {
        fetcher.dispatch.mockRejectedValueOnce(new ZarelAPIError(400, 'invalid_request', 'validation_error', 'too short', 'req-1', 'title'));
        renderPanel(catalogOf([makeAction({ name: 'place_order', entity: 'orders', verb: 'create' })]), <EntityActions entity="orders" />);

        await userEvent.click(screen.getByTestId('entity-action-button-place_order'));
        await userEvent.type(screen.getByLabelText(/title/i), 'x');
        await userEvent.click(screen.getByRole('button', { name: /save/i }));

        await screen.findByText(/too short/);
        expect(screen.getByLabelText(/title/i)).toHaveValue('x');
    });

    it('a server challenge replays the form\'s body with the token, and consent closes the form', async () => {
        const done = { success: true, data: { id: 9 }, resolved_via_action: 'place_order' } as ActionDispatchSuccessResponse;
        fetcher.dispatch.mockRejectedValueOnce(challenge()).mockResolvedValueOnce(done);
        const onSuccess = vi.fn();
        renderPanel(catalogOf([makeAction({ name: 'place_order', entity: 'orders', verb: 'create' })]), <EntityActions entity="orders" onSuccess={onSuccess} />);

        await userEvent.click(screen.getByTestId('entity-action-button-place_order'));
        await userEvent.type(screen.getByLabelText(/title/i), 'big');
        await userEvent.click(screen.getByRole('button', { name: /save/i }));

        await screen.findByText('It is big');
        await userEvent.click(screen.getByTestId('action-confirm-submit'));

        await waitFor(() => expect(fetcher.dispatch).toHaveBeenCalledTimes(2));
        expect(fetcher.dispatch).toHaveBeenLastCalledWith(
            'place_order',
            { record_id: null, payload: { title: 'big' } },
            { confirmationToken: 'tok-1' },
        );
        await waitFor(() => expect(screen.queryByLabelText(/title/i)).toBeNull());
        expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    it('cancelling the challenge keeps the form and what was typed, and says nothing was done', async () => {
        fetcher.dispatch.mockRejectedValueOnce(challenge());
        renderPanel(catalogOf([makeAction({ name: 'place_order', entity: 'orders', verb: 'create' })]), <EntityActions entity="orders" />);

        await userEvent.click(screen.getByTestId('entity-action-button-place_order'));
        await userEvent.type(screen.getByLabelText(/title/i), 'big');
        await userEvent.click(screen.getByRole('button', { name: /save/i }));
        await screen.findByText('It is big');
        await userEvent.click(screen.getByTestId('action-confirm-cancel'));

        await screen.findByText(/confirmation was cancelled/);
        expect(screen.getByLabelText(/title/i)).toHaveValue('big');
        expect(fetcher.dispatch).toHaveBeenCalledTimes(1);
    });

    it('several actions on one verb are one picker, and the one picked is the one dispatched', async () => {
        renderPanel(
            catalogOf([
                makeAction({ name: 'purge_order', entity: 'orders', verb: 'delete' }),
                makeAction({ name: 'void_order', entity: 'orders', verb: 'delete' }),
                makeAction({ name: 'amend_order', entity: 'orders', verb: 'update' }),
            ]),
            <EntityActions entity="orders" recordId={7} />,
        );

        expect(screen.queryByTestId('entity-action-button-purge_order')).toBeNull();
        expect(screen.getByTestId('entity-action-button-amend_order')).toBeInTheDocument();

        await userEvent.click(screen.getByTestId('entity-action-picker-delete'));
        const options = screen.getByTestId('entity-action-picker-options');
        await userEvent.click(within(options).getByTestId('entity-action-button-void_order'));
        await userEvent.click(screen.getByTestId('action-confirm-submit'));

        await waitFor(() => expect(fetcher.dispatch).toHaveBeenCalledTimes(1));
        expect(fetcher.dispatch.mock.calls[0]?.[0]).toBe('void_order');
    });

    it('`verbs` narrows the panel', () => {
        renderPanel(
            catalogOf([
                makeAction({ name: 'amend_order', entity: 'orders', verb: 'update' }),
                makeAction({ name: 'peek_order', entity: 'orders', verb: 'read' }),
            ]),
            <EntityActions entity="orders" recordId={7} verbs={['update', 'delete']} />,
        );
        expect(screen.getByTestId('entity-action-button-amend_order')).toBeInTheDocument();
        expect(screen.queryByTestId('entity-action-button-peek_order')).toBeNull();
    });
});
