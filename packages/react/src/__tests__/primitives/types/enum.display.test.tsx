// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { FieldDisplay } from '../../../primitives/field-display.js';

const statusField: FieldToolDefinition = {
    name: 'status',
    type: 'enum',
    required: false,
    label: 'Status',
    options: ['open', 'closed'],
};

// Field carrying resolved i18n labels (as the catalog projection now emits via
// `values`), including one option deliberately left unlabeled.
const localizedStatusField: FieldToolDefinition = {
    name: 'status',
    type: 'enum',
    required: false,
    label: 'App Status',
    options: ['requested', 'active', 'failed'],
    values: { requested: 'Solicitada', active: 'Activa' },
};

describe('FieldDisplay — enum', () => {
    it('renders the option text', () => {
        const { container } = render(<FieldDisplay field={statusField} value="open" />);
        expect(container.textContent).toContain('open');
    });

    it('renders an em-dash for empty', () => {
        const { container } = render(<FieldDisplay field={statusField} value={null} />);
        expect(container.textContent).toContain('—');
    });

    it('renders the localized label when one is authored for the value', () => {
        const { container } = render(<FieldDisplay field={localizedStatusField} value="active" />);
        expect(container.textContent).toContain('Activa');
        expect(container.textContent).not.toContain('active');
    });

    it('falls back to the raw code when the value has no authored label', () => {
        const { container } = render(<FieldDisplay field={localizedStatusField} value="failed" />);
        expect(container.textContent).toContain('failed');
    });
});
