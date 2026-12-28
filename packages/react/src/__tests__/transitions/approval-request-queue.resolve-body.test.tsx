// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// The approve/reject queue sends the body the ROUTE reads, not the one the SDK type used to
// declare.
//
// WHY THIS TEST EXISTS. `ApprovalRequestPatchBody` declared `{decision, role, field_name,
// decision_notes}`. `patchTransition` in `runtime-api` reads `status`, `resolved_by`,
// `resolved_at` and `decision_notes` and ignores the rest — so this queue never approved
// anything. With a note it patched the note alone and left the request `pending`; without one
// the body carried no recognised key and the route refused it *"patch body requires at least
// one mutable field"*. Only `status` routes through the ADR-0104 resolution seam, which is
// where the authority check, the rule gate and the transactional flow resume live.
//
// WHERE EACH HALF IS PROVEN. The compile-time half lives in the COMPONENT — `<TransitionDecision>`,
// which each row renders, declares its body `ApprovalRequestResolveInput`, and `src/` is what `tsc`
// compiles. It is NOT proven here: an earlier revision's `as never` casts advertised a structural
// link that could not exist. They are gone; the stub is a plain `StateMachineFetcher`, and
// `tsconfig.test.json` compiles this file, so the stub is checked against that seam's signatures.
//
// The runtime half is this test's, and it is the half that matters: a type cannot fail at run
// time, and the VALUE being sent is what the route reads. So this asserts the BODY, on the seam
// the component actually calls.
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { ApprovalRequestItem, ApprovalRequestResolveInput } from '@zarel-ai/sdk';
import { ApprovalRequestQueue } from '../../transitions/approval-request-queue.js';
import { setDefaultStateMachineFetcher, type StateMachineFetcher } from '../../transitions/state-machine-fetcher.js';

const REQUEST: ApprovalRequestItem = {
    kind: 'transition',
    approval_request_id: 'tr-1',
    instance_id: 'i-1',
    entity_name: 'claims',
    record_id: 7,
    current_state: 'submitted',
    target_state: 'approved',
    field_name: 'status',
    required_roles: ['reviewer'],
    quorum: 1,
    approvals_given: 0,
    status: 'pending',
    created_at: '2026-08-23T00:00:00.000Z',
    updated_at: '2026-08-23T00:00:00.000Z',
};

function wrapper(client: QueryClient): (props: { children: ReactNode }) => React.JSX.Element {
    return function QueryWrapper({ children }: { children: ReactNode }): React.JSX.Element {
        return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    };
}

describe('ApprovalRequestQueue — the resolve body', () => {
    let client: QueryClient;
    let resolveCalls: Array<[string, ApprovalRequestResolveInput]>;

    beforeEach(() => {
        client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        resolveCalls = [];
        // A plain object annotated `StateMachineFetcher` — no mock helpers and no casts, so
        // every member answers to the seam's own signature.
        const fetcher: StateMachineFetcher = {
            listInstances: async () => ({ count: 0, instances: [] }),
            listEvents: async () => ({ count: 0, events: [] }),
            listApprovalRequests: async () => ({ count: 1, approval_requests: [REQUEST] }),
            getApprovalRequest: async () => { throw new Error('the queue reads no single request'); },
            createApprovalRequest: async () => REQUEST,
            resolveApprovalRequest: async (id, body) => {
                resolveCalls.push([id, body]);
                return REQUEST;
            },
        };
        setDefaultStateMachineFetcher(fetcher);
    });

    // The registry is a MODULE-LEVEL singleton. Leaving this test's stub installed leaks it
    // into every file that runs after it in the same worker.
    afterEach(() => setDefaultStateMachineFetcher(undefined));

    it('sends `status`, which is the key the route reads — never `decision`', async () => {
        const Wrapper = wrapper(client);
        render(<Wrapper><ApprovalRequestQueue /></Wrapper>);

        // By test id, not by accessible name: the row's "Approve" and the dialog's submit both
        // match /approve/i, and a name-based query picks whichever the DOM happens to order
        // first.
        await userEvent.click(await screen.findByTestId('queue-approve-tr-1'));
        await userEvent.click(await screen.findByTestId('transition-confirm-submit'));

        await waitFor(() => expect(resolveCalls).toHaveLength(1));
        const [, body] = resolveCalls[0]!;
        expect(body.status).toBe('approved');
        // The half that matters: a body carrying `decision` is one the route drops on the floor.
        expect(body).not.toHaveProperty('decision');
    });
});
