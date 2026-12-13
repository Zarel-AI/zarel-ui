// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T050 / US1 — RoleDetail stories.
 */
import type { Meta, StoryObj } from '@storybook/react-vite';
import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RoleDetail } from '../../src/list/role-detail';
import { setDefaultRolesFetcher } from '../../src/fetchers/roles-fetcher';
import { rolesFetcherFake } from '../roles-fetcher-fake';
import type { RoleEdit, LocalizedContent } from '../../src/forms/types';

function makeRole(refs: number): RoleEdit {
    return {
        name: 'customer_support',
        i18n: {
            en: { label: 'Customer Support' },
            es: { label: 'Atención al Cliente' },
        } as LocalizedContent,
        referencedBy: Array.from({ length: refs }, (_, i) => ({
            kind: i % 2 === 0 ? 'policy' : 'transition' as 'policy' | 'transition',
            identifier: `${i % 2 === 0 ? 'policy' : 'transition'}:demo:${i}`,
            path: `/admin/${i % 2 === 0 ? 'policies' : 'state-machines'}`,
        })),
    };
}

function withClient(Story: React.ComponentType): React.ReactElement {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return <QueryClientProvider client={qc}><Story /></QueryClientProvider>;
}

const meta: Meta<typeof RoleDetail> = {
    title: 'Spec-044/Roles/RoleDetail',
    component: RoleDetail,
    decorators: [withClient],
};

export default meta;
type Story = StoryObj<typeof RoleDetail>;

export const NoReferences: Story = {
    args: { role: 'customer_support' },
    render: (args) => {
        setDefaultRolesFetcher(rolesFetcherFake([makeRole(0)]));
        return <RoleDetail {...args} onDelete={(name) => alert(`would delete ${name}`)} />;
    },
};

export const WithPolicyReference: Story = {
    args: { role: 'customer_support' },
    render: (args) => {
        setDefaultRolesFetcher(rolesFetcherFake([makeRole(1)]));
        return <RoleDetail {...args} />;
    },
};

export const DeleteRefused: Story = {
    args: { role: 'customer_support' },
    render: (args) => {
        setDefaultRolesFetcher(rolesFetcherFake([makeRole(4)]));
        return <RoleDetail {...args} onDelete={(name) => alert(`would delete ${name}`)} />;
    },
};
