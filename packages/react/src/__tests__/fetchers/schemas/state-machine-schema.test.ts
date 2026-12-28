// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-045 T019 — state-machine schema fixture-parse + boundary cases.
 */
import { describe, expect, it } from 'vitest';
import { parseWith, isOk } from '../../../fetchers/schemas/index.js';
import { stateMachineSchema } from '../../../fetchers/schemas/state-machine-schema.js';
import smDetail from '../../../fetchers/__fixtures__/state-machines-detail.json';
import smList from '../../../fetchers/__fixtures__/state-machines-list.json';

describe('state-machine schema — captured fixtures', () => {
    it('parses the detail fixture (full state machine with layout)', () => {
        const r = parseWith(stateMachineSchema, smDetail, 'state-machines', 'detail');
        expect(isOk(r)).toBe(true);
        if (isOk(r)) {
            expect(r.value.states.length).toBe(5);
            expect(r.value.transitions.length).toBe(5);
            expect(r.value.layout?.pending).toEqual({ x: 0, y: 0 });
            // States without i18n default to {}.
            const pending = r.value.states.find((s) => s.name === 'pending');
            expect(pending?.i18n).toEqual({});
        }
    });

    it('parses the list fixture (array of state machines)', () => {
        const sm = (smList as unknown[])[0];
        const r = parseWith(stateMachineSchema, sm, 'state-machines', 'list');
        expect(isOk(r)).toBe(true);
    });
});

describe('state-machine schema — boundary cases', () => {
    it('defaults states/transitions to [] when omitted', () => {
        const r = parseWith(stateMachineSchema, {}, 'state-machines', 'detail');
        expect(isOk(r)).toBe(true);
        if (isOk(r)) {
            expect(r.value.states).toEqual([]);
            expect(r.value.transitions).toEqual([]);
            expect(r.value.layout).toBeUndefined();
        }
    });

    it('allows a state without i18n', () => {
        const r = parseWith(
            stateMachineSchema,
            { states: [{ name: 'draft' }] },
            'state-machines',
            'detail',
        );
        expect(isOk(r)).toBe(true);
        if (isOk(r)) expect(r.value.states[0].i18n).toEqual({});
    });

    it('keeps no role on a transition: who takes a transition is a grant\'s', () => {
        const r = parseWith(
            stateMachineSchema,
            { transitions: [{ id: 't1', from: 'a', to: 'b' }] },
            'state-machines',
            'detail',
        );
        expect(isOk(r)).toBe(true);
        if (isOk(r)) expect(r.value.transitions[0]).not.toHaveProperty('allowed_roles');
    });
});
