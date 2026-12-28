// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 T066 / FR-008 — when a template references {var} and vars omit
// it, the placeholder remains literal and a dev warning is emitted.

import { describe, expect, test, beforeEach, vi } from 'vitest';
import { formatMessage, __resetFormatMessageWarnings } from '../../i18n/format-message.js';

describe('missing interpolation variable (FR-008)', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        __resetFormatMessageWarnings();
    });

    test('literal placeholder remains, warn emitted', () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const result = formatMessage('Showing {count} records', undefined);
        expect(result).toBe('Showing {count} records');
        const missingVarWarnings = warnSpy.mock.calls.filter(
            (call) => typeof call[0] === 'string' && call[0].includes('Missing interpolation variable'),
        );
        expect(missingVarWarnings.length).toBeGreaterThan(0);
        warnSpy.mockRestore();
    });

    test('substitution still works for the variables that are present', () => {
        const result = formatMessage('Hello {name}, you are {age}', { name: 'Ana' });
        expect(result).toBe('Hello Ana, you are {age}');
    });
});
