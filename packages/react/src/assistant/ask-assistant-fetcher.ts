// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
/**
 * The registry `<AskAssistant>` reaches the backend through, mirroring the other fetchers: the package
 * constructs no client, the host maps these two calls over its own.
 *
 * They are the two steps of starting a conversation with the contract assistant, kept apart so a component can
 * tell which one failed: opening a session, then sending the first message to it.
 */
export interface AskAssistantFetcher {
    /** Opens a new assistant session (`client.contract.assistant.createSession`). */
    createSession(): Promise<{ readonly sessionKey: string }>;
    /**
     * Sends `message` to the session as its first turn (`client.contract.assistant.conversationSend`) and resolves once the
     * turn is kept. `idempotencyKey` is the same on every attempt of one message, so a send whose answer was lost and is
     * tried again keeps one turn, never two: hand it to the call as the key it carries the send out under.
     */
    send(input: { readonly sessionKey: string; readonly message: string; readonly idempotencyKey: string }): Promise<void>;
}

let defaultAskAssistantFetcher: AskAssistantFetcher | undefined;

export function setDefaultAskAssistantFetcher(fetcher: AskAssistantFetcher | undefined): void {
    defaultAskAssistantFetcher = fetcher;
}

export function getDefaultAskAssistantFetcher(): AskAssistantFetcher | undefined {
    return defaultAskAssistantFetcher;
}

export function requireDefaultAskAssistantFetcher(): AskAssistantFetcher {
    if (!defaultAskAssistantFetcher) {
        throw new Error('assistant.fetcherNotConfigured');
    }
    return defaultAskAssistantFetcher;
}
