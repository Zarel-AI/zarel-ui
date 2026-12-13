// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T048 / US1 — RoleForm stories.
 *
 * Locale toolbar (preview.tsx) flips every story between en / es. The
 * mocked fetcher lets each story exercise a specific state independently
 * of the dashboard host.
 */
import type { Meta, StoryObj } from '@storybook/react-vite';
import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RoleForm } from '../../src/forms/role-form';
import { setDefaultRolesFetcher } from '../../src/fetchers/roles-fetcher';
import { rolesFetcherFake } from '../roles-fetcher-fake';
import type { RoleEdit, LocalizedContent } from '../../src/forms/types';

const SAMPLE: RoleEdit = {
    name: 'customer_support',
    i18n: {
        en: { label: 'Customer Support', description: 'First-line responders' },
        es: { label: 'Atención al Cliente', description: 'Respondedores de primera línea' },
    } as LocalizedContent,
};

function withClient(Story: React.ComponentType): React.ReactElement {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return (
        <QueryClientProvider client={qc}>
            <Story />
        </QueryClientProvider>
    );
}

const meta: Meta<typeof RoleForm> = {
    title: 'Spec-044/Roles/RoleForm',
    component: RoleForm,
    decorators: [withClient],
};

export default meta;
type Story = StoryObj<typeof RoleForm>;

export const CreateMode: Story = {
    args: {},
    render: (args) => {
        setDefaultRolesFetcher(rolesFetcherFake([SAMPLE]));
        return <RoleForm {...args} />;
    },
};

export const EditModeWithEs: Story = {
    args: { role: 'customer_support' },
    render: (args) => {
        setDefaultRolesFetcher(rolesFetcherFake([SAMPLE]));
        return <RoleForm {...args} />;
    },
};

export const Saving: Story = {
    args: { role: 'customer_support' },
    render: (args) => {
        setDefaultRolesFetcher(rolesFetcherFake([SAMPLE], {
            create: () => new Promise(() => { /* never resolves */ }),
            update: () => new Promise(() => { /* never resolves */ }),
        }));
        return <RoleForm {...args} submitFn={() => new Promise(() => undefined)} />;
    },
};

export const ValidationError: Story = {
    args: {},
    render: (args) => {
        setDefaultRolesFetcher(rolesFetcherFake([SAMPLE], {
            create: async () => {
                throw Object.assign(new Error('name already exists'), {
                    status: 422,
                    errors: [{ field: 'name', message: 'name already exists' }],
                });
            },
            update: async () => SAMPLE,
        }));
        return <RoleForm {...args} />;
    },
};
