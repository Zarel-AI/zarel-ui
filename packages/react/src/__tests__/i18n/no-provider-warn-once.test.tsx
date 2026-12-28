// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec-040 T062 / FR-006 / User Story 3 acceptance 3 — multiple components
// without an I18nProvider emit the warning at most once per page load.

import { describe, expect, test, beforeEach, vi } from 'vitest';
import { render } from '@testing-library/react';
import { useI18n, __resetI18nWarnings } from '../../i18n/use-i18n.js';

function ProbeA(): null { useI18n(); return null; }
function ProbeB(): null { useI18n(); return null; }
function ProbeC(): null { useI18n(); return null; }

describe('warn-once across components (FR-006 / Story 3 acceptance 3)', () => {
    beforeEach(() => __resetI18nWarnings());

    test('three providerless components emit exactly one warning', () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        render(<><ProbeA /><ProbeB /><ProbeC /></>);
        const providerWarnings = warnSpy.mock.calls.filter(
            (call) => typeof call[0] === 'string' && call[0].includes('No <I18nProvider>'),
        );
        expect(providerWarnings).toHaveLength(1);
        warnSpy.mockRestore();
    });
});
