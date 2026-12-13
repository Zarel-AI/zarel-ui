// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
import type { Preview, Decorator } from '@storybook/react-vite';
import { I18nProvider } from '../src/i18n/i18n-provider';
import { PrimitivesProvider } from '../src/provider/primitives-provider';
import { SchedulerProvider } from '../src/scheduler';
import enMessages from '../src/i18n/messages.en.json';
import esMessages from '../src/i18n/messages.es.json';
import { storybookPrimitives } from './storybook-primitives';

// Spec-044 T005 — globalTypes locale toolbar lets every story flip between
// 'en' / 'es' from the Storybook toolbar (research.md §7). The decorator
// re-mounts I18nProvider with the active locale + a t() function that reads
// from the library-bundled catalogs.
const CATALOGS: Record<string, Record<string, string>> = {
    en: enMessages as Record<string, string>,
    es: esMessages as Record<string, string>,
};

const withI18nProvider: Decorator = (Story, context) => {
    const locale = (context.globals.locale ?? 'en') as 'en' | 'es';
    const catalog = CATALOGS[locale] ?? CATALOGS.en;
    const t = (key: string, vars?: Record<string, string | number>): string => {
        const template = (Object.prototype.hasOwnProperty.call(catalog, key) ? catalog[key] : undefined) ?? enMessages[key as keyof typeof enMessages] ?? key;
        if (!vars) return template;
        return template.replace(/\{([a-zA-Z][a-zA-Z0-9]*)\}/g, (_m, name: string) => {
            const v = Object.prototype.hasOwnProperty.call(vars, name) ? vars[name] : undefined;
            return v === undefined ? `{${name}}` : String(v);
        });
    };
    return (
        <I18nProvider value={{ locale, t }}>
            <Story />
        </I18nProvider>
    );
};

// Spec-044 T006 — withPrimitivesProvider wraps every story with the same
// storybook-local Primitives map so library components that read the
// PrimitivesContext (e.g. EntityForm) can render outside the dashboard host. The browser's own
// scheduler beside it, which a component that waits reads its time from.
const withPrimitivesProvider: Decorator = (Story) => (
    <PrimitivesProvider value={storybookPrimitives}>
        <SchedulerProvider>
            <Story />
        </SchedulerProvider>
    </PrimitivesProvider>
);

const preview: Preview = {
    parameters: {
        controls: { expanded: true },
        a11y: { manual: false },
    },
    // Storybook 11 takes a global's default here; `defaultValue` on the toolbar type is gone.
    initialGlobals: { locale: 'en' },
    globalTypes: {
        locale: {
            name: 'Locale',
            description: 'Library i18n locale',
            toolbar: {
                icon: 'globe',
                items: [
                    { value: 'en', title: 'English (en)' },
                    { value: 'es', title: 'Español (es)' },
                ],
                dynamicTitle: true,
            },
        },
    },
    decorators: [withPrimitivesProvider, withI18nProvider],
};

export default preview;
