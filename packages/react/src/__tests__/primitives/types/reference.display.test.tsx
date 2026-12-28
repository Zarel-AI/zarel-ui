// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * ADR-0134 — first-class reference rendering (retiring the degraded fallback).
 * Label from `ref_labels` (passed as `displayLabel`), `<entity>#<id>` fallback,
 * and the `reference[]` "first N + +K more" cell cap (FR-010, N=3).
 */

import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldDisplay } from '../../../primitives/field-display.js';

const refField: FieldToolDefinition = {
    name: 'owner_user', type: 'reference', required: false, references: 'users', label: 'Owner',
};
const refArrayField: FieldToolDefinition = {
    name: 'members', type: 'reference[]', required: false, references: 'users', label: 'Members',
};

describe('FieldDisplay — reference (ADR-0134)', () => {
    it('renders the resolved label when provided', () => {
        const { container } = render(<FieldDisplay field={refField} value={1} displayLabel="Ada Lovelace" />);
        expect(container.textContent).toContain('Ada Lovelace');
        expect(container.textContent).not.toContain('users#1');
    });

    it('falls back to <entity>#<id> when no label is provided', () => {
        const { container } = render(<FieldDisplay field={refField} value={1} />);
        expect(container.textContent).toContain('users#1');
    });

    it('renders an em-dash for an empty single reference', () => {
        const { container } = render(<FieldDisplay field={refField} value={null} />);
        expect(container.textContent).toContain('—');
    });

    it('renders reference[] labels, per-element id fallback for holes', () => {
        const { container } = render(
            <FieldDisplay field={refArrayField} value={[1, 2]} displayLabel={['Ada', null]} />,
        );
        expect(container.textContent).toContain('Ada');
        expect(container.textContent).toContain('users#2'); // hole → fallback
    });

    it('caps a long reference[] at the first 3 with a "+K more" affordance', () => {
        const { container } = render(
            <FieldDisplay field={refArrayField} value={[1, 2, 3, 4, 5]} displayLabel={['A', 'B', 'C', 'D', 'E']} />,
        );
        expect(container.textContent).toContain('A');
        expect(container.textContent).toContain('C');
        expect(container.textContent).not.toContain('D');
        expect(container.textContent).toContain('+2 more');
    });
});
