// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * ADR-0127 US3 — `<EntityActions>` completes the confirmation round-trip.
 *
 * The invariant under test is not "a dialog opens": it is that the operator sees
 * EVERY guard the token covers, and that the retry is the SAME write plus the
 * token. Rendering `guards[0]` alone would collect consent for conditions never
 * shown; rebuilding the body would produce a write the token does not bind.
 */
import * as React from 'react';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ZarelAPIError, type ConfirmationChallenge } from '@zarel-ai/sdk';
import { EntityActions, EntityActionsProvider, useEntityActions } from '../../index.js';
import {
    RenderEnv,
    buildCatalogWithActions,
    installMockFetcher,
    uninstallMockFetcher,
    makeAction,
    type MockActionsFetcher,
} from './test-helpers.js';

const TOKEN = 'zct1.MTc1MzYyNA.c2ln';

function challenge(overrides?: Partial<ConfirmationChallenge>): ConfirmationChallenge {
    return {
        guards: [
            { name: 'confirm_over_approval', prompt: 'Amount is over the approval ceiling. Proceed?' },
            { name: 'status__pending__approved', prompt: 'This approves the claim. Proceed?' },
        ],
        token: TOKEN,
        expires_at: '2026-07-27T12:05:00.000Z',
        ...overrides,
    };
}

function confirmationError(c: ConfirmationChallenge = challenge()): ZarelAPIError {
    return new ZarelAPIError(
        409, 'conflict', 'confirmation_required', 'confirmation required', 'req-1',
        undefined, undefined, c,
    );
}

function successResponse(name: string): { success: true; data: Record<string, unknown>; resolved_via_action: string } {
    return { success: true, data: { id: 7 }, resolved_via_action: name };
}

describe('<EntityActions> — 409 confirmation_required', () => {
    let fetcher: MockActionsFetcher;

    beforeEach(() => {
        fetcher = installMockFetcher();
    });
    afterEach(() => {
        uninstallMockFetcher();
        vi.restoreAllMocks();
    });

    const catalog = (): ReturnType<typeof buildCatalogWithActions> => buildCatalogWithActions([
        makeAction({ name: 'approve_claim', entity: 'orders', verb: 'delete' }),
    ]);

    it('renders EVERY guard prompt, not just the first', async () => {
        fetcher.dispatch.mockRejectedValueOnce(confirmationError());
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalog()}>
                <EntityActions entity="orders" recordId={7} />
            </RenderEnv>,
        );

        await user.click(screen.getByTestId('entity-action-button-approve_claim'));
        await user.click(await screen.findByTestId('action-confirm-submit'));

        expect(await screen.findByTestId('action-confirm-guard-confirm_over_approval')).toHaveTextContent(
            'Amount is over the approval ceiling. Proceed?',
        );
        // The token covers the whole set — a hidden prompt is consent taken blind.
        expect(screen.getByTestId('action-confirm-guard-status__pending__approved')).toHaveTextContent(
            'This approves the claim. Proceed?',
        );
        expect(screen.getByTestId('action-confirm-guards').children).toHaveLength(2);
    });

    it('renders BOTH guards when two of them share a name', async () => {
        // Not hypothetical: an entity check may be named exactly like an encoded
        // transition (`<field>__<from>__<to>`) on an entity that declares that transition, so
        // the check and the transition both fire under one name. The floor sorts guard
        // names for the digest but deliberately does NOT dedupe — collapsing
        // `{check, transition}` into `{check}` was the consent hole. The UI must not
        // re-introduce that collapse by keying the list on the name.
        const shared = 'status__pending__approved';
        fetcher.dispatch.mockRejectedValueOnce(confirmationError(challenge({
            guards: [
                { name: shared, prompt: 'The entity check: approving is irreversible. Proceed?' },
                { name: shared, prompt: 'The transition: this moves pending → approved. Proceed?' },
            ],
        })));
        const warn = vi.spyOn(console, 'error').mockImplementation(() => {});
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalog()}>
                <EntityActions entity="orders" recordId={7} />
            </RenderEnv>,
        );

        await user.click(screen.getByTestId('entity-action-button-approve_claim'));
        await user.click(await screen.findByTestId('action-confirm-submit'));

        const items = await screen.findAllByTestId(`action-confirm-guard-${shared}`);
        expect(items).toHaveLength(2);
        expect(items[0]).toHaveTextContent('approving is irreversible');
        expect(items[1]).toHaveTextContent('moves pending → approved');
        // Duplicate React keys would warn here — and a warning means reconciliation
        // is free to drop one of the two prompts on a later render.
        expect(warn.mock.calls.flat().join(' ')).not.toMatch(/same key|duplicate key/i);
    });

    it('retries the IDENTICAL request with the token, and closes on success', async () => {
        fetcher.dispatch
            .mockRejectedValueOnce(confirmationError())
            .mockResolvedValueOnce(successResponse('approve_claim'));
        const onSuccess = vi.fn();
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalog()}>
                <EntityActions entity="orders" recordId={7} onSuccess={onSuccess} />
            </RenderEnv>,
        );

        await user.click(screen.getByTestId('entity-action-button-approve_claim'));
        await user.click(await screen.findByTestId('action-confirm-submit'));
        await user.click(await screen.findByTestId('action-confirm-submit'));

        await waitFor(() => expect(fetcher.dispatch).toHaveBeenCalledTimes(2));
        const [firstName, firstParams] = fetcher.dispatch.mock.calls[0]!;
        const [retryName, retryParams, retryOptions] = fetcher.dispatch.mock.calls[1]!;
        // Byte-identical params: the digest binds the payload AS REQUESTED.
        expect(retryName).toBe(firstName);
        expect(retryParams).toEqual(firstParams);
        expect(retryOptions).toEqual({ confirmationToken: TOKEN });
        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(screen.queryByTestId('action-confirm-submit')).toBeNull());
    });

    it('does not report the 409 to onError — it is a request for consent, not a failure', async () => {
        fetcher.dispatch.mockRejectedValueOnce(confirmationError());
        const onError = vi.fn();
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalog()}>
                <EntityActions entity="orders" recordId={7} onError={onError} />
            </RenderEnv>,
        );

        await user.click(screen.getByTestId('entity-action-button-approve_claim'));
        await user.click(await screen.findByTestId('action-confirm-submit'));

        expect(await screen.findByTestId('action-confirm-guards')).toBeInTheDocument();
        expect(onError).not.toHaveBeenCalled();
        // …and no inline alert contradicting the prompt asking them to proceed.
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('re-challenges with the NEW guard set when the retry fires a different guard', async () => {
        const second = challenge({
            guards: [{ name: 'confirm_after_reopen', prompt: 'The claim reopened. Proceed?' }],
            token: 'zct1.second.token',
        });
        fetcher.dispatch
            .mockRejectedValueOnce(confirmationError())
            .mockRejectedValueOnce(confirmationError(second))
            .mockResolvedValueOnce(successResponse('approve_claim'));
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalog()}>
                <EntityActions entity="orders" recordId={7} />
            </RenderEnv>,
        );

        await user.click(screen.getByTestId('entity-action-button-approve_claim'));
        await user.click(await screen.findByTestId('action-confirm-submit'));
        await user.click(await screen.findByTestId('action-confirm-submit'));

        // The stale prompts are gone and the new one is shown — a re-challenge is
        // a fresh set with a fresh token, never an append to the old one.
        expect(await screen.findByTestId('action-confirm-guard-confirm_after_reopen')).toBeInTheDocument();
        expect(screen.queryByTestId('action-confirm-guard-confirm_over_approval')).toBeNull();

        await user.click(screen.getByTestId('action-confirm-submit'));
        await waitFor(() => expect(fetcher.dispatch).toHaveBeenCalledTimes(3));
        expect(fetcher.dispatch.mock.calls[2]![2]).toEqual({ confirmationToken: 'zct1.second.token' });
    });

    it('replays the same body on the retry when the LOCAL delete dialog was challenged', async () => {
        fetcher.dispatch
            .mockRejectedValueOnce(confirmationError())
            .mockResolvedValueOnce(successResponse('purge_claim'));
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={buildCatalogWithActions([
                makeAction({ name: 'purge_claim', entity: 'orders', verb: 'delete' }),
            ])}>
                <EntityActions entity="orders" recordId={7} />
            </RenderEnv>,
        );

        await user.click(screen.getByTestId('entity-action-button-purge_claim'));
        await user.click(await screen.findByTestId('action-confirm-submit'));

        // Challenge mode takes over the same dialog…
        expect(await screen.findByTestId('action-confirm-guards')).toBeInTheDocument();
        await user.click(screen.getByTestId('action-confirm-submit'));

        await waitFor(() => expect(fetcher.dispatch).toHaveBeenCalledTimes(2));
        // …and replays the ORIGINAL params: the token was minted against that body.
        expect(fetcher.dispatch.mock.calls[1]![1]).toEqual(fetcher.dispatch.mock.calls[0]![1]);
    });

    it('still reports a non-409 failure to onError with the dialog open', async () => {
        fetcher.dispatch
            .mockRejectedValueOnce(confirmationError())
            .mockRejectedValueOnce(new ZarelAPIError(422, 'unprocessable', 'precondition_failed', 'claim is closed', 'r-2'));
        const onError = vi.fn();
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalog()}>
                <EntityActions entity="orders" recordId={7} onError={onError} />
            </RenderEnv>,
        );

        await user.click(screen.getByTestId('entity-action-button-approve_claim'));
        await user.click(await screen.findByTestId('action-confirm-submit'));
        await user.click(await screen.findByTestId('action-confirm-submit'));

        await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
        expect(screen.getByTestId('action-confirm-submit')).toBeInTheDocument();
        expect(screen.getByRole('alert').textContent).toMatch(/claim is closed/);
    });

    it('lets the HEADLESS useEntityActions() path complete the round-trip too', async () => {
        // A consumer building its own layout reads `.confirmation` off the
        // rejection; without a token argument it could read the challenge and
        // still have no way to answer it.
        fetcher.dispatch
            .mockRejectedValueOnce(confirmationError())
            .mockResolvedValueOnce(successResponse('approve_claim'));
        const seen: ConfirmationChallenge[] = [];

        function CustomBar(): React.JSX.Element {
            const ctx = useEntityActions();
            const run = async (): Promise<void> => {
                try {
                    await ctx.dispatchAction('approve_claim', { payload: { amount: 1 } });
                } catch (err) {
                    const challengeSeen = (err as ZarelAPIError).confirmation;
                    if (!challengeSeen) return;
                    seen.push(challengeSeen);
                    await ctx.dispatchAction(
                        'approve_claim',
                        { payload: { amount: 1 } },
                        { confirmationToken: challengeSeen.token },
                    );
                }
            };
            return <button type="button" data-testid="headless-go" onClick={() => { void run(); }}>go</button>;
        }

        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalog()}>
                <EntityActionsProvider entity="orders" recordId={7}>
                    <CustomBar />
                </EntityActionsProvider>
            </RenderEnv>,
        );

        await user.click(screen.getByTestId('headless-go'));

        await waitFor(() => expect(fetcher.dispatch).toHaveBeenCalledTimes(2));
        expect(seen[0]!.guards).toHaveLength(2);
        expect(fetcher.dispatch.mock.calls[1]![2]).toEqual({ confirmationToken: TOKEN });
    });

    it('cancel abandons the challenge without dispatching again', async () => {
        fetcher.dispatch.mockRejectedValueOnce(confirmationError());
        const user = userEvent.setup();
        render(
            <RenderEnv catalog={catalog()}>
                <EntityActions entity="orders" recordId={7} />
            </RenderEnv>,
        );

        await user.click(screen.getByTestId('entity-action-button-approve_claim'));
        await user.click(await screen.findByTestId('action-confirm-submit'));
        await user.click(await screen.findByTestId('action-confirm-cancel'));

        await waitFor(() => expect(screen.queryByTestId('action-confirm-guards')).toBeNull());
        expect(fetcher.dispatch).toHaveBeenCalledTimes(1);
    });
});
