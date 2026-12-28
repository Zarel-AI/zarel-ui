// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Sub-spec E — the public conversation hook. Throws if used outside <ConversationProvider>.

import { useContext } from 'react';
import { ConversationContext, type ConversationContextValue } from './conversation-context.js';

export type UseConversationReturn = ConversationContextValue;

export function useConversation(): UseConversationReturn {
    const ctx = useContext(ConversationContext);
    if (ctx === null) {
        throw new Error('useConversation must be used within <ConversationProvider>');
    }
    return ctx;
}
