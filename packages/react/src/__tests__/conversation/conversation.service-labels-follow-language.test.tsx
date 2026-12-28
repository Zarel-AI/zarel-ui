// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// A service's label is answered in the language the fetcher asks in, so the selector asks for
// the list again when the reader's language changes, and the session it holds is left as it is.

import { describe, test, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Conversation } from '../../conversation/conversation.js';
import { getDefaultConversationFetcher } from '../../conversation/conversation-fetcher.js';
import type { LlmServiceOption } from '../../conversation/types.js';
import { PreferencesProvider } from '../../preferences/preferences-provider.js';
import { defaultPreferences, type UserPreferences } from '../../preferences/preferences-context.js';
import { installMockConversationFetcher, uninstallMockConversationFetcher } from './mock-conversation-fetcher.js';

afterEach(() => {
    uninstallMockConversationFetcher();
});

const LABELS: Record<UserPreferences['language'], string[]> = { en: ['Main', 'Backup'], es: ['Principal', 'Respaldo'] };

function inLanguage(language: UserPreferences['language']): React.JSX.Element {
    return (
        <PreferencesProvider value={{ ...defaultPreferences, language }}>
            <Conversation scope="runtime" />
        </PreferencesProvider>
    );
}

describe('<Conversation> — the services\' labels follow the reader\'s language', () => {
    test('a language change lists the services again, in the new language, and opens no other session', async () => {
        const handle = installMockConversationFetcher();
        const fetcher = getDefaultConversationFetcher();
        if (fetcher === undefined) throw new Error('no fetcher installed');
        let language: UserPreferences['language'] = 'en';
        let listed = 0;
        fetcher.listServices = async (): Promise<LlmServiceOption[]> => {
            listed += 1;
            const [a, b] = LABELS[language];
            return [{ name: 'svc-a', label: a ?? '' }, { name: 'svc-b', label: b ?? '' }];
        };

        const view = render(inLanguage('en'));
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        expect(listed).toBe(1);

        language = 'es';
        view.rerender(inLanguage('es'));
        await waitFor(() => expect(listed).toBe(2));

        fireEvent.click(screen.getByRole('combobox'));
        await waitFor(() => expect(screen.getByRole('option', { name: 'Principal' })).toBeInTheDocument());
        expect(screen.getByRole('option', { name: 'Respaldo' })).toBeInTheDocument();
        expect(handle.createdWith).toHaveLength(0);
    });

    test('a render in the same language does not list them again', async () => {
        installMockConversationFetcher({ services: [{ name: 'svc-a', label: 'A' }, { name: 'svc-b', label: 'B' }] });
        const fetcher = getDefaultConversationFetcher();
        if (fetcher === undefined) throw new Error('no fetcher installed');
        const listServices = fetcher.listServices;
        let listed = 0;
        fetcher.listServices = async (scope): Promise<LlmServiceOption[]> => {
            listed += 1;
            return await listServices(scope);
        };

        const view = render(inLanguage('en'));
        await waitFor(() => expect(screen.getByRole('textbox')).not.toBeDisabled());
        view.rerender(inLanguage('en'));

        expect(listed).toBe(1);
    });
});
