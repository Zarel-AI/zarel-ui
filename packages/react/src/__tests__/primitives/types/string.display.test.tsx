// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldDisplay } from '../../../primitives/field-display.js';

const titleField: FieldToolDefinition = {
    name: 'title',
    type: 'string',
    required: true,
    label: 'Title',
};

describe('FieldDisplay — string', () => {
    it('renders the value as text', () => {
        const { container } = render(<FieldDisplay field={titleField} value="Hello" />);
        expect(container.textContent).toContain('Hello');
    });

    it('renders an em-dash placeholder for null/undefined/empty-string', () => {
        const { container, rerender } = render(<FieldDisplay field={titleField} value={null} />);
        expect(container.textContent).toContain('—');
        rerender(<FieldDisplay field={titleField} value={undefined} />);
        expect(container.textContent).toContain('—');
        rerender(<FieldDisplay field={titleField} value="" />);
        expect(container.textContent).toContain('—');
    });

    it('coerces non-string primitives to text', () => {
        const { container } = render(<FieldDisplay field={titleField} value={42} />);
        expect(container.textContent).toContain('42');
    });
});
