// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * `address` and `geolocation` — the client half of their type validation.
 *
 * Both used to route to `buildDegraded`, which accepts any non-empty value, while their inputs emit a
 * PARTIAL object on purpose (an emptied part is dropped, a box with no number contributes no key). So
 * a half-filled value passed the form and came back from the write boundary as a server-error banner.
 *
 * Every rule here is the boundary's own (`authoring/packages/contract-model/src/field-types/types/
 * address.ts` and `geolocation.ts`) and no stricter: the CONTROL clauses pin what the boundary
 * stores that a tighter client rule would refuse.
 */
import { describe, it, expect } from 'vitest';
import type { ZodTypeAny } from 'zod';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { compileFieldValidator } from '../../validation/compile-field-validator.js';
import { parseIssue } from '../../i18n/translate-issue.js';

const compile = (type: 'address' | 'geolocation', required: boolean): ZodTypeAny =>
    compileFieldValidator({ name: 'x', type, required, label: 'x' } as FieldToolDefinition);

/** The message keys a value is refused with, in the order they were reported. */
const refusedWith = (type: 'address' | 'geolocation', value: unknown, required = false): string[] => {
    const result = compile(type, required).safeParse(value);
    return result.success ? [] : result.error.issues.map((each) => parseIssue(each.message)?.key ?? each.message);
};

const full = { street: '1 Main St', city: 'NYC', state: 'NY', zip: '10001', country: 'US' };

describe('the address validator', () => {
    it('accepts the declared shape, with and without the two optional parts', () => {
        expect(refusedWith('address', full)).toEqual([]);
        expect(refusedWith('address', { street: '1 Main St', city: 'NYC', country: 'US' })).toEqual([]);
    });

    it('names every required part a half-filled address is missing — the shape AddressInput emits', () => {
        expect(refusedWith('address', { city: 'NYC' })).toEqual([
            'validation.addressStreet',
            'validation.addressCountry',
        ]);
        expect(refusedWith('address', { street: '1 Main St', country: 'US' })).toEqual(['validation.addressCity']);
    });

    it('refuses an optional part that is present and not a string, as the boundary does', () => {
        expect(refusedWith('address', { ...full, zip: 10001 })).toEqual(['validation.addressZip']);
        expect(refusedWith('address', { ...full, state: null })).toEqual(['validation.addressState']);
    });

    it('refuses a required part that is present and not a string', () => {
        expect(refusedWith('address', { ...full, street: 12 })).toEqual(['validation.addressStreet']);
    });

    it('reads a value that is not an object as one with no parts', () => {
        // What the old JSON-textarea fallback could store: AddressInput renders it as five empty boxes.
        expect(refusedWith('address', '1 Main St, NYC')).toEqual([
            'validation.addressStreet',
            'validation.addressCity',
            'validation.addressCountry',
        ]);
        expect(refusedWith('address', {})).toHaveLength(3);
    });

    it('CONTROL: an empty-string part is a string the boundary stores, so it is not refused', () => {
        expect(refusedWith('address', { street: '', city: '', country: '' })).toEqual([]);
    });

    it('CONTROL: a key the type does not declare is left alone', () => {
        expect(refusedWith('address', { ...full, unit: 4 })).toEqual([]);
    });

    it('accepts absence when not required and reports Required when it is', () => {
        expect(refusedWith('address', undefined)).toEqual([]);
        expect(refusedWith('address', null)).toEqual([]);
        expect(refusedWith('address', undefined, true)).toEqual(['validation.required']);
    });
});

describe('the geolocation validator', () => {
    it('accepts both coordinates as numbers', () => {
        expect(refusedWith('geolocation', { latitude: 40.7, longitude: -74 })).toEqual([]);
    });

    it('names the coordinate a half-filled point is missing — the shape GeolocationInput emits', () => {
        expect(refusedWith('geolocation', { latitude: 40.7 })).toEqual(['validation.geolocationLongitude']);
        expect(refusedWith('geolocation', { longitude: -74 })).toEqual(['validation.geolocationLatitude']);
    });

    it('refuses a coordinate held as text, and the fallback\'s `{ lat, lng }` keys', () => {
        expect(refusedWith('geolocation', { latitude: '40.7', longitude: -74 })).toEqual(['validation.geolocationLatitude']);
        expect(refusedWith('geolocation', { lat: 40.7, lng: -74 })).toEqual([
            'validation.geolocationLatitude',
            'validation.geolocationLongitude',
        ]);
    });

    it('refuses a non-finite coordinate, which JSON puts on the wire as null', () => {
        expect(JSON.stringify({ latitude: Number.NaN })).toBe('{"latitude":null}');
        expect(refusedWith('geolocation', { latitude: Number.NaN, longitude: -74 })).toEqual(['validation.geolocationLatitude']);
        expect(refusedWith('geolocation', { latitude: 1, longitude: Number.POSITIVE_INFINITY })).toEqual(['validation.geolocationLongitude']);
    });

    it('CONTROL: there is no WGS84 range rule, because the boundary stores any number', () => {
        expect(refusedWith('geolocation', { latitude: 91, longitude: -181 })).toEqual([]);
    });

    it('accepts absence when not required and reports Required when it is', () => {
        expect(refusedWith('geolocation', undefined)).toEqual([]);
        expect(refusedWith('geolocation', undefined, true)).toEqual(['validation.required']);
    });
});
