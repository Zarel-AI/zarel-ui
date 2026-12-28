// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// A refusal of a transition is told by its code, never by the engine's sentence.
import { describe, expect, it } from 'vitest';
import { ZarelAPIError } from '@zarel-ai/sdk';
import { transitionRefusalOf } from '../../transitions/transition-refusal.js';

const refused = (status: number, code: string): unknown => new ZarelAPIError(status, 'x', code, 'engine english');

describe('transitionRefusalOf', () => {
    it.each([
        [400, 'reason_required', 'reason_required'],
        [403, 'action_unauthorized', 'not_permitted'],
        [403, 'something_new', 'not_permitted'],
        [404, 'not_found', 'not_found'],
        [409, 'conflict', 'conflict'],
        [409, 'approval_request_pending', 'waiting'],
        [409, 'another_conflict', 'conflict'],
        [412, 'precondition_failed', 'precondition'],
        [500, 'boom', 'generic'],
    ])('%s %s reads as %s', (status, code, kind) => {
        expect(transitionRefusalOf(refused(status, code)).kind).toBe(kind);
    });

    it('reads a plain error as generic and never carries its sentence', () => {
        expect(transitionRefusalOf(new Error('secret english'))).toEqual({ kind: 'generic' });
    });
});
