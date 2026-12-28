// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it } from 'vitest';
import { ZarelAPIError } from '@zarel-ai/sdk';
import { defaultServerErrorMapper } from '../../server-errors/default-mapper.js';
import { serverViolation } from '../../server-errors/violation.js';
import { translateIssue } from '../../i18n/translate-issue.js';
import en from '../../i18n/messages.en.json';
import es from '../../i18n/messages.es.json';

const translator = (catalog: Record<string, string>) => (key: string): string => catalog[key] ?? key;

describe('defaultServerErrorMapper', () => {
    // A uniqueness refusal reached the field as the server's English sentence.
    it('maps unique_violation with field to the `unique` rule, worded in the host\'s language', () => {
        const err = new ZarelAPIError(
            400,
            'invalid_request',
            'unique_violation',
            'Field \'tenant_name\' must be unique; value already exists',
            'req-x',
            'tenant_name',
        );
        const mapped = defaultServerErrorMapper(err);
        expect(mapped).toEqual(serverViolation('tenant_name', 'unique'));
        expect(translateIssue(mapped.message, translator(es))).toBe('Este valor ya está en uso');
        expect(translateIssue(mapped.message, translator(en))).toBe('This value is already in use');
    });


    it('maps validation_error with field to {field, message}', () => {
        const err = new ZarelAPIError(
            400,
            'invalid_request',
            'validation_error',
            'Title is too short',
            'req-x',
            'title',
        );
        expect(defaultServerErrorMapper(err)).toEqual({
            field: 'title',
            message: 'Title is too short',
        });
    });

    it('maps structural ZarelAPIError-like objects without relying on instanceof', () => {
        const err = Object.assign(new Error('Title is too short'), {
            name: 'ZarelAPIError',
            code: 'validation_error',
            field: 'title',
        });

        expect(defaultServerErrorMapper(err)).toEqual({
            field: 'title',
            message: 'Title is too short',
        });
    });

    it('maps ZarelAPIError without field to {message} only', () => {
        const err = new ZarelAPIError(
            403,
            'authorization_error',
            'insufficient_permissions',
            'Not allowed',
            'req-y',
        );
        expect(defaultServerErrorMapper(err)).toEqual({ message: 'Not allowed' });
    });

    it('maps validation_error WITHOUT field to {message} only', () => {
        const err = new ZarelAPIError(
            400,
            'invalid_request',
            'validation_error',
            'Bad request',
            'req-z',
        );
        // Code is validation_error but no field → fall back to message-only.
        expect(defaultServerErrorMapper(err)).toEqual({ message: 'Bad request' });
    });

    it('maps generic Error to {message: err.message}', () => {
        const err = new TypeError('Network down');
        expect(defaultServerErrorMapper(err)).toEqual({ message: 'Network down' });
    });

    it('coerces non-Error values via String()', () => {
        expect(defaultServerErrorMapper('boom')).toEqual({ message: 'boom' });
        expect(defaultServerErrorMapper({ weird: true })).toEqual({ message: '[object Object]' });
        expect(defaultServerErrorMapper(null)).toEqual({ message: 'null' });
    });
});
