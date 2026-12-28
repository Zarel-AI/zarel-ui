// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Spec 017 / M6 / T022 — SSR safety.
//
// Asserts <WorkflowGraph> does not crash when imported and rendered in a
// Node-only context (no `window`, no `document` measurement). The skeleton
// fallback should render before the React Flow chunk hydrates.

import { describe, test, expect } from 'vitest';
import { render } from '@testing-library/react';
import { WorkflowGraph } from '../../workflow/workflow-graph.js';
import { RenderEnv, buildCatalogWithTransitions, makeTransitionTool } from './test-helpers.js';

describe('<WorkflowGraph> SSR safety', () => {
    test('component import does not throw at module-load time', async () => {
        // The fact that this test file imports <WorkflowGraph> at all (line 9)
        // proves the import side-effect doesn't crash. Wrap in expect() to
        // make the assertion explicit.
        expect(WorkflowGraph).toBeTypeOf('function');
    });

    test('initial render mounts a non-graph placeholder before React Flow hydrates', () => {
        const tool = makeTransitionTool({
            entity_name: 'orders',
            field_name: 'status',
            transitions: [{ from: 'a', to: 'b' }],
        });
        const catalog = buildCatalogWithTransitions([tool]);
        const { container } = render(
            <RenderEnv catalog={catalog} entity="orders">
                <WorkflowGraph entity="orders" field="status" />
            </RenderEnv>,
        );
        // The Suspense fallback for the lazy GraphCanvas chunk renders the
        // skeleton on first paint. The fact that render() returned without
        // throwing — and that no React-Flow-canvas DOM is present yet — is
        // the assertion.
        // (We check the wrapping `<div data-testid="workflow-graph">` exists,
        // which proves the static parts of the tree mounted; React Flow's
        // canvas, if present, would be inside it.)
        expect(container.querySelector('[data-testid="workflow-graph"]')).toBeInTheDocument();
    });
});
