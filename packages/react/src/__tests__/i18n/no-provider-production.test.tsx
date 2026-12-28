// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 T063 / FR-006 / User Story 3 acceptance 2 — in production the
// missing-provider warning is suppressed entirely.

import { describe, expect, test, beforeEach, afterEach, vi } from 'vitest';
import { render } from '@testing-library/react';
import { useI18n, __resetI18nWarnings } from '../../i18n/use-i18n.js';

function Chrome(): null { useI18n(); return null; }

describe('warn suppression in production (FR-006 / Story 3 acceptance 2)', () => {
    const originalEnv = process.env.NODE_ENV;
    beforeEach(() => __resetI18nWarnings());
    afterEach(() => { process.env.NODE_ENV = originalEnv; });

    test('no warning emitted in production', () => {
        process.env.NODE_ENV = 'production';
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        render(<Chrome />);
        expect(warnSpy.mock.calls).toHaveLength(0);
        warnSpy.mockRestore();
    });
});
