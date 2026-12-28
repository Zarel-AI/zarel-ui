// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Sub-spec E — the injected data bridge (registry), mirroring
// `setDefaultRecordsFetcher`. The library defines the interface; the host app
// supplies the implementation (over its SDK client + an EventSource). This is
// the ONLY way the conversation module reaches the backend (ADR-0093 / QI-001):
// the library constructs no client and opens no transport of its own.

import type {
    ConfirmationDecision,
    ConversationScope,
    ConversationSendResult,
    ConversationSessionRef,
    ConversationTurnView,
    LlmServiceOption,
} from './types.js';

export type { ConversationScope } from './types.js';

export interface ConversationFetcher {
    /** GET /runtime/llm/services?scope= — returns ONLY services the actor may `use`. */
    listServices(scope: ConversationScope): Promise<LlmServiceOption[]>;

    /** POST /runtime/conversation/sessions — explicit creation; scope is immutable thereafter. */
    createSession(input: { scope: ConversationScope; llmService?: string }): Promise<ConversationSessionRef>;

    /**
     * The session's ordered turns (resume + reconcile). `scope` is the session's plane: a host that resumes a
     * session it did not create learns the plane here, and routes every later call of that session by it.
     */
    getSession(sessionKey: string, scope: ConversationScope): Promise<{ turns: ConversationTurnView[] }>;

    /**
     * POST /runtime/conversation/send — per-turn service override (never scope). Resolves with the
     * turn's reply: a turn answered `202` is waited for until it settles
     * (`conversationSendResultOfAnswer`). `signal` aborts when the person leaves the session: the host
     * hands it to that wait, so a reply is never put into the conversation selected after it.
     */
    sendTurn(input: { sessionKey: string; message: string; llmService?: string; signal: AbortSignal }): Promise<ConversationSendResult>;

    /**
     * POST /runtime/conversation/confirmations/:id — the user's decision on the confirmation the
     * previous turn left pending. The only way a conversation satisfies a contract-required
     * confirmation; answered in the same shape as a send, and waited for the same way, `signal` included.
     */
    decideConfirmation(input: { sessionKey: string; id: string; decision: ConfirmationDecision; signal: AbortSignal }): Promise<ConversationSendResult>;

    /**
     * POST /runtime/mcp/connections/:namespace — start the person's own connection to a person-run
     * server a turn named in `connectionsRequired` (ADR-0152 D4). Answers the URL the person's
     * browser goes to to consent; the server's authorization server sends it back to the Desk's
     * callback page, which finishes it.
     */
    startConnection(namespace: string): Promise<{ authorizationUrl: string }>;

    /**
     * Subscribe to turn-level liveness for ONE session. The host opens
     * the existing SSE stream and invokes `onTurn` for each `conversation.turn_created`
     * matching `sessionKey`. Returns an unsubscribe. The library NEVER constructs
     * the transport.
     */
    subscribeTurns(sessionKey: string, onTurn: (e: { turnNumber: number }) => void, scope: ConversationScope): () => void;
}

let defaultConversationFetcher: ConversationFetcher | undefined;

/**
 * Register the conversation fetcher once at app startup. Typical wiring maps each
 * method to the matching `@zarel-ai/sdk` runtime call plus a browser
 * `EventSource` for `subscribeTurns`.
 */
export function setDefaultConversationFetcher(fetcher: ConversationFetcher | undefined): void {
    defaultConversationFetcher = fetcher;
}

export function getDefaultConversationFetcher(): ConversationFetcher | undefined {
    return defaultConversationFetcher;
}

export function requireDefaultConversationFetcher(): ConversationFetcher {
    if (!defaultConversationFetcher) {
        throw new Error('conversation.fetcherNotConfigured');
    }
    return defaultConversationFetcher;
}
