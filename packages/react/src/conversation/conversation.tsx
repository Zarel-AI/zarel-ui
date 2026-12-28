// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Sub-spec E — the drop-in. Composes <ConversationProvider> + the default layout. No
// EntityProvider: conversation is not entity-scoped. Hosts wanting a custom layout use
// <ConversationProvider> + useConversation() directly.

import { ConversationProvider, type ConversationProviderProps } from './conversation-provider.js';
import { DefaultConversationLayout } from './default-conversation-layout.js';

export interface ConversationProps extends Omit<ConversationProviderProps, 'children'> {
    className?: string;
}

export function Conversation({ className, ...providerProps }: ConversationProps): React.JSX.Element {
    return (
        <ConversationProvider {...providerProps}>
            <DefaultConversationLayout className={className} />
        </ConversationProvider>
    );
}
