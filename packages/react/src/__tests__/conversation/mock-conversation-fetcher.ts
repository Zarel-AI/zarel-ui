// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Sub-spec E — a configurable in-memory ConversationFetcher for the conversation tests.
// Installs into the module-level registry; records calls so tests can assert
// the QI invariants (explicit session, scope-immutable sends, SSE-not-polling).

import { cleanup } from '@testing-library/react';
import {
    setDefaultConversationFetcher,
    type ConversationFetcher,
} from '../../conversation/conversation-fetcher.js';
import type {
    ConfirmationDecision,
    ConversationScope,
    ConversationSendResult,
    ConversationTurnView,
    LlmServiceOption,
} from '../../conversation/types.js';

export interface MockConversationFetcherConfig {
    services?: LlmServiceOption[];
    sessionTurns?: ConversationTurnView[];
    /** Override send behavior (e.g. return success:false, or throw a 4xx). */
    sendImpl?: (input: Parameters<ConversationFetcher['sendTurn']>[0]) => Promise<ConversationSendResult>;
    /** Override the decision's behavior. Default: success, nothing left pending. */
    decideImpl?: (input: Parameters<ConversationFetcher['decideConfirmation']>[0]) => Promise<ConversationSendResult>;
    /** Make the read of a session throw (e.g. the opaque 404 of a session another person owns). */
    getSessionError?: Error;
    /** Override the connection start. Default: an `https:` consent URL naming the namespace. */
    startConnectionImpl?: (namespace: string) => Promise<{ authorizationUrl: string }>;
}

export interface MockConversationFetcherHandle {
    fetcher: ConversationFetcher;
    /** Fire the live `subscribeTurns` callback for the open session. */
    emitTurn: (turnNumber: number) => void;
    subscribeCount: () => number;
    unsubscribeCount: () => number;
    createdWith: Array<{ scope: ConversationScope; llmService?: string }>;
    sentWith: Array<{ sessionKey: string; message: string; llmService?: string }>;
    decidedWith: Array<{ sessionKey: string; id: string; decision: ConfirmationDecision }>;
    /** The signal each turn's call was handed, which aborts when the person leaves its session. */
    signals: AbortSignal[];
    connectionsStarted: string[];
    setSessionTurns: (turns: ConversationTurnView[]) => void;
}

export function installMockConversationFetcher(config: MockConversationFetcherConfig = {}): MockConversationFetcherHandle {
    const services = config.services ?? [{ name: 'svc-a', label: 'Provider A' }];
    let sessionTurns: ConversationTurnView[] = config.sessionTurns ?? [];
    const createdWith: MockConversationFetcherHandle['createdWith'] = [];
    const sentWith: MockConversationFetcherHandle['sentWith'] = [];
    const decidedWith: MockConversationFetcherHandle['decidedWith'] = [];
    const signals: AbortSignal[] = [];
    const connectionsStarted: string[] = [];
    let onTurnCb: ((e: { turnNumber: number }) => void) | null = null;
    let subscribeCount = 0;
    let unsubscribeCount = 0;
    let sessionSeq = 0;

    const fetcher: ConversationFetcher = {
        listServices: async (_scope) => services,
        createSession: async ({ scope, llmService }) => {
            createdWith.push({ scope, ...(llmService !== undefined ? { llmService } : {}) });
            sessionSeq += 1;
            return { sessionKey: `sess-${sessionSeq}`, scope };
        },
        getSession: async (_sessionKey) => {
            if (config.getSessionError !== undefined) throw config.getSessionError;
            return { turns: sessionTurns };
        },
        sendTurn: async (input) => {
            const { signal, ...asked } = input;
            sentWith.push(asked);
            signals.push(signal);
            if (config.sendImpl) return await config.sendImpl(input);
            return { success: true, message: `echo: ${input.message}` };
        },
        decideConfirmation: async (input) => {
            const { signal, ...decided } = input;
            decidedWith.push(decided);
            signals.push(signal);
            if (config.decideImpl) return await config.decideImpl(input);
            return { success: true, message: `decided: ${input.decision}` };
        },
        startConnection: async (namespace) => {
            connectionsStarted.push(namespace);
            if (config.startConnectionImpl) return await config.startConnectionImpl(namespace);
            return { authorizationUrl: `https://as.example/authorize?ns=${namespace}` };
        },
        subscribeTurns: (_sessionKey, onTurn) => {
            subscribeCount += 1;
            onTurnCb = onTurn;
            return () => {
                unsubscribeCount += 1;
                onTurnCb = null;
            };
        },
    };

    setDefaultConversationFetcher(fetcher);

    return {
        fetcher,
        emitTurn: (turnNumber) => onTurnCb?.({ turnNumber }),
        subscribeCount: () => subscribeCount,
        unsubscribeCount: () => unsubscribeCount,
        createdWith,
        sentWith,
        decidedWith,
        signals,
        connectionsStarted,
        setSessionTurns: (turns): void => {
            sessionTurns = turns;
        },
    };
}

/**
 * UNMOUNTS FIRST, and that order is the whole point.
 *
 * Vitest runs `afterEach` hooks in reverse registration order, so a hook written
 * in a test file fires BEFORE testing-library's auto-cleanup (registered at
 * import time). Removing the fetcher there leaves the tree still mounted, and
 * under React 19 a passive mount effect can still be pending — the provider's
 * SSE liveness effect, which calls `requireDefaultConversationFetcher()`. React
 * flushes it during the unmount that follows, it finds no fetcher, and it
 * throws. The throw is the provider being right: the fetcher really was gone.
 *
 * Doing the `cleanup()` here rather than in each test file means no caller has
 * to know any of the above, and a new conversation test cannot reintroduce it.
 * `cleanup()` is idempotent, so testing-library's own hook is then a no-op.
 */
export function uninstallMockConversationFetcher(): void {
    cleanup();
    setDefaultConversationFetcher(undefined);
}
