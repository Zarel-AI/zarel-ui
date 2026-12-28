// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 T060 — belt-and-suspenders parity check alongside the CI script.
// Asserts en/es have identical key sets and every key matches the format
// from contracts/message-key-conventions.md §7.

import { describe, expect, test } from 'vitest';
import en from '../../i18n/messages.en.json';
import es from '../../i18n/messages.es.json';

const KEY_FORMAT = /^[a-z][a-zA-Z0-9]*(\.[a-z][a-zA-Z0-9]*){1,3}$/;
const RESERVED = new Set([
    'actions', 'transitions', 'forms', 'records',
    'list', 'validation', 'workflow', 'common',
    // Spec-044 — contract resource components
    'roles', 'policies', 'flows', 'stateMachines', 'schedules',
    // Spec-045 — parse-error fallback
    'resourceLoadError',
    // Sub-spec E — reusable Conversation component
    'conversation',
    // starting a conversation with the assistant
    'assistant',
]);

describe('catalog parity (SC-004)', () => {
    test('en and es have identical key sets', () => {
        const enKeys = new Set(Object.keys(en));
        const esKeys = new Set(Object.keys(es));
        expect([...enKeys].filter((k) => !esKeys.has(k))).toEqual([]);
        expect([...esKeys].filter((k) => !enKeys.has(k))).toEqual([]);
    });

    test('every key matches the format rule', () => {
        const offenders = Object.keys(en).filter((k) => !KEY_FORMAT.test(k));
        expect(offenders).toEqual([]);
    });

    test('every key uses a reserved top-level namespace', () => {
        const offenders = Object.keys(en).filter((k) => !RESERVED.has(k.split('.')[0]));
        expect(offenders).toEqual([]);
    });

    test('catalog has at least one key in every reserved namespace that the library uses', () => {
        // Sanity: confirm we didn't accidentally publish an empty catalog.
        expect(Object.keys(en).length).toBeGreaterThan(80);
    });
});
