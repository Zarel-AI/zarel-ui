// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-045 T016 — flow schema fixture-parse + boundary cases.
 *
 * The fixtures are what `GET /contract/flows` and `GET /contract/flows/{name}` send (`ContractFlow`):
 * a trigger, steps identified by name that state their input, and the row's bookkeeping.
 */
import { describe, expect, it } from 'vitest';
import { parseWith, isOk, isErr } from '../../../fetchers/schemas/index.js';
import { flowListSchema, flowDetailSchema, flowSchema } from '../../../fetchers/schemas/flow-schema.js';
import flowsList from '../../../fetchers/__fixtures__/flows-list.json';
import flowsDetail from '../../../fetchers/__fixtures__/flows-detail.json';

describe('flow schema — captured fixtures', () => {
    it('parses the list fixture (mixed i18n presence)', () => {
        const r = parseWith(flowListSchema, flowsList, 'flows', 'list');
        expect(isOk(r)).toBe(true);
        if (isOk(r)) {
            expect(r.value).toHaveLength(flowsList.length);
            const registerClient = r.value.find((f) => f.name === 'register_client');
            expect(registerClient?.i18n).toEqual({});
            const clientPlanChange = r.value.find((f) => f.name === 'client_plan_change_flow');
            expect(clientPlanChange?.i18n?.en?.label).toBe('Change client plan');
        }
    });

    it('parses the detail fixture and keeps extras', () => {
        const r = parseWith(flowDetailSchema, flowsDetail, 'flows', 'detail');
        expect(isOk(r)).toBe(true);
        if (isOk(r)) {
            expect(r.value.steps.length).toBe(4);
            expect(r.value.trigger).toEqual({ type: 'headless' });
            expect(r.value.steps[2]?.on_error?.action).toBe('respond_to_user');
            expect(r.value.on_completion).toEqual([{ name: 'registered', condition: 'account.created' }]);
            expect((r.value as Record<string, unknown>).future_field).toBe('passes through per FR-005');
        }
    });
});

describe('flow schema — boundary cases', () => {
    it('defaults steps to []', () => {
        const r = parseWith(flowSchema, { name: 'x', trigger: { type: 'headless' } }, 'flows', 'detail');
        expect(isOk(r)).toBe(true);
        if (isOk(r)) {
            expect(r.value.steps).toEqual([]);
            expect(r.value.i18n).toEqual({});
        }
    });

    it('refuses a step without input: every step holds one, `{}` when it has no data', () => {
        const r = parseWith(
            flowSchema,
            { name: 'x', trigger: { type: 'headless' }, steps: [{ name: 'a', capability: 'b' }] },
            'flows',
            'detail',
        );
        expect(isOk(r)).toBe(false);
    });

    it('rejects a step missing the required name field', () => {
        const r = parseWith(
            flowSchema,
            { name: 'x', trigger: { type: 'headless' }, steps: [{ capability: 'b' }] },
            'flows',
            'detail',
        );
        expect(isErr(r)).toBe(true);
        if (isErr(r)) {
            expect(r.error.issues[0].path).toEqual(['steps', 0, 'name']);
        }
    });

    it('rejects a flow with no trigger, a trigger outside the two start modes, and a conversational one with no intent', () => {
        for (const trigger of [undefined, { type: 'manual' }, { type: 'conversational' }]) {
            const r = parseWith(flowSchema, { name: 'x', trigger, steps: [] }, 'flows', 'detail');
            expect(isErr(r)).toBe(true);
            if (isErr(r)) expect(r.error.issues[0].path[0]).toBe('trigger');
        }
    });

    it('rejects an error action outside the closed set', () => {
        const r = parseWith(
            flowSchema,
            { name: 'x', trigger: { type: 'headless' }, steps: [{ name: 'a', capability: 'b', input: {}, on_error: { action: 'retry' } }] },
            'flows',
            'detail',
        );
        expect(isErr(r)).toBe(true);
    });
    it('refuses a trigger input whose type is not in the field vocabulary', () => {
        const flow = (type: string): unknown => ({
            name: 'x',
            trigger: { type: 'conversational', intent: 'i', inputs: [{ name: 'a', type }] },
            steps: [{ name: 'a', capability: 'b', input: {} }],
        });
        expect(isOk(parseWith(flowSchema, flow('currency'), 'flows', 'detail'))).toBe(true);
        expect(isErr(parseWith(flowSchema, flow('object'), 'flows', 'detail'))).toBe(true);
    });
});

describe('flow schema — a step names exactly one target', () => {
    const flowWith = (step: Record<string, unknown>): Record<string, unknown> => ({
        ...flowsDetail, steps: [{ name: 's', input: {}, ...step }],
    });

    it('accepts a capability step and an action step', () => {
        expect(isOk(parseWith(flowDetailSchema, flowWith({ capability: 'c' }), 'flows', 'detail'))).toBe(true);
        expect(isOk(parseWith(flowDetailSchema, flowWith({ action: 'a' }), 'flows', 'detail'))).toBe(true);
    });

    it('refuses a step naming both or neither', () => {
        expect(isErr(parseWith(flowDetailSchema, flowWith({ capability: 'c', action: 'a' }), 'flows', 'detail'))).toBe(true);
        expect(isErr(parseWith(flowDetailSchema, flowWith({}), 'flows', 'detail'))).toBe(true);
    });
});
