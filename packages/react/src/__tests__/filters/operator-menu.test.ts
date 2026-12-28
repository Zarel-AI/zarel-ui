// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it } from 'vitest';
import {
    operatorsForFieldType,
    operatorsForSealedFieldType,
    defaultOperatorForFieldType,
    isDegradedType,
    operatorTakesValue,
} from '../../filters/operator-menu.js';

describe('operatorsForFieldType (FR-D04 matrix)', () => {
    it('string → contains/eq/.. with valueless ones', () => {
        expect(operatorsForFieldType('string')).toEqual([
            'eq', 'neq', 'contains', 'startsWith', 'endsWith', 'is_empty', 'is_not_empty',
        ]);
    });
    it('markdown answers the text operators string does, plain or sealed: one list of text types', () => {
        expect(operatorsForFieldType('markdown')).toEqual(operatorsForFieldType('string'));
        expect(operatorsForSealedFieldType('markdown')).toEqual(operatorsForSealedFieldType('string'));
        expect(operatorsForSealedFieldType('markdown')).toEqual(['eq', 'contains', 'startsWith', 'endsWith', 'is_empty', 'is_not_empty']);
        expect(defaultOperatorForFieldType('markdown')).toBe('contains');
    });

    it('number → eq/neq/gt/.. + between + valueless', () => {
        expect(operatorsForFieldType('number')).toEqual([
            'eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'between', 'is_empty', 'is_not_empty',
        ]);
    });
    it('boolean → eq only', () => {
        expect(operatorsForFieldType('boolean')).toEqual(['eq']);
    });
    it('enum → eq/neq/in/not_in', () => {
        expect(operatorsForFieldType('enum')).toEqual(['eq', 'neq', 'in', 'not_in']);
    });
    it('date → eq/before/after/between/valueless', () => {
        expect(operatorsForFieldType('date')).toEqual([
            'eq', 'before', 'after', 'between', 'is_empty', 'is_not_empty',
        ]);
    });
    it.each(['currency', 'reference', 'reference[]', 'address', 'geolocation'])(
        'degraded type %s → eq/neq only',
        (type) => {
            expect(operatorsForFieldType(type)).toEqual(['eq', 'neq']);
            expect(isDegradedType(type)).toBe(true);
        },
    );

    it('defaultOperatorForFieldType returns the canonical default per type', () => {
        expect(defaultOperatorForFieldType('string')).toBe('contains');
        expect(defaultOperatorForFieldType('number')).toBe('eq');
        expect(defaultOperatorForFieldType('boolean')).toBe('eq');
        expect(defaultOperatorForFieldType('enum')).toBe('eq');
        expect(defaultOperatorForFieldType('date')).toBe('eq');
        expect(defaultOperatorForFieldType('currency')).toBe('eq');
    });

    it('operatorTakesValue returns false only for is_empty / is_not_empty', () => {
        expect(operatorTakesValue('eq')).toBe(true);
        expect(operatorTakesValue('between')).toBe(true);
        expect(operatorTakesValue('is_empty')).toBe(false);
        expect(operatorTakesValue('is_not_empty')).toBe(false);
    });
});
