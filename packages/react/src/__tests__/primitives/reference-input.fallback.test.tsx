// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * US3 behavior — when a reference's target has no resolvable display field
 * (no `display_field` on the FieldToolDefinition), the picker degrades to the
 * raw-id input rather than a non-functional search box (FR-008).
 */

import * as React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { ReferenceInput } from '../../primitives/types/reference-input.js';

function Controlled({ field, initial }: { field: FieldToolDefinition; initial?: unknown }): React.JSX.Element {
    const [v, setV] = React.useState<unknown>(initial);
    return <ReferenceInput id="f" field={field} label="Owner" value={v} onChange={setV} />;
}

// No display_field → fallback. No QueryClientProvider needed (no search runs).
const singleNoDisplay: FieldToolDefinition = {
    name: 'note', type: 'reference', required: false, references: 'notes',
};
const multiNoDisplay: FieldToolDefinition = {
    name: 'notes', type: 'reference[]', required: false, references: 'notes',
};

describe('ReferenceInput — raw-id fallback (no display field)', () => {
    it('renders a numeric raw-id input (not a combobox) for single reference', async () => {
        render(<Controlled field={singleNoDisplay} />);
        expect(screen.queryByRole('combobox')).toBeNull();
        const input = screen.getByRole('spinbutton'); // type="number"
        await userEvent.type(input, '42');
        expect(input).toHaveValue(42);
    });

    it('renders a comma id list for reference[] fallback', () => {
        render(<ReferenceInput id="f" field={multiNoDisplay} label="Owner" value={[1, 2]} onChange={() => {}} />);
        expect(screen.queryByRole('combobox')).toBeNull();
        expect(screen.getByRole('textbox')).toHaveValue('1, 2');
    });
});
