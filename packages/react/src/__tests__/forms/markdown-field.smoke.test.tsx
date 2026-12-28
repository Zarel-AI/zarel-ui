// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, expect, it, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { FieldToolDefinition } from '@zarel-ai/sdk';
import { EntityFormField, EntityFormProvider, FieldDisplay } from '../../index.js';
import { preloadMarkdownPreview } from '../preload-lazy-chunk.js';
import { RenderEnv, buildCatalog, TASKS_FIELDS, installMockSdk, uninstallMockSdk } from './test-helpers.js';

// US4 / FR-011: a markdown field flows through the generic dispatch (form wrapper +
// FieldDisplay) with no entity-specific code.

const bodyField: FieldToolDefinition = {
    name: 'body',
    type: 'markdown',
    required: false,
    label: 'Body',
};

const catalog = buildCatalog([...TASKS_FIELDS, bodyField]);

describe('markdown field — generic dispatch smoke (US4)', () => {
    // The lazy markdown chunk is loaded before any assertion starts its clock — see
    // `preload-lazy-chunk.ts`. Without it these `findBy*` calls time the machine, not the render.
    beforeAll(preloadMarkdownPreview);

    beforeEach(() => {
        installMockSdk();
    });
    afterEach(() => {
        uninstallMockSdk();
        vi.restoreAllMocks();
    });

    it('renders the markdown editor through <EntityFormField>', () => {
        render(
            <RenderEnv catalog={catalog}>
                <EntityFormProvider entity="tasks" mode="create">
                    <EntityFormField name="body" />
                </EntityFormProvider>
            </RenderEnv>,
        );
        const editor = screen.getByLabelText(/Body/);
        expect(editor.tagName.toLowerCase()).toBe('textarea');
    });

    it('renders the markdown preview through <FieldDisplay>', async () => {
        render(<FieldDisplay field={bodyField} value={'# Hi'} />);
        expect(await screen.findByRole('heading', { name: 'Hi' })).toBeInTheDocument();
    });
});
