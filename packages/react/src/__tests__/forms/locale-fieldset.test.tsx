// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-045 T042 — <LocaleFieldset> unit tests.
 */
/** @vitest-environment jsdom */
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { LocaleFieldset } from '../../forms/locale-fieldset.js';

// PrimitivesProvider is auto-applied by setup.ts via the render override.
function wrap(ui: React.ReactElement): React.ReactElement {
    return ui;
}

describe('<LocaleFieldset>', () => {
    it('renders the legend with display name + code', () => {
        const onLabelChange = vi.fn();
        const onDescChange = vi.fn();
        render(
            wrap(
                <LocaleFieldset
                    locale="pt"
                    displayName="Portuguese"
                    label="Comprar"
                    description="Comprar producto"
                    onLabelChange={onLabelChange}
                    onDescriptionChange={onDescChange}
                    testIdPrefix="flow-form"
                />,
            ),
        );
        expect(screen.getByTestId('flow-form-locale-pt')).toBeInTheDocument();
        expect(screen.getByTestId('flow-form-locale-pt').textContent).toContain('Portuguese');
        expect(screen.getByTestId('flow-form-locale-pt').textContent).toContain('(pt)');
    });

    it('emits onLabelChange when the label input changes', () => {
        const onLabelChange = vi.fn();
        const onDescChange = vi.fn();
        render(
            wrap(
                <LocaleFieldset
                    locale="pt"
                    displayName="Portuguese"
                    label=""
                    description=""
                    onLabelChange={onLabelChange}
                    onDescriptionChange={onDescChange}
                    testIdPrefix="flow-form"
                />,
            ),
        );
        const input = document.getElementById('flow-form-pt-label') as HTMLInputElement;
        expect(input.readOnly).toBe(false);
        fireEvent.change(input, { target: { value: 'Hello' } });
        expect(onLabelChange).toHaveBeenCalledWith('Hello');
    });

    it('readOnly shows both values in read-only controls, each described by the given note', () => {
        render(
            wrap(
                <LocaleFieldset
                    readOnly
                    describedBy="labels-note"
                    locale="pt"
                    displayName="Portuguese"
                    label="Comprar"
                    description="Comprar producto"
                    testIdPrefix="role-form"
                />,
            ),
        );
        const input = document.getElementById('role-form-pt-label') as HTMLInputElement;
        const ta = document.getElementById('role-form-pt-description') as HTMLTextAreaElement;
        expect([input.readOnly, input.value, input.getAttribute('aria-describedby')]).toEqual([true, 'Comprar', 'labels-note']);
        expect([ta.readOnly, ta.value, ta.getAttribute('aria-describedby')]).toEqual([true, 'Comprar producto', 'labels-note']);
    });

    it('emits onDescriptionChange when the description textarea changes', () => {
        const onLabelChange = vi.fn();
        const onDescChange = vi.fn();
        render(
            wrap(
                <LocaleFieldset
                    locale="es"
                    displayName="Spanish"
                    label="Etiqueta"
                    description=""
                    onLabelChange={onLabelChange}
                    onDescriptionChange={onDescChange}
                    testIdPrefix="flow-form"
                />,
            ),
        );
        const ta = document.getElementById('flow-form-es-description') as HTMLTextAreaElement;
        expect(ta.readOnly).toBe(false);
        fireEvent.change(ta, { target: { value: 'Una descripción' } });
        expect(onDescChange).toHaveBeenCalledWith('Una descripción');
    });
});
