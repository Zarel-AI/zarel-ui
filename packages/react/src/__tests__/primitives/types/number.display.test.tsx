// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldDisplay } from '../../../primitives/field-display.js';

const priceField: FieldToolDefinition = {
    name: 'price',
    type: 'number',
    required: true,
    label: 'Price',
};

describe('FieldDisplay — number', () => {
    it('renders the value via Intl.NumberFormat', () => {
        const { container } = render(<FieldDisplay field={priceField} value={1234} />);
        // Default locale-formatted number contains the digits, possibly with a separator
        expect(container.textContent).toMatch(/1.?234/);
    });

    it('renders an em-dash for null/undefined/empty', () => {
        const { container, rerender } = render(<FieldDisplay field={priceField} value={null} />);
        expect(container.textContent).toContain('—');
        rerender(<FieldDisplay field={priceField} value={undefined} />);
        expect(container.textContent).toContain('—');
    });

    it('renders an em-dash when the value cannot be coerced to a number', () => {
        const { container } = render(<FieldDisplay field={priceField} value="not-a-number" />);
        expect(container.textContent).toContain('—');
    });

    it('coerces numeric strings on display', () => {
        const { container } = render(<FieldDisplay field={priceField} value="42" />);
        expect(container.textContent).toContain('42');
    });
});
