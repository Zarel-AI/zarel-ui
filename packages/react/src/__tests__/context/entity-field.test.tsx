// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserToolCatalog } from '@zarel-ai/sdk';
import { EntityProvider } from '../../context/entity-provider.js';
import { EntityField } from '../../context-aware/entity-field.js';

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

describe('EntityField — by-name resolution (covers spec scenario 1)', () => {
    it('resolves a field from the catalog and delegates to FieldInput', async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(
            <EntityProvider entity="tasks" catalog={tasksCatalog}>
                <EntityField name="title" value="" onChange={onChange} />
            </EntityProvider>,
        );
        const input = screen.getByLabelText('Title') as HTMLInputElement;
        await user.type(input, 'H');
        expect(onChange).toHaveBeenLastCalledWith('H');
    });

    it('renders an inline error for an unknown field name (FR-D06; spec scenario 2)', () => {
        const onChange = vi.fn();
        render(
            <EntityProvider entity="tasks" catalog={tasksCatalog}>
                <EntityField name="not_a_field" value="" onChange={onChange} />
            </EntityProvider>,
        );
        const alert = screen.getByRole('alert');
        expect(alert.textContent).toMatch(/not_a_field/);
        expect(alert.textContent).toMatch(/tasks/);
        expect(onChange).not.toHaveBeenCalled();
    });

    it('renders an inline error when the entity is missing (FR-D05; spec scenario 3)', () => {
        render(
            <EntityProvider entity="ghost" catalog={tasksCatalog}>
                <EntityField name="title" value="" onChange={() => {}} />
            </EntityProvider>,
        );
        const alert = screen.getByRole('alert');
        expect(alert.textContent).toMatch(/not in user catalog/);
    });
});
