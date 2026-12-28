// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EntityFormField, EntityFormProvider } from '../../index.js';
import { RenderEnv, installMockSdk, uninstallMockSdk } from './test-helpers.js';

describe('<EntityFormField> (FR-B05–B09)', () => {
    beforeEach(() => {
        installMockSdk();
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('resolves a known name to a FieldInput', () => {
        render(
            <RenderEnv>
                <EntityFormProvider entity="tasks" mode="create">
                    <EntityFormField name="title" />
                </EntityFormProvider>
            </RenderEnv>,
        );
        expect(screen.getByLabelText(/Title/)).toBeInTheDocument();
    });

    it('renders inline error for unknown field name', () => {
        render(
            <RenderEnv>
                <EntityFormProvider entity="tasks" mode="create">
                    <EntityFormField name="not_a_field" />
                </EntityFormProvider>
            </RenderEnv>,
        );
        const alert = screen.getByRole('alert');
        expect(alert.textContent).toMatch(/'not_a_field' not found in entity 'tasks'/i);
    });

    it('renders null (no DOM, no RHF registration) when name is in hiddenFields', () => {
        const { container } = render(
            <RenderEnv>
                <EntityFormProvider entity="tasks" mode="create" hiddenFields={['title']}>
                    <EntityFormField name="title" />
                </EntityFormProvider>
            </RenderEnv>,
        );
        // The provider renders but EntityFormField returns null — no input.
        expect(container.querySelector('input')).toBeNull();
    });

    it('disables the input when name is in readOnlyFields', () => {
        render(
            <RenderEnv>
                <EntityFormProvider entity="tasks" mode="create" readOnlyFields={['title']}>
                    <EntityFormField name="title" />
                </EntityFormProvider>
            </RenderEnv>,
        );
        expect(screen.getByLabelText(/Title/)).toBeDisabled();
    });

    it('throws when used outside <EntityFormProvider> (FR-B07)', () => {
        // Capture the React error boundary message via console.error and the
        // expected throw.
        const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        expect(() => render(
            <RenderEnv>
                <EntityFormField name="title" />
            </RenderEnv>,
        )).toThrow(/must be used within <EntityFormProvider>/);
        errSpy.mockRestore();
    });
});
