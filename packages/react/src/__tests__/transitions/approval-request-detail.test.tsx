// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// `<ApprovalRequestDetail>` is the page a pending-approval notification links to: it reads ONE
// request by id, decides it through the same `<TransitionDecision>` the queue uses, shows the
// server's refusal, and answers a 404 — not found and not visible alike — without actions.
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ZarelAPIError, type ApprovalRequestItem, type ApprovalRequestResolveInput } from '@zarel-ai/sdk';
import { ApprovalRequestDetail } from '../../transitions/approval-request-detail.js';
import { EntityContext } from '../../context/entity-context.js';
import { setDefaultStateMachineFetcher, type StateMachineFetcher } from '../../transitions/state-machine-fetcher.js';

const PENDING: ApprovalRequestItem = {
    kind: 'transition',
    approval_request_id: 'tr-1',
    instance_id: 'i-1',
    entity_name: 'claims',
    record_id: 7,
    current_state: 'submitted',
    target_state: 'approved',
    field_name: 'status',
    required_roles: ['reviewer'],
    reason: 'over the limit',
    quorum: 1,
    approvals_given: 0,
    status: 'pending',
    created_at: '2026-10-01T00:00:00.000Z',
    updated_at: '2026-10-01T00:00:00.000Z',
};

const APPROVED: ApprovalRequestItem = {
    ...PENDING, status: 'approved', resolved_by: 'jose', resolved_at: '2026-10-01T01:00:00.000Z',
};

function apiError(status: number, code: string, message: string): ZarelAPIError {
    return new ZarelAPIError(status, 'about:blank', code, message);
}

describe('ApprovalRequestDetail', () => {
    let reads: string[];
    let current: () => ApprovalRequestItem;
    let resolve: (id: string, body: ApprovalRequestResolveInput) => Promise<ApprovalRequestItem>;
    let resolveCalls: Array<[string, ApprovalRequestResolveInput]>;

    beforeEach(() => {
        reads = [];
        resolveCalls = [];
        current = (): ApprovalRequestItem => PENDING;
        resolve = async (id, body): Promise<ApprovalRequestItem> => {
            resolveCalls.push([id, body]);
            current = (): ApprovalRequestItem => APPROVED;
            return APPROVED;
        };
        const fetcher: StateMachineFetcher = {
            listInstances: async () => ({ count: 0, instances: [] }),
            listEvents: async () => ({ count: 0, events: [] }),
            listApprovalRequests: async () => ({ count: 0, approval_requests: [] }),
            getApprovalRequest: async (id) => {
                reads.push(id);
                return current();
            },
            createApprovalRequest: async () => PENDING,
            resolveApprovalRequest: (id, body) => resolve(id, body),
        };
        setDefaultStateMachineFetcher(fetcher);
    });

    // The registry is a MODULE-LEVEL singleton; leaving the stub installed leaks it.
    afterEach(() => setDefaultStateMachineFetcher(undefined));

    function mount(id = 'tr-1', userRoles?: string[]): void {
        const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        const detail = <ApprovalRequestDetail approvalRequestId={id} />;
        render(
            <QueryClientProvider client={client}>
                {userRoles ? <EntityContext.Provider value={{ userRoles } as never}>{detail}</EntityContext.Provider> : detail}
            </QueryClientProvider>,
        );
    }

    it('reads the request it was given, and shows what a decider needs', async () => {
        mount();
        expect(await screen.findByTestId('approval-request-record')).toHaveTextContent('claims #7');
        expect(screen.getByTestId('approval-request-edge')).toHaveTextContent('status: submitted → approved');
        expect(screen.getByTestId('approval-request-roles')).toHaveTextContent('reviewer');
        expect(screen.getByTestId('approval-request-reason')).toHaveTextContent('over the limit');
        expect(screen.getByTestId('approval-request-status')).toHaveTextContent('Pending');
        expect(reads).toEqual(['tr-1']);
    });

    it('shows a grant of an approver role as who would hold which role, and the sections it waits on (ADR-0149 D11)', async () => {
        current = (): ApprovalRequestItem => ({
            kind: 'role_assignment',
            approval_request_id: 'tr-1',
            assignee_name: 'dan',
            role_name: 'approver',
            sections: [{ name: 'timezone', deciders: ['approver'], quorum: 1 }],
            quorum: 1,
            approvals_given: 0,
            required_roles: ['approver'],
            status: 'pending',
            created_at: '2026-10-01T00:00:00.000Z',
            updated_at: '2026-10-01T00:00:00.000Z',
        });
        mount();
        expect(await screen.findByTestId('approval-request-record')).toHaveTextContent('dan');
        expect(screen.getByTestId('approval-request-edge')).toHaveTextContent('Grant the role approver — timezone');
        expect(screen.getByTestId('approval-request-assignment-expires')).toHaveTextContent('No end');
    });

    it('approves with `status`, then reads the request again and drops the actions', async () => {
        mount();
        await userEvent.click(await screen.findByTestId('approval-request-approve-tr-1'));
        await userEvent.click(await screen.findByTestId('transition-confirm-submit'));

        await waitFor(() => expect(resolveCalls).toHaveLength(1));
        expect(resolveCalls[0]).toEqual(['tr-1', { status: 'approved' }]);
        // The decision invalidates `['approval_requests']`, and this read is under it.
        await waitFor(() => expect(screen.getByTestId('approval-request-status')).toHaveTextContent('Approved'));
        expect(screen.getByTestId('approval-request-resolved-by')).toHaveTextContent('jose');
        expect(screen.queryByTestId('approval-request-approve-tr-1')).toBeNull();
    });

    it('shows the server\'s refusal in the dialog — four-eyes is the server\'s, not this page\'s', async () => {
        resolve = async (): Promise<ApprovalRequestItem> => {
            throw apiError(403, 'self_approval_refused', 'the principal who raised this request may not approve it');
        };
        mount();
        await userEvent.click(await screen.findByTestId('approval-request-approve-tr-1'));
        await userEvent.click(await screen.findByTestId('transition-confirm-submit'));

        expect(await screen.findByText(/may not approve it/)).toBeInTheDocument();
        expect(screen.getByTestId('approval-request-status')).toHaveTextContent('Pending');
    });

    it('an expired request reads as expired, with no actions — nobody can decide it', async () => {
        current = (): ApprovalRequestItem => ({ ...PENDING, status: 'expired', expires_at: '2026-10-01T00:30:00.000Z' });
        mount('tr-1', ['reviewer']);
        await waitFor(() => expect(screen.getByTestId('approval-request-status')).toHaveTextContent('Expired'));
        expect(screen.queryByTestId('approval-request-approve-tr-1')).toBeNull();
    });

    it('a decision the server refuses as expired says so in the dialog', async () => {
        resolve = async (): Promise<ApprovalRequestItem> => {
            throw apiError(409, 'approval_request_expired', 'Approval request tr-1 expired at 2026-10-01T00:30:00.000Z; nobody can decide it');
        };
        mount();
        await userEvent.click(await screen.findByTestId('approval-request-approve-tr-1'));
        await userEvent.click(await screen.findByTestId('transition-confirm-submit'));

        expect(await screen.findByText(/nobody can decide it/)).toBeInTheDocument();
    });

    it('disables both actions for a reader holding none of its roles — its originator, typically', async () => {
        // The audience lets the originator READ the request; deciding it, either way, needs a
        // required role. The queue disables the same row by the same rule.
        mount('tr-1', ['clerk', 'public']);
        expect(await screen.findByTestId('approval-request-approve-tr-1')).toBeDisabled();
        expect(screen.getByTestId('approval-request-reject-tr-1')).toBeDisabled();
    });

    it('enables them for a holder of one of its roles — the control', async () => {
        mount('tr-1', ['reviewer']);
        expect(await screen.findByTestId('approval-request-approve-tr-1')).toBeEnabled();
    });

    it('answers a 404 as one state — not found and not visible are the same answer — with no actions', async () => {
        current = (): ApprovalRequestItem => { throw apiError(404, 'not_found', 'Approval request not found'); };
        mount('tr-hidden');
        expect(await screen.findByText(/not found, or not visible to you/i)).toBeInTheDocument();
        expect(screen.queryByTestId('approval-request-approve-tr-hidden')).toBeNull();
    });
});
