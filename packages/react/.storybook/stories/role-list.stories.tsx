// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * Spec-044 T049 / US1 — RoleList stories.
 */
import type { Meta, StoryObj } from '@storybook/react-vite';
import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RoleList } from '../../src/list/role-list';
import { setDefaultRolesFetcher } from '../../src/fetchers/roles-fetcher';
import { rolesFetcherFake } from '../roles-fetcher-fake';
import type { RoleEdit, LocalizedContent } from '../../src/forms/types';

const THREE: ReadonlyArray<RoleEdit> = [
    { name: 'admin', i18n: { en: { label: 'Administrator' }, es: { label: 'Administrador' } } as LocalizedContent },
    { name: 'customer_support', i18n: { en: { label: 'Customer Support' }, es: { label: 'Atención al Cliente' } } as LocalizedContent },
    { name: 'auditor', i18n: { en: { label: 'Auditor' }, es: { label: 'Auditor' } } as LocalizedContent },
];

const ES_ONLY: ReadonlyArray<RoleEdit> = [
    { name: 'spanish_only', i18n: { es: { label: 'Solo en español' } } as LocalizedContent },
];

function withClient(Story: React.ComponentType): React.ReactElement {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return <QueryClientProvider client={qc}><Story /></QueryClientProvider>;
}

const meta: Meta<typeof RoleList> = {
    title: 'Spec-044/Roles/RoleList',
    component: RoleList,
    decorators: [withClient],
};

export default meta;
type Story = StoryObj<typeof RoleList>;

export const Empty: Story = {
    render: (args) => {
        setDefaultRolesFetcher(rolesFetcherFake([]));
        return <RoleList {...args} />;
    },
};

export const ThreeRoles: Story = {
    render: (args) => {
        setDefaultRolesFetcher(rolesFetcherFake(THREE));
        return <RoleList {...args} />;
    },
};

// Canonical-fallback story — exercise resolveLabel's fallback to en when
// the active locale is missing. The locale toolbar lets the operator flip
// to es and see the spanish-only row still display correctly.
export const OneRoleEsOnly: Story = {
    render: (args) => {
        setDefaultRolesFetcher(rolesFetcherFake(ES_ONLY));
        return <RoleList {...args} />;
    },
};
