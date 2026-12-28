// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { UserToolCatalog } from '@zarel-ai/sdk';
import { EntityProvider } from '../../context/entity-provider.js';
import { EntityFieldDisplay } from '../../context-aware/entity-field-display.js';

const tasksCatalog: UserToolCatalog = {
    tenant_name: 'demo',
    user_name: 'alice',
    user_roles: ['member'],
    entities: [
        {
            entity_name: 'tasks',
            entity_label: 'Tasks',
            actions: [],
            fields: [{ name: 'title', type: 'string', required: false, label: 'Title' }],
            tool_names: [],
        },
    ],
    roles: [],
    flows: [],
    admin_sections: [],
};

describe('EntityFieldDisplay — by-name resolution', () => {
    it('renders the field value via FieldDisplay', () => {
        const { container } = render(
            <EntityProvider entity="tasks" catalog={tasksCatalog}>
                <EntityFieldDisplay name="title" value="Hello" />
            </EntityProvider>,
        );
        expect(container.textContent).toContain('Hello');
    });

    it('renders an inline error for an unknown field name', () => {
        render(
            <EntityProvider entity="tasks" catalog={tasksCatalog}>
                <EntityFieldDisplay name="not_a_field" value="" />
            </EntityProvider>,
        );
        const alert = screen.getByRole('alert');
        expect(alert.textContent).toMatch(/not_a_field/);
    });
});
