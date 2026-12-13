// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { Meta, StoryObj } from '@storybook/react-vite';
import * as React from 'react';
import { useI18n } from '../../src/i18n/use-i18n';

// Spec-044 T007 — minimum-viable story that exercises the I18nProvider
// decorator wired in preview.tsx. The toolbar locale flip is verified
// visible-in-DOM via this story before any per-component stories land.
function Heading(): React.ReactElement {
    const { t, locale } = useI18n();
    return (
        <section style={{ padding: 24, fontFamily: 'system-ui, sans-serif' }}>
            <h1>{t('actions.confirmTitle')}</h1>
            <p>locale: <code>{locale}</code></p>
            <button type="button">{t('actions.confirmButton')}</button>
            <button type="button" style={{ marginLeft: 8 }}>{t('actions.cancelButton')}</button>
        </section>
    );
}

const meta: Meta<typeof Heading> = {
    title: 'Smoke/I18n locale toolbar',
    component: Heading,
};

export default meta;
type Story = StoryObj<typeof Heading>;

export const Default: Story = {};
