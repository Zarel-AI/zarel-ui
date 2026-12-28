// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldDisplay } from '../../../primitives/field-display.js';

const activeField: FieldToolDefinition = {
    name: 'active',
    type: 'boolean',
    required: false,
    label: 'Active',
};

describe('FieldDisplay — boolean', () => {
    it('renders "Yes" for true', () => {
        const { container } = render(<FieldDisplay field={activeField} value={true} />);
        expect(container.textContent).toContain('Yes');
    });

    it('renders "No" for false', () => {
        const { container } = render(<FieldDisplay field={activeField} value={false} />);
        expect(container.textContent).toContain('No');
    });

    it('renders an em-dash for non-strict-bool values (FR-A10)', () => {
        const cases: unknown[] = [null, undefined, 0, 1, '', 'true', 'false'];
        for (const v of cases) {
            const { container, unmount } = render(<FieldDisplay field={activeField} value={v} />);
            expect(container.textContent).toContain('—');
            unmount();
        }
    });
});
