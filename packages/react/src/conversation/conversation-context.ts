// SPDX-License-Identifier: MIT
// Copyright 2026 Nicolas Moreno
// Sub-spec E — internal conversation context. Read via useConversation(); thrown if absent.

import { createContext } from 'react';
import type { ConfirmationDecision, ConnectionRequiredView, ConversationStatus, ConversationTurnView, LlmServiceOption, PendingConfirmationView } from './types.js';

export interface ConversationContextValue {
    status: ConversationStatus;
    turns: ReadonlyArray<ConversationTurnView>;
    services: ReadonlyArray<LlmServiceOption>;
    selectedService: string | undefined;
    selectService: (name: string) => void;
    sessionKey: string | undefined;
    send: (message: string) => Promise<void>;
    /** Composer is enabled iff true (status ready/error AND ≥1 usable service). */
    canSend: boolean;
    lastError: string | null;
    // ── Spec 3 — staged changeset (opt-in; null/no-ops when unused) ──────────
    /** The session's single pending changeset id, or null. Drives <ChangesetRegion>. */
    activeChangesetId: string | null;
    /**
     * Bumps on every staging turn — including one that re-stages into the SAME
     * changeset id — so the region refetches its (now-changed) delta
     * even though the id is unchanged.
     */
    changesetEpoch: number;
    /** Point the region at a changeset (e.g. the re-seeded one after staleness). */
    setChangeset: (changesetId: string) => void;
    /** Clear the region (after apply / discard / gone). */
    clearChangeset: () => void;
    /** Append a local system turn (e.g. "Applied as v33"). */
    appendSystemMessage: (content: string) => void;
    // ── The confirmation the session is waiting on (null when none) ───────────
    pendingConfirmation: PendingConfirmationView | null;
    /** Send the user's decision on {@link pendingConfirmation}. */
    decide: (decision: ConfirmationDecision) => Promise<void>;
    // ── The servers the last turn needs the person to connect to (empty when none) ──
    connectionsRequired: ReadonlyArray<ConnectionRequiredView>;
    /** The server a connection is being started for, or null: one start at a time. */
    connecting: string | null;
    /**
     * Start the person's connection to `namespace` and send the browser to consent. Resolves only
     * when it could not leave: the start was refused, and the reason is in the thread.
     */
    connect: (namespace: string) => Promise<void>;
}

export const ConversationContext = createContext<ConversationContextValue | null>(null);
