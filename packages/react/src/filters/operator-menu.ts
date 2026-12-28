// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Pure: maps a FieldType to its allowed FilterOp menu (FR-D04 matrix).
// Degraded FieldTypes (currency, reference, reference[], address, geolocation)
// fall back to equality-only with a dev-only badge saying so, surfaced by
// <FilterPopover>.

import type { ContractFieldTypeName } from '@zarel-ai/sdk';
import type { FilterOp } from '@zarel-ai/sdk';

/**
 * The field types this menu knows operators for, plus any other string a contract can carry.
 *
 * `(string & {})` rather than `| string`: a bare `string` in the union ABSORBS every literal,
 * so the names above become decoration — an editor offers no completions and a typo is not a
 * type error. The intersection keeps them as suggestions while still accepting an unknown type,
 * which is what `operatorsForFieldType`'s default arm is for.
 */
export type FieldTypeKey = ContractFieldTypeName | (string & {});

const STRING_OPS: FilterOp[] = ['eq', 'neq', 'contains', 'startsWith', 'endsWith', 'is_empty', 'is_not_empty'];
const NUMBER_OPS: FilterOp[] = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'between', 'is_empty', 'is_not_empty'];
const BOOLEAN_OPS: FilterOp[] = ['eq'];
const ENUM_OPS: FilterOp[] = ['eq', 'neq', 'in', 'not_in'];
const DATE_OPS: FilterOp[] = ['eq', 'before', 'after', 'between', 'is_empty', 'is_not_empty'];
const DEGRADED_OPS: FilterOp[] = ['eq', 'neq'];
// NG-B: a `period` (calendar span) has NO total order → equality only (not degraded — this is
// the type's intended surface, no fallback badge).
const EQUALITY_OPS: FilterOp[] = ['eq', 'neq'];

/**
 * The types whose value is free text, which the server answers by a part of it (`contains`, `startsWith`,
 * `endsWith`), plain or sealed. ONE list: the default operator and the sealed menu read it, and the plain menu's `string` and
 * `markdown` cases are the same two types. A type the filter UI does not know (an `email`, a `phone`) is a degraded one and answers equality there.
 */
const TEXT_TYPES: ReadonlySet<string> = new Set(['string', 'markdown']);

const DEGRADED_TYPES = new Set(['currency', 'reference', 'reference[]', 'address', 'geolocation']);

export function operatorsForFieldType(type: FieldTypeKey): FilterOp[] {
    switch (type) {
    case 'string':
    case 'markdown': return STRING_OPS.slice();
    case 'number': return NUMBER_OPS.slice();
    case 'duration': return NUMBER_OPS.slice(); // ADR-0122: number-backed span
    case 'boolean': return BOOLEAN_OPS.slice();
    case 'enum': return ENUM_OPS.slice();
    case 'date': return DATE_OPS.slice();
    case 'datetime': return DATE_OPS.slice(); // NG-003: instant comparisons — same op menu as date
    case 'time': return DATE_OPS.slice(); // NG-D: chronological comparisons — same op menu as date
    case 'period': return EQUALITY_OPS.slice(); // NG-B: no total order → equality only
    default:
        return DEGRADED_OPS.slice();
    }
}

/**
 * What a SEALED value — a `personal` field — answers (ADR-0153 Amendment 20): the server opens it in memory,
 * so it matches by equality, a set and emptiness, and, for a text, by a part of it. Every other operator of the
 * type's menu is refused by name (`sealed_operator_refused`), so it is not offered. Mirrors
 * `SEALED_FILTER_OPS` and `SEALED_TEXT_FILTER_OPS` of the contract model.
 */
const SEALED_OPS: ReadonlySet<FilterOp> = new Set<FilterOp>(['eq', 'in', 'is_empty', 'is_not_empty']);
const SEALED_TEXT_OPS: ReadonlySet<FilterOp> = new Set<FilterOp>(['contains', 'startsWith', 'endsWith']);

export function operatorsForSealedFieldType(type: FieldTypeKey): FilterOp[] {
    return operatorsForFieldType(type).filter((op) => SEALED_OPS.has(op) || (TEXT_TYPES.has(type) && SEALED_TEXT_OPS.has(op)));
}

export function defaultOperatorForFieldType(type: FieldTypeKey): FilterOp {
    switch (type) {
    case 'string':
    case 'markdown': return 'contains';
    case 'number': return 'eq';
    case 'boolean': return 'eq';
    case 'enum': return 'eq';
    case 'date': return 'eq';
    case 'datetime': return 'eq';
    case 'time': return 'eq';
    case 'period': return 'eq';
    default: return 'eq';
    }
}

export function isDegradedType(type: FieldTypeKey): boolean {
    return DEGRADED_TYPES.has(type);
}

const OPERATOR_LABELS: Record<FilterOp, string> = {
    eq: 'is',
    neq: 'is not',
    contains: 'contains',
    startsWith: 'starts with',
    endsWith: 'ends with',
    gt: '>',
    gte: '≥',
    lt: '<',
    lte: '≤',
    between: 'between',
    in: 'is one of',
    not_in: 'is not one of',
    before: 'before',
    after: 'after',
    is_empty: 'is empty',
    is_not_empty: 'is not empty',
};

export function operatorLabel(op: FilterOp): string {
    return OPERATOR_LABELS[op];
}

const VALUELESS_OPS = new Set<FilterOp>(['is_empty', 'is_not_empty']);
export function operatorTakesValue(op: FilterOp): boolean {
    return !VALUELESS_OPS.has(op);
}
